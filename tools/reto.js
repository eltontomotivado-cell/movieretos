// Calendario del Reto del día: public/reto.json
// Cada día tiene una película para el Neón y un duelo, iguales para todo el mundo.
//
//   node tools/reto.js            → rehace los días a partir de mañana (hoy y el pasado no se tocan)
//   node tools/reto.js --desde 2026-12-01   → conserva hasta el 30 de noviembre y rehace el resto
//
// Úsalo al añadir películas nuevas: entran en los retos de los días siguientes.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "public", "reto.json");
const START = "2026-11-04";   // reto nº 1
const DAYS = 730;             // dos años de calendario

eval(fs.readFileSync(path.join(ROOT, "public", "peliculas.js"), "utf8") + ";global.PELICULAS = PELICULAS; global.RETIRADAS = typeof RETIRADAS !== \"undefined\" ? RETIRADAS : [];");
const FILMS = PELICULAS.map(([s, n, t, y, d, o, g]) => ({ id: s + String(n).padStart(3, "0"), s, n, t, y, g: (g || "").split("+").filter(Boolean) }));
const RETIRED = new Set(RETIRADAS);

// Una sola vez cada película aunque esté repetida en dos series
const seen = new Set();
const UNIQ = FILMS.filter(f => { if (RETIRED.has(f.id)) return false; const k = f.t.toLowerCase() + "|" + f.y; if (seen.has(k)) return false; seen.add(k); return true; });

const letters = t => [...t].filter(c => /[\p{L}\p{N}]/u.test(c)).length;
const madrid = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const dayIndex = d => { const [a, b, c] = d.split("-").map(Number), [x, y, z] = START.split("-").map(Number); return Math.round((Date.UTC(a, b - 1, c) - Date.UTC(x, y - 1, z)) / 864e5); };

function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const args = process.argv.slice(2);
const desdeArg = args.includes("--desde") ? args[args.indexOf("--desde") + 1] : null;
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : null;
// Se conservan los días anteriores a «desde» (por defecto, hoy incluido)
let keep = old ? Math.max(0, desdeArg ? dayIndex(desdeArg) : dayIndex(madrid()) + 1) : 0;
// Primera semana elegida a mano: películas que conoce todo el mundo (nunca se rehace)
const FIRST_WEEK = {
  neon: ["az117", "az030", "az016", "az077", "az045", "az009", "az033"],
  duel: [["az011", "az072"], ["az026", "az071"], ["az007", "az015"], ["az078", "ro010"], ["az039", "az038"], ["az031", "az006"], ["az036", "ro002"]],
};
if (old) keep = Math.min(Math.max(keep, FIRST_WEEK.neon.length), old.neon.length, old.duel.length);
const neon = old ? old.neon.slice(0, keep) : FIRST_WEEK.neon.slice();
const duel = old ? old.duel.slice(0, keep) : FIRST_WEEK.duel.map(p => p.slice());
const r = mulberry(20261104 + keep * 7919 + UNIQ.length);

// Neón: títulos de 4 a 34 letras. No se repite una película hasta agotarlas todas.
const neonPool = UNIQ.filter(f => { const L = letters(f.t); return L >= 4 && L <= 34; }).map(f => f.id);
let used = new Set(neon.slice(-neonPool.length));
while (neon.length < DAYS) {
  let fresh = neonPool.filter(id => !used.has(id));
  if (!fresh.length) { used = new Set(); fresh = neonPool.slice(); }
  for (const id of shuffle(fresh, r)) { if (neon.length >= DAYS) break; neon.push(id); used.add(id); }
}

// Duelo: dos películas con algo en común (misma temática principal o misma década),
// distintas de la película del Neón de ese día. Cada película sale una vez por vuelta.
const decade = y => (y < 1970 ? "cl" : String(Math.floor(y / 10) * 10));
const BY = Object.fromEntries(UNIQ.map(f => [f.id, f]));
let inDuel = new Set(duel.slice(-Math.floor(UNIQ.length / 2)).flat());
while (duel.length < DAYS) {
  const i = duel.length;
  let free = UNIQ.filter(f => !inDuel.has(f.id) && f.id !== neon[i]);
  if (free.length < 2) { inDuel = new Set(); free = UNIQ.filter(f => f.id !== neon[i]); }
  const a = free[Math.floor(r() * free.length)];
  const rest = free.filter(f => f.id !== a.id);
  const same = rest.filter(f => (f.g[0] && f.g[0] === a.g[0]) || decade(f.y) === decade(a.y));
  const list = same.length ? same : rest;
  const b = list[Math.floor(r() * list.length)];
  duel.push(r() < 0.5 ? [a.id, b.id] : [b.id, a.id]);
  inDuel.add(a.id); inDuel.add(b.id);
}

fs.writeFileSync(OUT, JSON.stringify({ start: START, neon, duel }) + "\n");
const t = Math.max(0, dayIndex(madrid()));
console.log(`reto.json: ${neon.length} días (conservados ${keep}). Hoy (nº ${t + 1}): ${BY[neon[t]] ? BY[neon[t]].t : neon[t]} · duelo ${duel[t].map(id => BY[id] ? BY[id].t : id).join(" vs ")}`);
