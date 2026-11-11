// movieRetos · «¿Qué vemos esta noche?» con lo que hay hoy en las plataformas (noviembre de 2026).
//
// La colección del juego es de clásicos y no sabe qué hay en las plataformas. Para decidir qué ver hace falta otro
// repertorio: lo más visto y los estrenos recientes de cada plataforma en España. Sale de TMDB (The Movie Database), cuya
// información de plataformas es de JustWatch.
//
// Condiciones de su API gratuita (https://developer.themoviedb.org/docs/faq), que hay que cumplir:
//   · solo para proyectos no comerciales (si la web llega a ganar dinero, hace falta su licencia o quitar esto);
//   · enseñar su logo y el aviso «This product uses the TMDB API but is not endorsed or certified by TMDB»;
//   · atribuir a JustWatch los datos de plataformas.
// No se usan sus carteles (la web no enseña carteles oficiales): solo título, año, géneros, sinopsis y dónde está.
//
// Cómo funciona: un cron (wrangler.jsonc) llama cada 20 minutos y refresca UNA plataforma, la que lleva más tiempo sin
// refrescar: 7 peticiones a TMDB y una fila guardada en el RankingStore. Así cada plataforma se renueva varias veces al
// día gastando muy poco (el plan gratuito da 50 subpeticiones y 10 ms de CPU por llamada). La web lee GET /api/quever.
// Sin la clave (el secreto TMDB_TOKEN del Worker) no hace nada y la web decide con la colección propia.
//
// Este archivo no usa nada de Cloudflare: son funciones puras que también prueba tools/test.js.

/* Las plataformas de España: [id en TMDB, nombre]. Los ids salen de GET /3/watch/providers/movie?watch_region=ES. */
export const PLATAFORMAS = [
  [8, "Netflix"],
  [119, "Prime Video"],
  [337, "Disney+"],
  [1899, "Max"],
  [149, "Movistar Plus+"],
  [63, "Filmin"],
  [350, "Apple TV+"],
  [1773, "SkyShowtime"],
];
export const REGION = "ES";
const MESES_NOVEDAD = 18;       // «novedad»: estrenada en los últimos 18 meses
const MAX_SINOPSIS = 220;
/* El listón (decisión de Diego, 11 nov 2026: «proponer solo aquellas que tengan cierta puntuación o votos»). Lo más visto
   de una plataforma incluye películas flojas que están de moda, así que se pide además una nota mínima y un mínimo de
   votos (una nota alta con cuatro votos no dice nada). Las novedades llevan menos tiempo y tienen menos votos: su listón
   es más bajo. La nota de TMDB va de 0 a 10; una película corriente ronda el 6,3. */
export const LISTON = { nota: 6.5, votos: 300, notaNov: 6, votosNov: 50 };
/* Cuántas páginas (de 20 películas) se piden por plataforma: hacen falta bastantes para que, al filtrar por categoría,
   sigan saliendo ocho. 5 + 2 = 7 peticiones por refresco (el plan gratuito da 50 por llamada). */
export const PAGINAS = 5, PAGINAS_NOV = 2;
export const CADUCA_MS = 3 * 24 * 3600 * 1000;   // una plataforma sin refrescar en 3 días deja de enseñarse (datos viejos)

const fechaAtras = (ahora, meses) => { const d = new Date(ahora); d.setUTCMonth(d.getUTCMonth() - meses); return d.toISOString().slice(0, 10); };

/* Las direcciones que se piden a TMDB para una plataforma: primero lo más visto que pasa el listón (PAGINAS) y después
   los estrenos recientes que pasan el suyo (PAGINAS_NOV). Siempre de más a menos visto. */
export function queverUrls(prov, ahora = Date.now()) {
  const base = "https://api.themoviedb.org/3/discover/movie?language=es-ES&region=" + REGION + "&watch_region=" + REGION +
    "&with_watch_providers=" + prov + "&with_watch_monetization_types=flatrate&include_adult=false&include_video=false&sort_by=popularity.desc";
  const top = base + "&vote_average.gte=" + LISTON.nota + "&vote_count.gte=" + LISTON.votos;
  const nov = base + "&vote_average.gte=" + LISTON.notaNov + "&vote_count.gte=" + LISTON.votosNov + "&primary_release_date.gte=" + fechaAtras(ahora, MESES_NOVEDAD);
  const out = [];
  for (let p = 1; p <= PAGINAS; p++) out.push(top + "&page=" + p);
  for (let p = 1; p <= PAGINAS_NOV; p++) out.push(nov + "&page=" + p);
  return out;
}

function recorta(t, max) {
  t = String(t || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const c = t.slice(0, max - 1), i = c.lastIndexOf(" ");
  return (i > max * 0.6 ? c.slice(0, i) : c).replace(/[\s,;:.]+$/, "") + "…";
}

/* Lo que devuelve TMDB (las respuestas, en el orden de queverUrls), en pequeño:
   [id, título, año, [géneros], sinopsis, popularidad, nota, novedad (0/1)]. Sin carteles ni nada más.
   El listón se vuelve a mirar aquí, por si TMDB no hiciera caso de algún filtro. */
export function queverCompacta(respuestas) {
  const vistos = new Map();
  respuestas.forEach((r, k) => {
    const nov = k >= PAGINAS ? 1 : 0, notaMin = nov ? LISTON.notaNov : LISTON.nota, votosMin = nov ? LISTON.votosNov : LISTON.votos;
    for (const m of (r && Array.isArray(r.results) ? r.results : [])) {
      if (!m || !Number.isInteger(m.id) || m.adult || typeof m.title !== "string" || !m.title.trim()) continue;
      const anio = +String(m.release_date || "").slice(0, 4);
      if (!(anio > 1880 && anio < 2100)) continue;
      if (!(+m.vote_average >= notaMin) || !(+m.vote_count >= votosMin)) continue;
      const ya = vistos.get(m.id);
      if (ya) { if (nov) ya[7] = 1; continue; }
      vistos.set(m.id, [m.id, recorta(m.title, 90), anio, (Array.isArray(m.genre_ids) ? m.genre_ids : []).filter(Number.isInteger).slice(0, 4),
        recorta(m.overview, MAX_SINOPSIS), Math.round((+m.popularity || 0) * 10) / 10, Math.round((+m.vote_average || 0) * 10) / 10, nov]);
    }
  });
  return [...vistos.values()];
}

/* Las filas guardadas (una por plataforma: {prov, at, films}) en un solo documento para la web:
   {v, at, plats:[[id, nombre]], films:[[id, título, año, [géneros], sinopsis, popularidad, nota, novedad, [plataformas]]]} */
export function queverMezcla(filas, ahora = Date.now()) {
  const nombres = new Map(PLATAFORMAS), por = new Map(), plats = [];
  let at = 0;
  for (const [id] of PLATAFORMAS) {
    const f = filas.find(x => x && x.prov === id);
    if (!f || !Array.isArray(f.films) || !f.films.length || ahora - f.at > CADUCA_MS) continue;
    plats.push([id, nombres.get(id)]); at = Math.max(at, f.at);
    for (const m of f.films) {
      const ya = por.get(m[0]);
      if (ya) { ya[8].push(id); if (m[7]) ya[7] = 1; ya[5] = Math.max(ya[5], m[5]); }
      else por.set(m[0], [m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7] ? 1 : 0, [id]]);
    }
  }
  const films = [...por.values()].sort((a, b) => b[5] - a[5]);
  return { v: 1, at, plats, films };
}

/* Qué plataforma toca refrescar: la que no tiene datos o la que lleva más tiempo. null si la más antigua es de hace menos de «minMs». */
export function queverSiguiente(filas, ahora = Date.now(), minMs = 0) {
  let peor = null, edad = -1;
  for (const [id] of PLATAFORMAS) {
    const f = filas.find(x => x && x.prov === id);
    const e = f ? ahora - f.at : Infinity;
    if (e > edad) { edad = e; peor = id; }
  }
  return edad >= minMs ? peor : null;
}

/* Refresca una plataforma: pide a TMDB y devuelve sus películas en pequeño, o null si algo falla (se queda lo que había) */
export async function queverPide(prov, token, pide = fetch, ahora = Date.now()) {
  const res = await Promise.all(queverUrls(prov, ahora).map(async u => {
    try {
      const r = await pide(u, { headers: { authorization: "Bearer " + token, accept: "application/json" } });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }));
  if (!res[0] || !Array.isArray(res[0].results)) return null;   // sin la lista principal no se toca nada
  const films = queverCompacta(res);
  return films.length ? films : null;
}
