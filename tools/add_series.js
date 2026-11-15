// Añadir una colección nueva de películas al juego.
//
//   node tools/add_series.js cartas.json fichas.json [cartas2.json fichas2.json …]
//
// cartas.json: [["in",1,"Toy Story 2",1999,"John Lasseter",0,"fam+ani+com"], …]
// fichas.json: {"in001": {"d": "…", "x": "…" | null}, …}
//
// Comprueba los datos, que no se repita ninguna película ya existente, y añade
// las cartas a public/peliculas.js y las fichas a public/fichas.json.
// Una colección puede tener de 1 a 128 cartas, y se puede ampliar más adelante
// repitiendo el mismo prefijo con números que no estén usados.
// Después hay que ejecutar `node tools/reto.js` para que entren en los retos
// de los próximos días, y añadir la serie a SERIES (app.js) y FILM_RE (worker.js).
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PEL = path.join(ROOT, "public", "peliculas.js");
const FIC = path.join(ROOT, "public", "fichas.json");
const TAGS = new Set(["fam", "ani", "com", "acc", "mie", "rom", "cf", "dra", "his", "cri", "mus"]);
const SERIES_NAMES = { az: "Azul", am: "Amarilla", ve: "Verde", ro: "Rosa", in: "Infantil", nu: "Estrenos 2020–2026", gr: "Grandes que faltan", es: "Cine español", im: "Descubrimientos" };

const src = fs.readFileSync(PEL, "utf8");
eval(src + ";global.PELICULAS = PELICULAS;");
const rows = PELICULAS.slice();
const fichas = JSON.parse(fs.readFileSync(FIC, "utf8"));
const norm = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const words = t => t.trim().split(/\s+/).filter(Boolean).length;

const args = process.argv.slice(2);
if (!args.length || args.length % 2) { console.error("Uso: node tools/add_series.js cartas.json fichas.json [...]"); process.exit(1); }

const errors = [];
const seen = new Map(rows.map(r => [norm(r[2]) + "|" + r[3], r[0] + String(r[1]).padStart(3, "0")]));
const have = new Set(rows.map(r => r[0]));
let added = 0;
for (let i = 0; i < args.length; i += 2) {
  const cards = JSON.parse(fs.readFileSync(args[i], "utf8"));
  const fx = JSON.parse(fs.readFileSync(args[i + 1], "utf8"));
  if (!Array.isArray(cards) || !cards.length) { errors.push(args[i] + ": no es una lista de cartas"); continue; }
  const serie = cards[0][0];
  if (!/^[a-z]{2}$/.test(serie)) errors.push(args[i] + ": serie no válida " + serie);
  // Una colección puede tener de 1 a 128 cartas. Si ya existe, se amplía: los números nuevos no pueden repetir los que ya hay.
  const nums = new Set(rows.filter(r => r[0] === serie).map(r => r[1]));
  const antes = nums.size;
  for (const r of cards) {
    const id = r[0] + String(r[1]).padStart(3, "0");
    const bad = m => errors.push(`${id} «${r[2]}»: ${m}`);
    if (!Array.isArray(r) || r.length !== 7) { bad("la carta necesita 7 campos"); continue; }
    const [s, n, t, y, d, o, g] = r;
    if (s !== serie) bad("serie distinta a la del resto");
    if (!Number.isInteger(n) || n < 1 || n > 128 || nums.has(n)) bad("número de carta no válido o ya usado en la colección");
    nums.add(n);
    if (typeof t !== "string" || !t.trim() || t !== t.trim()) bad("título vacío o con espacios sobrantes");
    if (!Number.isInteger(y) || y < 1900 || y > new Date().getFullYear() + 1) bad("año no válido");
    if (typeof d !== "string" || !d.trim()) bad("sin dirección");
    if (!Number.isInteger(o) || o < 0 || o > 14) bad("número de Óscar no válido");
    const tags = typeof g === "string" ? g.split("+") : [];
    if (!tags.length || tags.length > 3 || tags.some(x => !TAGS.has(x)) || new Set(tags).size !== tags.length) bad("temáticas no válidas: " + g);
    const key = norm(t) + "|" + y;
    if (seen.has(key)) bad("repetida: ya está como " + seen.get(key));
    seen.set(key, id);
    const f = fx[id];
    if (!f || typeof f.d !== "string") bad("sin ficha");
    else {
      const w = words(f.d);
      if (w < 25 || w > 45) bad(`descripción de ${w} palabras (tienen que ser 25–45)`);
      if (f.x != null && (typeof f.x !== "string" || words(f.x) > 30)) bad("dato de videoclub de más de 30 palabras");
      if (/!/.test(f.d) || /!/.test(f.x || "")) bad("signos de exclamación en la ficha");
    }
  }
  if (nums.size === antes) errors.push(`${serie}: no hay cartas nuevas que añadir`);
  if (errors.length) continue;
  for (const r of cards) { rows.push(r); const id = r[0] + String(r[1]).padStart(3, "0"); fichas[id] = { d: fx[id].d, x: fx[id].x ?? null }; }
  have.add(serie);
  added += cards.length;
}
if (errors.length) { console.error("No se ha añadido nada. Errores:\n- " + errors.join("\n- ")); process.exit(1); }

const series = [...new Set(rows.map(r => r[0]))];
const header = src.slice(0, src.indexOf("const PELICULAS")).replace(/^\/\/ Series.*$/m,
  "// Series: " + series.map(s => `${s} = ${SERIES_NAMES[s] || s}`).join(", ") + " (az, am, ve y ro son las de la baraja original)");
// La lista de películas retiradas (RETIRADAS) vive al final del mismo archivo: se conserva tal cual
const retired = (src.match(/\n\/\/ Películas retiradas[\s\S]*$/) || [""])[0];
fs.writeFileSync(PEL, header + "const PELICULAS = [\n" + rows.map(r => JSON.stringify(r)).join(",\n") + "\n];\n" + retired);
fs.writeFileSync(FIC, JSON.stringify(fichas));
console.log(`Añadidas ${added} películas. Total: ${rows.length} cartas, ${Object.keys(fichas).length} fichas.`);
// Cada película necesita su paleta de cinta VHS; si no, sale con colores inventados a partir del id
try {
  const pal = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "cintas-vhs/paletas.json"), "utf8")).peliculas || {};
  const sin = rows.map(r => r[0] + String(r[1]).padStart(3, "0")).filter(id => !pal[id]);
  if (sin.length) console.log(`⚠ Sin paleta de cinta VHS (${sin.length}): ${sin.join(", ")}. Ponla en cintas-vhs/paletas.json (o:"e" si es estimada) y ejecuta node tools/paletas.js.`);
} catch (e) { console.log("⚠ No se ha podido leer cintas-vhs/paletas.json: " + e.message); }
console.log("Después: node tools/reto.js, pregunta a Diego si alguna es popular (NUCLEO_EXTRA) y sube CACHE en public/sw.js.");
