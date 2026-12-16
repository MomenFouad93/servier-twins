/* Servier digital twins service worker. index.html, js, css, json: network first (always fresh when online), cache only offline. Images: cache first. */
const VERSION = '2026.12.16-1';
const CACHE = 'servier-twins-' + VERSION;
const CORE = ['./', 'index.html', 'manifest.json', 'version.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (r.ok) return c.put(key(new URL(u, self.registration.scope)), r); }).catch(() => {})))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.indexOf('servier-twins-') === 0).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
function key(url) { let p = url.pathname; if (p.endsWith('/')) p += 'index.html'; return url.origin + p; }
async function networkFirst(req, url) {
  const c = await caches.open(CACHE); const k = key(url);
  const net = fetch(url.href, { cache: url.pathname.endsWith('version.json') ? 'no-store' : 'no-cache', credentials: 'same-origin' })
    .then((r) => { if (r && r.ok && r.type === 'basic') c.put(k, r.clone()); return r; });
  const cached = await c.match(k);
  if (!cached) { try { return await net; } catch (err) { const any = await caches.match(k); if (any) return any; throw err; } }
  // a cached copy exists: use the network unless it fails or takes too long (bad venue wifi)
  const slow = new Promise((res) => setTimeout(() => res(null), 7000));
  try { const r = await Promise.race([net, slow]); if (r && r.ok) return r; } catch (e) { }
  net.catch(() => {});
  return cached;
}
async function cacheFirst(req, url) {
  const c = await caches.open(CACHE); const k = key(url); const hit = await c.match(k);
  if (hit) return hit;
  const r = await fetch(req); if (r && r.ok && r.type === 'basic') c.put(k, r.clone()); return r;
}
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== self.location.origin) return;
  const doc = req.mode === 'navigate' || url.pathname.endsWith('/') || /\.(html?|js|css|json|webmanifest)$/i.test(url.pathname);
  e.respondWith(doc ? networkFirst(req, url) : cacheFirst(req, url));
});
