// movieRetos · uso: recuentos anónimos por día, para saber qué se juega y qué se rompe.
//
// La web no lleva analítica de nadie (ni cookies ni identificadores). Lo único que se cuenta son sucesos sueltos, sin saber
// de quién: «alguien ha empezado una batalla», «alguien ha terminado el reto», «ha saltado este error». Cada móvil manda de
// vez en cuando sus sumas ({e:{clave:n}, x:[errores]}) a POST /api/uso y el RankingStore guarda una sola fila por día con
// los totales. Con eso no se puede seguir a nadie ni saber cuánta gente distinta hay: solo cuántas veces pasa cada cosa.
//
// Aquí están las claves que se aceptan y la página /uso, que solo abre con la clave de Diego.

export const USO_CLAVES = [
  ["visita", "Veces que se abre la web"],
  ["batalla.inicio", "Batallas empezadas"], ["batalla.fin", "Batallas terminadas"],
  ["cartelera.inicio", "Carteleras empezadas"], ["cartelera.fin", "Carteleras terminadas"],
  ["creativo.inicio", "Creativos empezados"], ["creativo.fin", "Creativos terminados"],
  ["reto.inicio", "Retos del día empezados"], ["reto.fin", "Retos del día terminados"],
  ["pj.inicio", "Batallas de personajes empezadas"], ["pj.fin", "Batallas de personajes terminadas"],
  ["mbc.inicio", "Matar, besar o casar empezados"], ["mbc.fin", "Matar, besar o casar terminados"],
  ["vistas.inicio", "Tandas de «¿Cuántas has visto?» empezadas"], ["vistas.fin", "Tandas de «¿Cuántas has visto?» terminadas"],
  ["compat.inicio", "Tests de compatibilidad empezados"], ["compat.fin", "Tests de compatibilidad terminados"],
  ["compat.responde", "Tests de compatibilidad contestados por la otra persona"],
  ["noche.inicio", "«¿Qué vemos esta noche?» empezados"], ["noche.fin", "«¿Qué vemos esta noche?» decididos"],
  ["donde", "Toques en «Dónde verla»"],
  ["videoclub", "Visitas al videoclub (la clasificación en directo)"], ["historias", "Visitas a «¿Te gustan las historias?»"],
  ["derbis", "Visitas a los derbis del videoclub"], ["rebobinar", "Visitas a Rebobinar (el resumen del año)"], ["album", "Visitas al álbum de cromos"],
  ["amazon.audible", "Toques en «Probar gratis en Audible»"], ["amazon.kindle", "Toques en «Probar gratis Kindle Unlimited»"],
  ["amazon.libro", "Toques en «Escuchar en Audible» de un libro"], ["amazon.ebook", "Toques en «Leer en Kindle» de un libro"], ["amazon.papel", "Toques en «Leer en papel» de un libro"],
  ["amazon.sin", "Toques en Amazon sin el enlace de movieRetos"],
  ["libros.nota", "Entradas a los libros desde la nota del inicio"], ["libros.ficha", "Entradas a los libros desde la ficha de una película"],
  ["libros.busca", "Entradas a los libros desde el buscador"], ["libros.abre", "Libros abiertos (el libro en 3D)"], ["buscar", "Veces que se abre el buscador"], ["buscar.falta", "Películas pedidas desde el buscador (no estaban)"],
  ["ayuda.idea", "Toques en «Mándame una idea»"], ["ayuda.peli", "Toques en «Falta una película»"],
  ["sala.crea", "Salas creadas"], ["sala.entra", "Entradas a una sala"],
  ["compartir", "Toques en compartir"], ["reto.retar", "Retos mandados a un amigo"], ["reto.retado", "Retos de un amigo abiertos"], ["reto.medido", "Retos de un amigo jugados hasta el final"], ["reto.prorroga", "Prórrogas del Reto pedidas (el reto de ayer, para salvar la racha)"], ["reto.recordar", "Toques en «Recuérdamelo cada día»"],
  ["esconde.manda", "Películas escondidas mandadas con el botón"], ["esconde.abre", "Películas escondidas abiertas"], ["esconde.fin", "Películas escondidas jugadas hasta el final"],
  ["instalar", "Instalaciones en la pantalla de inicio"],
  ["error", "Errores"],
];
const VALIDAS = new Set(USO_CLAVES.map(c => c[0]));
const MAX_ERRORES = 25;   // mensajes de error distintos que se guardan por día; el resto va a «otros»

/* Lo que manda un móvil, limpio: solo claves conocidas, números pequeños y mensajes de error cortos y sin datos */
export function usoLimpia(b) {
  const e = {}, x = [];
  if (b && b.e && typeof b.e === "object") {
    for (const k of Object.keys(b.e).slice(0, 32)) {
      const n = b.e[k];
      if (VALIDAS.has(k) && Number.isInteger(n) && n > 0) e[k] = Math.min(n, 40);
    }
  }
  if (b && Array.isArray(b.x)) {
    for (const m of b.x.slice(0, 3)) {
      if (typeof m !== "string") continue;
      // Sin direcciones completas, sin lo que va detrás de «?» y sin números largos (podrían ser un código de algo)
      const t = m.replace(/https?:\/\/[^\s/]+/g, "").replace(/\?[^\s]*/g, "").replace(/\d{5,}/g, "#").replace(/[^\x20-\x7EáéíóúñüÁÉÍÓÚÑÜ¿¡«»·…]/g, " ").replace(/\s+/g, " ").trim().slice(0, 110);
      if (t) x.push(t);
    }
  }
  return { e, x };
}
/* Suma lo de un móvil a los totales del día */
export function usoSuma(dia, limpio) {
  for (const k in limpio.e) dia.c[k] = (dia.c[k] || 0) + limpio.e[k];
  for (const m of limpio.x) {
    const k = dia.e[m] != null || Object.keys(dia.e).length < MAX_ERRORES ? m : "otros";
    dia.e[k] = (dia.e[k] || 0) + 1;
  }
}

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/* La página que ve Diego. «dias» llega del más reciente al más antiguo: [{day, c:{clave:n}, e:{mensaje:n}}] */
export function usoPage(dias, hoy) {
  const por = new Map(dias.map(d => [d.day, d]));
  const de = dia => (por.get(dia) || { c: {}, e: {} });
  const fechas = n => { const out = []; const base = new Date(hoy + "T12:00:00Z").getTime(); for (let i = 0; i < n; i++) out.push(new Date(base - i * 864e5).toISOString().slice(0, 10)); return out; };
  const suma = (k, n) => fechas(n).reduce((a, d) => a + (de(d).c[k] || 0), 0);
  const ayer = fechas(2)[1];
  const fila = ([k, nombre]) => `<tr><th scope="row">${esc(nombre)}</th><td>${num(de(hoy).c[k])}</td><td>${num(de(ayer).c[k])}</td><td>${num(suma(k, 7))}</td><td>${num(suma(k, 30))}</td></tr>`;
  const modos = [["batalla", "Batalla"], ["cartelera", "Cartelera"], ["creativo", "Creativo"], ["reto", "Reto del día"], ["pj", "Batalla de personajes"], ["mbc", "Matar, besar o casar"],
    ["vistas", "¿Cuántas has visto? (tandas)"], ["compat", "¿Sois compatibles?"], ["noche", "¿Qué vemos esta noche?"]];
  const acaban = modos.map(([k, nombre]) => { const a = suma(k + ".inicio", 30), z = suma(k + ".fin", 30); return `<tr><th scope="row">${esc(nombre)}</th><td>${num(a)}</td><td>${num(z)}</td><td>${a ? Math.min(100, Math.round(100 * z / a)) + " %" : "—"}</td></tr>`; }).join("");
  const errores = new Map();
  for (const d of fechas(7)) for (const [m, n] of Object.entries(de(d).e || {})) errores.set(m, (errores.get(m) || 0) + n);
  const lista = [...errores].sort((a, b) => b[1] - a[1]).slice(0, 25);
  const hay = dias.some(d => Object.keys(d.c).length);
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<title>Uso · movieRetos</title>
<meta name="theme-color" content="#1a1324">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts/fonts.css">
<style>
:root{color-scheme:dark;--sala:#1a1324;--sala-2:#251d30;--linea:#453c52;--texto:#e8e2d7;--texto-2:#bdb7ca;--texto-3:#a19bab;--neon:#ff7a45;--osd:#a9e4c4}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:var(--sala);color:var(--texto);font-family:'Figtree',system-ui,sans-serif;font-size:16px;line-height:1.45}
.wrap{max-width:820px;margin:0 auto;padding:max(18px,env(safe-area-inset-top,0px)) 16px 48px}
.eyebrow{margin:0 0 6px;font-family:'VT323',ui-monospace,monospace;font-size:19px;letter-spacing:.12em;text-transform:uppercase;color:var(--osd)}
h1{margin:0 0 8px;font-family:'Big Shoulders Display',Impact,sans-serif;font-weight:900;font-size:clamp(40px,11vw,60px);line-height:.92;text-transform:uppercase}
h2{margin:34px 0 4px;font-family:'Big Shoulders Display',Impact,sans-serif;font-weight:800;font-size:30px;line-height:1;text-transform:uppercase}
p{margin:0 0 10px;color:var(--texto-2);max-width:62ch}
.caja{overflow-x:auto;margin-top:10px;border:1px solid var(--linea);border-radius:12px;background:var(--sala-2)}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{padding:10px 9px;text-align:right;border-top:1px solid var(--linea);white-space:nowrap}
th:last-child,td:last-child{padding-right:12px}
thead th{border-top:0;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--texto-3)}
th[scope="row"],thead th:first-child{text-align:left;font-weight:600;white-space:normal;padding-left:12px;font-size:15px;line-height:1.25}
td{font-weight:700}
.err{margin:10px 0 0;padding:0;list-style:none;border:1px solid var(--linea);border-radius:12px;background:var(--sala-2)}
.err li{display:flex;gap:12px;justify-content:space-between;padding:10px 12px;border-top:1px solid var(--linea);font-family:'Courier Prime','Courier New',monospace;font-size:14px;overflow-wrap:anywhere}
.err li:first-child{border-top:0}
.err b{flex:none;font-family:'Figtree',system-ui,sans-serif}
a{color:var(--neon)}
</style>
</head>
<body>
<div class="wrap">
<p class="eyebrow">Solo para ti · ${esc(hoy)}</p>
<h1>Uso de movieRetos</h1>
<p>Recuentos anónimos por día (hora de España). Cuentan cuántas veces pasa cada cosa, no cuánta gente hay: una persona que abre la web tres veces son tres. No entran quienes tienen activado «No rastrear».</p>
${hay ? "" : "<p><strong>Todavía no hay datos.</strong> Empiezan a contar desde que se publicó esta página.</p>"}
<h2>Qué se usa</h2>
<div class="caja"><table>
<thead><tr><th>Qué</th><th>Hoy</th><th>Ayer</th><th>7 d</th><th>30 d</th></tr></thead>
<tbody>
${USO_CLAVES.map(fila).join("\n")}
</tbody></table></div>
<h2>Cuántos terminan</h2>
<p>De las partidas empezadas en los últimos 30 días, cuántas llegan al final. Un porcentaje bajo en un modo dice que algo de ese modo aburre, cuesta o falla.</p>
<div class="caja"><table>
<thead><tr><th>Modo</th><th>Empiezan</th><th>Acaban</th><th>%</th></tr></thead>
<tbody>
${acaban}
</tbody></table></div>
<h2>Errores de los últimos 7 días</h2>
${lista.length ? `<ul class="err">${lista.map(([m, n]) => `<li><span>${esc(m)}</span><b>${num(n)}</b></li>`).join("")}</ul>` : "<p>Ninguno apuntado.</p>"}
<p style="margin-top:28px"><a href="/">Ir a movieRetos</a></p>
</div>
</body>
</html>
`;
}
