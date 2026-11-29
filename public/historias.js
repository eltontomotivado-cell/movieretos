/* «¿Te gustan las historias?»: libros y audiolibros que a Diego le han atrapado, para que las buenas historias no se
   pierdan. Los elige Diego porque le gustan. Cada libro sale con su portada real; los antiguos, con el cartón gastado de
   las cintas, y los nuevos, limpios. Con AMAZON.tag (abajo), la página lleva Audible y Kindle Unlimited con enlaces de
   afiliado, siempre señalados como publicidad.

   Cada libro:
     t  título (en español de España, como se publicó aquí)
     a  autor o autora
     e  editorial (opcional)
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
     pa (opcional) el ASIN de la edición en papel: casi siempre es su ISBN-10 (10 cifras; la última puede ser X); en
        algunas ediciones (autopublicados, tapas duras nuevas) es un código de Amazon que empieza por B0.
        Sale «Leer en papel». Para los libros sin Kindle, o si Diego enlaza la edición en papel.

   Ejemplo: {t:"El nombre del viento", a:"Patrick Rothfuss", y:2007, f:"las dos", d:"…", c:"el-nombre-del-viento", l:"#2a1d14"}

   Si la lista está vacía, la sección no sale en el inicio. tools/check.js comprueba cada entrada. */
const HISTORIAS = [
  {t:"El viaje", a:"Eloy Moreno", e:"Ediciones B", y:2026, f:"las dos", d:"Una novela para empezar sin saber de qué va. El autor y la editorial han preferido que cada lector la descubra por su cuenta.", kd:"B0H8JX79MC", au:"B0HRG3XYQQ", pa:"8466685383"},
  {t:"La constelación del Perro", a:"Peter Heller", y:2012, f:"libro", d:"Un piloto, su perro y una avioneta vieja en un mundo casi vacío. Parece otra novela del fin del mundo y es justo lo contrario: va de seguir queriendo cosas. En 2026 la llevó al cine Ridley Scott.", p:"az008", kd:"B0H2YYSJRS", pa:"B0H21M9LS4"},
  {t:"Moby Dick", a:"Herman Melville", y:1851, f:"libro", d:"Un capitán con una pierna de marfil y una sola idea: dar caza a la ballena blanca que se la arrancó. Tiene capítulos enteros sobre ballenas que puedes saltarte sin culpa, pero cuando habla Ahab no la sueltas.", p:"ro042", kd:"B00ZGWR9I8", pa:"8491050205"},
  {t:"Un chico y su perro en el fin del mundo", a:"C. A. Fletcher", y:2019, f:"libro", d:"Gris vive en una isla casi vacía con su familia y sus perros. Cuando un desconocido le roba uno, cruza lo que queda del mundo para recuperarlo. Y guarda una sorpresa que no ves venir.", p:"ve044", pa:"8445008315"},
  {t:"Dungeon Crawler Carl", a:"Matt Dinniman", y:2020, f:"audiolibro", d:"Se acaba el mundo y lo que queda es un concurso de televisión alienígena dentro de una mazmorra. Carl entra en calzoncillos y con la gata de su ex. Es salvaje, es absurdo y engancha como una serie.", p:"am050", au:"B0FG34FT1G"},
  {t:"Butcher's Crossing", a:"John Williams", y:1960, f:"libro", d:"Un chico de Harvard deja la ciudad para buscar el Oeste de los libros y acaba en una cacería de búfalos en lo alto de Colorado. Seca, bella y sin piedad. Del autor de Stoner.", p:"gr049", kd:"B00F9HP0KE"},
  {t:"Un paseo por el bosque", a:"Bill Bryson", y:1998, f:"audiolibro", d:"Bill Bryson decide recorrer los Apalaches a pie sin haber caminado nunca en serio, y se lleva a su amigo Katz, que está aún peor. Te ríes a carcajadas y aprendes más del bosque que en cualquier documental.", p:"gr057", au:"B09HXDQBGY"},
  {t:"Una noche con Sabrina Love", a:"Pedro Mairal", y:1998, f:"libro", d:"Daniel tiene diecisiete años, vive en un pueblo de Entre Ríos y gana un sorteo para pasar una noche con la diva de la tele que ve a escondidas cada madrugada. El viaje a Buenos Aires le cambia la vida. Tierna y muy divertida.", p:"gr067", kd:"B08LQNFSX8"},
  {t:"¡Salva al gato!", a:"Blake Snyder", y:2005, f:"audiolibro", d:"Si te gustan los guiones, este es el libro: cómo se construye una película que funciona, con humor y sin rodeos. Después ya no las ves igual. Fíjate en Aladdin cuando reparte su pan.", p:"az079", au:"B0DPJGPZLV"},
  {t:"Amanecer Rojo", a:"Pierce Brown", y:2014, f:"audiolibro", d:"En Marte mandan los dorados, y Darrow es un rojo que trabaja bajo tierra. Para cambiarlo todo tendrá que hacerse pasar por uno de ellos. Empieza fuerte y no deja de acelerar.", p:"ro126", au:"B08B1VNJQV"},
  {t:"Tango satánico", a:"László Krasznahorkai", y:1985, f:"libro", d:"Un pueblo perdido de Hungría, lluvia sin fin y la noticia de que vuelve alguien a quien todos daban por muerto. Hipnótica y oscura. Su autor ganó el Nobel en 2025 y Béla Tarr la convirtió en una película de siete horas.", pa:"8416748675"},
  {t:"Las ocho montañas", a:"Paolo Cognetti", y:2016, f:"audiolibro", d:"Pietro, un chico de ciudad, y Bruno, que no ha salido nunca de su valle, se hacen amigos un verano en los Alpes. La novela los acompaña hasta hacerse mayores. Va de amistad, de padres y de montañas, y se queda contigo.", au:"B08FDPQZFF"},
  {t:"La carretera", a:"Cormac McCarthy", y:2006, f:"libro", d:"Un padre y su hijo cruzan a pie un país arrasado, con un carrito y una pistola. Es dura como pocas, pero por debajo es la historia del amor de un padre por su hijo, y no se olvida. Premio Pulitzer.", p:"ve016", kd:"B0062XCKRU"},
  {t:"Todos los hermosos caballos", a:"Cormac McCarthy", y:1992, f:"libro", d:"Texas, 1949. John Grady Cole tiene dieciséis años y se va a caballo a México con su amigo Lacey, buscando un Oeste que ya no existe. McCarthy escribe paisajes que se te quedan pegados. Primera de la Trilogía de la frontera.", p:"am126", kd:"B01LWP2ZRF"},
  {t:"Odisea", a:"Homero", f:"libro", g:true, d:"El viaje de vuelta a casa más largo de la historia: diez años de tormentas, monstruos y dioses caprichosos. Casi tres mil años después sigue siendo una aventura de las buenas. Christopher Nolan la llevó al cine en 2026.", p:"nu126", kd:"B0H9ZGPSKL"},
  {t:"Hamnet", a:"Maggie O'Farrell", y:2020, f:"libro", d:"Shakespeare tuvo un hijo llamado Hamnet. Maggie O'Farrell imagina su casa de Stratford y, sobre todo, a su madre, Agnes, que entiende las plantas mejor que a la gente. Te parte el corazón con mucha delicadeza.", p:"nu105", kd:"B08VC47CK3"},
  {t:"Cumbres borrascosas", a:"Emily Brontë", y:1847, f:"las dos", d:"Heathcliff y Catherine se quieren de una forma tan salvaje que arrasan con todo lo que tienen alrededor. No es una novela romántica: es una tormenta en los páramos de Yorkshire. Emerald Fennell la llevó al cine en 2026.", p:"nu120", kd:"B0BR8N14C6", au:"B08F5F1Q68"},
  {t:"Todo lo que nunca fuimos", a:"Alice Kellen", y:2019, f:"libro", d:"Leah lo ha perdido todo y ha dejado de pintar. Axel, el mejor amigo de su hermano, la acoge en su casa junto al mar, en Australia. Un romance de los que duelen. Este enlace trae también la segunda parte, Todo lo que somos juntos.", p:"gr087", kd:"B081TLDZMY"},
  {t:"Dune", a:"Frank Herbert", y:1965, f:"las dos", d:"Un planeta de arena donde el agua vale más que el oro y una especia que todos quieren controlar. Paul Atreides llega siendo un chaval y el desierto lo cambia. Si viste las de Villeneuve, aquí está todo lo que no cabía.", p:"nu014", kd:"B072DYNZSQ", au:"B08L9NQ2HY", pa:"8466363408"},
  {t:"Matadero cinco", a:"Kurt Vonnegut", e:"Blackie Books", y:1969, f:"libro", d:"Billy Pilgrim sobrevive al bombardeo de Dresde y, desde entonces, salta por su vida sin orden: la guerra, su boda, un planeta lejano. Vonnegut cuenta lo peor con una risa triste. Corta, rara y de las que no se olvidan.", kd:"B0BZZ23KMY", pa:"8418187743"},
  {t:"La interna", a:"Marta Martín Girón", y:2025, f:"las dos", d:"Cay acepta un trabajo de interna y le avisan de que no se fíe. No hacía falta: ella no se fía de nadie, y cuando empieza a sospechar no para. Suspense a fuego lento, de los que te hacen dudar hasta de quien te abre la puerta.", kd:"B0F4RJYYZW", au:"B0GZLBVS5D"},
  {t:"Enterrar el pasado", a:"Luis A. Santamaría", y:2026, f:"las dos", d:"Un cirujano de Chicago al que todo el mundo culpa de una muerte se esconde con su perro en un pueblo perdido de las montañas de Canadá. Su vecina tampoco quiere preguntas. Capítulos cortos y dos voces de las que no te fías.", kd:"B0GZHZ99GR", au:"B0HM4BHDJC", pa:"B0HCWDX4LX"},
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
