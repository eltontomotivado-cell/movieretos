/* «¿Te gustan las historias?»: libros y audiolibros que a Diego le han atrapado. No hay enlaces de compra ni afiliados:
   es solo para quien le apetezca leer. Cada libro sale con su portada real; los antiguos, con el cartón gastado de las
   cintas, y los nuevos, limpios.

   Cada libro:
     t  título (en español de España, como se publicó aquí)
     a  autor o autora
     y  año (opcional)
     f  "libro", "audiolibro" o "las dos": en qué formato lo recomienda
     d  por qué engancha, con la voz de Diego: frases cortas, con gancho y sin destripes (hasta unos 240 caracteres)
     p  (opcional) id de una película del juego para «Si te gustó…», por ejemplo "az044"
     c  (opcional) la portada real: el nombre de su archivo en public/libros, sin «.webp». La prepara
        python3 tools/portadas.py <imagen>, que dice también el color del lomo. Sin «c», sale una portada inventada.
     l  (opcional) el color del lomo que da esa herramienta, por ejemplo "#2a1d14"
     g  (opcional) true para el cartón gastado, false para que salga limpio. Si no está, va gastado el libro
        anterior al año 2000 (LIBRO_VIEJO en app.js) y limpio el resto.

   Ejemplo: {t:"El nombre del viento", a:"Patrick Rothfuss", y:2007, f:"las dos", d:"…", c:"el-nombre-del-viento", l:"#2a1d14"}

   Si la lista está vacía, la sección no sale en el inicio. tools/check.js comprueba cada entrada. */
const HISTORIAS = [
];
