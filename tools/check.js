// Comprobación rápida antes de publicar: sin dependencias, solo Node.
//
//   node tools/check.js
//
// La ejecuta wrangler antes de cada `wrangler deploy` y `wrangler dev` (build.command en wrangler.jsonc):
// si algo falla, Cloudflare no publica y la web se queda en la versión anterior.
// Mira que el código esté bien escrito, que los datos cuadren entre sí y que cada botón tenga su acción.
// Los avisos (⚠) no paran la publicación; los errores (✗) sí.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const errors = [], warns = [];
const fail = m => errors.push(m), warn = m => warns.push(m);

// 1. Que el código se pueda leer (un error de sintaxis deja la web en blanco)
for (const f of ["public/app.js", "public/sw.js", "public/legal.js", "public/reparar.js", "public/arranque.js", "public/peliculas.js", "public/personajes.js", "public/pjnotas.js", "public/paletas.js", "public/cinta-vhs.js", "public/historias.js", "src/worker.js", "src/ranking.js", "src/uso.js", "tools/paletas.js", "tools/reto.js", "tools/add_series.js"]) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  try { execFileSync(process.execPath, ["--check", path.join(ROOT, f)], { stdio: "pipe" }); }
  catch (e) { fail(`${f}: error de sintaxis\n    ${String(e.stderr || e.message).split("\n").slice(0, 4).join("\n    ")}`); }
}
for (const f of ["public/fichas.json", "public/reto.json", "public/manifest.webmanifest"]) {
  try { JSON.parse(rd(f)); } catch (e) { fail(`${f}: JSON no válido (${e.message})`); }
}

// 2. Películas
const app = rd("public/app.js"), worker = rd("src/worker.js");
let P = [], RET = [], NUC = [], REC = {}, DES = [];
try {
  const ctx = {};
  vm.runInNewContext(rd("public/peliculas.js") + `;this.P = PELICULAS; this.R = typeof RETIRADAS !== "undefined" ? RETIRADAS : []; this.N = typeof NUCLEO_EXTRA !== "undefined" ? NUCLEO_EXTRA : []; this.C = typeof RECOMENDADAS !== "undefined" ? RECOMENDADAS : {}; this.D = typeof DESCUBRIMIENTOS !== "undefined" ? DESCUBRIMIENTOS : [];`, ctx);
  P = ctx.P; RET = ctx.R; NUC = ctx.N; REC = ctx.C || {}; DES = ctx.D || [];
} catch (e) { fail("public/peliculas.js no se puede cargar: " + e.message); }
const TAGS = new Set(["fam", "ani", "com", "acc", "mie", "rom", "cf", "dra", "his", "cri", "mus"]);
const seriesApp = new Set(((app.match(/const SERIES = \{([^}]*)\}/) || [])[1] || "").match(/"?([a-z]{2})"?\s*:/g)?.map(x => x.replace(/["\s:]/g, "")) || []);
const filmRe = (worker.match(/const FILM_RE = \/\^\(([a-z|]+)\)/) || [])[1];
const seriesWorker = new Set((filmRe || "").split("|"));
if (!seriesApp.size) fail("app.js: no encuentro SERIES");
if (!seriesWorker.size) fail("worker.js: no encuentro FILM_RE");
const ids = new Set(), titles = new Map();
for (const r of P) {
  const [s, n, t, y, d, o, tags] = r;
  const id = s + String(n).padStart(3, "0");
  if (ids.has(id)) fail(`película repetida: ${id}`);
  ids.add(id);
  if (!seriesApp.has(s)) fail(`${id}: la serie «${s}» no está en SERIES (app.js)`);
  if (!seriesWorker.has(s)) fail(`${id}: la serie «${s}» no está en FILM_RE (worker.js): sus votos no contarían`);
  if (!(Number.isInteger(n) && n >= 1 && n <= 128)) fail(`${id}: número fuera de 1–128`);
  if (typeof t !== "string" || !t.trim()) fail(`${id}: sin título`);
  if (!(Number.isInteger(y) && y >= 1890 && y <= 2035)) fail(`${id}: año raro (${y})`);
  if (typeof d !== "string" || !d.trim()) fail(`${id}: sin dirección`);
  if (!(Number.isInteger(o) && o >= 0 && o <= 15)) fail(`${id}: número de Óscar raro (${o})`);
  const tg = String(tags || "").split("+").filter(Boolean);
  if (!tg.length || tg.length > 3 || tg.some(x => !TAGS.has(x))) fail(`${id}: temáticas no válidas («${tags}»)`);
  const k = String(t).toLowerCase() + "|" + y;
  if (titles.has(k)) fail(`${id}: mismo título y año que ${titles.get(k)}`);
  titles.set(k, id);
}
for (const id of RET) if (!ids.has(id)) fail(`RETIRADAS: ${id} no existe`);
for (const id of NUC) if (!ids.has(id)) fail(`NUCLEO_EXTRA: ${id} no existe`);
if (new Set(NUC).size !== NUC.length) fail("NUCLEO_EXTRA: hay películas repetidas");
// Descubrimientos del videoclub: películas que existen y están en juego, sin repetir
if (!Array.isArray(DES)) fail("DESCUBRIMIENTOS tiene que ser una lista de ids");
else {
  for (const id of DES) { if (!ids.has(id)) fail(`DESCUBRIMIENTOS: ${id} no existe`); else if (RET.includes(id)) warn(`DESCUBRIMIENTOS: ${id} está retirada (no sale en ningún sitio)`); }
  if (new Set(DES).size !== DES.length) fail("DESCUBRIMIENTOS: hay películas repetidas");
}
// Recomendadas por el videoclub: películas que existen y están en juego, con su frase
for (const [id, t] of Object.entries(REC)) {
  if (!ids.has(id)) fail(`RECOMENDADAS: ${id} no existe`);
  else if (RET.includes(id)) warn(`RECOMENDADAS: ${id} está retirada (no sale en ningún sitio)`);
  if (typeof t !== "string" || !t.trim()) fail(`RECOMENDADAS: ${id} sin frase`);
  else if (t.length > 130) warn(`RECOMENDADAS: la frase de ${id} es larga (${t.length} caracteres)`);
}
if (Object.keys(REC).length > 90) warn(`RECOMENDADAS: hay ${Object.keys(REC).length}; si son muchas, la estrella deja de significar algo`);

// «¿Te gustan las historias?»: cada libro con título, autor, formato y su frase; la película de «Si te gustó…», si la hay, existe y está en juego
try {
  const ctxH = {};
  vm.runInNewContext(rd("public/historias.js") + ";this.H = HISTORIAS; this.A = typeof AMAZON !== 'undefined' ? AMAZON : null;", ctxH);
  if (!Array.isArray(ctxH.H)) fail("HISTORIAS tiene que ser una lista");
  else ctxH.H.forEach((b, i) => {
    const q = `HISTORIAS[${i}]${b && b.t ? " (" + b.t + ")" : ""}`;
    if (!b || typeof b !== "object") return fail(`${q}: no es un libro`);
    for (const k of ["t", "a", "d"]) if (typeof b[k] !== "string" || !b[k].trim()) fail(`${q}: falta «${k}»`);
    if (!["libro", "audiolibro", "las dos"].includes(b.f)) fail(`${q}: «f» tiene que ser "libro", "audiolibro" o "las dos"`);
    if (b.p != null && (!ids.has(b.p) || RET.includes(b.p))) fail(`${q}: la película ${b.p} no existe o está retirada`);
    if (typeof b.d === "string" && b.d.length > 260) warn(`${q}: la frase es larga (${b.d.length} caracteres)`);
    if (/https?:\/\//i.test(JSON.stringify(b))) fail(`${q}: sin enlaces escritos a mano (los de Audible los monta la web con «au»)`);
    if (b.au != null && (typeof b.au !== "string" || !/^[A-Z0-9]{10}$/.test(b.au))) fail(`${q}: «au» es el ASIN del audiolibro en Audible: 10 letras y números, como "B08K8MSQH2"`);
    if (b.pa != null && (typeof b.pa !== "string" || !/^(\d{9}[\dX]|B0[A-Z0-9]{8})$/.test(b.pa))) fail(`${q}: «pa» es el ASIN de la edición en papel: su ISBN-10 (10 cifras; la última puede ser X), como "8491050205", o un código de Amazon que empieza por B0`);
    if (b.kd != null && (typeof b.kd !== "string" || !/^[A-Z0-9]{10}$/.test(b.kd))) fail(`${q}: «kd» es el ASIN del libro electrónico (Kindle): 10 letras y números, como "B00K7ED54M"`);
    if (b.y != null && !Number.isInteger(b.y)) fail(`${q}: «y» es el año, un número sin comillas`);
    if (b.e != null && (typeof b.e !== "string" || !b.e.trim() || b.e.length > 60)) fail(`${q}: «e» es el nombre de la editorial, como "Ediciones B"`);
    if (b.g != null && typeof b.g !== "boolean") fail(`${q}: «g» es true (cartón gastado) o false (limpio)`);
    if (b.l != null && !/^#[0-9a-f]{6}$/i.test(b.l)) fail(`${q}: «l» es el color del lomo, como "#2a1d14"`);
    if (b.c == null) warn(`${q}: sin portada real; sale una inventada (tools/portadas.py)`);
    else if (typeof b.c !== "string" || !/^[a-z0-9-]+$/.test(b.c)) fail(`${q}: «c» es el nombre de la portada, en minúsculas y con guiones`);
    else if (!fs.existsSync(path.join(ROOT, "public/libros", b.c + ".webp"))) fail(`${q}: falta la portada public/libros/${b.c}.webp (la prepara tools/portadas.py)`);
  });
  // Audible y Kindle (afiliados de Amazon): el identificador, sin logos y, si están encendidos, la página legal completa
  const A = ctxH.A;
  if (A) {
    if (typeof A.tag !== "string" || (A.tag && !/^[a-z0-9-]+-21$/.test(A.tag))) fail("historias.js: AMAZON.tag es el identificador de afiliado de Amazon, tal cual (acaba en «-21»), o \"\" para no enseñar enlaces");
    const otras = Object.keys(A).filter(k => k !== "tag");
    if (otras.length) fail(`historias.js: AMAZON solo lleva «tag» (sobra ${otras.join(", ")}). Sin logos de Amazon: los botones son nuestros (decisión de Diego)`);
    if (A.tag) {
      const legal = rd("public/legal.html");
      if (!legal.includes('id="afiliacion"') || !legal.includes("En calidad de Afiliado de Amazon")) fail("legal.html: con enlaces de Amazon hace falta el apartado «Publicidad y afiliación» con la frase de Amazon");
      // Con ingresos, el aviso legal tiene que llevar el NIF y el domicilio del titular (artículo 10 de la LSSI)
      if (!/<strong>NIF:<\/strong>\s*[0-9XYZ]\d{7}[A-Z]/.test(legal) || !/<strong>Domicilio:<\/strong>\s*[^<\[]{8,}/.test(legal)) fail("legal.html: con enlaces de Amazon, el aviso legal necesita el NIF y el domicilio del titular (los da Diego)");
    }
  }
  const usadas = new Set(ctxH.H.map(b => b && b.c));
  if (fs.existsSync(path.join(ROOT, "public/libros"))) for (const f of fs.readdirSync(path.join(ROOT, "public/libros")))
    if (!usadas.has(f.replace(/\.webp$/, ""))) warn(`public/libros/${f}: ningún libro de historias.js la usa`);
} catch (e) { fail("public/historias.js no se puede cargar: " + e.message); }

// 3. Fichas y calendario del Reto
let F = {}; try { F = JSON.parse(rd("public/fichas.json")); } catch (e) {}
const retired = new Set(RET);
for (const id of ids) {
  const x = F[id];
  if (!x) { if (!retired.has(id)) warn(`${id}: sin ficha «De qué va»`); continue; }
  if (typeof x.d !== "string" || !x.d.trim()) fail(`fichas.json ${id}: falta la descripción`);
}
for (const id of Object.keys(F)) if (!ids.has(id)) warn(`fichas.json: ${id} no es ninguna película`);
try {
  const R = JSON.parse(rd("public/reto.json"));
  const day = new Date().toISOString().slice(0, 10);
  const start = Date.parse(R.start + "T00:00:00Z"), today = Date.parse(day + "T00:00:00Z");
  const from = Math.max(0, Math.round((today - start) / 864e5));
  (R.neon || []).forEach((id, i) => { if (!ids.has(id)) fail(`reto.json: el día ${i} pide ${id}, que no existe`); else if (i >= from && retired.has(id)) warn(`reto.json: el día ${i} sale ${id}, que está retirada`); });
  (R.duel || []).forEach((d, i) => {
    if (!Array.isArray(d) || !ids.has(d[0]) || !ids.has(d[1])) fail(`reto.json: el duelo del día ${i} no es válido`);
    else if (i >= from && (retired.has(d[0]) || retired.has(d[1]))) warn(`reto.json: en el duelo del día ${i} sale una película retirada`);
  });
  if ((R.neon || []).length - from < 30) warn(`reto.json: quedan menos de 30 días de retos (ejecuta node tools/reto.js)`);
} catch (e) { fail("public/reto.json: " + e.message); }

// 3b. Cintas VHS (modelo C): cada película en juego necesita su paleta de 5 colores; public/paletas.js sale de cintas-vhs/paletas.json
try {
  const ctx = {};
  vm.runInNewContext(rd("public/paletas.js") + ";this.V = PALETAS_VHS;", ctx);
  const V = ctx.V, ret = new Set(RET);
  for (const id of ids) if (!ret.has(id) && !(V[id] && Array.isArray(V[id].p) && V[id].p.length === 5)) warn(`${id}: sin paleta de cinta VHS (sale con colores inventados)`);
  for (const id of Object.keys(V)) if (!ids.has(id)) warn(`paletas.js: ${id} no es ninguna película`);
  if (fs.existsSync(path.join(ROOT, "cintas-vhs/paletas.json"))) {
    const src = JSON.parse(rd("cintas-vhs/paletas.json")); const S = src.peliculas || src;
    const diff = Object.keys(S).filter(id => !V[id] || V[id].p.join() !== S[id].p.map(h => h.toLowerCase()).join());
    if (diff.length) warn(`public/paletas.js no está al día con cintas-vhs/paletas.json (${diff.slice(0, 5).join(", ")}${diff.length > 5 ? "…" : ""}): ejecuta node tools/paletas.js`);
  }
} catch (e) { fail("public/paletas.js no se puede cargar: " + e.message); }

// 4. Personajes: ids únicos y retratos que existen
try {
  const ctx = {};
  vm.runInNewContext(rd("public/personajes.js") + ";this.L = PERSONAJES; this.A = typeof PJ_ACTORES === 'object' ? PJ_ACTORES : null;", ctx);
  const seen = new Set();
  for (const r of ctx.L) {
    const id = r[0];
    if (!/^p[sacthi]\d{3}$/.test(id)) fail(`personajes.js: id no válido ${id}`);
    if (seen.has(id)) fail(`personajes.js: ${id} repetido`);
    seen.add(id);
    const webp = path.join(ROOT, "public/pj", id + ".webp");
    if (r[8] && !fs.existsSync(webp)) fail(`personajes.js: ${id} dice tener retrato y no está public/pj/${id}.webp`);
    // La versión del retrato tiene que ser la del archivo: si no, los móviles siguen enseñando el de antes
    else if (r[8] && r[8] !== require("crypto").createHash("md5").update(fs.readFileSync(webp)).digest("hex").slice(0, 6)) fail(`personajes.js: la versión del retrato de ${id} (${r[8]}) no es la de public/pj/${id}.webp: vuelve a ejecutar tools/personajes.py`);
    if (!r[8] && fs.existsSync(webp)) warn(`public/pj/${id}.webp existe, pero personajes.js dice que ${id} no tiene retrato`);
    if (id[1] === "i" && r[7]) fail(`personajes.js: ${id} es infantil y sale en Matar, besar o casar`);
  }
  // Retratos retenidos tras la revisión (RETENIDOS en tools/personajes.py): ni publicados ni marcados con retrato
  const ret = (rd("tools/personajes.py").match(/^RETENIDOS = \{([\s\S]*?)^\}/m) || [, ""])[1].match(/"p[sacthi]\d{3}"/g) || [];
  for (const q of ret) {
    const id = q.slice(1, -1), r = ctx.L.find(x => x[0] === id);
    if (fs.existsSync(path.join(ROOT, "public/pj", id + ".webp"))) fail(`public/pj/${id}.webp: es un retrato retenido (RETENIDOS en tools/personajes.py): quítalo, o quita el id de la lista si ya está rehecho`);
    if (r && r[8]) fail(`personajes.js: ${id} es un retrato retenido y está marcado con retrato`);
  }
  // Menores y personajes de instituto (SIN_MBC en tools/personajes.py): nunca en Matar, besar o casar
  const sinMbc = (rd("tools/personajes.py").match(/^SIN_MBC = \{([\s\S]*?)^\}/m) || [, ""])[1].match(/"p[sacthi]\d{3}"/g) || [];
  for (const q of sinMbc) {
    const id = q.slice(1, -1), r = ctx.L.find(x => x[0] === id);
    if (r && r[7]) fail(`personajes.js: ${id} (${r[1]}) sale en Matar, besar o casar y es menor o de instituto (SIN_MBC en tools/personajes.py)`);
  }
  // Quién interpreta a cada personaje (PJ_ACTORES, al final de personajes.js): de personajes que existen, sin el «Con» (lo
  // pone la carta) y nunca en los que destriparían la película (el actor delata quién está detrás de la máscara)
  const DESTRIPA = { pc013: "Keyser Söze", pc017: "John Doe", ps010: "Taskmaster", ps179: "Yokai", pt069: "el rey Paimon" };
  if (!ctx.A) fail("personajes.js: falta el bloque PJ_ACTORES (entre /* ACTORES-INICIO */ y /* ACTORES-FIN */)");
  else {
    for (const [id, t] of Object.entries(ctx.A)) {
      if (!seen.has(id)) fail(`personajes.js: PJ_ACTORES habla de ${id}, que no está en PERSONAJES`);
      if (typeof t !== "string" || !t.trim()) fail(`personajes.js: PJ_ACTORES de ${id} vacío (quita la línea)`);
      else if (/^con /i.test(t)) fail(`personajes.js: PJ_ACTORES de ${id} empieza por «Con» (ya lo pone la carta)`);
      else if (t.length > 46) warn(`personajes.js: el intérprete de ${id} es largo (${t.length} caracteres): en la carta sale cortado`);
      if (DESTRIPA[id]) fail(`personajes.js: ${id} (${DESTRIPA[id]}) no lleva intérprete: destriparía la película`);
    }
    const sin = [...seen].filter(id => !ctx.A[id] && !DESTRIPA[id]).length;
    if (sin > 40) warn(`personajes.js: ${sin} personajes sin intérprete en PJ_ACTORES`);
  }
  // Frases de Matar, besar o casar (pjnotas.js): de personajes que existen y cortas
  vm.runInNewContext(rd("public/pjnotas.js") + ";this.N = PJ_NOTAS;", ctx);
  for (const [id, t] of Object.entries(ctx.N)) {
    if (!seen.has(id)) fail(`pjnotas.js: ${id} no está en personajes.js`);
    if (typeof t !== "string" || !t.trim()) fail(`pjnotas.js: ${id} sin frase`);
    else if (t.length > 110) warn(`pjnotas.js: la frase de ${id} es larga (${t.length} caracteres)`);
  }
  // Retratos animados (prueba, tools/videos.py): cada id de la lista existe, tiene su vídeo H.264 y no pesa demasiado
  const vlist = path.join(ROOT, "public/pj/videos.json");
  if (fs.existsSync(vlist)) {
    let vids = null;
    try { vids = JSON.parse(rd("public/pj/videos.json")); } catch (e) { fail("public/pj/videos.json no es JSON válido"); }
    if (vids && (typeof vids !== "object" || Array.isArray(vids))) fail('public/pj/videos.json tiene que ser {"id": {"intro": segundos}} (lo escribe tools/videos.py)');
    const vmap = vids && typeof vids === "object" && !Array.isArray(vids) ? vids : {};
    for (const [id, e] of Object.entries(vmap)) {
      if (!e || typeof e.intro !== "number" || e.intro < 0 || e.intro > 10) fail(`pj/videos.json: ${id} sin «intro» válida (segundos de la entrada antes del bucle)`);
      if (e && e.golpe != null && (typeof e.golpe !== "number" || e.golpe < 0 || e.golpe >= e.intro)) fail(`pj/videos.json: ${id} tiene un «golpe» que no cae dentro de la entrada`);
      if (e && e.susto && e.golpe == null) fail(`pj/videos.json: ${id} es un susto sin «golpe» (el segundo en que asusta)`);
      if (!seen.has(id)) fail(`pj/videos.json: ${id} no está en personajes.js`);
      const mp4 = path.join(ROOT, "public/pj/v", id + ".mp4");
      if (!fs.existsSync(mp4)) { fail(`pj/videos.json: falta public/pj/v/${id}.mp4 (la versión que leen todos los móviles)`); continue; }
      const kb = fs.statSync(mp4).size / 1024;
      if (kb > 600) warn(`pj/v/${id}.mp4 pesa ${Math.round(kb)} KB: acorta el bucle con tools/videos.py --bucle (suelen quedar en 200–500 KB)`);
      if (!fs.existsSync(path.join(ROOT, "public/pj/v", id + ".av1.mp4"))) warn(`pj/v/${id}.av1.mp4 no está: los móviles bajarán la versión H.264, más pesada`);
    }
  }
} catch (e) { fail("public/personajes.js no se puede cargar: " + e.message); }

// 4b. La página /ranking lee PELICULAS y RETIRADAS de peliculas.js como JSON (parseFilms en src/ranking.js), sin ejecutar
// código: una coma final o un comentario dentro de PELICULAS la dejarían vacía sin ningún error.
{
  const src = rd("public/peliculas.js"), a = src.indexOf("const PELICULAS = ");
  const i = src.indexOf("[", a), j = src.indexOf("\n];", i);
  try { if (a < 0 || i < 0 || j < 0 || JSON.parse(src.slice(i, j + 2)).length !== ids.size) throw new Error("no salen todas"); }
  catch (e) { fail("peliculas.js: PELICULAS no se puede leer como JSON, y la página /ranking se quedaría vacía (" + e.message + ")"); }
}

// 4c. La CSP es la misma en public/_headers (archivos estáticos) y en src/worker.js (lo que pasa por el servidor)
{
  const h = (rd("public/_headers").match(/Content-Security-Policy:\s*(.+)/) || [])[1];
  const w = (rd("src/worker.js").match(/const CSP = "([^"]+)"/) || [])[1];
  if (!h || !w) fail("No encuentro la CSP en public/_headers o en src/worker.js");
  else if (h.trim() !== w.trim()) fail("La CSP de public/_headers y la de src/worker.js (CSP) no son iguales: cambia las dos a la vez");
}

// 5. Service worker: lo que guarda al instalarse tiene que existir (si falta uno, no se instala nunca)
// Máquinas de estado (ESTADOS.md): tablas coherentes, documento al día, fases del código en la tabla y protocolo completo
{
  const E = require("./estados.js");
  let T = null;
  try { T = E.leer(); } catch (e) { fail("Máquinas de estado: " + e.message); }
  if (T) {
    for (const [k, m] of Object.entries(T.MAQUINAS)) E.errores(m, k).forEach(fail);
    E.errores(T.SALA_MAQUINA, "sala (servidor)").forEach(fail);
    const appSrc = rd("public/app.js"), wSrc = rd("src/worker.js");
    const views = [...appSrc.matchAll(/^VIEWS\.([a-z]+) = \{/gm)].map(x => x[1]).sort();
    const pant = Object.keys(T.MAQUINAS.pantalla.estados).sort();
    if (views.join() !== pant.join()) fail(`MAQUINAS.pantalla no coincide con las pantallas (VIEWS): ${views.filter(v => !pant.includes(v)).concat(pant.filter(v => !views.includes(v))).join(", ")}`);
    const fases = new Set(["creativo", "cartelera", "mbc"].flatMap(k => Object.keys(T.MAQUINAS[k].estados)));
    // Las fases de los juegos: lo que se asigna a .phase y lo que se pone al crear S.cr, S.ne o S.mbc («wait» es de la sala, no del juego)
    for (const line of appSrc.split("\n")) {
      const found = [...line.matchAll(/\.phase = "([a-z]+)"/g)].map(x => x[1]);
      if (/S\.(cr|ne|mbc) = \{/.test(line)) found.push(...[...line.matchAll(/phase:"([a-z]+)"/g)].map(x => x[1]));
      for (const f of found) if (!fases.has(f)) fail(`app.js usa la fase «${f}», que no está en MAQUINAS (creativo, cartelera o mbc)`);
    }
    const msgs = new Set([...wSrc.matchAll(/m\.t === "([a-z]+)"/g)].map(x => x[1]));
    for (const t of msgs) if (!T.PROTOCOLO[t]) fail(`worker.js atiende el mensaje «${t}» y no está en PROTOCOLO`);
    for (const t of Object.keys(T.PROTOCOLO)) if (!msgs.has(t)) fail(`PROTOCOLO habla del mensaje «${t}» y worker.js no lo atiende`);
    let md = ""; try { md = fs.readFileSync(E.OUT, "utf8"); } catch (e) {}
    if (md !== E.generar()) fail("ESTADOS.md no está al día con las tablas: ejecuta node tools/estados.js");
  }
}

const sw = rd("public/sw.js");
const core = ((sw.match(/const CORE = \[([\s\S]*?)\]/) || [])[1] || "").match(/"([^"]+)"/g) || [];
for (const q of core) {
  const u = q.slice(1, -1);
  const f = u === "/" ? "public/index.html" : "public" + u + (/\.[a-z0-9]+$/i.test(u) ? "" : ".html");
  if (!fs.existsSync(path.join(ROOT, f))) fail(`sw.js: CORE pide ${u} y no existe`);
}
if (!/const CACHE = "movieretos-v\d+"/.test(sw)) fail("sw.js: no encuentro el número de CACHE");
const coreUrls = new Set(core.map(q => q.slice(1, -1)));
for (const m of rd("public/index.html").matchAll(/<(?:script[^>]*\ssrc|link[^>]*rel="stylesheet"[^>]*\shref)="(\/[^"]+)"/g))
  if (!coreUrls.has(m[1])) fail(`index.html carga ${m[1]} y no está en CORE de sw.js: sin conexión, la web se abriría sin él`);

// 6. Cada botón con data-act tiene su acción (los que se montan con variables no se pueden comprobar aquí)
const JS_KW = new Set(["if", "for", "while", "switch", "catch", "function", "return", "with"]);
const handlers = new Set([...app.matchAll(/^\s{2}(?:async\s+)?"?([a-z][\w-]*)"?\s*\([^)]*\)\s*\{/gm)].map(m => m[1]).filter(n => !JS_KW.has(n)));
const acts = new Set([...app.matchAll(/data-act="([a-z][\w-]*)"/g)].map(m => m[1]));
for (const a of acts) if (!handlers.has(a)) fail(`app.js: el botón data-act="${a}" no tiene acción`);

// 7. Aviso: si ha cambiado el código o los datos y no el número de CACHE (solo si hay historial de git)
try {
  const git = a => execFileSync("git", a, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().split("\n").filter(Boolean);
  const changed = new Set([...git(["diff", "--name-only", "HEAD~1", "HEAD"]), ...git(["diff", "--name-only", "HEAD"])]);
  const coreFiles = [...coreUrls].map(u => u === "/" ? "public/index.html" : "public" + u + (/\.[a-z0-9]+$/i.test(u) ? "" : ".html"));
  const tocados = coreFiles.filter(f => changed.has(f));
  if (tocados.length && !changed.has("public/sw.js")) warn(`Han cambiado archivos del modo sin conexión (${tocados.join(", ")}) y no sw.js: ¿has subido el número de CACHE?`);
} catch (e) { /* sin historial (copia superficial): no se mira */ }

// 8. El mapa del sitio tiene una página por película en juego (tools/sitemap.js), y app.js hace las mismas direcciones
//    que el servidor (peliUrl en app.js y peliPath en src/ranking.js)
(async () => {
  process.removeAllListeners("warning");
  try {
    const { sitemapXML } = require("./sitemap.js");
    if ((await sitemapXML()) !== rd("public/sitemap.xml")) fail("public/sitemap.xml no está al día: ejecuta node tools/sitemap.js (hay películas nuevas o retiradas)");
    const { peliPath, parseFilms } = await import(path.join(ROOT, "src/ranking.js"));
    const m = /const peliSlug = (t => [^\n]+);/.exec(app);
    if (!m) fail("app.js: no encuentro peliSlug");
    else {
      const slugApp = eval(m[1]);
      for (const [id, f] of parseFilms(rd("public/peliculas.js")).by) {
        const a = "/pelicula/" + id + (slugApp(f.t) ? "-" + slugApp(f.t) : "");
        if (a !== peliPath(id, f.t)) { fail(`app.js (peliSlug) y src/ranking.js (slug) no hacen la misma dirección para ${id}: ${a}`); break; }
      }
    }
  } catch (e) { fail("No he podido comprobar el mapa del sitio: " + e.message); }

  for (const w of warns) console.log("⚠ " + w);
  if (errors.length) {
    for (const e of errors) console.log("✗ " + e);
    console.log(`\n✗ ${errors.length} ${errors.length === 1 ? "error" : "errores"}: no se publica.`);
    process.exit(1);
  }
  console.log(`✓ Comprobado: ${ids.size} películas, ${acts.size} acciones, ${core.length} archivos del modo sin conexión${warns.length ? `, ${warns.length} ${warns.length === 1 ? "aviso" : "avisos"}` : ""}.`);
})();
