// Carga el comprobador de títulos del Reto tal como está en public/app.js (sin navegador) para probarlo con todo el catálogo.
// Uso: const { matchTitle, FILMS, enJuego } = require("./titulos-carga")(rutaDeAppJs)
const fs = require("fs"), path = require("path"), vm = require("vm");
module.exports = function carga(appPath) {
  const raiz = path.join(__dirname, "..", "..");
  appPath = appPath || path.join(raiz, "public", "app.js");
  const app = fs.readFileSync(appPath, "utf8");
  const a = app.indexOf("/* Comprobar el título que escribe la persona");
  const b = app.indexOf("/* El cartel: las letras apagadas");
  if (a < 0 || b < a) throw new Error("No encuentro el comprobador de títulos en " + appPath);
  const pelis = fs.readFileSync(path.join(path.dirname(appPath), "peliculas.js"), "utf8");
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(pelis.replace(/^const (\w+)/gm, "var $1"), ctx);
  vm.runInContext(`var FILMS = PELICULAS.map(([s,n,t,y,d,o,g]) => ({id: s + String(n).padStart(3,"0"), s, n, t, y, d, o, g: typeof g === "string" && g ? g.split("+") : []}));
    var BY_ID = Object.create(null); FILMS.forEach(f => BY_ID[f.id] = f);
    var RETIRED = new Set(typeof RETIRADAS !== "undefined" ? RETIRADAS : []);`, ctx);
  vm.runInContext(app.slice(a, b).replace(/^(const|let) (\w+)/gm, "var $2"), ctx);
  const enJuego = ctx.FILMS.filter(f => !ctx.RETIRED.has(f.id));
  return { matchTitle: (g, id) => ctx.matchTitle(g, id), normTitle: t => ctx.normTitle(t), FILMS: ctx.FILMS, BY_ID: ctx.BY_ID, enJuego };
};
