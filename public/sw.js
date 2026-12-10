/* TERRALOG service worker — hand-written, no dependencies.
 * - Same-origin GET only. Map tiles/styles from third parties are NEVER cached (provider licence).
 * - Immutable build assets and bundled reference data: cache-first (stale-while-revalidate for /data and /vendor).
 * - Navigations: network-first, falling back to the cached app shell so the app opens offline.
 * User data lives in IndexedDB and is unaffected by this cache.
 */
const VERSION = "v2";
const MAX_ASSETS = 150; // hashed build chunks pile up across deploys; keep only the most recent entries
const SHELL = `terralog-shell-${VERSION}`;
const ASSETS = `terralog-assets-${VERSION}`;

async function remember(cacheName, req, res, max) {
  const c = await caches.open(cacheName);
  await c.put(req, res);
  const keys = await c.keys(); // insertion order: oldest first
  if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => c.delete(k)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(["/", "/manifest.webmanifest", "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("terralog-") && k !== SHELL && k !== ASSETS).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch third-party (tiles, APIs)

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then((res) => { const copy = res.clone(); caches.open(SHELL).then((c) => c.put("/", copy)); return res; })
        .catch(() => caches.match("/").then((r) => r || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } }))),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) { // content-hashed → immutable
    event.respondWith(caches.open(ASSETS).then(async (c) => (await c.match(req)) || fetch(req).then((res) => { if (res.ok) event.waitUntil(remember(ASSETS, req, res.clone(), MAX_ASSETS)); return res; })));
    return;
  }

  if (url.pathname.startsWith("/data/") || url.pathname.startsWith("/vendor/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(caches.open(ASSETS).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((res) => { if (res.ok) event.waitUntil(remember(ASSETS, req, res.clone(), MAX_ASSETS)); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
