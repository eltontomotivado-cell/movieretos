// movieRetos · /pelicula/<id>-<título>: una página por película, para buscadores y para compartir.
//
// Lo propio de movieRetos (el puesto votado duelo a duelo, su bestia negra, su víctima favorita y sus derbis) solo se
// veía dentro del juego. Aquí sale en HTML, sin scripts y con el mismo diseño que /ranking: la ficha («de qué va» y el
// dato de videoclub), la recomendación del videoclub si la tiene, sus rivales (con enlace a sus páginas) y otras
// películas de la misma dirección o del mismo género. Se guarda 1 hora en el borde, como /ranking.
//
// Las retiradas y los ids que no existen dan la página de error. Un título mal escrito en la dirección lleva (301) a la
// buena: /pelicula/az030 → /pelicula/az030-titanic.

import { esc, num, adjElo, duelos, CSS, PLAY, HORA, MIN_DUELOS, loadData, fecha, peliPath } from "./ranking.js";

const GENEROS = { com: "Comedia", acc: "Acción y aventura", mie: "Miedo y suspense", cf: "Ciencia ficción y fantasía", dra: "Drama",
  rom: "Romance", cri: "Crimen y mafia", ani: "Animación", his: "Historia y guerra", mus: "Música y baile", fam: "Para toda la familia" };
const PATH_RE = /^\/pelicula\/([a-z]{2}\d{3})(?:-([a-z0-9-]*))?\/?$/;

const CSS_PELI = `
.meta{margin:0 0 18px;font-family:'Courier Prime','Courier New',monospace;font-size:16px;color:var(--texto-2)}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 22px;padding:0;list-style:none}
.chips li{padding:6px 12px;border-radius:999px;background:var(--sala-2);border:1px solid var(--linea);font-size:14px;font-weight:700;color:var(--texto-2)}
.chips li.rec{background:var(--oro);border-color:var(--oro);color:var(--tinta)}
.chips li.desc{background:#c6e84a;border-color:#c6e84a;color:var(--tinta)}
.nums{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 8px}
.num{padding:14px 12px;border-radius:14px;background:var(--sala-2);border:1px solid var(--linea)}
.num b{display:block;font-family:'Big Shoulders Display',Impact,sans-serif;font-weight:900;font-size:40px;line-height:.95;font-variant-numeric:tabular-nums}
.num span{display:block;margin-top:4px;font-size:14px;color:var(--texto-2)}
.num.oro b{color:var(--oro)}
.ficha{max-width:62ch;margin:0;font-size:17px;color:var(--texto);text-wrap:pretty}
.rec-box{margin:14px 0 0;padding:14px 16px;border-radius:14px;background:#f4b41a1a;border:1px solid #f4b41a66}
.rec-box b{display:block;margin-bottom:4px;font-family:'VT323',ui-monospace,monospace;font-weight:400;font-size:18px;letter-spacing:.1em;text-transform:uppercase;color:var(--oro)}
.riv{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.riv li{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;background:var(--sala-2);border:1px solid var(--linea)}
.riv small{display:block;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--texto-3)}
.riv a{display:block;font-weight:800;font-size:17px;text-underline-offset:3px}
.riv .sc{margin-left:auto;flex:none;font-family:'Big Shoulders Display',Impact,sans-serif;font-weight:900;font-size:26px;font-variant-numeric:tabular-nums;color:var(--oro)}
.mas{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}
.mas a{display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border-radius:999px;background:var(--sala-2);border:1px solid var(--linea);font-weight:700;font-size:15px;text-decoration:none}
.mas small{margin-left:6px;font-weight:500;color:var(--texto-3)}
@media (min-width:700px){ .nums{grid-template-columns:repeat(4,minmax(0,1fr))} }
`;

/* Puesto de cada película con el mismo orden que /ranking y la clasificación del juego */
function puestos(rank, data) {
  const rows = (Array.isArray(rank && rank.films) ? rank.films : [])
    .map(r => ({ id: r[0], elo: +r[1] || 1500, w: +r[2] || 0, l: +r[3] || 0, titles: +r[4] || 0 }))
    .filter(s => data.by.has(s.id) && !data.retired.has(s.id));
  const st = new Map(rows.map(s => [s.id, s]));
  const pos = new Map();
  rows.filter(s => s.w + s.l >= MIN_DUELOS).sort((a, b) => adjElo(b) - adjElo(a) || b.w - a.w || (a.id < b.id ? -1 : 1)).forEach((s, i) => pos.set(s.id, i + 1));
  return { st, pos };
}

const link = (data, id) => { const f = data.by.get(id); return f ? `<a href="${peliPath(id, f.t)}">${esc(f.t)}</a>` : ""; };
const enJuego = (data, id) => data.by.has(id) && !data.retired.has(id);

export function renderPeli(id, data, rank, film, origin, now) {
  const f = data.by.get(id), fx = (data.fichas || {})[id] || {};
  const { st, pos } = puestos(rank, data);
  const s = st.get(id), p = pos.get(id) || 0, n = s ? s.w + s.l : 0, pct = n ? Math.round(100 * s.w / n) : 0;
  const url = origin + peliPath(id, f.t);
  const desc = typeof fx.d === "string" ? fx.d : "", dato = typeof fx.x === "string" ? fx.x : "";
  const rec = data.rec.get(id) || "", descub = data.desc.has(id) || id.startsWith("im");
  const generos = f.g.map(g => GENEROS[g]).filter(Boolean);
  const metaDesc = (p ? `Nº ${p} en el ranking de movieRetos. ` : "") + (desc || `${f.t} (${f.y}), de ${f.d}.`);

  // Rivales: bestia negra, víctima favorita y derbis (solo películas en juego)
  const nem = film && film.nemesis && enJuego(data, film.nemesis.id) && film.nemesis.c > 0 ? film.nemesis : null;
  const vic = film && film.victim && enJuego(data, film.victim.id) && film.victim.c > 0 ? film.victim : null;
  const ders = (film && Array.isArray(film.derbis) ? film.derbis : []).filter(x => Array.isArray(x) && enJuego(data, x[0]) && x[1] + x[2] >= 2 && x[0] !== (nem && nem.id) && x[0] !== (vic && vic.id)).slice(0, 4);
  const veces = c => c === 1 ? "1 vez" : c + " veces";
  const riv = [
    nem ? `<li><span><small>Su bestia negra · la ha eliminado ${veces(nem.c)}</small>${link(data, nem.id)}</span></li>` : "",
    vic ? `<li><span><small>Su víctima favorita · la ha eliminado ${veces(vic.c)}</small>${link(data, vic.id)}</span></li>` : "",
    ...ders.map(x => `<li><span><small>Derbi · ${duelos(x[1] + x[2])}</small>${link(data, x[0])}</span><span class="sc">${x[1]}–${x[2]}</span></li>`),
  ].join("");

  // Más películas: primero de la misma dirección; si no hay, del mismo género (las mejor colocadas)
  const otras = [...data.by.keys()].filter(k => k !== id && enJuego(data, k));
  let masT = "", mas = [];
  if (f.d) { mas = otras.filter(k => data.by.get(k).d === f.d); masT = "De la misma dirección"; }
  if (!mas.length && f.g.length) { const g = f.g.find(x => x !== "fam") || f.g[0]; mas = otras.filter(k => data.by.get(k).g.includes(g)); masT = GENEROS[g] ? "Más de " + GENEROS[g].toLowerCase() : "Más películas"; }
  mas = mas.sort((a, b) => (pos.get(a) || 1e6) - (pos.get(b) || 1e6) || data.by.get(a).t.localeCompare(data.by.get(b).t, "es")).slice(0, 8);

  const ld = Object.assign({ "@context": "https://schema.org", "@type": "Movie", name: f.t, url },
    f.y ? { datePublished: String(f.y) } : {}, f.d ? { director: f.d.split(/\s*(?:,| y )\s*/).filter(Boolean).map(name => ({ "@type": "Person", name })) } : {},
    desc ? { description: desc } : {}, generos.length ? { genre: generos } : {});
  const title = `${f.t} (${f.y})${p ? `: Nº ${p} en el ranking` : ""} · movieRetos`;
  const nums = n ? `<div class="nums">
<div class="num oro"><b>${p ? "Nº " + p : "–"}</b><span>${p ? "en el ranking" : `necesita ${MIN_DUELOS} duelos`}</span></div>
<div class="num"><b>${pct} %</b><span>de duelos ganados</span></div>
<div class="num"><b>${s.w}–${s.l}</b><span>ganados y perdidos</span></div>
<div class="num"><b>${num(s.titles)}</b><span>${s.titles === 1 ? "batalla ganada" : "batallas ganadas"}</span></div>
</div>` : `<p class="lead">Todavía no ha jugado ningún duelo. <strong>Estrénala tú:</strong> sale al azar en las batallas.</p>`;

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(metaDesc.slice(0, 300))}">
<meta name="theme-color" content="#1a1324">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta property="og:type" content="video.movie">
<meta property="og:site_name" content="movieRetos">
<meta property="og:locale" content="es_ES">
<meta property="og:title" content="${esc(f.t + (p ? ` · Nº ${p} en movieRetos` : " · movieRetos"))}">
<meta property="og:description" content="${esc(metaDesc.slice(0, 300))}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(origin)}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<link rel="preload" href="/fonts/big-shoulders-display-latin-900-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<style>${CSS}${CSS_PELI}</style>
</head>
<body>
<div class="wrap">
<header><a class="logo" href="/" aria-label="movieRetos, ir al juego"><img src="/logo/logo.svg" alt="movieRetos" width="1580" height="400"></a><a class="btn sm" href="/">${PLAY}Jugar</a></header>
<main>
<p class="eyebrow">Ficha del videoclub${p ? " · Nº " + p : ""}</p>
<h1>${esc(f.t)}</h1>
<p class="meta">${f.y ? f.y + " · " : ""}${esc(f.d)}${f.o ? ` · ${f.o} Óscar` : ""}</p>
${generos.length || rec || descub ? `<ul class="chips">${rec ? `<li class="rec">★ Recomendada por el videoclub</li>` : ""}${descub && !rec ? `<li class="desc">Descubrimiento del videoclub</li>` : ""}${generos.map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
${nums}
${desc ? `<section aria-labelledby="dq">
<h2 id="dq">De qué va</h2>
<p class="ficha">${esc(desc)}</p>${rec ? `
<p class="rec-box"><b>El videoclub recomienda</b>${esc(rec)}</p>` : ""}${dato ? `
<p class="x"><b>Dato de videoclub</b>${esc(dato)}</p>` : ""}
</section>` : ""}
${riv ? `<section aria-labelledby="rv">
<h2 id="rv">Sus rivales</h2>
<p class="sub">Con quién se ha cruzado en las batallas de toda la gente.</p>
<ul class="riv">${riv}</ul>
</section>` : ""}
<div class="end"><p>${p ? `¿Se merece el Nº ${p}? Ponla a prueba.` : "¿Dónde la pondrías tú? Ponla a prueba."}</p><a class="btn" href="/?peli=${id}">${PLAY}Abrirla en el juego</a></div>
${mas.length ? `<section aria-labelledby="ms">
<h2 id="ms">${esc(masT)}</h2>
<ul class="mas">${mas.map(k => { const g = data.by.get(k); return `<li><a href="${peliPath(k, g.t)}">${esc(g.t)}<small>${g.y}</small></a></li>`; }).join("")}</ul>
</section>` : ""}
<p class="sub" style="margin-top:28px">${rank && rank.totals && rank.totals.duels ? `Con ${duelos(+rank.totals.duels)} votados en movieRetos.` : ""}${now ? " Actualizado el " + esc(fecha(now)) + "." : ""} <a href="/ranking">Ver el ranking entero</a></p>
</main>
<footer>
<nav aria-label="Más"><a href="/">Inicio de movieRetos</a><a href="/ranking">Ranking</a><a href="/?reto">Reto del día</a><a href="/legal">Aviso legal y privacidad</a></nav>
<p>movieRetos es un juego de películas para jugar en casa desde el móvil: batallas a votación, el reto del día, cartelera, mímica con dado y personajes de cine.</p>
<p>Proyecto independiente, sin relación con los estudios. Las películas son de sus titulares; aquí solo se nombran para jugar con ellas.</p>
</footer>
</div>
</body>
</html>
`;
}

export async function peliPage(request, env, ctx, url, stub, local) {
  const m = PATH_RE.exec(url.pathname);
  const notFound = () => env.ASSETS.fetch(new Request(url.origin + "/pagina-que-no-existe", { method: "GET" }));
  if (!m) return notFound();
  const data = await loadData(env, url.origin);
  const id = m[1], f = data.by.get(id);
  if (!data.by.size) return new Response("La página no está disponible ahora mismo. Vuelve a probar en unos minutos.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "retry-after": "600" } });
  if (!f || data.retired.has(id)) return notFound();
  const path = peliPath(id, f.t);
  if (url.pathname !== path) return Response.redirect(url.origin + path, 301);
  const cache = caches.default, key = new Request(url.origin + path, { method: "GET" });
  if (!local) { const hit = await cache.match(key); if (hit) return hit; }
  let rank = null, film = null;
  try {
    const [r, fl] = await Promise.all([stub.fetch("https://do/ranking"), stub.fetch("https://do/film?id=" + id)]);
    if (r.ok) rank = await r.json();
    if (fl.ok) film = await fl.json();
  } catch (e) {}
  // Sin datos del ranking la página sale igual (la ficha vale por sí sola), pero no se guarda en el borde
  const ok = !!rank;
  const res = new Response(renderPeli(id, data, rank, film, url.origin, ok ? Date.now() : 0), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": local || !ok ? "no-store" : "public, max-age=" + HORA },
  });
  if (!local && ok) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
