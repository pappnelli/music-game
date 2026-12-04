// Offline play and notifications. The network always comes first, so an online visitor is never
// served stale; the stored copy only answers when the network does not. Only the two games that
// need no server (and their built-in clips) are stored, never anything from /api.
// Pushes carry no data; the text is asked from the app when one arrives.
const offlineCache = "music-game-offline-v1";
const offlinePages = ["/solo", "/demo"];
const offlineClips = ["elise", "entertainer", "joy", "lullaby", "mozart"].map(name => `/warmup/${name}.wav`);
/** A page of a stored game that has not arrived by then is taken from the cache. */
const slowNetworkMs = 6000;

/** Stores the pages with every file they name, and drops what an earlier version needed. */
async function storeOfflineGame() {
  const cache = await caches.open(offlineCache);
  const wanted = new Set();
  async function store(path) {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(path);
    await cache.put(path, response.clone());
    wanted.add(new URL(path, self.location.origin).href);
    return response;
  }
  async function storeWithFiles(path) {
    const text = await (await store(path)).text();
    // The extension is required: the page data can cut a file name in two, and such a half does not exist.
    const files = [...new Set(text.match(/\/_next\/static\/[^"'\\\s)<>]+?\.(?:js|css|woff2)/g) ?? [])];
    await Promise.all(files.map(file => file.endsWith(".css") ? storeWithFiles(file) : store(file)));
  }
  await Promise.all([...offlinePages.map(storeWithFiles), ...offlineClips.map(store)]);
  // Reached only when everything arrived, so a broken connection never empties the cache.
  await Promise.all((await cache.keys()).filter(request => !wanted.has(request.url)).map(request => cache.delete(request)));
}

let stored;
/** Once per worker lifetime; a failed try is repeated on the next page. */
const keepOfflineGame = () => stored ??= storeOfflineGame().catch(() => { stored = undefined; });

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(keepOfflineGame());
});
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

async function page(request) {
  const path = new URL(request.url).pathname;
  const copy = await caches.match(path, { cacheName: offlineCache, ignoreVary: true });
  const network = fetch(request);
  try {
    if (!copy) return await network;
    return await Promise.race([network, new Promise((_, reject) => setTimeout(reject, slowNetworkMs))]);
  } catch (error) {
    if (copy) return copy;
    // Any other page cannot work without the server: offer the game that can.
    if (await caches.match(offlinePages[0], { cacheName: offlineCache, ignoreVary: true })) return Response.redirect(offlinePages[0]);
    throw error;
  }
}

/** Audio elements ask for byte ranges, which a stored whole file has to be cut into. */
async function clip(request) {
  const stored = await caches.match(request.url, { cacheName: offlineCache, ignoreVary: true });
  if (!stored) return fetch(request);
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (!range) return stored;
  const data = await stored.arrayBuffer();
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : data.byteLength - 1, data.byteLength - 1);
  return new Response(data.slice(start, end + 1), { status: 206, headers: {
    "Content-Type": stored.headers.get("Content-Type") ?? "audio/wav",
    "Content-Range": `bytes ${start}-${end}/${data.byteLength}`,
    "Content-Length": String(end - start + 1),
  } });
}

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(page(request));
    event.waitUntil(keepOfflineGame());
  } else if (offlineClips.includes(url.pathname)) {
    event.respondWith(clip(request));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(fetch(request).catch(async error => {
      const copy = await caches.match(request, { cacheName: offlineCache, ignoreVary: true });
      if (copy) return copy;
      throw error;
    }));
  }
});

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
