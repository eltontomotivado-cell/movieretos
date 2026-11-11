// movieRetos — servidor del ranking global.
// Los archivos de /public los sirve Cloudflare directamente (gratis, sin pasar por aquí).
// Este Worker solo atiende /api/*. Todo el ranking vive en un único Durable Object
// con base de datos SQLite, que procesa las peticiones de una en una: así los
// contadores nunca se pisan aunque jueguen muchas personas a la vez.

import { DurableObject } from "cloudflare:workers";
import { rankingPage } from "./ranking.js";
import { usoLimpia, usoSuma, usoPage } from "./uso.js";
import { PLATAFORMAS, queverMezcla, queverSiguiente, queverPide } from "./quever.js";

const FILM_RE = /^(az|am|ve|ro|in|nu|gr|es|im)(\d{3})$/; // series de la baraja + Infantil, Estrenos, Grandes, Cine español e Imprescindibles
const SIZES = new Set([8, 16, 32, 64, 128, 256, 512]);
const TORNEO_RE = /^t[a-z0-9]{8,32}$/;
const KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;
const K = 32;               // factor Elo
const BASE = 1500;          // puntuación inicial
const MAX_BODY = 16 * 1024; // un torneo de 512 películas ocupa ~7 KB

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}
const isFilm = id => {
  const m = FILM_RE.exec(id);
  return !!m && +m[2] >= 1 && +m[2] <= 128;
};
// Personajes (beta): p + categoría (s Superhéroes, a Acción, c Crimen, t Terror, h Comedia, i Infantil) + número
const PJ_RE = /^p[sacthi](\d{3})$/;
const isPj = id => { const m = PJ_RE.exec(String(id)); return !!m && +m[1] >= 1; };
const isCard = id => isFilm(id) || isPj(id);
// Matar, besar o casar: nunca personajes infantiles (categoría i). Los menores de otras categorías los filtra la lista del móvil.
const isMbcPj = id => isPj(id) && String(id)[1] !== "i";
const PJ_SIZES = new Set([8, 16, 32, 64, 128, 256]);
const PJ_KINDS = new Set(["g", "p"]); // g: ¿quién te gusta más? · p: ¿quién ganaría una pelea?
const MBC_RID_RE = /^m[a-z0-9]{8,40}$/;
const today = () => new Date().toISOString().slice(0, 10);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const WHO_RE = /^[a-z0-9]{8,24}$/;
// El Reto del día cambia a medianoche de España, igual que en el móvil.
function madridDay(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  } catch {
    return new Date(d.getTime() + 3600e3).toISOString().slice(0, 10);
  }
}

/* ---------- Worker: enruta /api/* al Durable Object ---------- */
// Una sola dirección oficial: el resto de dominios redirige aquí
// (así Google no ve la web repetida y el ranking del móvil queda en un solo sitio).
const CANON = "movieretos.com";
const ALIASES = new Set(["www.movieretos.com", "moviereto.com", "www.moviereto.com"]);
const LOCAL = new Set(["localhost", "127.0.0.1"]);
// Resumen (SHA-256) de la clave con la que Diego abre /uso. La clave no está en el código.
const USO_HASH = "6ef5c9da39638a196cf5f0e5011353627e43e8b80749b2b3a02cbf42a0a21267";

// Cabeceras de seguridad. Las mismas están en public/_headers para los archivos
// que Cloudflare sirve sin pasar por aquí: si cambias una, cambia la otra.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' wss://movieretos.com; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests";
const SECURITY = {
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "x-frame-options": "DENY",
  "content-security-policy": CSP,
};
function secure(res) {
  if (res.status === 101 || res.webSocket) return res; // WebSocket: tal cual
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY)) out.headers.set(k, v);
  return out;
}

export default {
  async fetch(request, env, ctx) {
    return secure(await route(request, env, ctx));
  },
  /* El cron (wrangler.jsonc, cada 20 minutos) refresca una plataforma de «¿Qué vemos esta noche?» (src/quever.js) */
  async scheduled(event, env, ctx) {
    ctx.waitUntil(queverRefresca(env));
  },
};

/* Pide a TMDB lo de la plataforma que lleva más tiempo sin refrescar y lo guarda. Sin el secreto TMDB_TOKEN no hace nada.
   Si TMDB falla, se queda lo que había. */
async function queverRefresca(env) {
  if (!env.TMDB_TOKEN) return "sin clave";
  const stub = env.RANKING.get(env.RANKING.idFromName("global"));
  const sig = await (await stub.fetch("https://do/quever/siguiente")).json();
  if (!sig || !sig.prov) return "al día";
  const films = await queverPide(sig.prov, env.TMDB_TOKEN);
  if (!films) return "TMDB no responde";
  await stub.fetch("https://do/quever/pon", { method: "POST", body: JSON.stringify({ prov: sig.prov, films }) });
  return "refrescada " + sig.prov;
}

async function route(request, env, ctx) {
    const url = new URL(request.url);
    // Siempre por HTTPS (y en local, tal cual)
    if (url.protocol === "http:" && !LOCAL.has(url.hostname)) {
      url.protocol = "https:"; url.port = "";
      if (ALIASES.has(url.hostname)) url.hostname = CANON;
      return Response.redirect(url.toString(), 301);
    }
    if (ALIASES.has(url.hostname) && !url.pathname.startsWith("/api/")) {
      url.hostname = CANON; url.protocol = "https:"; url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    // Vídeos de los retratos animados: los archivos estáticos de Cloudflare no atienden «Range» (piden un trozo y dan el
    // archivo entero) y Safari, en el iPhone, no reproduce un vídeo sin eso. Pasan por aquí para servir los trozos.
    if (url.pathname.startsWith("/pj/v/")) return rangeAsset(request, env, url);
    // La clasificación como página (para buscadores y para compartir): la hace src/ranking.js con los datos del ranking
    if (url.pathname === "/ranking" && (request.method === "GET" || request.method === "HEAD")) {
      return rankingPage(request, env, ctx, url, env.RANKING.get(env.RANKING.idFromName("global")), LOCAL.has(url.hostname));
    }
    // Los recuentos de uso (src/uso.js), solo con la clave de Diego (aquí está su resumen, no la clave). Sin ella, como si
    // la página no existiera.
    if (url.pathname === "/uso" && request.method === "GET") {
      const clave = url.searchParams.get("clave") || "";
      const vale = (LOCAL.has(url.hostname) && clave === "local") || (clave.length >= 16 && clave.length <= 64 && (await sha256(clave)) === USO_HASH);
      if (!vale) return env.ASSETS.fetch(new Request(url.origin + "/pagina-que-no-existe", { method: "GET" }));
      const r = await env.RANKING.get(env.RANKING.idFromName("global")).fetch("https://do/uso");
      const d = await r.json();
      return new Response(usoPage(d.dias || [], d.hoy), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
    }
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    // Otras webs no pueden mandar votos ni abrir salas desde el navegador de sus visitantes: los envíos tienen que venir de
    // esta misma web (cabecera Origin) y en JSON (con JSON el navegador pregunta antes a este servidor, que no le deja)
    const origin = request.headers.get("Origin");
    if ((request.method === "POST" || request.headers.get("Upgrade") === "websocket") && origin && !sameHost(origin, url)) return json({ error: "Origen no permitido" }, 403);
    if (request.method === "POST" && !/^application\/json\b/i.test(request.headers.get("content-type") || "")) return json({ error: "Hace falta JSON" }, 415);
    const stub = env.RANKING.get(env.RANKING.idFromName("global"));

    if (request.method === "GET" && url.pathname === "/api/ranking") {
      // Caché de 15 s en el borde: miles de visitas leen el ranking con una sola consulta.
      const cache = caches.default;
      const key = new Request(url.origin + "/api/ranking", { method: "GET" });
      const hit = await cache.match(key);
      if (hit) return hit;
      const res = await stub.fetch("https://do/ranking");
      const out = new Response(res.body, res);
      out.headers.set("cache-control", "public, max-age=15");
      ctx.waitUntil(cache.put(key, out.clone()));
      return out;
    }
    if (request.method === "GET" && url.pathname === "/api/quever") {
      // Lo que hay hoy en las plataformas (src/quever.js). Caché de 30 min en el borde; sin datos, 503 y la web usa su colección.
      const cache = caches.default;
      const key = new Request(url.origin + "/api/quever", { method: "GET" });
      const hit = LOCAL.has(url.hostname) ? null : await cache.match(key);
      if (hit) return hit;
      const res = await stub.fetch("https://do/quever");
      const out = new Response(res.body, res);
      if (res.ok && !LOCAL.has(url.hostname)) { out.headers.set("cache-control", "public, max-age=1800"); ctx.waitUntil(cache.put(key, out.clone())); }
      else out.headers.set("cache-control", "no-store");
      return out;
    }
    // Solo en local (wrangler dev y las pruebas): meter una plataforma de ejemplo sin pasar por TMDB
    if (LOCAL.has(url.hostname) && request.method === "POST" && url.pathname === "/api/quever/prueba") {
      const body = await readBody(request, 400 * 1024);
      if (body == null) return json({ error: "Demasiado grande" }, 413);
      return stub.fetch("https://do/quever/pon", { method: "POST", body });
    }
    if (request.method === "GET" && url.pathname.startsWith("/api/film/")) {
      const id = url.pathname.slice("/api/film/".length);
      if (!isFilm(id)) return json({ error: "Película desconocida" }, 404);
      // Caché de 60 s en el borde: abrir muchas fichas no gasta lecturas de la base de datos
      const cache = caches.default;
      const key = new Request(url.origin + "/api/film/" + id, { method: "GET" });
      const hit = await cache.match(key);
      if (hit) return hit;
      const res = await stub.fetch("https://do/film?id=" + id);
      const out = new Response(res.body, res);
      if (res.ok) { out.headers.set("cache-control", "public, max-age=60"); ctx.waitUntil(cache.put(key, out.clone())); }
      return out;
    }
    // Salas para votar cada uno con su móvil: /api/sala/ABCD/ws (WebSocket)
    const sala = /^\/api\/sala\/([A-Z]{4})\/ws$/.exec(url.pathname);
    if (sala) {
      if (request.headers.get("Upgrade") !== "websocket") return json({ error: "Hace falta un WebSocket" }, 426);
      const h = new Headers(request.headers);
      h.set("x-ip", (await sha256(ipKey(request.headers.get("cf-connecting-ip")) + "|movieretos")).slice(0, 16));
      return env.SALA.get(env.SALA.idFromName(sala[1])).fetch(new Request(request.url, { headers: h }));
    }
    // Reto del día: GET /api/reto/2026-11-04 (resultados de ese día) y POST /api/reto (tu resultado)
    const retoDay = /^\/api\/reto\/(\d{4}-\d{2}-\d{2})$/.exec(url.pathname);
    if (request.method === "GET" && retoDay) {
      if (!(Math.abs(Date.parse(retoDay[1] + "T12:00:00Z") - Date.now()) < 4 * 864e5)) return json({ error: "Día no válido" }, 404);
      const cache = caches.default;
      const key = new Request(url.origin + url.pathname, { method: "GET" });
      const hit = await cache.match(key);
      if (hit) return hit;
      const res = await stub.fetch("https://do/reto?day=" + retoDay[1]);
      const out = new Response(res.body, res);
      if (res.ok) { out.headers.set("cache-control", "public, max-age=20"); ctx.waitUntil(cache.put(key, out.clone())); }
      return out;
    }
    if (request.method === "POST" && url.pathname === "/api/uso") {
      const body = await readBody(request, 2048);
      if (body === null) return json({ error: "Demasiado grande" }, 413);
      const ipHash = await sha256(ipKey(request.headers.get("cf-connecting-ip")) + "|movieretos");
      return stub.fetch("https://do/uso", { method: "POST", body, headers: { "x-ip": ipHash.slice(0, 16) } });
    }
    if (request.method === "POST" && url.pathname === "/api/reto") {
      const body = await readBody(request, 1024);
      if (body === null) return json({ error: "Demasiado grande" }, 413);
      let day = "";
      try { day = String(JSON.parse(body).day || ""); } catch {}
      const ip = ipKey(request.headers.get("cf-connecting-ip"));
      const ipHash = await sha256(ip + "|movieretos");
      const res = await stub.fetch("https://do/reto", { method: "POST", body, headers: { "x-ip": ipHash.slice(0, 16) } });
      if (res.ok && DAY_RE.test(day)) ctx.waitUntil(caches.default.delete(new Request(url.origin + "/api/reto/" + day, { method: "GET" })));
      return res;
    }
    // Personajes (beta): clasificaciones de las dos batallas y de Matar, besar o casar
    if (request.method === "GET" && url.pathname === "/api/pj") {
      const cache = caches.default;
      const key = new Request(url.origin + "/api/pj", { method: "GET" });
      const hit = await cache.match(key);
      if (hit) return hit;
      const res = await stub.fetch("https://do/pj");
      const out = new Response(res.body, res);
      out.headers.set("cache-control", "public, max-age=15");
      ctx.waitUntil(cache.put(key, out.clone()));
      return out;
    }
    if (request.method === "POST" && (url.pathname === "/api/pj/torneo" || url.pathname === "/api/pj/mbc")) {
      const body = await readBody(request, MAX_BODY);
      if (body === null) return json({ error: "Demasiado grande" }, 413);
      const ip = ipKey(request.headers.get("cf-connecting-ip"));
      const ipHash = await sha256(ip + "|movieretos");
      const res = await stub.fetch("https://do" + url.pathname.slice(4), { method: "POST", body, headers: { "x-ip": ipHash.slice(0, 16) } });
      if (res.ok) ctx.waitUntil(caches.default.delete(new Request(url.origin + "/api/pj", { method: "GET" })));
      return res;
    }
    if (request.method === "POST" && url.pathname === "/api/torneo") {
      const body = await readBody(request, MAX_BODY);
      if (body === null) return json({ error: "Demasiado grande" }, 413);
      // Para limitar abusos se usa un resumen de la IP; la IP en sí no se guarda.
      const ip = ipKey(request.headers.get("cf-connecting-ip"));
      const ipHash = await sha256(ip + "|movieretos");
      const res = await stub.fetch("https://do/torneo", { method: "POST", body, headers: { "x-ip": ipHash.slice(0, 16) } });
      // Un voto nuevo: se borra la copia del ranking en caché para que se vea al momento.
      if (res.ok) ctx.waitUntil(caches.default.delete(new Request(url.origin + "/api/ranking", { method: "GET" })));
      return res;
    }
    return json({ error: "No encontrado" }, 404);
}

// Un archivo estático servido por trozos (Range: bytes=a-b, a-, -n): 206 con su Content-Range, o el archivo entero
// si no se pide un trozo. Los vídeos pesan unos cientos de KB, así que se leen enteros y se cortan aquí.
async function rangeAsset(request, env, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
  const res = await env.ASSETS.fetch(new Request(url.origin + url.pathname, { method: "GET" }));
  const range = request.headers.get("Range");
  const h = new Headers(res.headers);
  h.set("Accept-Ranges", "bytes");
  if (!res.ok || !range) return new Response(request.method === "HEAD" ? null : res.body, { status: res.status, headers: h });
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start = -1, end = -1;
  if (m && m[1] !== "") { start = +m[1]; end = m[2] === "" ? size - 1 : Math.min(+m[2], size - 1); }
  else if (m && m[2] !== "") { start = Math.max(0, size - +m[2]); end = size - 1; }
  if (start < 0 || start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  h.set("Content-Range", `bytes ${start}-${end}/${size}`);
  h.set("Content-Length", String(end - start + 1));
  return new Response(request.method === "HEAD" ? null : buf.slice(start, end + 1), { status: 206, headers: h });
}

function sameHost(origin, url) {
  try { return new URL(origin).host === url.host; } catch { return false; }
}

// Para los límites por conexión: en IPv6 cada casa tiene un bloque /64 entero, así que se cuenta el bloque y no la dirección
function ipKey(ip) {
  ip = String(ip || "0");
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("::");
  const h = head ? head.split(":") : [], t = tail ? tail.split(":") : [];
  const full = tail === undefined ? h : h.concat(Array(Math.max(0, 8 - h.length - t.length)).fill("0"), t);
  return full.slice(0, 4).map(x => x.toLowerCase()).join(":") + "::/64";
}
// Lee el cuerpo de una petición sin pasar de «max» bytes (aunque no diga su tamaño): si se pasa, null
async function readBody(request, max) {
  const len = +(request.headers.get("content-length") || 0);
  if (len > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader(), chunks = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { try { await reader.cancel(); } catch (e) {} return null; }
    chunks.push(value);
  }
  const buf = new Uint8Array(n); let o = 0;
  for (const c of chunks) { buf.set(c, o); o += c.byteLength; }
  return new TextDecoder().decode(buf);
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/* ---------- Validación: el torneo tiene que ser un cuadro de eliminatorias real ---------- */
function checkBracket(size, duels, valid = isFilm, sizes = SIZES) {
  if (!sizes.has(size)) return "Tamaño no válido";
  if (!Array.isArray(duels) || duels.length > size - 1) return "Demasiados duelos";
  const parsed = [];
  for (const d of duels) {
    if (typeof d !== "string") return "Duelo no válido";
    const p = d.split(">");
    if (p.length !== 2 || !valid(p[0]) || !valid(p[1]) || p[0] === p[1]) return "Duelo no válido";
    parsed.push(p);
  }
  // Ronda a ronda: cada película juega una sola vez por ronda, y en las rondas
  // siguientes solo juegan las que ganaron en la anterior.
  let i = 0, roundSize = size, alive = null;
  while (i < parsed.length) {
    const nDuels = roundSize / 2;
    const seen = new Set(), winners = new Set();
    for (let j = 0; j < nDuels && i < parsed.length; j++, i++) {
      const [w, l] = parsed[i];
      if (seen.has(w) || seen.has(l)) return "Una película no puede jugar dos veces en la misma ronda";
      if (alive && (!alive.has(w) || !alive.has(l))) return "Juega una película ya eliminada";
      seen.add(w); seen.add(l); winners.add(w);
    }
    alive = winners;
    roundSize = nDuels;
  }
  return null;
}

/* ---------- Durable Object: el ranking ---------- */
export class RankingStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.hits = new Map(); // límite de peticiones por IP (en memoria)
    ctx.blockConcurrencyWhile(async () => this.init());
  }

  init() {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS torneos (id TEXT PRIMARY KEY, keyhash TEXT NOT NULL, at INTEGER, upd INTEGER,
        deck TEXT, size INTEGER, n INTEGER DEFAULT 0, champ TEXT, runner TEXT, done INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS torneos_done ON torneos(done, upd);
      CREATE TABLE IF NOT EXISTS duelos (torneo TEXT NOT NULL, idx INTEGER NOT NULL, w TEXT NOT NULL, l TEXT NOT NULL,
        k REAL NOT NULL, PRIMARY KEY (torneo, idx));
      CREATE TABLE IF NOT EXISTS stats (id TEXT PRIMARY KEY, elo REAL, w INTEGER, l INTEGER, titles INTEGER, finals INTEGER);
      CREATE TABLE IF NOT EXISTS pairs (w TEXT NOT NULL, l TEXT NOT NULL, c INTEGER NOT NULL, PRIMARY KEY (w, l));
      CREATE INDEX IF NOT EXISTS pairs_l ON pairs(l, c);
      CREATE INDEX IF NOT EXISTS pairs_w ON pairs(w, c);
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS reto (day TEXT NOT NULL, kind TEXT NOT NULL, val INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, val));
      CREATE TABLE IF NOT EXISTS reto_who (day TEXT NOT NULL, kind TEXT NOT NULL, who TEXT NOT NULL, val INTEGER NOT NULL, PRIMARY KEY (day, kind, who));
      CREATE TABLE IF NOT EXISTS pj_torneos (id TEXT PRIMARY KEY, kind TEXT NOT NULL, keyhash TEXT NOT NULL, at INTEGER, upd INTEGER,
        size INTEGER, n INTEGER DEFAULT 0, champ TEXT, done INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS pj_duelos (torneo TEXT NOT NULL, idx INTEGER NOT NULL, w TEXT NOT NULL, l TEXT NOT NULL, k REAL NOT NULL, PRIMARY KEY (torneo, idx));
      CREATE TABLE IF NOT EXISTS pj_stats (kind TEXT NOT NULL, id TEXT NOT NULL, elo REAL, w INTEGER, l INTEGER, titles INTEGER, PRIMARY KEY (kind, id));
      CREATE TABLE IF NOT EXISTS pj_mbc (id TEXT PRIMARY KEY, k INTEGER NOT NULL, b INTEGER NOT NULL, c INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS pj_mbc_rid (rid TEXT PRIMARY KEY, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS uso (day TEXT PRIMARY KEY, datos TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS quever (prov INTEGER PRIMARY KEY, at INTEGER NOT NULL, datos TEXT NOT NULL);
    `);
    // Recuentos de uso: los de hoy van en memoria y se guardan como mucho cada 20 s, en una sola fila por día
    this.uso = null; this.usoSucio = false; this.usoHits = new Map();
    this.pjs = { g: new Map(), p: new Map() };
    for (const r of this.sql.exec("SELECT kind, id, elo, w, l, titles FROM pj_stats")) if (this.pjs[r.kind]) this.pjs[r.kind].set(r.id, { id: r.id, elo: r.elo, w: r.w, l: r.l, titles: r.titles });
    this.pjm = new Map();
    for (const r of this.sql.exec("SELECT id, k, b, c FROM pj_mbc")) this.pjm.set(r.id, [r.k, r.b, r.c]);
    this.stats = new Map();
    for (const r of this.sql.exec("SELECT id, elo, w, l, titles, finals FROM stats")) this.stats.set(r.id, { ...r });
    const m = {};
    for (const r of this.sql.exec("SELECT k, v FROM meta")) m[r.k] = r.v;
    this.totals = { duels: +(m.duels || 0), done: +(m.done || 0), torneos: +(m.torneos || 0) };
    this.updated = +(m.updated || 0);
    this.snapDate = m.snapDate || "";
    this.snap = m.snap ? JSON.parse(m.snap) : [];
  }

  s(id) {
    let s = this.stats.get(id);
    if (!s) { s = { id, elo: BASE, w: 0, l: 0, titles: 0, finals: 0 }; this.stats.set(id, s); }
    return s;
  }
  saveStat(s) {
    this.sql.exec("INSERT INTO stats (id, elo, w, l, titles, finals) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET elo=excluded.elo, w=excluded.w, l=excluded.l, titles=excluded.titles, finals=excluded.finals",
      s.id, s.elo, s.w, s.l, s.titles, s.finals);
  }
  setMeta(k, v) { this.sql.exec("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, String(v)); }
  saveTotals() {
    this.setMeta("duels", this.totals.duels); this.setMeta("done", this.totals.done);
    this.setMeta("torneos", this.totals.torneos); this.setMeta("updated", this.updated);
  }
  filmsArray(map) {
    const out = [];
    for (const s of map.values()) if (s.w + s.l > 0) out.push([s.id, Math.round(s.elo * 10) / 10, s.w, s.l, s.titles, s.finals]);
    return out;
  }
  // Foto del ranking al empezar cada día (UTC), para las flechas de «hoy».
  rollDay() {
    const d = today();
    if (this.snapDate === d) return;
    this.snap = this.filmsArray(this.stats);
    this.snapDate = d;
    this.setMeta("snapDate", d);
    this.setMeta("snap", JSON.stringify(this.snap));
    // Quién ha jugado cada reto solo hace falta unos días (para no contar dos veces)
    this.sql.exec("DELETE FROM reto_who WHERE day < ?", madridDay(-4));
    this.sql.exec("DELETE FROM pj_mbc_rid WHERE at < ?", Date.now() - 3 * 864e5);
  }
  eloPos(id) {
    const arr = [...this.stats.values()].filter(s => s.w + s.l > 0).sort((a, b) => b.elo - a.elo || b.w - a.w);
    return arr.findIndex(s => s.id === id);
  }
  // Por hora y por conexión: como mucho 600 duelos nuevos y 30 torneos nuevos (una batalla de 512 jugada sin conexión cabe).
  // Sin esto, un solo envío con un cuadro inventado de 511 duelos movería el ranking de golpe.
  overBudget(ip, duels, isNew) {
    const now = Date.now();
    if (!this.budget) this.budget = new Map();
    let b = this.budget.get(ip);
    if (!b || now - b.t > 3600000) { b = { t: now, d: 0, n: 0 }; this.budget.set(ip, b); }
    if (b.d + duels > 600 || (isNew && b.n + 1 > 30)) return true;
    b.d += duels; if (isNew) b.n++;
    if (this.budget.size > 5000) for (const [k, v] of this.budget) if (now - v.t > 3600000) this.budget.delete(k);
    return false;
  }
  // Matar, besar o casar: como mucho 300 rondas por hora y conexión (sin tope, se podía inflar a un personaje)
  mbcCapped(ip) {
    const now = Date.now();
    if (!this.mbcIp) this.mbcIp = new Map();
    let b = this.mbcIp.get(ip);
    if (!b || now - b.t > 3600000) { b = { t: now, n: 0 }; this.mbcIp.set(ip, b); }
    if (++b.n > 300) return true;
    if (this.mbcIp.size > 5000) for (const [k, x] of this.mbcIp) if (now - x.t > 3600000) this.mbcIp.delete(k);
    return false;
  }
  // Reto: como mucho 20 resultados por tipo, día y conexión (el «who» lo pone el móvil y se podría inventar)
  retoCapped(ip, day, kind) {
    if (!this.retoIp) this.retoIp = new Map();
    const k = ip + "|" + day + "|" + kind, n = (this.retoIp.get(k) || 0) + 1;
    if (this.retoIp.size > 20000) this.retoIp.clear();
    this.retoIp.set(k, n);
    return n > 20;
  }
  /* ----- Uso anónimo (src/uso.js): una fila por día con los totales ----- */
  usoHoy() {
    const day = madridDay(0);
    if (this.uso && this.uso.day === day) return this.uso;
    this.usoGuarda();   // al cambiar de día, lo de ayer se guarda antes de empezar el nuevo
    let d = { c: {}, e: {} };
    const row = [...this.sql.exec("SELECT datos FROM uso WHERE day = ?", day)][0];
    if (row) { try { const j = JSON.parse(row.datos); if (j && typeof j === "object") d = { c: j.c || {}, e: j.e || {} }; } catch {} }
    this.uso = { day, c: d.c, e: d.e };
    return this.uso;
  }
  usoGuarda() {
    if (!this.uso || !this.usoSucio) return;
    this.sql.exec("INSERT INTO uso (day, datos) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET datos = excluded.datos", this.uso.day, JSON.stringify({ c: this.uso.c, e: this.uso.e }));
    this.usoSucio = false;
  }
  async postUso(request) {
    // Límite aparte del de los votos (30 avisos por minuto y conexión): contar el uso no puede dejar a nadie sin votar
    const ip = request.headers.get("x-ip") || "0", now = Date.now();
    const list = (this.usoHits.get(ip) || []).filter(t => now - t < 60000); list.push(now); this.usoHits.set(ip, list);
    if (this.usoHits.size > 3000) for (const [k, v] of this.usoHits) if (!v.length || now - v[v.length - 1] > 60000) this.usoHits.delete(k);
    if (list.length > 30) return json({ error: "Demasiadas peticiones seguidas" }, 429);
    let b;
    try { b = JSON.parse(await request.text()); } catch { return json({ error: "JSON no válido" }, 400); }
    const limpio = usoLimpia(b);
    if (!Object.keys(limpio.e).length && !limpio.x.length) return json({ ok: true });
    usoSuma(this.usoHoy(), limpio);
    if (!this.usoSucio) {
      this.usoSucio = true;
      // Se guarda dentro de 20 s (antes de que el objeto pueda dormirse y perder lo que tiene en memoria)
      try { if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(now + 20000); } catch { this.usoGuarda(); }
    }
    return json({ ok: true });
  }
  async alarm() { this.usoGuarda(); }
  getUso() {
    const hoy = this.usoHoy(); this.usoGuarda();
    const dias = [];
    for (const r of this.sql.exec("SELECT day, datos FROM uso ORDER BY day DESC LIMIT 40")) {
      try { const j = JSON.parse(r.datos); dias.push({ day: r.day, c: j.c || {}, e: j.e || {} }); } catch {}
    }
    if (!dias.some(d => d.day === hoy.day)) dias.unshift({ day: hoy.day, c: hoy.c, e: hoy.e });
    return json({ hoy: hoy.day, dias });
  }

  /* ----- «¿Qué vemos esta noche?» (src/quever.js): una fila por plataforma con sus películas, y el documento ya mezclado
     en «meta» para servirlo sin trabajo. Solo escribe el cron: 1 fila y 1 meta cada 20 minutos. ----- */
  queverFilas() {
    const filas = [];
    for (const r of this.sql.exec("SELECT prov, at, datos FROM quever")) {
      try { const films = JSON.parse(r.datos); if (Array.isArray(films)) filas.push({ prov: r.prov, at: r.at, films }); } catch {}
    }
    return filas;
  }
  queverSig() {
    const filas = [...this.sql.exec("SELECT prov, at FROM quever")].map(r => ({ prov: r.prov, at: r.at }));
    return json({ prov: queverSiguiente(filas) });
  }
  async queverPon(request) {
    let b;
    try { b = JSON.parse(await request.text()); } catch { return json({ error: "JSON no válido" }, 400); }
    if (!b || !PLATAFORMAS.some(p => p[0] === b.prov) || !Array.isArray(b.films) || !b.films.length) return json({ error: "Datos no válidos" }, 400);
    this.sql.exec("INSERT INTO quever (prov, at, datos) VALUES (?, ?, ?) ON CONFLICT(prov) DO UPDATE SET at = excluded.at, datos = excluded.datos", b.prov, Date.now(), JSON.stringify(b.films));
    this.sql.exec("INSERT INTO meta (k, v) VALUES ('quever', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", JSON.stringify(queverMezcla(this.queverFilas())));
    return json({ ok: true });
  }
  getQuever() {
    const row = [...this.sql.exec("SELECT v FROM meta WHERE k = 'quever'")][0];
    if (!row || !row.v || row.v.length < 40) return json({ error: "Sin datos de plataformas" }, 503);
    return new Response(row.v, { headers: { "content-type": "application/json; charset=utf-8" } });
  }

  rateLimited(ip) {
    const now = Date.now();
    const list = (this.hits.get(ip) || []).filter(t => now - t < 60000);
    list.push(now);
    this.hits.set(ip, list);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (!v.length || now - v[v.length - 1] > 60000) this.hits.delete(k);
    return list.length > 40; // más de 40 votos por minuto desde la misma conexión: sospechoso
  }

  async fetch(request) {
    const url = new URL(request.url);
    this.rollDay();
    if (url.pathname === "/uso" && request.method === "POST") return this.postUso(request);
    if (url.pathname === "/uso") return this.getUso();
    if (url.pathname === "/quever") return this.getQuever();
    if (url.pathname === "/quever/siguiente") return this.queverSig();
    if (url.pathname === "/quever/pon" && request.method === "POST") return this.queverPon(request);
    if (url.pathname === "/ranking") return this.getRanking();
    if (url.pathname === "/film") return this.getFilm(url.searchParams.get("id"));
    if (url.pathname === "/torneo") return this.postTorneo(request);
    if (url.pathname === "/reto" && request.method === "POST") return this.postReto(request);
    if (url.pathname === "/reto") return this.getReto(url.searchParams.get("day"));
    if (url.pathname === "/pj" && request.method === "GET") return this.getPj();
    if (url.pathname === "/pj/torneo" && request.method === "POST") return this.postPjTorneo(request);
    if (url.pathname === "/pj/mbc" && request.method === "POST") return this.postPjMbc(request);
    return json({ error: "No encontrado" }, 404);
  }

  getRanking() {
    const champs = [...this.sql.exec("SELECT champ, size, deck, upd FROM torneos WHERE done = 1 ORDER BY upd DESC LIMIT 10")]
      .map(r => [r.champ, r.size, r.deck, r.upd]);
    // Cuántas personas han terminado hoy el Reto del día (para la tarjeta del inicio)
    const rd = madridDay(0);
    const rn = [...this.sql.exec("SELECT COALESCE(SUM(n), 0) AS n FROM reto WHERE day = ? AND kind = 'neon'", rd)][0];
    return json({
      v: 1, updated: this.updated, totals: this.totals,
      films: this.filmsArray(this.stats),
      day: { date: this.snapDate, films: this.snap },
      champs,
      reto: { day: rd, n: rn ? +rn.n || 0 : 0 },
    });
  }

  getFilm(id) {
    if (!isFilm(id)) return json({ error: "Película desconocida" }, 404);
    const s = this.stats.get(id) || null;
    const nem = [...this.sql.exec("SELECT w AS id, c FROM pairs WHERE l = ? ORDER BY c DESC LIMIT 1", id)][0] || null;
    const vic = [...this.sql.exec("SELECT l AS id, c FROM pairs WHERE w = ? ORDER BY c DESC LIMIT 1", id)][0] || null;
    return json({ id, stats: s, nemesis: nem, victim: vic, pos: s ? this.eloPos(id) : -1 });
  }

  retoData(day) {
    const duel = [0, 0], hist = {};
    let n = 0;
    for (const r of this.sql.exec("SELECT kind, val, n FROM reto WHERE day = ?", day)) {
      if (r.kind === "duel" && (r.val === 0 || r.val === 1)) duel[r.val] = r.n;
      else if (r.kind === "neon") { hist[r.val] = r.n; n += r.n; }
    }
    return { day, duel, neon: { n, hist } };
  }

  getReto(day) {
    if (!DAY_RE.test(day || "")) return json({ error: "Día no válido" }, 400);
    return json(this.retoData(day));
  }

  // Un resultado por persona y día: los puntos del Neón (0–60) o el voto del duelo (0 o 1).
  async postReto(request) {
    const ip = request.headers.get("x-ip") || "0";
    if (this.rateLimited(ip)) return json({ error: "Demasiadas peticiones seguidas" }, 429);
    let b;
    try { b = JSON.parse(await request.text()); } catch { return json({ error: "JSON no válido" }, 400); }
    if (!b || typeof b !== "object") return json({ error: "Datos no válidos" }, 400);
    const day = String(b.day || ""), kind = String(b.kind || ""), who = String(b.who || ""), val = b.v;
    // Solo el reto de hoy (y el de ayer o mañana, por si el reloj del móvil va justo)
    if (![madridDay(-1), madridDay(0), madridDay(1)].includes(day)) return json({ error: "Ese reto ya no está abierto" }, 422);
    if (!WHO_RE.test(who)) return json({ error: "Identificador no válido" }, 400);
    if (kind === "duel") { if (val !== 0 && val !== 1) return json({ error: "Voto no válido" }, 422); }
    else if (kind === "neon") { if (!Number.isInteger(val) || val < 0 || val > 60) return json({ error: "Puntos no válidos" }, 422); }
    else return json({ error: "Tipo no válido" }, 422);
    const dup = [...this.sql.exec("SELECT val FROM reto_who WHERE day = ? AND kind = ? AND who = ?", day, kind, who)][0];
    if (!dup && this.retoCapped(ip, day, kind)) return json({ error: "Demasiados resultados desde esta conexión" }, 429);
    if (!dup) {
      this.sql.exec("INSERT INTO reto_who (day, kind, who, val) VALUES (?,?,?,?)", day, kind, who, val);
      this.sql.exec("INSERT INTO reto (day, kind, val, n) VALUES (?,?,?,1) ON CONFLICT(day, kind, val) DO UPDATE SET n = n + 1", day, kind, val);
    }
    return json({ ok: true, dup: !!dup, ...this.retoData(day) });
  }

  /* ---------- Personajes (beta) ---------- */
  pjS(kind, id) {
    const m = this.pjs[kind];
    let s = m.get(id);
    if (!s) { s = { id, elo: BASE, w: 0, l: 0, titles: 0 }; m.set(id, s); }
    return s;
  }
  pjArr(kind) {
    const out = [];
    for (const s of this.pjs[kind].values()) if (s.w + s.l > 0) out.push([s.id, Math.round(s.elo * 10) / 10, s.w, s.l, s.titles]);
    return out;
  }
  getPj() {
    return json({ v: 1, g: this.pjArr("g"), p: this.pjArr("p"), m: [...this.pjm.entries()].map(([id, v]) => [id, ...v]) });
  }
  // Batalla de personajes: el mismo cuadro de eliminatorias que el de películas, con su propia clasificación por modalidad
  async postPjTorneo(request) {
    const ip = request.headers.get("x-ip") || "0";
    if (this.rateLimited(ip)) return json({ error: "Demasiados votos seguidos. Respira y sigue en un minuto." }, 429);
    let b;
    try { b = JSON.parse(await request.text()); } catch { return json({ error: "JSON no válido" }, 400); }
    if (!b || typeof b !== "object") return json({ error: "Datos no válidos" }, 400);
    const id = String(b.id || ""), key = String(b.key || ""), kind = String(b.kind || "");
    if (!TORNEO_RE.test(id) || !KEY_RE.test(key) || !PJ_KINDS.has(kind)) return json({ error: "Identificador no válido" }, 400);
    const size = +b.size;
    const duels = Array.isArray(b.duels) ? b.duels : [];
    const err = checkBracket(size, duels, isPj, PJ_SIZES);
    if (err) return json({ error: err }, 422);
    const now = Date.now();
    const at = Math.min(+b.at || now, now);
    const keyhash = await sha256(key);
    const row = [...this.sql.exec("SELECT kind, keyhash, size, champ, done FROM pj_torneos WHERE id = ?", id)][0];
    if (row && row.keyhash !== keyhash) return json({ error: "Este torneo es de otra persona" }, 403);
    if (row && (row.size !== size || row.kind !== kind)) return json({ error: "No se puede cambiar el torneo" }, 422);
    const old = [...this.sql.exec("SELECT idx, w, l, k FROM pj_duelos WHERE torneo = ? ORDER BY idx", id)];
    let common = 0;
    while (common < old.length && common < duels.length && old[common].w + ">" + old[common].l === duels[common]) common++;
    // El móvil reenvía el torneo tal cual (por ejemplo, al reintentar): no hay nada que escribir
    if (row && common === old.length && common === duels.length) return json({ ok: true, n: duels.length });
    if (this.overBudget(ip, duels.length - common, !row)) return json({ error: "Demasiados votos en poco tiempo. Sigue dentro de un rato." }, 429);
    const touched = new Map();
    const touch = s => touched.set(s.id, s);
    if (row && row.done && row.champ) { const c = this.pjS(kind, row.champ); c.titles--; touch(c); }
    for (let i = old.length - 1; i >= common; i--) {
      const d = old[i];
      const W = this.pjS(kind, d.w), L = this.pjS(kind, d.l);
      W.elo -= d.k; L.elo += d.k; W.w--; L.l--; touch(W); touch(L);
      this.sql.exec("DELETE FROM pj_duelos WHERE torneo = ? AND idx = ?", id, d.idx);
    }
    for (let i = common; i < duels.length; i++) {
      const [w, l] = duels[i].split(">");
      const W = this.pjS(kind, w), L = this.pjS(kind, l);
      const ew = 1 / (1 + Math.pow(10, (L.elo - W.elo) / 400));
      const k = K * (1 - ew);
      W.elo += k; L.elo -= k; W.w++; L.l++; touch(W); touch(L);
      this.sql.exec("INSERT INTO pj_duelos (torneo, idx, w, l, k) VALUES (?,?,?,?,?)", id, i, w, l, k);
    }
    const done = duels.length === size - 1 && duels.length > 0;
    const champ = done ? duels[duels.length - 1].split(">")[0] : null;
    if (champ) { const c = this.pjS(kind, champ); c.titles++; touch(c); }
    this.sql.exec(`INSERT INTO pj_torneos (id, kind, keyhash, at, upd, size, n, champ, done) VALUES (?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET upd=excluded.upd, n=excluded.n, champ=excluded.champ, done=excluded.done`,
      id, kind, keyhash, at, now, size, duels.length, champ, done ? 1 : 0);
    for (const s of touched.values()) {
      this.sql.exec("INSERT INTO pj_stats (kind, id, elo, w, l, titles) VALUES (?,?,?,?,?,?) ON CONFLICT(kind, id) DO UPDATE SET elo=excluded.elo, w=excluded.w, l=excluded.l, titles=excluded.titles",
        kind, s.id, s.elo, s.w, s.l, s.titles);
    }
    return json({ ok: true, n: duels.length });
  }
  // Matar, besar o casar: una ronda = tres personajes distintos, en ese orden (a quién matas, a quién besas, con quién te casas)
  async postPjMbc(request) {
    const ip = request.headers.get("x-ip") || "0";
    if (this.rateLimited(ip)) return json({ error: "Demasiadas peticiones seguidas" }, 429);
    let b;
    try { b = JSON.parse(await request.text()); } catch { return json({ error: "JSON no válido" }, 400); }
    const rid = String((b && b.rid) || ""), v = b && b.v;
    if (!MBC_RID_RE.test(rid)) return json({ error: "Identificador no válido" }, 400);
    if (!Array.isArray(v) || v.length !== 3 || !v.every(isMbcPj) || new Set(v).size !== 3) return json({ error: "Ronda no válida" }, 422);
    const dup = [...this.sql.exec("SELECT rid FROM pj_mbc_rid WHERE rid = ?", rid)][0];
    if (!dup && this.mbcCapped(ip)) return json({ error: "Demasiadas rondas en poco tiempo. Sigue dentro de un rato." }, 429);
    if (!dup) {
      this.sql.exec("INSERT INTO pj_mbc_rid (rid, at) VALUES (?, ?)", rid, Date.now());
      v.forEach((id, r) => {
        const c = this.pjm.get(id) || [0, 0, 0];
        c[r]++;
        this.pjm.set(id, c);
        this.sql.exec("INSERT INTO pj_mbc (id, k, b, c) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET k=excluded.k, b=excluded.b, c=excluded.c", id, c[0], c[1], c[2]);
      });
    }
    return json({ ok: true, dup: !!dup, m: v.map(id => [id, ...(this.pjm.get(id) || [0, 0, 0])]) });
  }

  async postTorneo(request) {
    const ip = request.headers.get("x-ip") || "0";
    if (this.rateLimited(ip)) return json({ error: "Demasiados votos seguidos. Respira y sigue en un minuto." }, 429);
    let b;
    try { b = JSON.parse(await request.text()); } catch { return json({ error: "JSON no válido" }, 400); }
    if (!b || typeof b !== "object") return json({ error: "Datos no válidos" }, 400);
    const id = String(b.id || ""), key = String(b.key || "");
    if (!TORNEO_RE.test(id) || !KEY_RE.test(key)) return json({ error: "Identificador no válido" }, 400);
    const size = +b.size;
    const duels = Array.isArray(b.duels) ? b.duels : [];
    const err = checkBracket(size, duels);
    if (err) return json({ error: err }, 422);
    const deck = String(b.deck || "").slice(0, 40).replace(/[^a-z+]/g, "");
    const now = Date.now();
    const at = Math.min(+b.at || now, now);
    const keyhash = await sha256(key);

    const row = [...this.sql.exec("SELECT keyhash, size, n, champ, runner, done FROM torneos WHERE id = ?", id)][0];
    if (row && row.keyhash !== keyhash) return json({ error: "Este torneo es de otra persona" }, 403);
    if (row && row.size !== size) return json({ error: "No se puede cambiar el tamaño" }, 422);

    // Duelos ya guardados de este torneo
    const old = [...this.sql.exec("SELECT idx, w, l, k FROM duelos WHERE torneo = ? ORDER BY idx", id)];
    let common = 0;
    while (common < old.length && common < duels.length && old[common].w + ">" + old[common].l === duels[common]) common++;
    const lastWinner = duels.length ? duels[duels.length - 1].split(">")[0] : null;
    // El móvil reenvía el torneo tal cual (por ejemplo, al reintentar): se contesta sin escribir nada
    if (row && common === old.length && common === duels.length) {
      const pos = lastWinner ? this.eloPos(lastWinner) : -1;
      const total = [...this.stats.values()].filter(s => s.w + s.l > 0).length;
      return json({ ok: true, n: duels.length, last: lastWinner ? { id: lastWinner, prev: pos, pos, total } : null });
    }
    if (this.overBudget(ip, duels.length - common, !row)) return json({ error: "Demasiados votos en poco tiempo. Sigue dentro de un rato." }, 429);

    const before = lastWinner ? this.eloPos(lastWinner) : -1;
    const touched = new Map();
    const touch = s => touched.set(s.id, s);

    // 1) Deshacer lo que ya no está (botón «Deshacer» del juego)
    if (row && row.done) {
      const c = this.s(row.champ); c.titles--; c.finals--; touch(c);
      if (row.runner) { const r = this.s(row.runner); r.finals--; touch(r); }
      this.totals.done--;
    }
    for (let i = old.length - 1; i >= common; i--) {
      const d = old[i];
      const W = this.s(d.w), L = this.s(d.l);
      W.elo -= d.k; L.elo += d.k; W.w--; L.l--; touch(W); touch(L);
      this.sql.exec("UPDATE pairs SET c = c - 1 WHERE w = ? AND l = ?", d.w, d.l);
      this.sql.exec("DELETE FROM duelos WHERE torneo = ? AND idx = ?", id, d.idx);
      this.totals.duels--;
    }
    // 2) Aplicar los duelos nuevos
    for (let i = common; i < duels.length; i++) {
      const [w, l] = duels[i].split(">");
      const W = this.s(w), L = this.s(l);
      const ew = 1 / (1 + Math.pow(10, (L.elo - W.elo) / 400));
      const k = K * (1 - ew);
      W.elo += k; L.elo -= k; W.w++; L.l++; touch(W); touch(L);
      this.sql.exec("INSERT INTO duelos (torneo, idx, w, l, k) VALUES (?,?,?,?,?)", id, i, w, l, k);
      this.sql.exec("INSERT INTO pairs (w, l, c) VALUES (?,?,1) ON CONFLICT(w, l) DO UPDATE SET c = c + 1", w, l);
      this.totals.duels++;
    }
    // 3) ¿Torneo terminado?
    const done = duels.length === size - 1 && duels.length > 0;
    let champ = null, runner = null;
    if (done) {
      const [w, l] = duels[duels.length - 1].split(">");
      champ = w; runner = l;
      const c = this.s(champ); c.titles++; c.finals++; touch(c);
      const r = this.s(runner); r.finals++; touch(r);
      this.totals.done++;
    }
    if (!row) this.totals.torneos++;
    this.sql.exec(`INSERT INTO torneos (id, keyhash, at, upd, deck, size, n, champ, runner, done) VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET upd=excluded.upd, n=excluded.n, champ=excluded.champ, runner=excluded.runner, done=excluded.done`,
      id, keyhash, at, now, deck, size, duels.length, champ, runner, done ? 1 : 0);
    for (const s of touched.values()) this.saveStat(s);
    this.updated = now;
    this.saveTotals();

    const after = lastWinner ? this.eloPos(lastWinner) : -1;
    const total = [...this.stats.values()].filter(s => s.w + s.l > 0).length;
    return json({ ok: true, n: duels.length, last: lastWinner ? { id: lastWinner, prev: before, pos: after, total } : null });
  }
}

/* ---------- Sala: votar cada uno con su móvil ---------- */
// Un Durable Object por código de sala. La pantalla principal (host) manda el duelo;
// cada jugador vota desde su móvil y todos reciben el estado al momento.
// Usa la API de hibernación: si nadie habla, la sala duerme y no consume.
const PID_RE = /^[a-z0-9]{8,24}$/;
const MAX_PLAYERS = 24;
const ROOM_TTL = 12 * 3600 * 1000;
const EMPTY_ROOM = () => ({ hostHash: null, hostName: "", names: {}, duel: null, open: false, votes: {}, hand: [0, 0], result: null, champ: null, idle: "", who: {} });
const cleanName = n => String(n || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 18);
const cleanGuess = g => String(g || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 60);

/* La sala como máquina de estados (ESTADOS.md, generado con node tools/estados.js). El estado no se guarda en un solo
   campo: sale de st.mode, st.open, st.duel, st.result, st.champ, st.cr y st.mbc (faseSala). La pantalla principal manda
   y la sala obedece: casi cualquier mensaje suyo la lleva a otro estado. Cada estado se manda a todos los móviles en «fase»,
   para las pruebas y para quien depure. PROTOCOLO es la lista de mensajes: quién puede mandarlos y cuándo cuentan. */
/* SALA-INICIO */
const SALA_MAQUINA = {
  es: "Una sala (Durable Object Sala, uno por código). La pantalla principal la lleva de un estado a otro; los móviles solo votan, eligen su nombre y, en Creativo, juegan su turno.",
  estados: {
    "vacía": "Nadie la ha abierto (o se ha borrado tras 12 h sin uso)",
    espera: "Abierta, sin nada que votar: «Esperando a que empiece»",
    votando: "Un duelo abierto: cada móvil vota una vez y no se cambia; se cierra sola cuando han votado todos los apuntados",
    cerrada: "Votación cerrada con su recuento (ganadora o empate): la pantalla principal decide",
    decidida: "La pantalla principal ha elegido la ganadora del duelo",
    campeona: "Batalla terminada: la campeona en todos los móviles",
    creativo: "Turno de Creativo: la carta va en privado a quien representa (priv) y los trazos se reenvían al momento",
    cartelera: "Ronda de Cartelera: el rótulo con huecos en todos los móviles",
    "mbc votando": "Ronda de Matar, besar o casar abierta",
    "mbc resultado": "Ronda de Matar, besar o casar cerrada: quién hizo qué"
  },
  va: {
    "vacía": ["espera", "votando", "creativo", "cartelera", "mbc votando", "campeona"],
    espera: ["votando", "creativo", "cartelera", "mbc votando", "campeona"],
    votando: ["cerrada", "decidida", "votando", "espera", "campeona", "creativo", "cartelera", "mbc votando"],
    cerrada: ["decidida", "votando", "espera", "campeona", "creativo", "cartelera", "mbc votando"],
    decidida: ["votando", "espera", "campeona", "creativo", "cartelera", "mbc votando"],
    campeona: ["votando", "espera", "creativo", "cartelera", "mbc votando"],
    creativo: ["cartelera", "espera", "votando", "campeona", "mbc votando"],
    cartelera: ["creativo", "espera", "votando", "campeona", "mbc votando"],
    "mbc votando": ["mbc resultado", "mbc votando", "espera", "votando", "campeona", "creativo", "cartelera"],
    "mbc resultado": ["mbc votando", "espera", "votando", "campeona", "creativo", "cartelera"]
  }
};
const PROTOCOLO = {
  ping: { de: "todos", es: "Sigo aquí. El exacto lo contesta el servidor sin despertar la sala; cualquier otro cuenta para el ritmo" },
  hello: { de: "todos", es: "Presentarse: la pantalla principal con su clave (la primera la abre) y cada jugador con su pid y su nombre" },
  duel: { de: "principal", es: "Abrir un duelo (películas o personajes). Con la misma clave que el actual se ignora: para repetir, otra clave" },
  hand: { de: "principal y jugadores", es: "Principal: votos a mano alzada del duelo abierto. Jugador: «¡Yo lo sé!» en Creativo (solo en play, no quien representa)" },
  hostvote: { de: "principal", es: "El voto del anfitrión en el duelo abierto (uno, no se cambia)" },
  vote: { de: "jugadores", es: "Su voto en el duelo abierto (uno por persona y duelo, no se cambia)" },
  close: { de: "principal", es: "Cerrar la votación ya (duelo o ronda de Matar, besar o casar)" },
  result: { de: "principal", es: "La ganadora decidida del duelo actual (cierra la votación si seguía abierta)" },
  champ: { de: "principal", es: "La campeona de la batalla" },
  idle: { de: "principal", es: "Nada que votar ahora, con un texto para los móviles" },
  hname: { de: "principal", es: "Cambiar el nombre del anfitrión" },
  kick: { de: "principal", es: "Sacar a un jugador de la lista (solo la pantalla principal conoce los pid)" },
  cr: { de: "principal", es: "El estado público del turno de Creativo o de la ronda de Cartelera (sin la película)" },
  priv: { de: "principal", es: "Lo privado de quien representa (su carta, su dado, su vocal): solo en memoria, solo a su móvil" },
  stroke: { de: "principal y quien representa", es: "Trazos de la pizarra, en tandas; se guardan en memoria para quien entra tarde" },
  gres: { de: "principal", es: "La respuesta a lo que ha escrito un jugador en Cartelera (casi, no)" },
  who: { de: "jugadores", es: "Quién soy de la lista de Creativo o Cartelera (no el anfitrión, no un nombre que tenga otro móvil conectado)" },
  act: { de: "quien representa", es: "Sus pulsaciones en el turno de Creativo (ver carta, otra, cara, empezar, nadie la adivina, correcta, falla)" },
  guess: { de: "jugadores", es: "Un título escrito en Cartelera (como mucho uno cada 0,7 s)" },
  mbc: { de: "principal", es: "Abrir una ronda de Matar, besar o casar (la misma ronda otra vez se ignora)" },
  hostmbc: { de: "principal", es: "La elección del anfitrión en la ronda abierta" },
  mbcvote: { de: "jugadores", es: "Su elección en la ronda abierta (una por persona, no se cambia)" },
  leave: { de: "jugadores", es: "Salir de la sala: deja libre su nombre" }
};
/* SALA-FIN */
function faseSala(st) {
  if (!st.hostHash) return "vacía";
  if (st.mode === "cr" && st.cr) return st.cr.kind === "ne" ? "cartelera" : "creativo";
  if (st.mode === "mbc" && st.mbc) return st.open ? "mbc votando" : "mbc resultado";
  if (st.champ) return "campeona";
  if (st.duel) return st.open ? "votando" : st.result && st.result.final ? "decidida" : "cerrada";
  return "espera";
}

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // El ping de cada móvil se contesta sin despertar la sala
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    ctx.blockConcurrencyWhile(async () => {
      this.st = (await ctx.storage.get("st")) || EMPTY_ROOM();
      if (!Array.isArray(this.st.hand)) this.st.hand = [0, 0];
      if (!this.st.who) this.st.who = {};
      if (typeof this.st.hostName !== "string") this.st.hostName = "";
      // Lo último guardado y la alarma puesta: así no se vuelve a escribir lo que no ha cambiado
      this.savedTxt = JSON.stringify(this.st); this.savedAt = 0;
      this.alarmAt = await ctx.storage.getAlarm();
    });
    // Creativo: los trazos del dibujo del turno actual solo viven en memoria
    this.strokes = []; this.strokesId = null; this.strokePts = 0; this.lastGuess = new Map(); this.lastAct = new Map(); this.priv = null;
    this.rate = new WeakMap(); // mensajes por conexión, solo en memoria
  }

  async fetch(request) {
    const now = Date.now(), ip = request.headers.get("x-ip") || "0";
    // Quien se conecta y en 10 s no dice quién es (hello) se va: si no, 40 conexiones vacías dejaban la sala sin sitio
    for (const { ws, att } of this.sockets()) if (!att.role && now - (att.at || 0) > 10000) { try { ws.close(4001, "hola"); } catch (e) {} }
    const open = this.sockets();
    // Llena (40 conexiones) o una misma conexión ocupando media sala (20): se acepta solo para decirlo y cerrar. Con un 429
    // el navegador solo ve «no conecta», y el móvil reintentaba sin fin y hablaba del bloqueo de LaLiga.
    if (open.length >= 40 || open.filter(s => s.att.ip === ip).length >= 20) {
      const [client, server] = Object.values(new WebSocketPair());
      server.accept();
      try { server.send('{"t":"error","e":"llena"}'); server.close(4000, "llena"); } catch (e) {}
      return new Response(null, { status: 101, webSocket: client });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role: null, at: now, ip });
    return new Response(null, { status: 101, webSocket: client });
  }

  // Un voto solo guarda el estado; la alarma de limpieza se renueva en el resto de cambios.
  // Cada escritura gasta del cupo diario gratuito (unas 100.000 filas para toda la web): no se guarda lo que no ha cambiado,
  // se guarda como mucho una vez por segundo (lo último gana: el resto llega a todos al momento por el WebSocket)
  // y la alarma de limpieza solo se mueve si ha pasado media hora.
  async save(light) {
    const txt = JSON.stringify(this.st);
    if (txt !== this.savedTxt) {
      const wait = 1000 - (Date.now() - this.savedAt);
      if (wait <= 0) await this.flush(txt);
      else if (!this.flushT) this.flushT = setTimeout(() => { this.flushT = null; this.flush().catch(() => {}); }, wait);
    }
    // La alarma sirve para dos cosas: cerrar la votación cuando se acaba el tiempo (si el anfitrión lo activa) y borrar la sala si nadie la usa
    if (light) return;
    const st = this.st, timed = !!(st.open && st.deadline), at = timed ? st.deadline : Date.now() + ROOM_TTL;
    if (timed ? this.alarmAt !== at : (!this.alarmAt || this.alarmTimed || at - this.alarmAt > 1800000)) {
      await this.ctx.storage.setAlarm(at); this.alarmAt = at; this.alarmTimed = timed;
    }
  }
  async flush(txt) {
    txt = txt || JSON.stringify(this.st);
    if (txt === this.savedTxt) return;
    this.savedTxt = txt; this.savedAt = Date.now();
    await this.ctx.storage.put("st", this.st);
  }

  async alarm() {
    const st = this.st;
    if (st.open && st.deadline && Date.now() >= st.deadline - 250) {
      // Se acabó el tiempo: quien no ha votado pierde el voto. Con votos a mano, cierra la pantalla principal.
      if (st.mode === "mbc") this.closeMbc(); else if (st.duel && st.duel.mixed) { st.phoneClosed = true; st.deadline = 0; } else this.closeVoting();
      await this.save(); this.broadcast(); return;
    }
    if (this.ctx.getWebSockets().length) { this.alarmAt = Date.now() + ROOM_TTL; this.alarmTimed = false; await this.ctx.storage.setAlarm(this.alarmAt); return; }
    await this.ctx.storage.deleteAll();
    // Lo de la memoria también: si no, una conexión antes de que se apague la sala la volvía a guardar tal cual (con su anfitrión)
    this.st = EMPTY_ROOM(); this.savedTxt = JSON.stringify(this.st); this.alarmAt = null; this.priv = null;
    this.strokes = []; this.strokesId = null; this.strokePts = 0;
  }

  sockets() {
    return this.ctx.getWebSockets().filter(ws => ws.readyState !== 2 && ws.readyState !== 3).map(ws => ({ ws, att: ws.deserializeAttachment() || {} }));
  }

  connectedPlayers() {
    const seen = new Set();
    for (const { att } of this.sockets()) if (att.role === "player" && att.pid) seen.add(att.pid);
    return [...seen];
  }

  // Quienes juegan: todos los apuntados (aunque se les haya caído la conexión) y el anfitrión
  roster() {
    const st = this.st;
    const on = new Set(this.connectedPlayers());
    const list = [];
    if (st.hostName) list.push({ pid: "host", name: st.hostName, host: true, on: true, voted: "host" in st.votes });
    for (const pid of Object.keys(st.names)) list.push({ pid, name: st.names[pid] || "Jugador", on: on.has(pid), voted: pid in st.votes });
    return list;
  }

  allVoted() {
    const r = this.roster();
    return r.length > 0 && r.every(p => p.voted);
  }

  broadcast() {
    const st = this.st;
    const socks = this.sockets();
    const players = this.roster();
    const host = socks.some(s => s.att.role === "host");
    // La sala como máquina de estados: un cambio que no está en SALA_MAQUINA se avisa en el registro (ESTADOS.md)
    const fase = faseSala(st);
    if (this.fase && fase !== this.fase && !(SALA_MAQUINA.va[this.fase] || []).includes(fase)) console.warn(`[estados] sala: ${this.fase} → ${fase}`);
    this.fase = fase;
    const base = { t: "state", fase, host, players, duel: st.duel, open: st.open, nvotes: players.filter(p => p.voted).length, hand: st.hand, result: st.result, champ: st.champ, idle: st.idle,
      mode: st.mode || "bt", cr: st.cr || null, roster: st.roster || [], mbc: st.mode === "mbc" ? st.mbc || null : null, mres: st.mode === "mbc" ? st.mres || null : null,
      act: [...new Set(this.connectedPlayers().map(pid => st.who[pid]).filter(i => Number.isInteger(i)))],
      dl: st.open && st.deadline ? Math.max(0, st.deadline - Date.now()) : 0, pclosed: !!st.phoneClosed };
    // El identificador de cada móvil solo lo ve la pantalla principal (lo usa para sacar a alguien de la sala): con él,
    // otro jugador podía entrar haciéndose pasar por él, ver su carta secreta y votar por él
    const pub = { ...base, players: players.map(({ pid, ...p }) => p) };
    for (const { ws, att } of socks) {
      if (!att.role) continue;
      const key = att.role === "host" ? "host" : att.pid;
      const you = { pid: key, vote: st.votes[key] ?? null, ri: att.role === "player" ? (st.who[att.pid] ?? null) : null };
      try { ws.send(JSON.stringify({ ...(att.role === "host" ? base : pub), you })); } catch (e) {}
    }
  }

  closeVoting() {
    const st = this.st;
    if (!st.open || !st.duel) return;
    st.open = false; st.deadline = 0;
    // Votos de los móviles + votos a mano alzada que apunta la pantalla principal
    const v = [st.hand[0] || 0, st.hand[1] || 0];
    const names = [[], []];
    for (const [pid, c] of Object.entries(st.votes)) { v[c]++; names[c].push(pid === "host" ? (st.hostName || "Anfitrión") : (st.names[pid] || "Jugador")); }
    // Quién ha votado qué (para comentarlo después) y quién se ha quedado sin votar
    const missed = this.connectedPlayers().filter(pid => !(pid in st.votes)).map(pid => st.names[pid] || "Jugador");
    st.result = { id: st.duel.id, votes: v, w: v[0] > v[1] ? st.duel.a : v[1] > v[0] ? st.duel.b : null, final: false, names, missed };
  }

  // Matar, besar o casar: al cerrar, cuántas veces ha caído cada personaje en cada casilla y qué ha elegido cada uno
  closeMbc() {
    const st = this.st;
    if (!st.open || !st.mbc) return;
    st.open = false; st.deadline = 0;
    const n = {};
    st.mbc.trio.forEach(id => { n[id] = [0, 0, 0]; });
    const by = [];
    for (const [pid, v] of Object.entries(st.votes)) {
      if (!Array.isArray(v)) continue;
      v.forEach((id, r) => { if (n[id]) n[id][r]++; });
      by.push({ name: pid === "host" ? (st.hostName || "Anfitrión") : (st.names[pid] || "Jugador"), v });
    }
    const missed = this.connectedPlayers().filter(pid => !(pid in st.votes)).map(pid => st.names[pid] || "Jugador");
    st.mres = { id: st.mbc.id, n, by, missed };
  }
  validMbc(v) {
    const t = this.st.mbc && this.st.mbc.trio;
    return !!t && Array.isArray(v) && v.length === 3 && new Set(v).size === 3 && v.every(id => t.includes(id));
  }

  // Trazos de la pizarra: solo los campos que usa el dibujo, con números acotados; el registro (para quien entra tarde)
  // tiene un tope de puntos y se vacía al borrar la pizarra
  keepStrokes(list) {
    const st = this.st, out = [];
    if (this.strokesId !== st.cr.id) { this.strokesId = st.cr.id; this.strokes = []; this.strokePts = 0; }
    const num = v => (typeof v === "number" && Number.isFinite(v)) ? Math.max(-0.2, Math.min(1.2, Math.round(v * 1000) / 1000)) : null;
    for (const e of list) {
      if (!e || typeof e !== "object") continue;
      const id = Math.floor(+e.id);
      let c = null;
      if (e.t === "s") {
        const x = num(e.x), y = num(e.y), col = e.c === "erase" ? "erase" : (typeof e.c === "string" && /^#[0-9a-fA-F]{3,8}$/.test(e.c) ? e.c : null);
        if (x === null || y === null || !col || !(id >= 0 && id < 1e6)) continue;
        c = { t: "s", id, c: col, w: Math.max(0.002, Math.min(0.1, +e.w || 0.016)), x, y };
      } else if (e.t === "p") {
        if (!Array.isArray(e.p) || !e.p.length || e.p.length > 64 || !(id >= 0 && id < 1e6)) continue;
        const p = [];
        for (const q of e.p) { if (!Array.isArray(q)) { p.length = 0; break; } const x = num(q[0]), y = num(q[1]); if (x === null || y === null) { p.length = 0; break; } p.push([x, y]); }
        if (!p.length) continue;
        c = { t: "p", id, p };
      } else if (e.t === "e") { if (!(id >= 0 && id < 1e6)) continue; c = { t: "e", id }; }
      else if (e.t === "u") c = { t: "u" };
      else if (e.t === "x") { c = { t: "x" }; this.strokes = []; this.strokePts = 0; out.push(c); continue; }
      else continue;
      out.push(c);
      const pts = c.t === "p" ? c.p.length : 1;
      if (this.strokePts + pts <= 60000) { this.strokes.push(c); this.strokePts += pts; }
    }
    return out;
  }

  // Mensaje privado para quien representa (su carta y su dado). Solo en memoria.
  sendPriv(only) {
    if (!this.priv) return;
    const txt = JSON.stringify({ t: "priv", m: this.priv.m });
    for (const { ws, att } of this.sockets()) {
      if (att.role !== "player" || this.st.who[att.pid] !== this.priv.ri) continue;
      if (only && only !== ws) continue;
      try { ws.send(txt); } catch (e) {}
    }
  }

  sendTo(pred, msg) {
    const txt = JSON.stringify(msg);
    for (const { ws, att } of this.sockets()) if (pred(att)) { try { ws.send(txt); } catch (e) {} }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 8192) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    const att = ws.deserializeAttachment() || {};
    const st = this.st;
    const err = (e, close) => { try { ws.send(JSON.stringify({ t: "error", e })); if (close) ws.close(4000, e); } catch (x) {} };

    // Ritmo por conexión: los trazos llegan en tandas cada 50 ms y van aparte. El resto, como mucho 60 cada 5 s;
    // lo que pase se ignora y, si alguien manda el triple, se le corta (cada mensaje gasta del cupo diario gratuito).
    {
      const now = Date.now();
      let r = this.rate.get(ws);
      if (!r || now - r.t > 5000) { r = { t: now, n: 0, s: 0 }; this.rate.set(ws, r); }
      if (m.t === "stroke") { if (++r.s > 250) return; }
      else if (++r.n > 60) { if (r.n > 180) { try { ws.close(1008, "demasiados"); } catch (e) {} } return; }
    }
    // El ping normal lo contesta el servidor sin despertar la sala; uno distinto también, pero cuenta para el ritmo
    if (m.t === "ping") { try { ws.send('{"t":"pong"}'); } catch (e) {} return; }

    if (m.t === "hello") {
      let changed = false;
      if (m.role === "host") {
        const key = String(m.key || "");
        if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) return err("clave", true);
        const h = await sha256(key);
        if (st.hostHash && st.hostHash !== h) return err("ocupada", true);
        const hn = cleanName(m.name);
        if (st.hostHash !== h || (hn && hn !== st.hostName)) changed = true;
        st.hostHash = h;
        if (hn) st.hostName = hn;
        ws.serializeAttachment({ role: "host", ip: att.ip });
      } else {
        const pid = String(m.pid || "");
        const name = cleanName(m.name);
        if (!PID_RE.test(pid) || !name) return err("datos", true);
        if (!st.hostHash) return err("noexiste", true);
        if (!(pid in st.names) && Object.keys(st.names).length >= MAX_PLAYERS) {
          // Llena: deja sitio quien se apuntó y ya no está conectado (si no, entrar y salir 24 veces la llenaba para siempre)
          const on = new Set(this.connectedPlayers());
          const gone = Object.keys(st.names).find(p => !on.has(p));
          if (!gone) return err("llena", true);
          delete st.names[gone]; delete st.votes[gone]; delete st.who[gone];
        }
        // Un nombre, una persona: no se puede entrar dos veces con el mismo nombre desde otro móvil o navegador
        const low = name.toLowerCase();
        if (low === (st.hostName || "").toLowerCase() || this.connectedPlayers().some(o => o !== pid && (st.names[o] || "").toLowerCase() === low)) return err("nombre", true);
        if (st.names[pid] !== name) changed = true;
        st.names[pid] = name;
        ws.serializeAttachment({ role: "player", pid, ip: att.ip });
      }
      if (changed) await this.save();
      this.broadcast();
      // Quien entra a mitad de un dibujo lo recibe entero
      if ((m.role !== "host" || st.cr?.remote) && st.mode === "cr" && st.cr && this.strokesId === st.cr.id && this.strokes.length) {
        try { ws.send(JSON.stringify({ t: "strokes", id: this.strokesId, ev: this.strokes })); } catch (e) {}
      }
      if (m.role !== "host") this.sendPriv(ws);
      return;
    }

    if (att.role === "host") {
      // Creativo: trazos del dibujo, en directo a todos los jugadores (sin guardar en disco)
      if (m.t === "stroke") {
        if (st.mode !== "cr" || !st.cr || m.id !== st.cr.id || !Array.isArray(m.ev) || m.ev.length > 300) return;
        const ev = this.keepStrokes(m.ev);
        if (!ev.length) return;
        this.sendTo(a => a.role === "player", { t: "stroke", id: m.id, ev });
        return;
      }
      if (m.t === "priv") {
        if (m.clear) { this.priv = null; return; }
        const ri = Math.floor(+m.ri);
        const raw = JSON.stringify(m.m || null);
        if (!(ri >= 0 && ri < 12) || !m.m || typeof m.m !== "object" || raw.length > 1500) return;
        this.priv = { ri, m: m.m };
        this.sendPriv();
        return;
      }
      if (m.t === "gres" && typeof m.pid === "string") {
        this.sendTo(a => a.role === "player" && a.pid === m.pid, { t: "gres", r: m.r === "casi" ? "casi" : "no", g: cleanGuess(m.g) });
        return;
      }
      if (m.t === "cr" && m.cr && typeof m.cr === "object") {
        const c = m.cr;
        st.mode = "cr"; st.duel = null; st.open = false; st.result = null; st.champ = null; st.idle = ""; st.mbc = null; st.mres = null;
        const oldR = st.roster || [], newR = Array.isArray(m.roster) ? m.roster.slice(0, 12).map(cleanName) : oldR;
        // Si la lista cambia (alguien se quita o se renombra), cada móvil sigue con su nombre y no con su posición
        if (oldR.join("\n") !== newR.join("\n")) {
          const taken = new Set();
          for (const [p, j] of Object.entries(st.who)) {
            const low = String(oldR[j] || "").toLowerCase();
            const k = newR.findIndex((n, x) => !taken.has(x) && n.toLowerCase() === low);
            if (k < 0) delete st.who[p]; else { st.who[p] = k; taken.add(k); }
          }
        }
        st.roster = newR;
        st.cr = {
          id: String(c.id || "").slice(0, 32), turn: Number.isInteger(c.turn) ? c.turn : 0, name: cleanName(c.name),
          face: String(c.face || "").slice(0, 12), phase: ["wait", "pass", "card", "play", "ready", "end"].includes(c.phase) ? c.phase : "pass",
          hand: c.hand && Number.isInteger(c.hand.ri) ? { ri: c.hand.ri, n: cleanName(c.hand.n) } : null, out: Array.isArray(c.out) ? c.out.slice(0, 12).filter(Number.isInteger) : [], paused: !!c.paused, remote: !!c.remote, hi: Number.isInteger(c.hi) ? c.hi : -1, local: !!c.local, star: !!c.star, kind: c.kind === "ne" ? "ne" : "cr", sign: typeof c.sign === "string" ? c.sign.slice(0, 90) : "",
          left: Math.max(0, Math.min(600000, +c.left || 0)), draw: !!c.draw, neon: !!c.neon, vowel: String(c.vowel || "").slice(0, 1),
          scores: Array.isArray(c.scores) ? c.scores.slice(0, 12).map(x => Math.max(-99, Math.min(999, Math.floor(+x || 0)))) : [],
          res: c.res && typeof c.res === "object" ? { w: c.res.w == null ? null : cleanName(c.res.w), title: String(c.res.title || "").slice(0, 80) } : null,
          goal: Math.max(0, Math.min(99, Math.floor(+c.goal || 0))),
        };
        if (this.strokesId !== st.cr.id) { this.strokesId = st.cr.id; this.strokes = []; this.strokePts = 0; }
        await this.save(); this.broadcast(); return;
      }
      if (m.t === "mbc" && Array.isArray(m.trio) && m.trio.length === 3 && m.trio.every(isMbcPj) && new Set(m.trio).size === 3 && typeof m.id === "string" && m.id.length <= 64) {
        if (st.mode === "mbc" && st.mbc && st.mbc.id === m.id) return; // la misma ronda otra vez: no se reinician votos ni reloj
        st.mode = "mbc"; st.cr = null; st.duel = null; st.result = null; st.champ = null; st.idle = ""; st.mres = null;
        const secs = Math.max(0, Math.min(120, Math.floor(+m.secs || 0)));
        st.deadline = secs ? Date.now() + secs * 1000 : 0; st.phoneClosed = false;
        st.mbc = { id: m.id, trio: m.trio.slice(), idx: +m.idx || 0, total: +m.total || 0, who: ["h", "m", "t"].includes(m.who) ? m.who : "t" };
        st.open = true; st.votes = {}; st.hand = [0, 0];
      } else if (m.t === "hostmbc") {
        if (st.mode !== "mbc" || !st.open || !st.mbc || m.id !== st.mbc.id || !this.validMbc(m.v)) return;
        if ("host" in st.votes) return;
        st.votes.host = m.v.slice();
        if (this.allVoted()) this.closeMbc();
        await this.save(true); this.broadcast(); return;
      } else if (m.t === "duel" && isCard(m.a) && isCard(m.b) && m.a !== m.b && typeof m.id === "string" && m.id.length <= 64) {
        if (st.duel && st.duel.id === m.id && st.mode !== "cr" && st.mode !== "mbc") return; // el mismo duelo otra vez: no se reinician votos ni reloj
        st.mode = "bt"; st.cr = null; st.mbc = null; st.mres = null;
        const secs = Math.max(0, Math.min(120, Math.floor(+m.secs || 0)));
        st.deadline = secs ? Date.now() + secs * 1000 : 0; st.phoneClosed = false;
        st.duel = { id: m.id, a: m.a, b: m.b, label: String(m.label || "").slice(0, 40), idx: +m.idx || 0, total: +m.total || 0, mixed: !!m.mixed };
        st.open = true; st.votes = {}; st.hand = [0, 0]; st.result = null; st.champ = null; st.idle = "";
      } else if (m.t === "hand" && st.duel && st.open && m.id === st.duel.id && Array.isArray(m.v)) {
        st.hand = [0, 1].map(i => Math.max(0, Math.min(99, Math.floor(+m.v[i] || 0))));
      } else if (m.t === "hname") {
        const hn = cleanName(m.name);
        if (!hn || hn === st.hostName) return;
        st.hostName = hn;
      } else if (m.t === "hostvote") {
        if (!st.open || !st.duel || m.id !== st.duel.id || (m.c !== 0 && m.c !== 1)) return;
        if ("host" in st.votes) return; // un voto por persona y duelo, y no se cambia
        st.votes.host = m.c;
        if (!st.duel.mixed && this.allVoted()) this.closeVoting();
        await this.save(true); this.broadcast(); return;
      } else if (m.t === "kick") {
        const pid = String(m.pid || "");
        if (!(pid in st.names)) return;
        delete st.names[pid]; delete st.votes[pid]; delete st.who[pid];
        for (const s2 of this.sockets()) if (s2.att.role === "player" && s2.att.pid === pid) { try { s2.ws.send('{"t":"error","e":"fuera"}'); s2.ws.close(4000, "fuera"); } catch (e) {} }
        if (st.open && st.duel && !st.duel.mixed && this.allVoted()) this.closeVoting();
        if (st.open && st.mode === "mbc" && this.allVoted()) this.closeMbc();
      } else if (m.t === "close") {
        if (st.mode === "mbc") this.closeMbc(); else this.closeVoting();
      } else if (m.t === "result" && st.duel && m.id === st.duel.id && (m.w === st.duel.a || m.w === st.duel.b)) {
        if (st.open) this.closeVoting();
        st.result = { ...(st.result || { id: st.duel.id, votes: [0, 0] }), w: m.w, final: true };
      } else if (m.t === "champ" && isCard(m.id)) {
        st.champ = m.id; st.duel = null; st.open = false; st.result = null; st.idle = ""; st.mbc = null; st.mres = null;
        st.mode = "bt"; st.cr = null; this.priv = null; st.votes = {}; st.hand = [0, 0]; st.deadline = 0; st.phoneClosed = false;
      } else if (m.t === "idle") {
        st.duel = null; st.open = false; st.result = null; st.champ = null; st.idle = String(m.m || "").slice(0, 80);
        st.mode = "bt"; st.cr = null; st.mbc = null; st.mres = null; this.priv = null;
        st.votes = {}; st.hand = [0, 0]; st.deadline = 0; st.phoneClosed = false;
      } else return;
      await this.save(); this.broadcast(); return;
    }

    // Creativo: cada jugador dice quién es de la lista y escribe sus respuestas
    if (att.role === "player" && m.t === "who") {
      const i = Math.floor(+m.i);
      if (!(att.pid in st.names) || !(i >= 0 && i < (st.roster || []).length)) return;
      if (st.cr && Number.isInteger(st.cr.hi) && i === st.cr.hi) return; // el anfitrión juega en la pantalla principal
      // Un nombre, un móvil: si otro móvil conectado ya lo tiene, no; si era de alguien que se fue, se libera
      const on = new Set(this.connectedPlayers());
      const turno = st.cr && st.cr.turn === i && (st.cr.phase === "card" || st.cr.phase === "play");
      for (const [p, j] of Object.entries(st.who)) {
        if (j !== i || p === att.pid) continue;
        // Si es quien está representando, su sitio le espera aunque se le haya caído el móvil (si no, otro veía su carta)
        if (on.has(p) || turno) return err("cogido");
        delete st.who[p];
      }
      if (st.who[att.pid] === i) { this.sendPriv(ws); return; }
      st.who[att.pid] = i;
      await this.save(); this.broadcast(); this.sendPriv(ws); return;
    }
    // Quien representa actúa desde su móvil: sus pulsaciones van a la pantalla principal y sus trazos, a todos
    if (att.role === "player" && m.t === "act") {
      if (st.mode !== "cr" || !st.cr || st.who[att.pid] !== st.cr.turn || m.id !== st.cr.id) return;
      const now = Date.now(), last = this.lastAct.get(att.pid) || 0;
      if (now - last < 250) return;
      this.lastAct.set(att.pid, now);
      this.sendTo(a => a.role === "host", { t: "act", a: String(m.a || "").slice(0, 12), i: Math.max(0, Math.min(9, Math.floor(+m.i) || 0)), id: st.cr.id, ri: st.cr.turn });
      return;
    }
    if (att.role === "player" && m.t === "stroke") {
      if (st.mode !== "cr" || !st.cr || st.who[att.pid] !== st.cr.turn || m.id !== st.cr.id || !Array.isArray(m.ev) || m.ev.length > 300) return;
      const ev = this.keepStrokes(m.ev);
      if (!ev.length) return;
      this.sendTo(a => a.role === "host" || (a.role === "player" && a.pid !== att.pid), { t: "stroke", id: m.id, ev });
      return;
    }
    if (att.role === "player" && m.t === "guess") {
      if (st.mode !== "cr" || !st.cr || st.cr.phase !== "play" || m.id !== st.cr.id) return;
      const now = Date.now(), last = this.lastGuess.get(att.pid) || 0;
      if (now - last < 700) return;
      this.lastGuess.set(att.pid, now);
      const g = cleanGuess(m.g); if (!g) return;
      this.sendTo(a => a.role === "host", { t: "guess", pid: att.pid, ri: st.who[att.pid] ?? null, name: st.names[att.pid] || "", g });
      return;
    }
    // Mano alzada: quien lo sabe avisa y la pantalla principal decide quién habla primero
    if (att.role === "player" && m.t === "hand") {
      const ri = st.who[att.pid];
      if (st.mode !== "cr" || !st.cr || st.cr.kind === "ne" || st.cr.phase !== "play" || m.id !== st.cr.id || !Number.isInteger(ri) || ri === st.cr.turn) return;
      const now = Date.now(), last = this.lastGuess.get(att.pid) || 0;
      if (now - last < 400) return;
      this.lastGuess.set(att.pid, now);
      this.sendTo(a => a.role === "host", { t: "hand", pid: att.pid, ri, name: st.names[att.pid] || "" });
      return;
    }
    if (att.role === "player" && m.t === "mbcvote") {
      if (!(att.pid in st.names)) return;
      if (st.mode !== "mbc" || !st.open || !st.mbc || m.id !== st.mbc.id || !this.validMbc(m.v)) return;
      if (att.pid in st.votes) return; // una elección por persona y ronda, y no se cambia
      if (st.deadline && Date.now() > st.deadline + 300) return;
      st.votes[att.pid] = m.v.slice();
      if (this.allVoted()) this.closeMbc();
      await this.save(true); this.broadcast(); return;
    }
    if (att.role === "player" && m.t === "leave") {
      if (!(att.pid in st.names)) return;
      delete st.names[att.pid]; delete st.votes[att.pid]; delete st.who[att.pid];
      if (st.open && st.duel && !st.duel.mixed && this.allVoted()) this.closeVoting();
      if (st.open && st.mode === "mbc" && this.allVoted()) this.closeMbc();
      await this.save(); this.broadcast(); return;
    }

    if (att.role === "player" && m.t === "vote") {
      if (!(att.pid in st.names)) return;
      if (!st.open || !st.duel || m.id !== st.duel.id || (m.c !== 0 && m.c !== 1)) return;
      if (att.pid in st.votes) return; // un voto por persona y duelo, y no se cambia
      if (st.phoneClosed || (st.deadline && Date.now() > st.deadline + 300)) return; // fuera de tiempo
      st.votes[att.pid] = m.c;
      // Han votado todos los apuntados: se cierra sola (salvo si también se vota a mano)
      if (!st.duel.mixed && this.allVoted()) this.closeVoting();
      await this.save(true); this.broadcast(); return;
    }
  }

  async webSocketClose(ws) { this.broadcast(); }
  async webSocketError(ws) { this.broadcast(); }
}
