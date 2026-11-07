// movieRetos · modo sin conexión.
// La portada y el código (HTML, JS, CSS, JSON) se piden primero a la red, con 3 s de margen: así una versión nueva se ve a la primera.
// Sin conexión (o si la red tarda), sale lo guardado. Imágenes y fuentes: lo guardado al momento y se actualiza por detrás.
// Al cambiar archivos importantes, sube el número de versión.
const CACHE = "movieretos-v62";
const FRESH = /\.(js|css|json|webmanifest)$/;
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
  const nav = req.mode === "navigate";
  const key = nav && url.pathname === "/" ? "/" : req;
  if (nav || FRESH.test(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const net = fetch(req).then(res => {
        if (res.ok && !res.redirected) cache.put(key, res.clone());
        return res;
      });
      try {
        return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error("lenta")), 3000))]);
      } catch (e) {
        const hit = await cache.match(key, { ignoreSearch: true });
        if (hit) { event.waitUntil(net.catch(() => null)); return hit; }
        return net.catch(() => Response.error());
      }
    }));
    return;
  }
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
