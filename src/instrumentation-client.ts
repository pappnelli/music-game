import { pageView } from "@/lib/monitoring/analytics";
import { reportError } from "@/lib/monitoring/report";

// Both are no-ops until their environment variables are set at build time.
window.addEventListener("error", event => { void reportError(event.error ?? event.message, { runtime: "browser", path: location.pathname }); });
window.addEventListener("unhandledrejection", event => { void reportError(event.reason, { runtime: "browser", path: location.pathname }); });

pageView(location.href, document.referrer);
let last = location.pathname;

export function onRouterTransitionStart(url: string) {
  const path = new URL(url, location.origin).pathname;
  if (path !== last) pageView(path, "");
  last = path;
}
