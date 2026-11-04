# movieRetos — guía del proyecto

Juego de películas para jugar en casa desde el móvil, en **movieretos.com**. Nació como una baraja imprimible de Diego Pérez (cuatro series de 128 cartas). Hoy tiene 1.024 cartas en ocho colecciones, de las que 63 están retiradas (961 en juego). Toda la interfaz está en español de España; los textos para el público se escriben con frases cortas y claras.

## Cómo está montado

- **Cloudflare Workers**, conectado a este repositorio de GitHub: cada cambio que llega a `main` se publica solo.
- `public/`: la web. Son archivos estáticos que Cloudflare sirve gratis, sin build.
  - `index.html`: esqueleto, metadatos y etiquetas para compartir.
  - `style.css`: todo el diseño (tokens en `:root`, tema oscuro único a propósito).
  - `app.js`: todo el juego, en JavaScript sin dependencias. Las vistas son funciones `VIEWS.x.body()` que devuelven HTML; las acciones van por delegación con `data-act`.
  - `peliculas.js`: datos de las cartas (ver más abajo).
  - `reto.json`: calendario del Reto del día (`{start, neon:[id…], duel:[[a,b]…]}`, un elemento por día desde `start`). Lo genera `node tools/reto.js`, que nunca toca hoy ni los días pasados. **Vuelve a ejecutarlo al añadir películas** para que entren en los retos de los días siguientes.
  - `sw.js`: modo sin conexión. **Sube el número de `CACHE` cuando cambies `app.js`, `style.css` o `peliculas.js`.**
  - `legal.html` y `legal.js` (en `/legal`): aviso legal, privacidad y cookies en una sola página, con anclas `#aviso-legal`, `#privacidad`, `#cookies` y `#borrar` (botón que borra todo lo de movieRetos de ese móvil y muestra su `mr.pid`). Titular y responsable: Diego Pérez, hola@movieretos.com (reenvío de Cloudflare Email Routing a su correo). **Si añades algo que guarde datos (otra clave `mr.*`, estadísticas, afiliados con cookies), actualiza esta página**; si son cookies no técnicas, antes hace falta un aviso de consentimiento.
  - `_headers`: cabeceras de seguridad (HSTS, CSP, nosniff, X-Frame-Options…) para los archivos estáticos. Las mismas están en `SECURITY` de `src/worker.js` para lo que pasa por el servidor: cambia las dos a la vez. La CSP solo permite scripts del propio dominio: nada de `<script>` en línea ni librerías de fuera.
  - `manifest.webmanifest` e `icons/`: la web se instala en el móvil como una app (PWA).
  - `fonts/`: fuentes servidas desde el propio dominio, sin Google Fonts (licencia OFL, sacadas de Fontsource).
- `src/worker.js`: el servidor del ranking. Solo atiende `/api/*` y la portada (`run_worker_first`). Redirige http a https y los dominios alias a movieretos.com. Los registros de cada petición (`invocation_logs`) están desactivados para no guardar IP.
  - Un único Durable Object `RankingStore` con SQLite guarda torneos, duelos, estadísticas por película y pares ganador/perdedor. Procesa las peticiones de una en una, así que los contadores no se pisan.
  - `GET /api/ranking`: estadísticas de todas las películas, una foto del ranking al empezar el día (UTC) para las flechas de «hoy» y las últimas campeonas. Tiene caché de 15 s en el borde, que se borra con cada voto.
  - `GET /api/film/:id`: la «bestia negra» y la «víctima favorita» de una película.
  - `POST /api/torneo`: el móvil envía el torneo entero cada vez que cambia: `{id, key, at, deck, size, duels:["w>l",…]}`. El servidor calcula la diferencia con lo guardado, aplica o deshace duelos (el botón Deshacer del juego) y responde con el puesto de la última ganadora.
  - Antitrampas: el cuadro tiene que ser una eliminatoria real (cada película juega una vez por ronda y solo pasan las ganadoras), los tamaños son 8–512, solo quien tiene la `key` puede modificar su torneo, y hay un límite de 40 votos por minuto por conexión. La IP solo se usa resumida (hash) y nunca se guarda.
  - `GET /api/sala/ABCD/ws`: WebSocket de una sala para votar cada uno con su móvil. Hay un Durable Object `Sala` por código, que usa la API de hibernación y se borra 12 h después del último uso. La pantalla principal (`host`, con su `key`) manda `duel`, `close`, `result`, `champ` e `idle`; los jugadores (`pid` y nombre) mandan `vote`. El servidor reenvía el estado completo a todos y cierra la votación solo cuando han votado todos los conectados. **Tiempo para votar** (10, 12 —por defecto— o 20 s, o sin límite; `g.sala.vt`, `secs` en el mensaje `duel`): el reloj lo lleva el servidor con la alarma del Durable Object (`deadline`) y al llegar a cero cierra la votación; quien no ha votado pierde el voto (con «Hay gente sin móvil» solo se cierran los móviles, `pclosed`, y cierra la pantalla principal). El duelo se manda al cerrar el cartel de la ronda (`round-go`) y un mismo `id` no reinicia votos ni reloj. Al cerrar, el resultado lleva quién votó cada película y quién no llegó (`names`, `missed`): la pantalla principal lo enseña 8 s (`openResult`, con «Esperad, que hay debate» para pararlo) y los móviles también. En empate o si nadie vota se puede repetir la votación (`tie-revote`, `g.vtry`). **Un voto por persona y duelo, y no se puede cambiar** (el servidor ignora el segundo); no se puede entrar dos veces con el mismo nombre (error `nombre`, comparando sin mayúsculas). En el móvil: `SALA`, `salaConnect`, `VIEWS.join` y `VIEWS.sala` en `app.js`; el QR usa `public/vendor/qrcode.js` (qrcode-generator, MIT).
  - `GET /api/reto/AAAA-MM-DD` y `POST /api/reto`: resultados del Reto del día (tablas `reto` y `reto_who` del mismo `RankingStore`). El móvil manda `{day, kind:"neon"|"duel", v, who}`: los puntos del Neón (0–60) o el voto del duelo (0 o 1). Un resultado por persona (`who` es el id aleatorio del móvil, `mr.pid`) y día; solo se aceptan ayer, hoy y mañana en hora de España, y `reto_who` se vacía a los 4 días. Caché de 20 s en el borde, que se borra con cada envío.
  - Elo con K = 32 y base 1500. Al deshacer se resta el punto exacto que ese duelo transfirió (columna `k`).
- Plan gratuito de Cloudflare: los archivos estáticos son ilimitados; Workers y Durable Objects tienen límites diarios (100.000 peticiones al día). Si algún día se superan, el ranking deja de guardar hasta las 00:00 UTC, pero el juego sigue funcionando.

## Datos de las películas (`public/peliculas.js`)

`const PELICULAS = [[serie, nº, título, año, dirección, óscar, temáticas], …]`

- Temáticas (séptimo campo, códigos unidos con «+», de 1 a 3 por película): `fam` para toda la familia (apta para niños de 7 a 10 años; criterio conservador), `ani` animación, `com` comedia, `acc` acción y aventura, `mie` miedo y suspense, `rom` romance, `cf` ciencia ficción y fantasía, `dra` drama, `his` historia y guerra, `cri` crimen y mafia, `mus` música y baile. **Quien juega solo elige entre dos mazos** (decisión de Diego: nada de temáticas ni décadas, y sin enseñar cuántas películas hay): **Normal**, todas menos la colección Infantil, e **Infantil**, todas las que llevan `fam` (`AUDIENCES`, `audOf`, `poolFor`, `filterPicker`). Las demás temáticas se siguen guardando en los datos por si algún día hacen falta. El torneo saca al azar 8, 16, 32… películas del mazo, así que las rondas siempre salen exactas.

- Series (quien juega no las elige, solo se ven en el color de la pegatina): las cuatro de la baraja impresa, `az` Azul, `am` Amarilla, `ve` Verde y `ro` Rosa; y cuatro nuevas: `in` Infantil (naranja: todas `fam`, para niños de 4 a 10 años), `nu` Estrenos 2020–2026 (lila), `gr` Grandes que faltan (crema: clásicos y éxitos hasta 2019, sin españolas) y `es` Cine español (rojo). Hay 128 cartas por serie, numeradas de 1 a 128. El id de una película es serie + número con tres cifras (`az030`).
- **Para añadir una colección:** prepara `cartas.json` y `fichas.json` (mismo formato) y ejecuta `node tools/add_series.js cartas.json fichas.json`. Comprueba los datos y que no se repita ninguna película. Después añade la serie a `SERIES` (`app.js`), a `FILM_RE` (`worker.js`) y su color (`.s-xx` y `.dot.xx` en `style.css`), ejecuta `node tools/reto.js` y sube el número de `CACHE`.
- **Películas retiradas** (`RETIRADAS`, al final de `peliculas.js`): regla de Diego: **de cada saga solo la primera**, y una secuela solo si la diferencia o el éxito son muy evidentes (El Señor de los Anillos, las 3; Los Vengadores y Endgame; Star Wars IV, V, VI, VII, II y III…). Las secuelas que sobran no se borran: siguen en `PELICULAS` para que los ids del ranking y las partidas guardadas no se rompan, pero no entran en ningún mazo, ni en la estantería, ni en la clasificación (`RETIRED` en `app.js`) ni en el calendario del Reto (`tools/reto.js`). Para recuperar una, quita su id de la lista; **vuelve a ejecutar `node tools/reto.js`** y sube `CACHE`. `tools/add_series.js` conserva la lista al reescribir el archivo. **Al añadir películas, no añadas secuelas** salvo que sean una excepción clara.
- Hay títulos repetidos que son películas distintas (Pinocho de 1940 y de 2019, Cómo entrenar a tu dragón de 2010 y el remake de 2025…): se distinguen por el año.
- Los títulos van en español de España y en mayúsculas de frase. El número de Óscar cuenta solo los competitivos ganados.
- **Nunca cambies el número de una carta**: los ids están guardados en el ranking. Para añadir una serie, usa un prefijo nuevo y añádelo a `SERIES` en `app.js` y a `FILM_RE` en `worker.js`.
- Las cartas impresas originales tenían erratas (Terminator 2 de 1981, Amadeus «de Spielberg», la carta 73 azul titulada «Una mente maravillosa» siendo Ace Ventura…). Los datos de aquí ya están corregidos.

## Diseño

- Estética de videoclub: cada película es una carátula VHS de diseño propio, con franjas de color por década (`.dec-70`, `.dec-80`…), tres variantes (`v-diag`, `v-sun`, `v-bars`), una pegatina redonda con el número de carta en el color de la serie y un sello dorado con los Óscar. En el inicio hay una estantería de lomos que corre sola.
- Fuentes: Big Shoulders Display (títulos), Figtree (interfaz), Courier Prime (datos), VT323 (rótulos de vídeo «▶ PLAY»), Tilt Neon (modo Neón) y Neonderthaw (logo).
- **Sin carteles oficiales ni fotos de actores.** Tienen derechos de los estudios. Las sinopsis de las cartas impresas eran de FilmAffinity y tampoco se usan. Las descripciones nuevas las escribe Claude con la voz de Diego (directa, con gancho, sin destripes) y las revisa él.
- Prioridad absoluta: que el juego se entienda a la primera y se juegue con pocos toques.
- **Pantalla grande** (ordenador, tablet en horizontal, tele; `WIDE_Q`: al menos 1000 × 560 px): la Batalla pone las dos carátulas a todo lo alto (`fitDuel` las mide para que no se deformen), la descripción de cada película debajo y un panel lateral (`duelSideHTML`) con la ronda, los votos y el reloj de la sala y el QR con el código siempre visible; sin sala, los atajos de teclado (← → o 1 2, F para pantalla completa). Botón de pantalla completa en la barra. El inicio va en dos columnas (`home-main`, `home-side`) y las hojas salen centradas y más grandes. En el móvil no cambia nada; `body[data-view]` dice al CSS en qué pantalla estamos.
- Jugar con varios móviles: en el inicio hay una tarjeta propia («Cómo funciona» y «Unirme a una sala»), un enlace «¿Cómo funciona lo de varios móviles?» junto a cada interruptor de sala y una sección en «Cómo se juega». Los tres usan los mismos pasos (`SALA_STEPS`, `salaHelpHTML`, `openSalaHelp`).
- Botón «atrás» del móvil: `go()` mete en el historial cada pantalla encima de la portada (`navSync`). Atrás cierra una hoja abierta, pregunta antes de salir de una partida (`QUIT_ON_BACK`) o vuelve al inicio; nunca saca de la web a media partida.

## Modos de juego

- **Batalla**: eliminatorias por votación; se vuelve a barajar en cada ronda; empates por Óscar, moneda o el votante más veterano; «entradas de cine» opcionales (lotería secreta: quien tenga la entrada de la ganadora se lleva el Óscar). Hay partida rápida (16 películas del mazo Normal) y partida rápida infantil.
- **Neón**: el título se escribe letra a letra; quien acierta gana tantos puntos como letras faltaban.
- **Creativo**: tres pasos por turno: «Te toca» → carta y dado a la vez, con la descripción de la película debajo para quien no la conozca (el dado tira solo; «No la conozco» cambia la carta pero no el dado, como mucho 2 veces por turno: `CR_SWAPS`) → cronómetro con «¡Adivinada!», que abre la hoja de quién la adivinó. Suma un punto quien adivina y, si hay tres jugadores o más, otro quien representa. Final «a 5, 10 o 15 puntos» o sin límite. La partida se guarda en `mr.cr` y se puede continuar desde el inicio (el Neón igual, en `mr.ne`). Las caras **Dibujar** y **Neón** se juegan en una pizarra en la pantalla (`createBoard`): Dibujar con rotulador de neón (5 colores, goma, deshacer, borrar) y Neón escribiendo con el dedo, con trazos que se apagan en 1,4 s (`NEON_FADE`). Los trazos van en coordenadas de 0 a 1 sobre una pizarra 3:4 y se describen como eventos (`s`, `p`, `e`, `u`, `x`).
- **Creativo con sala (opcional, «Ver el dibujo en el móvil de cada uno»)**: el móvil principal sigue pasando de mano en mano. Los demás entran con el código, eligen su nombre de la lista de jugadores (`who`), ven en directo lo que se dibuja o se escribe en neón y escriben respuestas. El móvil principal las comprueba con `matchTitle` (`crGuess`) y da los puntos solo (`crAward`); las fallidas salen tachadas debajo de la pizarra. Mensajes del principal a la sala: `cr` (estado público del turno, sin la película: `crPublic`), `stroke` (trazos en tandas cada 50 ms) y `gres` (respuesta a un jugador); de los jugadores: `who` y `guess` (como mucho una cada 0,7 s). El `Sala` guarda los trazos del turno solo en memoria y se los manda enteros a quien entra tarde (`strokes`). En el móvil del jugador la pantalla no se redibuja entera mientras no cambie el turno (`salaKey`), para no borrar lo que está escribiendo.
- **Reto del día**: una película escondida en un cartel de neón apagado, la misma para todo el mundo; cambia a medianoche de España. Se encienden letras de una en una (los signos ya salen encendidos) y se escribe el título: gana tantos puntos como letras quedaban apagadas. Tres intentos; un título a medias («Star Wars») no gasta intento. El comprobador (`matchTitle`) ignora tildes, mayúsculas, artículos iniciales y signos, admite erratas pequeñas y números romanos, pero los números cuentan enteros («Shrek» no vale por «Shrek 2»). Después, duelo del día con porcentajes de toda la gente, racha y resultado para compartir sin destripes. En el móvil: `VIEWS.reto`, `retoState` (`mr.reto`), `mr.retohist` (racha) y la cola `mr.retoq`. Enlace directo: `/?reto`.
- **Clasificación**: Global (servidor) y «Este móvil» (localStorage). Tres pestañas: Puntuación (Elo), Campeonas y Más votadas, con filtro Todas o Infantil.

## Hecho además

- Imagen para compartir la campeona: carátula dibujada en canvas a 1080×1350, compartida con Web Share como archivo, o mostrada para guardarla si el móvil no lo permite.
- Sonido opcional sintetizado con Web Audio (sin archivos), con botón en el inicio y activado por defecto.
- Estantería del inicio en una sola balda.
- Votar cada uno con su móvil: sala con código de 4 letras y QR, recuento en directo en la pantalla principal, cierre automático cuando votan todos (salvo en modo mixto «Hay gente sin móvil», donde la pantalla principal suma votos a mano con + y − y cierra ella), empates en la pantalla principal y campeona en todos los móviles.
- Fichas: botón «De qué va» en cada cinta del duelo, en la ficha y en Creativo. El texto está en `public/fichas.json`: `{"az001": {"d": descripción, "x": dato de videoclub o null}}`.

## Pendiente (por orden de prioridad)

1. Creativo a distancia: que cada uno represente desde su propio móvil (la carta solo en el suyo), para jugar también por videollamada.
2. Versus de personajes («¿quién te gusta más?» y «¿quién ganaría una pelea?»), solo con texto.
3. Modo citas («¿de qué película es esta frase?»), con frases cortas del libro de citas de Diego.
4. Afiliados (Amazon) en las fichas, cuando haya tráfico.

## Comandos

- `npm install` y después `npx wrangler dev`: la web y el ranking en local, en http://localhost:8787.
- `npx wrangler deploy`: publica a mano (normalmente no hace falta: publica Cloudflare al hacer push).
- `tools/`: utilidades de desarrollo (fuentes, iconos e imagen para compartir, prueba completa con Playwright). No se publican.
