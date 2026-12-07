// Comprobador de títulos del Reto (matchTitle) con TODO el catálogo en juego (Fase 1, diciembre de 2026).
//   node --test tools/pruebas/titulos.test.js           (versión actual)
//   APP=/ruta/a/otra/app.js node --test …               (otra versión, por ejemplo la auditada)
const test = require("node:test");
const assert = require("node:assert");
const { matchTitle, normTitle, enJuego, BY_ID } = require("./titulos-carga")(process.env.APP);
const porTitulo = t => Object.values(BY_ID).find(x => x.t === t)?.id;

test("cada película se acierta con su título (también en mayúsculas, sin tildes y sin signos)", () => {
  const mal = [];
  for (const f of enJuego)
    for (const g of [f.t, f.t.toUpperCase(), f.t.normalize("NFD").replace(/[̀-ͯ]/g, ""), f.t.replace(/[^\p{L}\p{N} ]/gu, "")])
      if (matchTitle(g, f.id) !== "ok") { mal.push(`${f.id} «${f.t}» ← «${g}»: ${matchTitle(g, f.id)}`); break; }
  assert.deepStrictEqual(mal, []);
});

test("el título exacto de otra película nunca vale (todas contra todas)", () => {
  const mal = [];
  for (const f of enJuego) for (const o of enJuego) {
    if (o === f || normTitle(o.t) === normTitle(f.t)) continue;
    if (matchTitle(o.t, f.id) === "ok") mal.push(`${f.id} «${f.t}» ← «${o.t}»`);
  }
  assert.deepStrictEqual(mal, []);
});

test("una errata pequeña en un título largo vale", () => {
  const mal = [];
  for (const f of enJuego) {
    if (normTitle(f.t).replace(/ /g, "").length < 10) continue;
    let j = Math.floor(f.t.length / 2); while (j < f.t.length && !/[a-zñ]/i.test(f.t[j])) j++;
    const typo = f.t.slice(0, j) + (f.t[j].toLowerCase() === "x" ? "z" : "x") + f.t.slice(j + 1);
    if (matchTitle(typo, f.id) !== "ok") mal.push(`${f.id} «${f.t}» ← «${typo}»`);
  }
  assert.deepStrictEqual(mal, []);
});

const CASOS = [
  // títulos con coma (alias autorizados), siglas, números y subtítulos
  ["Alien", "ro082", "ok"], ["alien el octavo pasajero", "ro082", "ok"], ["Aliens", "ro082", "no"], ["Alien", "gr051", "no"], ["Alien romulus", "nu087", "ok"],
  ["Gru", "in006", "ok"], ["Gru", "in078", "no"], ["Gru 2", "in078", "ok"], ["Gru dos", "in078", "ok"],
  ["ET", "az031", "ok"], ["E.T.", "az031", "ok"], ["Terminator 2", "az004", "ok"], ["Terminator dos", "az004", "ok"], ["Terminator II", "az004", "ok"], ["Terminator", "az004", "no"],
  ["Shrek", "ve103", "no"], ["Shrek 2", "ve103", "ok"], ["Toy Story", "in001", "no"], ["Monstruos SA", "ro008", "ok"], ["Monstruos", "ro008", "no"],
  ["Rocky", "gr046", "no"], ["Rocky 4", "gr046", "ok"], ["Mad Max", "ve036", "ambig"], ["Ace Ventura", "az073", "ok"],
  ["El bueno, el feo y el malo", porTitulo("El bueno, el feo y el malo"), "ok"], ["el bueno", porTitulo("El bueno, el feo y el malo"), "no"],
  ["Maverick", "nu031", "no"], ["Top gun maverick", "nu031", "ok"],
  // títulos cortos: sin erratas
  ["Up", "ro052", "ok"], ["Upp", "ro052", "no"], ["It", "am003", "ok"], ["Her", "ve028", "ok"], ["Saw", "ro076", "ok"], ["Seven", "az059", "ok"], ["Ocean's eleven", "az053", "ok"],
  ["Torrente", "am128", "ok"], ["Torrente 2", "am128", "no"], ["Babe", "in015", "ok"], ["Hachiko", porTitulo("Siempre a tu lado, Hachiko"), "ok"],
  ["Uno de los nuestros", "am113", "ok"], ["1 de los nuestros", "am113", "ok"], ["Los siete samurais", "gr063", "ok"], ["Los 7 samurais", "gr063", "ok"],
  ["Seis días y xiete noches", porTitulo("Seis días y siete noches"), "ok"], ["", "az001", "empty"],
];
test("casos concretos: comas, siglas, números, subtítulos, cortos y parecidos", () => {
  const mal = [];
  for (const [g, id, esp] of CASOS) { const r = id && BY_ID[id] ? matchTitle(g, id) : "?"; if (r !== esp) mal.push(`«${g}» para ${id} «${BY_ID[id]?.t}»: esperado ${esp}, da ${r}`); }
  assert.deepStrictEqual(mal, []);
});
