import "server-only";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { DB_PREFIX } from "@/lib/supabaseClient";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

function requireEnvironmentValue(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`[SERVER CONFIG] Missing required environment variable: ${name}`);
    throw new HttpError(503, "Service configuration is incomplete.");
  }
  return value;
}

function getBearerToken(request: Request): string {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    throw new HttpError(401, "Authentication required.");
  }
  return match[1];
}

export interface AuthenticatedRequest {
  user: User;
  accessToken: string;
  client: SupabaseClient;
}

export type RateLimitAction = "logo" | "product_submit" | "product_update" | "queue" | "settle";

export async function consumeUserRateLimit(client: SupabaseClient, action: RateLimitAction): Promise<void> {
  const { error } = await client.rpc(`${DB_PREFIX}consume_rate_limit`, { p_action: action });
  if (!error) return;
  if (error.message.toLowerCase().includes("rate limit")) {
    throw new HttpError(429, "Too many requests. Please try again later.");
  }
  console.error(`[ARENA API] Rate-limit check failed for ${action}:`, error.message);
  throw new HttpError(503, "The abuse-protection service is unavailable.");
}

function authenticatedClient(request: Request) {
  const supabaseUrl = requireEnvironmentValue("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = requireEnvironmentValue("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const accessToken = getBearerToken(request);

  const client = createClient(supabaseUrl, anonKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
  return { client, accessToken, supabaseUrl };
}

export async function authenticatePaymentRequest(request: Request) {
  const { client, accessToken, supabaseUrl } = authenticatedClient(request);
  // Verify signatures using Supabase's cached JWKS. Unlike getUser(), ES256
  // verification does not depend on an Auth network request for every payment.
  let result: Awaited<ReturnType<typeof client.auth.getClaims>>;
  // Check exp below after signature verification so an expired token yields
  // 401 (and the browser can refresh it), rather than an SDK generic exception.
  try { result = await client.auth.getClaims(accessToken, { allowExpired: true }); }
  catch (error) {
    if (error instanceof SyntaxError) throw new HttpError(401, "Invalid or expired session.");
    throw new HttpError(503, "Payment authentication is temporarily unavailable. Your sign-in has not been changed. Please retry the same order.");
  }
  if (result.error) {
    if (result.error.status === 0 || (result.error.status ?? 0) >= 500) {
      throw new HttpError(503, "Payment authentication is temporarily unavailable. Your sign-in has not been changed. Please retry the same order.");
    }
    throw new HttpError(401, "Invalid or expired session.");
  }
  const claims = result.data?.claims;
  if (!claims || claims.iss !== `${supabaseUrl.replace(/\/$/, "")}/auth/v1`
    || !(claims.aud === "authenticated" || (Array.isArray(claims.aud) && claims.aud.includes("authenticated")))
    || claims.role !== "authenticated" || typeof claims.sub !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(claims.sub)
    || typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now()
    || (typeof claims.nbf === "number" && claims.nbf * 1000 > Date.now())) {
    throw new HttpError(401, "Invalid or expired session.");
  }
  const providers = [claims.app_metadata?.provider, ...(Array.isArray(claims.app_metadata?.providers) ? claims.app_metadata.providers : [])];
  if (!providers.some(provider => provider === "google" || provider === "github")) {
    throw new HttpError(403, "A verified Google or GitHub identity is required.");
  }
  const user: Pick<User, "id" | "email"> = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined };
  return { user, client, accessToken };
}

export async function authenticateRequest(request: Request): Promise<AuthenticatedRequest> {
  const { client, accessToken } = authenticatedClient(request);

  const { data, error } = await client.auth.getUser(accessToken);
  if (error) {
    // Supabase returns AuthRetryableFetchError (status 0/5xx) when Auth is
    // unreachable. Calling that an expired login would wrongly sign makers out.
    if (error.status !== 400 && error.status !== 401 && error.status !== 403) {
      console.warn("[ARENA API] Auth verification unavailable:", error.name, error.status);
      throw new HttpError(503, "Sign-in verification is temporarily unavailable. Please retry.");
    }
    throw new HttpError(401, "Invalid or expired session.");
  }
  if (!data.user) {
    throw new HttpError(401, "Invalid or expired session.");
  }

  const providers = new Set([
    String(data.user.app_metadata?.provider || ""),
    ...(data.user.identities || []).map((identity) => identity.provider),
  ]);
  if (!providers.has("google") && !providers.has("github")) {
    throw new HttpError(403, "A verified Google or GitHub identity is required.");
  }

  return { user: data.user, accessToken, client };
}

export function getAdminClient(context?: "listing"): SupabaseClient {
  const supabaseUrl = requireEnvironmentValue("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRoleKey = requireEnvironmentValue("SUPABASE_SERVICE_ROLE_KEY");

  return createClient(supabaseUrl, serviceRoleKey, {
    ...(context === "listing" && process.env.NODE_ENV === "development" &&
      /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY?.trim() ?? "")
      ? { global: { headers: { "x-indieclash-listing-mode": "test" } } } : {}),
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}

function secretsMatch(actual: string | null, expected: string): boolean {
  if (!actual) return false;
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

export function requireCronSecret(request: Request): void {
  const expected = requireEnvironmentValue("CRON_SECRET");
  const authorization = request.headers.get("authorization") || "";
  const provided = authorization.replace(/^Bearer\s+/i, "");
  if (!secretsMatch(provided, expected)) {
    throw new HttpError(401, "Unauthorized.");
  }
}

export async function requireAdmin(request: Request): Promise<User | null> {
  const configuredSecret = process.env.ADMIN_API_SECRET?.trim();
  const suppliedSecret = request.headers.get("x-admin-secret");
  if (configuredSecret && secretsMatch(suppliedSecret, configuredSecret)) {
    return null;
  }

  const { user } = await authenticateRequest(request);
  const adminEmails = new Set(
    (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );

  if (!user.email || !adminEmails.has(user.email.toLowerCase())) {
    throw new HttpError(403, "Admin access required.");
  }
  return user;
}

export function jsonError(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message, code: error.code }, { status: error.status });
  }

  console.error("[ARENA API] Unexpected error:", error);
  return Response.json({ error: "Internal Server Error" }, { status: 500 });
}

export function assertJsonRequest(request: Request, maxBytes = 256_000): void {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new HttpError(415, "Content-Type must be application/json.");
  }

  const rawLength = request.headers.get("content-length");
  if (rawLength && Number(rawLength) > maxBytes) {
    throw new HttpError(413, "Request body is too large.");
  }
}

export async function readJsonRequest(request: Request, maxBytes = 256_000): Promise<unknown> {
  assertJsonRequest(request, maxBytes);
  if (!request.body) throw new HttpError(400, "Request body is required.");

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let byteLength = 0;
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    byteLength += value.byteLength;
    if (byteLength > maxBytes) {
      await reader.cancel();
      throw new HttpError(413, "Request body is too large.");
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();

  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Request body must contain valid JSON.");
  }
}
