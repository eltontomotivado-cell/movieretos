// movieRetos · modo sin conexión.
// Sirve la web desde la memoria del móvil y la actualiza por detrás.
// Al cambiar archivos importantes, sube el número de versión.
const CACHE = "movieretos-v60";
const CORE = [
  "/",
  "/app.js",
  "/peliculas.js",
  "/fichas.json",
  "/reto.json",
  "/style.css",
  "/fonts/fonts.css",
  "/manifest.webmanifest",
  "/icons/icon-192.png"
];

self.addEventListener("install", event => {
  // «reload»: la versión nueva se baja de la red, nunca de la caché del navegador
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  // Al abrir la web (con ?reto, ?sala… o sin nada) se sirve la portada guardada; el resto de páginas, cada una la suya
  const key = req.mode === "navigate" && url.pathname === "/" ? "/" : req;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(req).then(res => {
      if (res.ok && !res.redirected) cache.put(key, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { event.waitUntil(fresh); return cached; }
    const res = await fresh;
    return res || Response.error();
  }));
});
