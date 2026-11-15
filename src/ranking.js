// movieRetos · /ranking: la clasificación como página de verdad, para buscadores y para compartir.
//
// El juego es una sola dirección hecha con JavaScript, así que lo más propio que tiene (el ranking votado duelo a duelo y
// las fichas de las películas) no se podía buscar ni enlazar. Esta página lo enseña en HTML: sin scripts, con los mismos
// datos y el mismo orden que la clasificación del juego (adjElo, ver app.js).
//
// La hace el Worker con lo que ya hay: las estadísticas del RankingStore, y los títulos y las fichas de los archivos
// estáticos (peliculas.js y fichas.json, leídos una vez por arranque). En el borde se guarda 1 hora: los buscadores y las
// visitas no gastan consultas a la base de datos.

export const MIN_DUELOS = 3;   // con menos, una película todavía no sale en la lista (un 1–0 no dice nada)
const TOP = 50, TOP_FAM = 10, DATO_HASTA = 10;
const ADJ_K = 10;       // el mismo de app.js: el Elo se encoge hacia 1500 con pocos duelos
export const HORA = 3600;

/* La dirección de la página de cada película: /pelicula/az030-titanic. La misma regla en tools/sitemap.js y en app.js. */
export const slug = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
export const peliPath = (id, t) => "/pelicula/" + id + (slug(t) ? "-" + slug(t) : "");
export const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const pad3 = n => String(n).padStart(3, "0");
export const adjElo = s => { const n = s.w + s.l; return 1500 + (s.elo - 1500) * n / (n + ADJ_K); };

/* Lee PELICULAS y RETIRADAS de peliculas.js (son listas con forma de JSON; aquí no se puede ejecutar código) */
export function parseFilms(src) {
  const by = new Map(), retired = new Set();
  const block = name => { const a = src.indexOf("const " + name + " = "); if (a < 0) return ""; const i = src.indexOf("[", a), j = src.indexOf("\n];", i); return i < 0 || j < 0 ? "" : src.slice(i, j + 2); };
  try {
    for (const r of JSON.parse(block("PELICULAS"))) {
      if (!Array.isArray(r) || typeof r[2] !== "string") continue;
      by.set(r[0] + pad3(r[1]), { t: r[2], y: +r[3] || 0, d: String(r[4] || ""), o: +r[5] || 0, g: String(r[6] || "").split("+").filter(Boolean), fam: /(^|\+)fam(\+|$)/.test(String(r[6] || "")) });
    }
  } catch (e) {}
  for (const m of block("RETIRADAS").matchAll(/"([a-z]{2}\d{3})"/g)) retired.add(m[1]);
  // Recomendadas ({id: frase}, con comentarios: se leen con una expresión) y descubrimientos (lista de ids)
  const rec = new Map(), desc = new Set();
  const a = src.indexOf("const RECOMENDADAS = {"), z = a < 0 ? -1 : src.indexOf("\n};", a);
  if (a >= 0 && z > a) for (const m of src.slice(a, z).matchAll(/"([a-z]{2}\d{3})":\s*"((?:[^"\\]|\\.)*)"/g)) rec.set(m[1], m[2].replace(/\\"/g, '"'));
  for (const m of block("DESCUBRIMIENTOS").matchAll(/"([a-z]{2}\d{3})"/g)) desc.add(m[1]);
  return { by, retired, rec, desc };
}

/* De los datos del ranking (los de /api/ranking) a lo que enseña la página */
export function buildModel(rank, data, now) {
  const fichas = data.fichas || {};
  const rows = (Array.isArray(rank && rank.films) ? rank.films : [])
    .map(r => ({ id: r[0], elo: +r[1] || 1500, w: +r[2] || 0, l: +r[3] || 0 }))
    .filter(s => data.by.has(s.id) && !data.retired.has(s.id) && s.w + s.l >= MIN_DUELOS)
    .sort((a, b) => adjElo(b) - adjElo(a) || b.w - a.w || (a.id < b.id ? -1 : 1));
  const item = (s, i) => {
    const f = data.by.get(s.id), fx = fichas[s.id] || {};
    return { pos: i + 1, id: s.id, t: f.t, y: f.y, d: f.d, w: s.w, n: s.w + s.l, pct: Math.round(100 * s.w / (s.w + s.l)), desc: typeof fx.d === "string" ? fx.d : "", dato: i < DATO_HASTA && typeof fx.x === "string" ? fx.x : "" };
  };
  const seen = new Set(), champs = [];
  for (const c of Array.isArray(rank && rank.champs) ? rank.champs : []) {
    const f = data.by.get(c[0]);
    if (!f || data.retired.has(c[0]) || seen.has(c[0])) continue;
    seen.add(c[0]); champs.push({ t: f.t, y: f.y, size: +c[1] || 0 });
    if (champs.length >= 6) break;
  }
  const totals = (rank && rank.totals) || {};
  return {
    duels: +totals.duels || 0, done: +totals.done || 0,
    top: rows.slice(0, TOP).map(item),
    fam: rows.filter(s => data.by.get(s.id).fam).slice(0, TOP_FAM).map(item),
    champs, now,
  };
}

/* Fecha y hora de España, a mano: Intl tarda unos 12 ms la primera vez y el plan gratuito da 10 ms de CPU por visita.
   Horario de verano (UTC+2) del último domingo de marzo al último de octubre, a la 1:00 UTC; el resto, UTC+1. */
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const ultimoDomingo = (y, mes) => { const d = new Date(Date.UTC(y, mes + 1, 0, 1)); return d.getTime() - d.getUTCDay() * 864e5; };
export function fecha(ms) {
  const y = new Date(ms).getUTCFullYear();
  const verano = ms >= ultimoDomingo(y, 2) && ms < ultimoDomingo(y, 9);
  const d = new Date(ms + (verano ? 2 : 1) * 36e5);
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}, a las ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}
export const duelos = n => n === 1 ? "1 duelo" : num(n) + " duelos";

export const CSS = `
:root{color-scheme:dark;--sala:#1a1324;--sala-2:#251d30;--sala-3:#322b3f;--linea:#453c52;--texto:#e8e2d7;--texto-2:#bdb7ca;--texto-3:#a19bab;--neon:#ff7a45;--neon-btn:#f26a2e;--tinta:#1b0f08;--osd:#a9e4c4;--oro:#f4b41a}
*,*::before,*::after{box-sizing:border-box}
html{background:var(--sala);-webkit-text-size-adjust:100%}
body{margin:0;background:radial-gradient(120% 34rem at 50% -8rem,#37274d 0%,transparent 60%),var(--sala);color:var(--texto);font-family:'Figtree',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:16px;line-height:1.5}
a{color:inherit}
.wrap{max-width:760px;margin:0 auto;padding:max(14px,env(safe-area-inset-top,0px)) 16px calc(48px + env(safe-area-inset-bottom,0px))}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0 26px}
.logo{display:flex;align-items:center;width:168px;min-height:44px}
.logo img{display:block;width:100%;height:auto}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:14px 24px;border-radius:14px;background:var(--neon-btn);color:var(--tinta);font-weight:800;font-size:18px;text-decoration:none;box-shadow:0 8px 26px #f26a2e44}
.btn.sm{min-height:44px;padding:10px 18px;font-size:15px;border-radius:999px;box-shadow:none}
.btn svg{width:18px;height:18px;flex:none}
.eyebrow{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-family:'VT323',ui-monospace,monospace;font-size:19px;letter-spacing:.12em;text-transform:uppercase;color:var(--osd)}
.eyebrow::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--osd);box-shadow:0 0 10px var(--osd)}
h1{font-family:'Big Shoulders Display',Impact,sans-serif;font-weight:900;font-size:clamp(40px,11.5vw,68px);line-height:.9;text-transform:uppercase;margin:0 0 14px;text-wrap:balance}
h1 em{font-style:normal;color:var(--neon)}
.lead{max-width:60ch;margin:0 0 22px;color:var(--texto-2);font-size:17px;text-wrap:pretty}
.lead strong{color:var(--texto)}
.cta{display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px;margin:0 0 8px}
.cta small{color:var(--texto-3);font-size:14px}
section{padding:34px 0 0}
h2{font-family:'Big Shoulders Display',Impact,sans-serif;font-weight:800;font-size:clamp(30px,8vw,40px);line-height:1;text-transform:uppercase;margin:0 0 4px}
.sub{margin:0 0 14px;color:var(--texto-3);font-size:14px}
ol{list-style:none;margin:0;padding:0}
.f{display:grid;grid-template-columns:3.1rem minmax(0,1fr);column-gap:12px;padding:16px 0;border-top:1px solid var(--linea)}
.f:last-child{border-bottom:1px solid var(--linea)}
.n{font-family:'Big Shoulders Display',Impact,sans-serif;font-weight:900;font-size:40px;line-height:.9;color:var(--texto-3);font-variant-numeric:tabular-nums}
.f:nth-child(-n+3) .n{color:var(--oro)}
h3{margin:0;font-family:'Big Shoulders Display',Impact,sans-serif;font-weight:800;font-size:27px;line-height:1;text-transform:uppercase;text-wrap:balance}
.m{margin:5px 0 0;font-family:'Courier Prime','Courier New',monospace;font-size:14px;color:var(--texto-2)}
.s{margin:8px 0 0;display:flex;align-items:center;gap:10px;font-size:14px;color:var(--texto-2)}
.s b{color:var(--texto);font-weight:800}
.bar{flex:none;width:72px;height:6px;border-radius:99px;background:var(--sala-3);overflow:hidden}
.bar i{display:block;height:100%;border-radius:99px;background:var(--neon)}
.d{margin:8px 0 0;color:var(--texto-2);font-size:15px;text-wrap:pretty}
.x{margin:8px 0 0;padding:10px 12px;border-radius:10px;background:var(--sala-2);border:1px solid var(--linea);font-size:14px;color:var(--texto-2)}
.x b{display:block;margin-bottom:2px;font-family:'VT323',ui-monospace,monospace;font-weight:400;font-size:16px;letter-spacing:.1em;text-transform:uppercase;color:var(--osd)}
.champs{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}
.champs li{padding:9px 14px;border-radius:999px;background:var(--sala-2);border:1px solid var(--linea);font-weight:700;font-size:15px}
.champs small{font-weight:500;color:var(--texto-3)}
.how p{max-width:64ch;margin:0 0 12px;color:var(--texto-2);text-wrap:pretty}
.how strong{color:var(--texto)}
.end{margin-top:38px;padding:26px 20px;border-radius:18px;background:var(--sala-2);border:1px solid var(--linea);text-align:center}
.end p{margin:0 auto 16px;max-width:38ch;font-size:17px;text-wrap:balance}
footer{margin-top:34px;padding-top:18px;border-top:1px solid var(--linea);color:var(--texto-3);font-size:14px}
footer nav{display:flex;flex-wrap:wrap;gap:4px 18px;margin-bottom:10px}
footer a{display:inline-flex;align-items:center;min-height:44px;color:var(--texto-2);font-weight:600;text-underline-offset:3px}
footer p{margin:0 0 8px;max-width:64ch}
a:focus-visible{outline:3px solid var(--texto);outline-offset:3px;border-radius:6px}
h3 a.fl{text-decoration:none}
h3 a.fl:hover{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}
@media (min-width:700px){
  .wrap{padding-inline:24px}
  .f{grid-template-columns:4.4rem minmax(0,1fr);column-gap:18px;padding:20px 0}
  .n{font-size:54px}
  h3{font-size:32px}
  .d{font-size:16px}
}
`;

export const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';

function filmHTML(f) {
  return `<li class="f"><span class="n" aria-hidden="true">${f.pos}</span><div><h3><a class="fl" href="${peliPath(f.id, f.t)}">${esc(f.t)}</a></h3>
<p class="m">${f.y ? f.y + " · " : ""}${esc(f.d)}</p>
<p class="s"><span class="bar" aria-hidden="true"><i style="width:${f.pct}%"></i></span><span><b>${f.pct} %</b> de duelos ganados · ${f.w} de ${f.n}</span></p>${f.desc ? `
<p class="d">${esc(f.desc)}</p>` : ""}${f.dato ? `
<p class="x"><b>Dato de videoclub</b>${esc(f.dato)}</p>` : ""}</div></li>`;
}

export function renderPage(m, origin) {
  const url = origin + "/ranking", n = m.top.length;
  const joven = m.duels < 5000;
  const title = n ? `Ranking de películas: las ${n} que más duelos ganan · movieRetos` : "Ranking de películas · movieRetos";
  const desc = n
    ? `El ranking de movieRetos no lo vota la crítica: dos películas se enfrentan y la gente elige una. Con ${duelos(m.duels)} votados, manda ${m.top[0].t}${n > 2 ? `, por delante de ${m.top[1].t} y ${m.top[2].t}` : ""}.`
    : "El ranking de movieRetos no lo vota la crítica: dos películas se enfrentan y la gente elige una. Todavía se está estrenando.";
  const ld = {
    "@context": "https://schema.org", "@type": "ItemList", name: "Ranking de películas de movieRetos", url, numberOfItems: n,
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    itemListElement: m.top.map(f => ({ "@type": "ListItem", position: f.pos, item: Object.assign({ "@type": "Movie", name: f.t }, f.y ? { datePublished: String(f.y) } : {}) })),
  };
  const lead = n
    ? `Aquí no vota la crítica. En movieRetos se enfrentan dos películas y la gente elige una, hasta coronar a una campeona. Este es el orden después de <strong>${duelos(m.duels)}</strong>${m.done ? ` y ${num(m.done)} ${m.done === 1 ? "batalla terminada" : "batallas terminadas"}` : ""}.${joven ? " Es un ranking joven: hoy tu voto todavía mueve el podio." : ""}`
    : "Aquí no vota la crítica. En movieRetos se enfrentan dos películas y la gente elige una, hasta coronar a una campeona. El ranking se está estrenando: todavía no hay películas con duelos suficientes para ordenarlas.";
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#1a1324">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="movieRetos">
<meta property="og:locale" content="es_ES">
<meta property="og:title" content="${esc(n ? `Las ${n} películas que más duelos ganan` : "El ranking de películas de movieRetos")}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(origin)}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<link rel="preload" href="/fonts/big-shoulders-display-latin-900-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
<header><a class="logo" href="/" aria-label="movieRetos, ir al juego"><img src="/logo/logo.svg" alt="movieRetos" width="1580" height="400"></a><a class="btn sm" href="/">${PLAY}Jugar</a></header>
<main>
<p class="eyebrow">Ranking en directo${m.duels ? " · " + duelos(m.duels) : ""}</p>
<h1>Las películas que más <em>duelos</em> ganan</h1>
<p class="lead">${lead}</p>
<p class="cta"><a class="btn" href="/">${PLAY}Vota tú: partida rápida</a><small>16 películas · unos 5 min · gratis y sin registro</small></p>
${n ? `<section aria-labelledby="top">
<h2 id="top">Las ${n} primeras</h2>
<p class="sub">Solo cuentan las películas con ${MIN_DUELOS} duelos o más.${m.now ? " Actualizado el " + esc(fecha(m.now)) + "." : ""}</p>
<ol>
${m.top.map(filmHTML).join("\n")}
</ol>
</section>` : ""}
${m.fam.length >= 3 ? `<section aria-labelledby="fam">
<h2 id="fam">Para ver en familia</h2>
<p class="sub">Las que mejor van entre las películas para todos los públicos.</p>
<ol>
${m.fam.map((f, i) => filmHTML(Object.assign({}, f, { pos: i + 1, dato: "" }))).join("\n")}
</ol>
</section>` : ""}
${m.champs.length ? `<section aria-labelledby="camp">
<h2 id="camp">Últimas campeonas</h2>
<p class="sub">Las ganadoras de las batallas más recientes.</p>
<ul class="champs">${m.champs.map(c => `<li>${esc(c.t)}${c.y ? ` <small>(${c.y})</small>` : ""}${c.size ? ` <small>· entre ${c.size}</small>` : ""}</li>`).join("")}</ul>
</section>` : ""}
<section class="how" aria-labelledby="como">
<h2 id="como">Cómo se hace este ranking</h2>
<p><strong>Un duelo, un voto.</strong> En cada batalla salen películas al azar, de dos en dos. Quien juega elige una y la otra queda eliminada, ronda a ronda, hasta que solo queda la campeona.</p>
<p><strong>No vale lo mismo ganar a cualquiera.</strong> Cada duelo mueve unos puntos de la que pierde a la que gana, como en el ajedrez: ganarle a una película de las de arriba da más que ganarle a una de las de abajo.</p>
<p><strong>Pocos duelos pesan poco.</strong> Una película que ha ganado sus dos únicos duelos no adelanta a otra que ha ganado veinte de veinticuatro. Por eso aquí solo salen las que ya han jugado ${MIN_DUELOS} veces o más, y el orden se va asentando con cada voto.</p>
</section>
<div class="end"><p>¿No estás de acuerdo con el orden? Se arregla votando.</p><a class="btn" href="/">${PLAY}Jugar una batalla</a></div>
</main>
<footer>
<nav aria-label="Más"><a href="/">Inicio de movieRetos</a><a href="/?reto">Reto del día</a><a href="/legal">Aviso legal y privacidad</a></nav>
<p>movieRetos es un juego de películas para jugar en casa desde el móvil: batallas a votación, el reto del día, cartelera, mímica con dado y personajes de cine.</p>
<p>Proyecto independiente, sin relación con los estudios. Las películas son de sus titulares; aquí solo se nombran para jugar con ellas.</p>
</footer>
</div>
</body>
</html>
`;
}

/* Películas y fichas, leídas de los archivos estáticos una vez por arranque del Worker */
let DATA = null;
export async function loadData(env, origin) {
  if (DATA) return DATA;
  const get = p => env.ASSETS.fetch(new Request(origin + p, { method: "GET" })).then(r => (r.ok ? r.text() : "")).catch(() => "");
  const [src, fichas] = await Promise.all([get("/peliculas.js"), get("/fichas.json")]);
  const data = parseFilms(src);
  try { data.fichas = JSON.parse(fichas); } catch (e) { data.fichas = {}; }
  if (data.by.size) DATA = data;   // si no han llegado las películas, se vuelve a intentar en la siguiente visita
  return data;
}

export async function rankingPage(request, env, ctx, url, stub, local) {
  const cache = caches.default, key = new Request(url.origin + "/ranking", { method: "GET" });
  if (!local) { const hit = await cache.match(key); if (hit) return hit; }
  let rank = null;
  try { const r = await stub.fetch("https://do/ranking"); if (r.ok) rank = await r.json(); } catch (e) {}
  const data = await loadData(env, url.origin);
  if (!rank || !data.by.size) {
    // Sin datos no se guarda nada ni se da por buena: que el buscador vuelva más tarde
    return new Response("<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Ranking · movieRetos</title><body style=\"margin:0;padding:32px 20px;background:#1a1324;color:#e8e2d7;font-family:system-ui,sans-serif\"><h1>El ranking no está disponible ahora mismo</h1><p>Vuelve a probar en unos minutos, o <a style=\"color:#ff7a45\" href=\"/\">ve al juego</a>.</p></body></html>",
      { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "600" } });
  }
  const res = new Response(renderPage(buildModel(rank, data, Date.now()), url.origin), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": local ? "no-store" : "public, max-age=" + HORA },
  });
  if (!local) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
