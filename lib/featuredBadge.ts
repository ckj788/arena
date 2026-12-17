import { publicHttpUrl, SITE_URL } from "./site";

function makeBadge(name: string, path: string) {
  return { name, path, url: SITE_URL + path };
}

export const BADGES = [
  makeBadge("Black", "/featured-on-indie-clash.svg"),
  makeBadge("White", "/featured-on-indie-clash-white.svg"),
];

export const badgeIssues = {
  BADGE_DOMAIN: "Use your own domain to verify the badge. Hosting and preview subdomains aren’t eligible.",
  BADGE_UNREACHABLE: "We couldn’t load your homepage. Check that it opens publicly over HTTPS.",
  BADGE_HOMEPAGE: "Your homepage must open on the same site at / or a language homepage such as /en/.",
  BADGE_CODE: "We couldn’t find the badge on your homepage. Publish the original image there and make sure it loads without a click or sign-in.",
  BADGE_LINK: "Restore the original link to Indie Clash in the badge code.",
  BADGE_ASSET: "The Indie Clash badge image is unavailable. Keep your code in place and try again later.",
  BADGE_IMAGE: "The badge image didn’t load on your homepage. Check that your site allows images from https://www.indieclash.com.",
  BADGE_DESKTOP: "Keep the full badge visible and clickable at its original size on desktop.",
};
export type BadgeIssue = keyof typeof badgeIssues;

// Only the product's public hostname matters. A custom domain may still use
// any of these providers for hosting, DNS or stylesheets.
const hostedDomains = [
  "vercel.app", "now.sh", "netlify.app", "pages.dev", "workers.dev", "github.io",
  "gitlab.io", "web.app", "firebaseapp.com", "onrender.com", "up.railway.app",
  "fly.dev", "herokuapp.com", "surge.sh", "replit.app", "replit.dev", "repl.co",
  "lovable.app", "lovableproject.com", "bolt.host", "v0.dev", "v0.app",
  "framer.app", "framer.website", "webflow.io", "carrd.co", "wixsite.com",
  "ngrok.io", "ngrok-free.app", "ngrok-free.dev", "trycloudflare.com", "loca.lt",
];

export function isHostedBadgeUrl(value?: string) {
  const safe = publicHttpUrl(value);
  if (!safe) return false;
  const host = new URL(safe).hostname.replace(/\.+$/, "");
  return hostedDomains.some(domain => host.endsWith("." + domain));
}

export function badgeHomepage(value?: string) {
  const safe = publicHttpUrl(value);
  if (!safe) return;
  const url = new URL(safe);
  if (url.protocol !== "https:" || url.port || url.hostname.endsWith(".") ||
      /(^|\.)(indieclash\.com|home\.arpa|localdomain|onion)$/i.test(url.hostname)) return;
  return url.origin + "/";
}

export function badgeHtml(badge: typeof BADGES[number]) {
  return `<a href="${SITE_URL}/" target="_blank" rel="nofollow noopener noreferrer"><img src="${badge.url}" alt="Featured on Indie Clash" width="188" height="56"></a>`;
}
