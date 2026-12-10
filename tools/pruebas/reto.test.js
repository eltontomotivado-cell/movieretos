// Calendario del Reto del día: diciembre, fin de año y cambios de hora (Fase 1, diciembre de 2026).
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path"), vm = require("vm");
const raiz = path.join(__dirname, "..", "..");
const app = fs.readFileSync(process.env.APP || path.join(raiz, "public", "app.js"), "utf8");
const plan = JSON.parse(fs.readFileSync(path.join(raiz, "public", "reto.json"), "utf8"));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(raiz, "public", "peliculas.js"), "utf8").replace(/^const (\w+)/gm, "var $1"), ctx);
const a = app.indexOf("let MADRID_FMT"), b = app.indexOf("const ptsWord");
vm.runInContext(app.slice(a, b).replace(/^(const|let) (\w+)/gm, "var $2").replace(/^function retoStreak[\s\S]*?$/m, ""), ctx);
const RET = new Set(ctx.RETIRADAS || []);
const IDS = new Set(ctx.PELICULAS.map(p => p[0] + String(p[1]).padStart(3, "0")));

test("diciembre de 2026 y enero de 2027: un reto cada día, con películas en juego", () => {
  const dayMs = d => Date.parse(d + "T00:00:00Z");
  for (let t = dayMs("2026-12-01"); t <= dayMs("2027-01-31"); t += 864e5) {
    const d = new Date(t).toISOString().slice(0, 10), i = Math.round((t - dayMs(plan.start)) / 864e5);
    const film = plan.neon[i], duel = plan.duel[i];
    assert.ok(film && IDS.has(film) && !RET.has(film), d + ": película del Neón");
    assert.ok(Array.isArray(duel) && duel[0] !== duel[1] && duel.every(x => IDS.has(x) && !RET.has(x)), d + ": duelo");
  }
});

test("el día cambia a medianoche de España, también en Nochevieja", () => {
  assert.strictEqual(ctx.madridNow(Date.parse("2026-12-31T22:59:00Z")).day, "2026-12-31");
  assert.strictEqual(ctx.madridNow(Date.parse("2026-12-31T23:00:00Z")).day, "2027-01-01");
  assert.strictEqual(ctx.addDays("2026-12-31", 1), "2027-01-01");
});

test("lo que queda para el reto nuevo, con días de 23 y 25 horas (cambio de hora)", () => {
  // Día normal: a las 12:00 quedan 12 h
  assert.strictEqual(ctx.retoLeftMins(Date.parse("2026-12-07T11:00:00Z")), 720);
  // 28 de marzo de 2027 (se adelanta la hora): a las 00:30 quedan 22 h 30 min
  assert.strictEqual(ctx.retoLeftMins(Date.parse("2027-03-27T23:30:00Z")), 22 * 60 + 30);
  // 31 de octubre de 2027 (se atrasa la hora): a las 00:30 quedan 24 h 30 min
  assert.strictEqual(ctx.retoLeftMins(Date.parse("2027-10-30T22:30:00Z")), 24 * 60 + 30);
  // Un minuto antes de medianoche
  assert.strictEqual(ctx.retoLeftMins(Date.parse("2026-12-31T22:59:00Z")), 1);
});
