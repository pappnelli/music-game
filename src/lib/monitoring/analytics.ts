import { safePath } from "./scrub";

/**
 * Cookie-free page view counting with Umami, only when NEXT_PUBLIC_UMAMI_WEBSITE_ID is set. No
 * third-party script is loaded: the app sends the masked path itself, never a query or fragment.
 */
export function pageView(href: string, referrer: string) {
  const website = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;
  if (!website || typeof window === "undefined") return;
  const signals = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (signals.doNotTrack === "1" || signals.globalPrivacyControl) return;
  const path = safePath(href);
  if (path.startsWith("/backstage")) return;
  let from = "";
  try { const url = new URL(referrer); if (url.origin !== location.origin) from = url.origin; } catch { /* no referrer */ }
  const host = process.env.NEXT_PUBLIC_UMAMI_HOST || "https://cloud.umami.is";
  void fetch(new URL("/api/send", host), {
    method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "event", payload: { website, hostname: location.hostname, url: path, referrer: from,
      language: document.documentElement.lang, screen: `${screen.width}x${screen.height}` } }),
  }).catch(() => {});
}
