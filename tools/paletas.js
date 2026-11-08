// Pasa las paletas de las cintas VHS (cintas-vhs/paletas.json, la fuente que se edita) a public/paletas.js,
// que la web carga como un script más (la CSP no deja leer datos de otro modo antes de pintar).
// Uso: node tools/paletas.js   (y después sube el número de CACHE en public/sw.js)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const src = JSON.parse(fs.readFileSync(path.join(ROOT, "cintas-vhs/paletas.json"), "utf8"));
const P = src.peliculas || src, out = {};
for (const id of Object.keys(P).sort()) {
  const p = P[id] && P[id].p;
  if (!Array.isArray(p) || p.length !== 5 || !p.every(h => /^[0-9a-f]{6}$/i.test(h))) throw new Error(`Paleta no válida: ${id}`);
  out[id] = { p: p.map(h => h.toLowerCase()) };
}
const body = "/* Paletas de las cintas VHS: [oscuro, base, acento, acento2, claro]. La genera tools/paletas.js desde\n" +
  "   cintas-vhs/paletas.json: no la edites a mano (cambia allí el color y vuelve a ejecutarla). */\n" +
  "const PALETAS_VHS = {\n" + Object.entries(out).map(([id, v]) => JSON.stringify(id) + ":" + JSON.stringify(v)).join(",\n") + "\n};\n";
fs.writeFileSync(path.join(ROOT, "public/paletas.js"), body);
console.log(`✓ ${Object.keys(out).length} paletas en public/paletas.js`);
