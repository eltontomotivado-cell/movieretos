// Genera ESTADOS.md: las máquinas de estado de movieRetos, desde sus tablas en el código.
//
//   node tools/estados.js          escribe ESTADOS.md
//   (npm run check lo compara y falla si no está al día)
//
// Las tablas están en public/app.js (MAQUINAS, entre /* MAQUINAS-INICIO */ y /* MAQUINAS-FIN */) y en src/worker.js
// (SALA_MAQUINA y PROTOCOLO, entre /* SALA-INICIO */ y /* SALA-FIN */). Se evalúan solo esos trozos: las funciones
// «lee» no se ejecutan.
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "ESTADOS.md");

function trozo(file, a, b) {
  const src = fs.readFileSync(path.join(ROOT, file), "utf8");
  const i = src.indexOf(a), j = src.indexOf(b);
  if (i < 0 || j < i) throw new Error(`${file}: no encuentro ${a} … ${b}`);
  return src.slice(i + a.length, j);
}
function leer() {
  const MAQUINAS = vm.runInNewContext(trozo("public/app.js", "/* MAQUINAS-INICIO */", "/* MAQUINAS-FIN */") + ";MAQUINAS", {});
  const servidor = vm.runInNewContext(trozo("src/worker.js", "/* SALA-INICIO */", "/* SALA-FIN */") + ";({SALA_MAQUINA, PROTOCOLO})", {});
  return { MAQUINAS, ...servidor };
}

// Comprueba que cada tabla se sostiene: los destinos existen y cada estado (salvo las libres) dice a dónde puede ir
function errores(m, nombre) {
  const out = [];
  if (!m.estados || !Object.keys(m.estados).length) out.push(`${nombre}: no tiene estados`);
  if (!m.libre) {
    if (!m.va) out.push(`${nombre}: no es libre y no tiene «va»`);
    for (const [de, a] of Object.entries(m.va || {})) {
      if (!m.estados[de]) out.push(`${nombre}: «va» habla de «${de}», que no es un estado`);
      for (const x of a) if (!m.estados[x]) out.push(`${nombre}: ${de} → «${x}», que no es un estado`);
    }
    for (const e of Object.keys(m.estados || {})) if (!(m.va || {})[e]) out.push(`${nombre}: el estado «${e}» no dice a dónde puede ir (pon [] si a ninguno)`);
  }
  return out;
}

function diagrama(m) {
  const ids = {}; Object.keys(m.estados).forEach((e, i) => { ids[e] = "s" + i; });
  const L = ["```mermaid", "stateDiagram-v2"];
  for (const [e, id] of Object.entries(ids)) L.push(`  state "${e}" as ${id}`);
  L.push(`  [*] --> ${ids[Object.keys(m.estados)[0]]}`);
  for (const [de, a] of Object.entries(m.va || {})) for (const x of a) if (x !== de) L.push(`  ${ids[de]} --> ${ids[x]}`);
  L.push("```");
  return L.join("\n");
}
const ancla = s => s.toLowerCase().replace(/[^a-z0-9áéíóúñü -]/g, "").replace(/ /g, "-");

function generar() {
  const { MAQUINAS, SALA_MAQUINA, PROTOCOLO } = leer();
  const L = [];
  L.push("# Máquinas de estado de movieRetos", "");
  L.push("> **Generado** por `node tools/estados.js` desde la tabla `MAQUINAS` de `public/app.js` y `SALA_MAQUINA` y `PROTOCOLO` de `src/worker.js`. No lo edites a mano: cambia la tabla y vuelve a ejecutarlo. `npm run check` falla si no está al día.", "");
  L.push("Cada juego, la sala y la conexión van pasando por estados. En el código casi ninguno se guarda en un solo campo: sale de varios datos a la vez. Aquí cada máquina tiene nombre, sus estados y a dónde se puede ir desde cada uno.", "");
  L.push("## Cómo se usa", "");
  L.push("- **En el juego:** `vigilarEstados()` lee todas las máquinas después de cada pintado, de cada cambio de lo que hay encima (`#layer`) y de cada mensaje de la sala. Apunta los cambios (los últimos 80) y, si uno no está en la tabla, escribe en la consola `[estados] transición no prevista: máquina: de → a`. Solo mira: nunca cambia el juego.");
  L.push("- **En las pruebas:** `tools/test.js` convierte cualquier `[estados]` de la consola en un error. Si un cambio del código hace un camino nuevo, o es un fallo o hay que añadirlo a la tabla.");
  L.push("- **Para agentes y depuración:** `window.movieRetos.estado()` devuelve `{pantalla, maquinas, historial, avisos}` (sin películas ni respuestas) y `window.movieRetos.maquinas()`, las tablas. `<body data-fase>` lleva el estado de la máquina de la pantalla en la que estás. En una sala, cada mensaje `state` lleva `fase`, el estado de la sala en el servidor.");
  L.push("- **Para añadir o cambiar un estado:** cámbialo en la tabla (`estados` con su explicación y `va` con a dónde puede ir), ejecuta `node tools/estados.js` y pasa `npm test`. Una máquina `libre` puede ir de cualquier estado a cualquiera (la pantalla, lo que hay encima, quién lleva el turno…).", "");
  L.push("## Índice", "");
  for (const [k, m] of Object.entries(MAQUINAS)) L.push(`- [${k}](#${ancla(k)}): ${m.es.split(". ")[0].replace(/\.$/, "")}.`);
  L.push(`- [Sala (servidor)](#sala-servidor) y su [protocolo](#protocolo-de-la-sala)`, "");
  for (const [k, m] of Object.entries(MAQUINAS)) {
    L.push(`## ${k}`, "", m.es, "");
    L.push("| Estado | Qué significa | Puede ir a |", "|---|---|---|");
    for (const [e, d] of Object.entries(m.estados)) L.push(`| \`${e}\` | ${d} | ${m.libre ? "cualquiera" : ((m.va || {})[e] || []).map(x => "`" + x + "`").join(", ") || "—"} |`);
    L.push("");
    if (!m.libre) L.push(diagrama(m), "");
  }
  L.push("## Sala (servidor)", "", SALA_MAQUINA.es, "", "El estado lo calcula `faseSala(st)` y va en el campo `fase` de cada mensaje `state`.", "");
  L.push("| Estado | Qué significa | Puede ir a |", "|---|---|---|");
  for (const [e, d] of Object.entries(SALA_MAQUINA.estados)) L.push(`| \`${e}\` | ${d} | ${(SALA_MAQUINA.va[e] || []).map(x => "`" + x + "`").join(", ")} |`);
  L.push("", diagrama(SALA_MAQUINA), "");
  L.push("## Protocolo de la sala", "", "Mensajes por el WebSocket `/api/sala/ABCD/ws`. Lo que no cumple sus condiciones se ignora sin contestar.", "");
  L.push("| Mensaje | Quién lo manda | Qué hace |", "|---|---|---|");
  for (const [t, p] of Object.entries(PROTOCOLO)) L.push(`| \`${t}\` | ${p.de} | ${p.es} |`);
  L.push("");
  return L.join("\n");
}

module.exports = { leer, errores, generar, OUT };

if (require.main === module) {
  const { MAQUINAS, SALA_MAQUINA } = leer();
  const bad = Object.entries(MAQUINAS).flatMap(([k, m]) => errores(m, k)).concat(errores(SALA_MAQUINA, "sala (servidor)"));
  if (bad.length) { console.error("✗ " + bad.join("\n✗ ")); process.exit(1); }
  fs.writeFileSync(OUT, generar());
  console.log(`✓ ESTADOS.md: ${Object.keys(MAQUINAS).length} máquinas del juego y la sala del servidor.`);
}
