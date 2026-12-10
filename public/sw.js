/* TERRALOG's local-first app shell. Only same-origin app assets are written to Cache Storage.
 * The user's places, visits and photos live independently in IndexedDB.
 */
const VERSION = "v5";
const SHELL = `terralog-shell-${VERSION}`;
const ASSETS = `terralog-assets-${VERSION}`;
const PREPARED = "/__terralog_offline_prepared__";
const MAX_ASSETS = 150;
const CORE = [
  "/manifest.webmanifest", "/icons/terralog.svg", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png", "/icons/maskable-512.png",
  "/data/countries.geojson", "/data/cities.json", "/vendor/maplibre/maplibre-gl-worker.mjs",
];

function staticPath(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) return url.pathname + url.search;
  } catch { /* Skip invalid resource URLs. */ }
  return null;
}

function buildPaths(paths) {
  return [...new Set(paths.map(staticPath).filter(Boolean))];
}

async function shellPaths(response) {
  const html = await response.text();
  return buildPaths([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map(([, path]) => path));
}

async function ensureFiles(cache, paths) {
  const missing = (await Promise.all(paths.map(async (path) => await cache.match(path) ? null : path))).filter(Boolean);
  if (missing.length) await cache.addAll(missing);
}

async function storeShell(response) {
  const paths = await shellPaths(response.clone());
  if (!paths.length) throw new Error("Offline shell has no build files");
  await ensureFiles(await caches.open(ASSETS), paths);
  await (await caches.open(SHELL)).put("/", response);
}

async function readyForOffline(requested, prepare) {
  if (!Array.isArray(requested) || requested.length > MAX_ASSETS) return false;
  const files = buildPaths(requested);
  const shell = await caches.open(SHELL);
  const root = await shell.match("/");
  if (!root) return false;
  const bootstrap = await shellPaths(root);
  // A tab still running an old deployment must not mark a newer shell as fully prepared.
  if (!bootstrap.length || !bootstrap.every((path) => files.includes(path))) return false;
  const cache = await caches.open(ASSETS);
  if (prepare) {
    await ensureFiles(cache, [...CORE, ...files]);
    await shell.put(PREPARED, new Response(JSON.stringify(files)));
    return true;
  }
  const marker = await shell.match(PREPARED);
  if (!marker) return false;
  const prepared = await marker.json();
  if (!bootstrap.every((path) => prepared.includes(path))) return false;
  return (await Promise.all([...CORE, ...prepared].map((path) => cache.match(path)))).every(Boolean);
}

async function cacheAsset(req, res) {
  const cache = await caches.open(ASSETS);
  await cache.put(req, res);
  const keys = await cache.keys();
  if (keys.length > MAX_ASSETS) await Promise.all(keys.slice(0, keys.length - MAX_ASSETS).map((key) => cache.delete(key)));
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const response = await fetch("/", { cache: "no-cache" });
    if (!response.ok) throw new Error("Offline shell could not be downloaded");
    await storeShell(response);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => /^terralog-(shell|assets)-/.test(key) && key !== SHELL && key !== ASSETS).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  const type = event.data?.type;
  const port = event.ports[0];
  if (!port || (type !== "terralog-offline-prepare" && type !== "terralog-offline-check")) return;
  event.waitUntil(readyForOffline(event.data.assets, type === "terralog-offline-prepare")
    .then((ready) => port.postMessage({ ready }), () => port.postMessage({ ready: false })));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  if (req.mode === "navigate" && url.pathname === "/") {
    const network = fetch(req, { cache: "no-cache" });
    event.waitUntil(network.then((res) => res.ok ? storeShell(res.clone()) : undefined).catch(() => {}));
    event.respondWith(network.catch(async () => (await (await caches.open(SHELL)).match("/")) ?? new Response("Offline", { status: 503 })));
    return;
  }

  const immutable = staticPath(req.url);
  if (!immutable && !CORE.includes(url.pathname)) return;
  const hit = caches.open(ASSETS).then((cache) => cache.match(req));
  const network = hit.then((cached) => immutable && cached ? cached : fetch(req));
  event.waitUntil(Promise.all([hit, network]).then(([cached, res]) => {
    if (res.ok && (!immutable || !cached)) return cacheAsset(req, res.clone());
  }).catch(() => {}));
  event.respondWith(hit.then((cached) => cached ?? network.catch(() => new Response(null, { status: 503 }))));
});
