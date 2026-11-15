// Escribe public/sitemap.xml: la portada, el ranking, la página legal y una página por película en juego
// (/pelicula/<id>-<título>, src/pelicula.js). Vuelve a ejecutarlo al añadir o retirar películas (check.js lo comprueba).
//   node tools/sitemap.js
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");

async function sitemapXML() {
  const { parseFilms, peliPath } = await import(path.join(ROOT, "src/ranking.js"));
  const { by, retired } = parseFilms(fs.readFileSync(path.join(ROOT, "public/peliculas.js"), "utf8"));
  const urls = [["/", "daily"], ["/ranking", "daily"], ["/legal", "yearly"]];
  for (const [id, f] of by) if (!retired.has(id)) urls.push([peliPath(id, f.t), "weekly"]);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, c]) => `  <url><loc>https://movieretos.com${u}</loc><changefreq>${c}</changefreq></url>`).join("\n")}
</urlset>
`;
}
module.exports = { sitemapXML };

if (require.main === module) {
  sitemapXML().then(xml => {
    fs.writeFileSync(path.join(ROOT, "public/sitemap.xml"), xml);
    console.log("✓ public/sitemap.xml: " + (xml.match(/<url>/g) || []).length + " direcciones");
  });
}
