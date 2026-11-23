/* «¿Te gustan las historias?»: libros y audiolibros que a Diego le han atrapado, para que las buenas historias no se
   pierdan. Los elige Diego porque le gustan. Cada libro sale con su portada real; los antiguos, con el cartón gastado de
   las cintas, y los nuevos, limpios. Con AMAZON.tag (abajo), la página lleva Audible y Kindle Unlimited con enlaces de
   afiliado, siempre señalados como publicidad.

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
     au (opcional) el ASIN de su audiolibro en Audible: 10 letras y números, en «Detalles del producto» de su página en
        amazon.es (Audible audiolibros). Sale «Escuchar en Audible». Nunca un enlace escrito a mano: lo monta la web.
     kd (opcional) el ASIN de su libro electrónico (Kindle), en «Detalles del producto» de su página en amazon.es. Sale
        «Leer en Kindle». También lo monta la web.

   Ejemplo: {t:"El nombre del viento", a:"Patrick Rothfuss", y:2007, f:"las dos", d:"…", c:"el-nombre-del-viento", l:"#2a1d14"}

   Si la lista está vacía, la sección no sale en el inicio. tools/check.js comprueba cada entrada. */
const HISTORIAS = [
  {t:"La constelación del Perro", a:"Peter Heller", y:2012, f:"libro", d:"Un piloto, su perro y una avioneta vieja en un mundo casi vacío. Parece otra novela del fin del mundo y es justo lo contrario: va de seguir queriendo cosas. En 2026 la llevó al cine Ridley Scott.", p:"az008", kd:"B0H2YYSJRS"},
  {t:"Moby Dick", a:"Herman Melville", y:1851, f:"libro", d:"Un capitán con una pierna de marfil y una sola idea: dar caza a la ballena blanca que se la arrancó. Tiene capítulos enteros sobre ballenas que puedes saltarte sin culpa, pero cuando habla Ahab no la sueltas.", p:"ro042"},
];

/* Audible y Kindle Unlimited, con el programa de afiliados de Amazon (decisión de Diego, 23 nov 2026: «quiero ser sincero
   con los jugadores, no quiero anuncios; los afiliados son para seguir manteniendo la web gratis y poder seguir haciendo
   juegos»). Mientras «tag» esté vacío no sale ningún enlace. Con «tag», la sección sale en el inicio aunque todavía no
   haya libros.
     tag    el identificador de afiliado de Diego, tal cual sale en Associates Central (acaba en «-21»)
   Sin logos de Amazon (decisión de Diego): los botones son nuestros, con un icono genérico, texto claro y colores que
   recuerdan a Audible y a Kindle. Sus marcas no se meten en botones hechos por nosotros.
   Los enlaces los monta la web con el formato que da Amazon (Kindle: /kindle-dbs/hz/signup; Audible: /hz/audible/mlp/…
   con su actionCode). No se cambian sus parámetros ni pasan por otra dirección. */
const AMAZON = {tag:"dpmanyo-21"};
