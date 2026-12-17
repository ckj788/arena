import type { NextConfig } from "next";

const tagManagerOrigin = process.env.VERCEL_ENV === "production"
  ? " https://www.googletagmanager.com"
  : "";
const analyticsOrigins = tagManagerOrigin
  ? `${tagManagerOrigin} https://*.google-analytics.com https://*.google.com`
  : "";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core", "sharp"],
  outputFileTracingIncludes: {
    "/api/arena/badge": ["./node_modules/@sparticuz/chromium/bin/**", "./public/featured-on-indie-clash*.svg"],
  },
  // Keep explicit, local-only fixture tests out of the normal dev/build cache.
  distDir: process.env.INDIECLASH_SAFETY_FIXTURE === "1" ? ".next-fixture" : ".next",
  // Recompile production assets instead of restoring stale Turbopack CSS output.
  experimental: { turbopackFileSystemCacheForBuild: false },
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async redirects() {
    return [
      ...["arena-chi-coral\\.vercel\\.app", "indieclash\\.com"].map((host) => ({
        source: "/:path*",
        has: [{ type: "host" as const, value: host }],
        destination: "https://www.indieclash.com/:path*",
        permanent: true,
      })),
      {
        source: "/products/page/1",
        destination: "/products",
        permanent: true,
      },
      {
        source: "/underrated",
        destination: "/products",
        permanent: true,
      },
      {
        source: "/reviews/:slug",
        destination: "/products/:slug",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vitals.vercel-insights.com https://va.vercel-scripts.com${analyticsOrigins}`,
              "font-src 'self' data:",
              "form-action 'self'",
              "frame-ancestors 'none'",
              "img-src 'self' data: blob: https:",
              "object-src 'none'",
              process.env.NODE_ENV === "production"
                ? `script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com${tagManagerOrigin}`
                : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com",
              "style-src 'self' 'unsafe-inline'",
              ...(process.env.NODE_ENV === "production" ? ["upgrade-insecure-requests"] : []),
            ].join("; "),
          },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
