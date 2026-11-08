// movieRetos · modo sin conexión.
// La portada y el código (HTML, JS, CSS, JSON) se piden primero a la red, con 3 s de margen: así una versión nueva se ve a la primera.
// Sin conexión (o si la red tarda), sale lo guardado. Imágenes y fuentes: lo guardado al momento y se actualiza por detrás.
// Al cambiar archivos importantes, sube el número de versión.
const CACHE = "movieretos-v79";
const FRESH = /\.(js|css|json|webmanifest)$/;
const CORE = [
  "/",
  "/app.js",
  "/peliculas.js",
  "/reto.json",
  "/style.css",
  "/fonts/fonts.css",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/logo/logo.svg",
  "/paletas.js",
  "/cinta-vhs.js",
  "/cinta-vhs.css"
];

self.addEventListener("install", event => {
  // «no-cache»: se pregunta siempre al servidor si hay versión nueva, pero si el móvil ya tiene ese mismo archivo
  // (lo acaba de bajar la página) la respuesta es un «no ha cambiado» sin datos: no se baja dos veces
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE.map(u => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting()));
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
      // Si el servidor responde con un error (5xx, por ejemplo si se agota el cupo gratuito), se usa lo guardado
      let got = null;
      const net = fetch(req).then(res => {
        got = res;
        if (res.ok && !res.redirected) cache.put(key, res.clone());
        if (res.status >= 500) throw new Error("servidor");
        return res;
      });
      try {
        return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error("lenta")), 3000))]);
      } catch (e) {
        const hit = await cache.match(key, { ignoreSearch: true });
        if (hit) { event.waitUntil(net.catch(() => null)); return hit; }
        if (got) return got;
        return net.catch(() => got || Response.error());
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
