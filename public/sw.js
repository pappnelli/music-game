// Notifications only. There is deliberately no fetch handler and no cache, so the app is never
// served stale. Pushes carry no data; the text is asked from the app when one arrives.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

const fallback = () => self.navigator.language.toLowerCase().startsWith("en")
  ? { title: "Music Game", body: "Something new is waiting for you.", url: "/" }
  : { title: "Music Game", body: "Új dolog vár rád.", url: "/" };

self.addEventListener("push", event => {
  event.waitUntil((async () => {
    let notice = fallback();
    try {
      const response = await fetch("/api/push/latest", { credentials: "same-origin", cache: "no-store" });
      if (response.ok) notice = (await response.json()).notice ?? notice;
    } catch { /* offline: show the generic text */ }
    await self.registration.showNotification(notice.title, {
      body: notice.body, icon: "/icons/icon-192.png", tag: "music-game", renotify: true, data: { url: notice.url },
    });
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  // Only paths of this app are ever opened.
  const target = new URL(event.notification.data?.url ?? "/", self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // Never navigate an open game away; reuse a window only if it already shows the target page.
    const open = windows.find(client => client.url === url);
    return open ? open.focus() : self.clients.openWindow(url);
  })());
});
