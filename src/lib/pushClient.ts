import { playerApi } from "./playerClient";

export type PushSupport = "ok" | "unsupported" | "ios-install";

export function pushSupport(): PushSupport {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installed = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (ios && !installed) return "ios-install";
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window ? "ok" : "unsupported";
}

export async function currentSubscription() {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return await registration?.pushManager?.getSubscription() ?? null;
}

const keyBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

/** Must be called from a click: this is the only place that asks for notification permission. */
export async function subscribePush(publicKey: string): Promise<"subscribed" | "denied"> {
  if (await Notification.requestPermission() !== "granted") return "denied";
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) };
  const subscription = await registration.pushManager.subscribe(options).catch(async () => {
    // A subscription made with an earlier key blocks a new one.
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    return registration.pushManager.subscribe(options);
  });
  try {
    await playerApi("push", { action: "subscribe", endpoint: subscription.endpoint });
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
  return "subscribed";
}

export async function unsubscribePush() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await playerApi("push", { action: "unsubscribe", endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}

/** Sign-out and account deletion: the server already forgot the sign-in, so only the browser is cleared. */
export async function dropBrowserSubscription() {
  try { await (await currentSubscription())?.unsubscribe(); } catch { /* nothing to remove */ }
}
