import { checkoutBaseUrl, paymentConfiguration, stripeMode } from "@/lib/server/stripe";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export function GET() {
  // Validate the deployed return origin without exposing keys or starting a checkout.
  let configured = paymentConfiguration();
  if (configured && process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") {
    try {
      configured = stripeMode() === "live" && checkoutBaseUrl() === SITE_URL;
    } catch {
      configured = false;
    }
  }
  return Response.json({ configured }, { headers: { "Cache-Control": "no-store" } });
}
