// El trabajador de la app instalada: deja abrir ASTRA sin internet y con mala señal.
// Lo sirve src/app/sw.js/route.ts poniendo la versión de cada publicación, así cada versión guarda sus propias piezas
// y nunca se mezclan. Los datos del inventario no pasan por aquí: los guarda la app (src/lib/datos.tsx).
const V = "__VERSION__";
const PAGINAS = `astra-paginas-${V}`, PIEZAS = `astra-piezas-${V}`, FOTOS = "astra-fotos";
const SIN_CONEXION = "/sin-conexion";
const PACIENCIA = 4000; // con señal muy mala, pasado este tiempo se abre lo guardado
const MAX_FOTOS = 200;

const esPieza = (u) => u.pathname.startsWith("/_next/static/") || /\.(?:png|webp|svg|ico|woff2?)$/.test(u.pathname) || u.pathname === "/manifest.webmanifest";
const esFoto = (u) => u.pathname.includes("/storage/v1/object/public/fotos/");
const buscar = (cache, clave) => caches.open(cache).then((c) => c.match(clave, { ignoreVary: true }));
const guardar = (cache, clave, r) => caches.open(cache).then((c) => c.put(clave, r)).catch(() => {}); // sin espacio: no pasa nada

async function pieza(url) {
  const h = await buscar(PIEZAS, url); if (h) return h;
  const r = await fetch(url);
  if (r.ok) await guardar(PIEZAS, url, r.clone());
  return r;
}

/** Las direcciones del código, estilos y letras que nombra una página. La carpeta cambia: en Vercel es /_next/static/immutable/… */
const piezasDe = (html) => new Set([...html.matchAll(/(?:\/_next\/)?static\/[\w\-./~%]+?\.(?:js|css|woff2?)(?:\?[^"'\\\s)<>]*)?(?=["'\\\s)<>]|$)/g)].map((m) => new URL(m[0].replace(/^(?:\/_next\/)?/, "/_next/"), location.origin).href));

/** Guarda una pantalla con todo lo que necesita para abrir sola: código, estilos y letras. */
async function guardarPagina(ruta) {
  if (await buscar(PAGINAS, ruta)) return;
  const r = await fetch(ruta, { credentials: "same-origin", headers: { accept: "text/html" } });
  if (!r.ok || r.redirected || !(r.headers.get("content-type") || "").includes("text/html")) return; // sin sesión manda a entrar: no se guarda
  const html = await r.clone().text();
  const piezas = piezasDe(html);
  if (!piezas.size) throw new Error(`${ruta}: no encontré sus piezas`); // guardada sin ellas abriría rota
  await Promise.all([...piezas].map(async (url) => {
    const p = await pieza(url);
    if (!p.ok) throw new Error(`${url}: ${p.status}`);
    if (!url.split("?")[0].endsWith(".css")) return;
    const css = await p.clone().text();
    await Promise.all([...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map((m) => pieza(new URL(m[1], url).href)));
  }));
  await guardar(PAGINAS, ruta, r);
}

self.addEventListener("install", (e) => {
  // No se activa sola: si reemplazara a la anterior a media tarea, la pantalla abierta se quedaría sin sus piezas.
  e.waitUntil(Promise.all([guardarPagina(SIN_CONEXION), pieza("/logo-astra.webp"), pieza("/icono-192.png")]));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("astra") && ![PAGINAS, PIEZAS, FOTOS].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("message", (e) => {
  if (e.data?.tipo === "actualizar") self.skipWaiting();
  if (e.data?.tipo === "preparar") e.waitUntil((async () => { for (const ruta of e.data.rutas) await guardarPagina(ruta).catch(() => {}); })()); // de a una, para no tapar la señal
});

self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (esFoto(u)) return e.respondWith(foto(r.url));
  if (u.origin !== location.origin || u.pathname.startsWith("/auth/")) return;
  if (r.mode === "navigate") return e.respondWith(pagina(e, u));
  if (esPieza(u)) return e.respondWith(pieza(r.url));
  // El logo se pide achicado al servidor; sin internet sirve el original, que está guardado.
  const original = u.pathname === "/_next/image" && u.searchParams.get("url");
  if (original && original.startsWith("/")) return e.respondWith(fetch(r).catch(() => pieza(new URL(original, location.origin).href)));
});

async function pagina(e, u) {
  const guardada = await buscar(PAGINAS, u.pathname);
  const red = fetch(e.request).then((r) => {
    if (r.status >= 500 && guardada) throw new Error("el servidor falló");
    // la copia se saca antes de entregar la respuesta: después ya no se puede leer
    if (r.ok && r.type === "basic" && !u.search && !u.pathname.startsWith("/q/") && (r.headers.get("content-type") || "").includes("text/html")) e.waitUntil(guardar(PAGINAS, u.pathname, r.clone()));
    return r;
  });
  try {
    return await (guardada ? Promise.race([red, new Promise((_, no) => setTimeout(() => no(new Error("muy lento")), PACIENCIA))]) : red);
  } catch {
    red.catch(() => {});
    if (guardada) return guardada;
    // Se va a la dirección propia del aviso: mostrado en otra, la página se da cuenta de que no es la suya y falla.
    return u.pathname !== SIN_CONEXION && (await buscar(PAGINAS, SIN_CONEXION)) ? Response.redirect(`${location.origin}${SIN_CONEXION}?de=${encodeURIComponent(u.pathname + u.search)}`, 302) : Response.error();
  }
}

/** Las fotos de productos no cambian nunca (cada una tiene su nombre): se guardan las últimas. */
async function foto(url) {
  const c = await caches.open(FOTOS), h = await c.match(url); if (h) return h;
  const r = await fetch(url, { mode: "cors", credentials: "omit" });
  if (r.ok) {
    await c.put(url, r.clone()).catch(() => {});
    const ks = await c.keys(); if (ks.length > MAX_FOTOS) await Promise.all(ks.slice(0, ks.length - MAX_FOTOS).map((k) => c.delete(k)));
  }
  return r;
}

// Llega un aviso, aunque la app esté cerrada. Siempre se muestra: si no, iPhone y Chrome quitan el permiso.
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data?.json() ?? {}; } catch { /* sin datos */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.titulo || "ASTRA", {
      body: d.texto || "Hay algo nuevo en el inventario.", icon: "/icono-192.png", badge: "/icono-aviso.png", lang: "es",
      tag: d.etiqueta || "astra", renotify: true, vibrate: [120, 60, 120], data: { url: d.url || "/inicio" },
    }),
    self.navigator.setAppBadge?.().catch(() => {}),
  ]));
});

// Tocar una notificación lleva a lo que avisa.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/inicio", location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => { const c = cs[0]; return c ? c.focus().then((w) => (w || c).navigate(url)) : self.clients.openWindow(url); }).catch(() => self.clients.openWindow(url)));
});
