import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

// Where the optional error and visit reporting may send data: only the hosts named in the
// environment, so with nothing configured the browser may not call out at all.
const endpoint = (value: string | undefined) => {
  if (!value || !URL.canParse(value)) return [];
  const url = new URL(value);
  return /^https?:$/.test(url.protocol) ? [url.origin] : [];
};
const reportingHosts = [
  ...endpoint(process.env.NEXT_PUBLIC_SENTRY_DSN),
  ...(process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID ? endpoint(process.env.NEXT_PUBLIC_UMAMI_HOST || "https://cloud.umami.is") : []),
];

// Baseline security headers for every route. A full script/style CSP is deliberately left out
// for now: it needs per-request nonces (which forces dynamic rendering) and allow-listing the
// Spotify Web Playback SDK (sdk.scdn.co script + iframe, api.spotify.com). Until that is tested,
// the CSP below only covers directives that cannot break the app: no framing, no <base>
// hijacking, no plugins, and workers or manifests from this origin only.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; worker-src 'self'; manifest-src 'self'" },
  // The camera is only for the app's own QR scanner (/szkenner); the microphone and location are never
  // used. Autoplay and encrypted-media stay allowed for playback/Spotify.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), browsing-topics=()" },
  // Only over real HTTPS deployments; browsers ignore it on plain-HTTP localhost anyway.
  // No includeSubDomains/preload until the production domain is decided.
  ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=63072000" }] : []),
];

// Report-only: shows in the browser console what a stricter connect-src would block, without
// blocking anything. Switch it to an enforced policy after the Spotify player has been checked.
const reportOnly = {
  key: "Content-Security-Policy-Report-Only",
  value: `connect-src 'self' https://api.spotify.com https://*.spotify.com wss://*.spotify.com ${reportingHosts.join(" ")}`.trim(),
};

const nextConfig: NextConfig = {
  // Animates page changes through React's <ViewTransition> (see app/template.tsx).
  experimental: { viewTransition: true },
  // Solo and Music Duel play Spotify-linked songs unless the deployment opts out with "false".
  env: { ENABLE_SOLO_SPOTIFY_CATALOG: process.env.ENABLE_SOLO_SPOTIFY_CATALOG ?? "true" },
  async headers() {
    return [
      { source: "/:path*", headers: [...securityHeaders, reportOnly] },
      { source: "/profil", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/api/jatekos-auth/:path*", headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
      ] },
      // The service worker is always fetched fresh, so a fixed notification script reaches everyone.
      { source: "/sw.js", headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Type", value: "text/javascript; charset=utf-8" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
      ] },
    ];
  },
};

export default nextConfig;
