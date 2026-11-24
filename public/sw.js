// movieRetos · modo sin conexión.
// La portada y el código (HTML, JS, CSS, JSON) se piden primero a la red, con 3 s de margen: así una versión nueva se ve a la primera.
// Sin conexión (o si la red tarda), sale lo guardado, y entonces todo lo de esa página sale de lo guardado (una sola versión).
// Imágenes y fuentes: lo guardado al momento y se actualiza por detrás (los retratos, por versión: ?v=…).
// Al cambiar archivos importantes, sube el número de versión.
const CACHE = "movieretos-v126";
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
  "/cinta-vhs.css",
  "/historias.js",
  "/arranque.js",
  // «Ver qué pasa en este móvil» tiene que abrir también durante un bloqueo
  "/reparar",
  "/reparar.js"
];
// Los archivos principales se quedan con la copia de cuando se instaló esta versión: así lo guardado es siempre una
// versión entera y coherente (portada, código y diseño de la misma publicación). El resto se guarda según llega.
const CORE_SET = new Set(CORE);
// De qué se abrió cada página (portada de la red o guardada). Se apunta también fuera de la memoria, porque el navegador
// para el service worker cuando no hace nada y al volver lo habría olvidado.
const MARKS = "movieretos-paginas";

self.addEventListener("install", event => {
  // «no-cache»: se pregunta siempre al servidor si hay versión nueva, pero si el móvil ya tiene ese mismo archivo
  // (lo acaba de bajar la página) la respuesta es un «no ha cambiado» sin datos: no se baja dos veces
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE.map(u => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting()));
});

// Al estrenar versión, lo que no es de CORE (fuentes, retratos, fichas, Personajes…) pasa a la copia nueva antes de
// borrar la antigua: si no, cada publicación dejaba la copia sin letras ni Personajes hasta volver a bajarlos con conexión.
// Con conexión se renueva solo (el código y los datos van primero a la red y las imágenes se actualizan por detrás).
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter(k => k.startsWith("movieretos-v") && k !== CACHE);
    try {
      const cache = await caches.open(CACHE);
      for (const name of old) {
        const prev = await caches.open(name);
        for (const req of await prev.keys()) {
          if (CORE_SET.has(new URL(req.url).pathname) || await cache.match(req)) continue;
          const res = await prev.match(req);
          if (res) await cache.put(req, res);
        }
      }
    } catch (e) {}
    await Promise.all(keys.filter(k => k !== CACHE && k !== MARKS).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

const marks = new Map();
function mark(id, how) {
  if (!id) return Promise.resolve();
  marks.set(id, how);
  if (marks.size > 50) marks.delete(marks.keys().next().value);
  return caches.open(MARKS).then(async c => {
    await c.put("/__pagina/" + id, new Response(how));
    const all = await c.keys();
    if (all.length > 50) await Promise.all(all.slice(0, all.length - 50).map(k => c.delete(k)));
  }).catch(() => {});
}
async function markOf(id) {
  if (!id) return "";
  if (marks.has(id)) return marks.get(id);
  try {
    const hit = await (await caches.open(MARKS)).match("/__pagina/" + id);
    const how = hit ? await hit.text() : "";
    if (how) marks.set(id, how);
    return how;
  } catch (e) { return ""; }
}
const wait = (ms, why) => new Promise((_, no) => setTimeout(() => no(new Error(why)), ms));

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  // Vídeos (retratos animados): el navegador los pide a trozos (Range) y la caché no guarda trozos. Van directos a la red y
  // no entran en la copia sin conexión: sin red, la carta enseña su retrato de siempre.
  if (req.headers.has("range") || /\.(mp4|webm)$/.test(url.pathname)) return;
  // Al abrir la web (con ?reto, ?sala… o sin nada) se sirve la portada guardada; el resto de páginas, cada una la suya
  const nav = req.mode === "navigate";
  const key = nav && url.pathname === "/" ? "/" : req;
  if (nav || FRESH.test(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      // Si la página se abrió con la portada guardada, su código y su diseño salen también de lo guardado: así no se mezcla
      // una portada antigua con un app.js nuevo (eso rompía la web justo después de publicar)
      const how = nav ? "" : await markOf(event.clientId);
      if (how === "guardada") {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
      }
      // Si la portada llegó de la red, su código también tiene que llegar de la red aunque tarde (hasta 15 s): con los
      // 3 s de siempre, un app.js lento salía de la copia antigua junto a la portada nueva
      const limit = how === "red" ? 15000 : 3000;
      // Si el servidor responde con un error (5xx, o 429 si se agota el cupo gratuito), se usa lo guardado. Lo que el
      // servidor marca «no-store» (la página /uso) no se guarda.
      let got = null;
      const net = fetch(req).then(res => {
        got = res;
        if (res.ok && !res.redirected && !CORE_SET.has(url.pathname) && !/no-store/i.test(res.headers.get("cache-control") || "")) cache.put(key, res.clone());
        if (res.status >= 500 || res.status === 429) throw new Error("servidor");
        return res;
      });
      try {
        const res = await Promise.race([net, wait(limit, "lenta")]);
        if (nav) event.waitUntil(mark(event.resultingClientId, "red"));
        return res;
      } catch (e) {
        const hit = await cache.match(key, { ignoreSearch: true });
        if (hit) {
          if (nav) event.waitUntil(mark(event.resultingClientId, "guardada"));
          event.waitUntil(net.catch(() => null)); return hit;
        }
        if (got) return got;
        return net.catch(() => got || Response.error());
      }
    }));
    return;
  }
  // Los retratos llevan su versión (?v=…, cambia si cambia el dibujo): se busca esa versión exacta, para que un retrato
  // sustituido o retirado no siga saliendo de lo guardado, y al guardar la nueva se borran las anteriores
  const versioned = url.pathname.startsWith("/pj/") && url.searchParams.has("v");
  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(key, { ignoreSearch: !versioned });
    const fresh = fetch(req).then(res => {
      if (res.ok && !res.redirected) {
        cache.put(key, res.clone()).then(async () => {
          if (!versioned) return;
          for (const old of await cache.keys(url.pathname, { ignoreSearch: true })) if (new URL(old.url).search !== url.search) await cache.delete(old);
        }).catch(() => {});
      }
      return res;
    }).catch(() => null);
    if (cached) { event.waitUntil(fresh); return cached; }
    const res = await fresh;
    return res || Response.error();
  }));
});
