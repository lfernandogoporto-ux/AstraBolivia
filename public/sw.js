// Deja abrir la app sin internet: guarda lo que ya se vio. Los datos del inventario los guarda la propia app.
const V = "astra-v2";
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/auth") || u.pathname.startsWith("/api")) return;
  const estatico = u.pathname.startsWith("/_next/static") || /\.(?:png|webp|svg|ico|woff2?)$/.test(u.pathname);
  if (estatico) {
    e.respondWith(caches.open(V).then(async (c) => { const h = await c.match(r); if (h) return h; const n = await fetch(r); if (n.ok) c.put(r, n.clone()); return n; }));
  } else if (r.mode === "navigate") {
    e.respondWith(fetch(r).then((n) => { if (n.ok) caches.open(V).then((c) => c.put(r, n.clone())); return n; }).catch(() => caches.match(r).then((h) => h || caches.match("/inicio"))));
  }
});
