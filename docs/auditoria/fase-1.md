# Fase 1: estabilización y blindaje (7 de diciembre de 2026)

Toma como referencia la auditoría del 7 de diciembre de 2026 ([`2026-12-07/informe.md`](2026-12-07/informe.md)), hecha sobre el commit `ab988b6`. **No cambia la identidad visual, no quita juegos y no añade nada comercial.**

## Resumen

- **Presupuesto de Cloudflare:**
  - El servidor lleva la cuenta de las filas escritas y leídas y de las peticiones del día.
  - El cupo gratuito se reparte por partidas, para que lo esencial no se quede sin sitio.
  - Cerca del límite, los envíos esperan en el móvil (503 con cuándo volver) en vez de fallar.
  - Deshacer ya cuesta.
  - Una sala ya no puede escribir sin parar.
  - Los límites por conexión se guardan y sobreviven a un reinicio.
- **Ranking:**
  - Solo cuentan películas y personajes que existen y están en juego.
  - Cada fuente de votos tiene topes por película y día.
  - Los votos de más se guardan, pero no mueven la clasificación: quien juega no nota nada.
  - Cada envío se escribe de una vez (o todo o nada).
  - **No se ha borrado ni reiniciado nada del ranking histórico.**
- **Reto del día:**
  - El comprobador de títulos se ha probado con las 957 películas en juego, todas contra todas.
  - Arreglados: títulos con coma (Alien, Gru…), siglas, cifras con letra, títulos de otra película dados por buenos y el reto «de reserva».
  - El aviso de fin del día cuenta bien los días del cambio de hora.
- **Recuperación:** copia exportable protegida con un secreto, restauración en una base de prueba y el protocolo escrito ([`../recuperacion.md`](../recuperacion.md)).
  - La auditoría hablaba de D1 Time Travel. **No se aplica: los datos están en un Durable Object con SQLite**, que tiene su propia vuelta atrás de 30 días.
- **Mazo Infantil:** con Infantil elegido no sale la nota de los libros (que lleva a enlaces de afiliado), y los libros nunca enlazan a películas de toda la familia.
- **Pruebas:**
  - 7 pruebas de títulos y calendario: en la versión auditada pasan 4 y fallan 3.
  - 12 pruebas del servidor: en la versión auditada pasan 7, fallan 4 y se salta 1.
  - En esta versión pasan todas, y también las 24 de la prueba completa.

## Hallazgos resueltos

| ID | Qué pasaba | Qué se ha hecho | Dónde |
|---|---|---|---|
| SRV-1 | Una sala guardaba su estado hasta una vez por segundo sin límite (unas 86.000 filas al día por sala) | Cubo de fichas por sala: 30 de reserva y una cada 4 s; con más de 2.000 escrituras en el día, o con la partida de salas gastada, una por minuto. Lo de la sala sigue llegando al momento por el WebSocket. Cada sala cuenta sus escrituras al RankingStore y pide permiso para abrirse (como mucho 20 nuevas al día por fuente) | `Sala` en `src/worker.js` |
| SRV-2 | Deshacer no se cobraba: deshacer y rehacer sin fin escribía gratis | Deshacer gasta presupuesto: 60 por hora y fuente, y cuenta en los topes de duelos (300 por hora y 800 al día) | `cobraTorneo` |
| SEC-1 | Una sola persona podía amañar el ranking con cuadros coherentes | Por fuente y día: 10 victorias que cuentan para una misma película (en una batalla de 512 la campeona gana 9), 10 títulos y 2 de una misma película. Fuente = IPv4 o bloque IPv6 /56, resumida con SHA-256. Los votos de más se guardan con `c = 0` y `k = 0` (no mueven nada) y los títulos, con `done = 2` | `cuenta`, `cuentaTitulo`, `ipFuente` |
| — | Valía cualquier id con forma de película (`az001`–`az128` de cualquier serie) | El servidor lee el catálogo de `peliculas.js` y `personajes.js`. Un id que no existe → 422. Una película retirada se guarda pero no cuenta. Matar, besar o casar solo admite personajes marcados para ese juego | `catalogo` |
| ARQ-3 | Los límites vivían solo en memoria y se ponían a cero al reiniciar el objeto | Gasto y límites en dos filas de `meta`, guardadas con una alarma como mucho cada minuto | `guardaMemoria` |
| SRV-4 | Cada voto borraba la copia del ranking en el borde: con tráfico, la caché no servía | Como mucho un borrado cada 5 s por instancia. Cerca del límite no se borra y la copia dura 2 minutos | `purga` |
| — | Un fallo a medias podía dejar la memoria distinta de la base de datos | Cada envío va en `transactionSync`: si falla, se deshace y la memoria se vuelve a leer | `escribe` |
| OPS-1 | No había ninguna copia | `/api/copia` (solo con el secreto `COPIA_CLAVE`), `tools/copia.js` y el protocolo de recuperación | [`../recuperacion.md`](../recuperacion.md) |
| GAME-1 | «Alien», «Gru», «Torrente», «ET»… no valían | Alias autorizados por id (`ALIAS_TITULO`), cifras escritas con letra y siglas | `matchTitle` en `public/app.js` |
| — | «Alien» valía para «Aliens: El regreso» y «Maverick» para «Top Gun: Maverick» (títulos de otra película) | Un nombre de otra película, o una respuesta que se parece más a otra, nunca vale | `deOtra`, `TITULOS_ENTEROS` |
| GAME-4 | Repetir la misma respuesta equivocada gastaba otro intento | Ya no gasta: dice «Esa ya la has probado». El «Casi» sigue igual que antes (solo un comienzo de varias palabras) | `rt-check` |
| GAME-5 | Sin calendario (sin conexión), el reto de azar se quedaba todo el día | Se apunta de dónde salió (`src`) y, si aún no se ha empezado, se cambia por el de todo el mundo al llegar el calendario | `retoState` |
| GAME-7 | Los días del cambio de hora, «Te quedan…» se equivocaba en una hora | Se calcula la medianoche real de España | `retoLeftMins` |
| LEG-1 | Con el interruptor en Infantil, debajo salía la nota de los libros, y había un «Si te gustó…» hacia una película `fam` | Con Infantil elegido no sale la nota ni la tarjeta de los libros, y los libros nunca enlazan a películas `fam`. Afecta a Infantil y a la página de los libros; el resto de la afiliación no cambia | `notaDepHTML`, `historiasHTML`, `libroPeli` |
| OPS-3 | Sin pruebas unitarias | `tools/pruebas/` con `node:test`, en `npm test` y en la Action | ver «Pruebas» |

## Qué garantías hay (y cuáles no) sin registrarse

**Se garantiza:**

- Solo quien tiene la clave de un torneo lo puede cambiar.
- El cuadro tiene que ser una eliminatoria real, con películas que existen y están en juego.
- Reenviar el mismo torneo no cambia nada.
- Deshacer devuelve el punto exacto.
- Cada envío se escribe entero o no se escribe.
- Lo que una fuente puede mover está acotado: 10 victorias por película y día y 2 títulos por película y día.

**No se garantiza:**

- **Quien tenga muchas IP distintas multiplica su peso.** Cada fuente nueva aporta lo mismo: 15 IP dan 120 victorias, como se ve en la medida.
  - Un bloque IPv6 /48 son 256 fuentes.
  - Se agrupa por /56 y no por /48 porque en el móvil muchas personas pueden compartir un /48 de su operadora, y los topes las juntarían.
- **Con CGNAT, varias casas comparten IPv4** y comparten también los topes. Sus votos de más se guardan pero no cuentan.
- **Ningún sistema sin registro elimina las trampas del todo.** El siguiente paso sería un desafío tipo Turnstile al crear el torneo (fase 2, si Diego quiere).

## Medidas antes y después (en local)

Todas en local, con `wrangler dev` y la misma herramienta (`node tools/medir.js`). Los datos completos están en `2026-12-07/evidencias/fase-1/medida-antes.json` y `medida-despues.json`.

**Las cifras de producción no se han podido medir:** movieretos.com no es accesible desde este entorno. Las filas son las que Cloudflare cobra (`rowsWritten` y `rowsRead` de cada consulta). Las latencias locales no dicen cómo irá en producción.

| Escenario | Filas escritas antes | Después | Filas leídas antes | Después |
|---|---|---|---|---|
| Batalla de 16 (15 votos) | 158 | 154 | 163 | 161 |
| Reenviar el mismo torneo | 0 | 0 | 16 | 16 |
| Deshacer la final | 6 | 6 | 22 | 22 |
| Volver a votarla | 8 | 8 | 20 | 20 |
| Un resultado del Reto | 4 | 4 | — | 1 |
| Una ronda de Matar, besar o casar | 8 | 8 | — | 0 |
| Batalla de personajes de 8 | 44 | 44 | — | 39 |
| Sala: batalla de 16 con 3 móviles | 22 | 22 | — | — |

Lo legítimo cuesta lo mismo. El gasto y los límites se guardan aparte, como mucho una vez por minuto: unas 3 filas por minuto con actividad, de la partida «sistema».

**Abusos (lo que cambia):**

| Abuso | Antes | Después |
|---|---|---|
| Una sola IP, 60 votos amañados a 39 por minuto | +16 victorias y +4 títulos para la película elegida | +8 victorias y +2 títulos (medido con el tope de 8; con el de 10, hasta +10) |
| Deshacer y rehacer desde una fuente | Sin límite (947 filas en 120 vueltas, todas aceptadas) | Se corta a las 60 por hora (prueba `servidor.test.js`, 5) |
| Una sala con el anfitrión mandando cambios sin parar | 1 escritura por segundo: unas 86.000 al día | 30 de reserva y 1 cada 4 s; tras 2.000 en el día, 1 por minuto. Unas 3.400 al día como máximo por sala |
| Salas nuevas desde una fuente | Sin límite | 20 al día |
| 30 torneos amañados desde 15 IP | 120 victorias y 30 títulos | Igual: 8 y 2 por IP (no se puede distinguir de 15 personas) |

**Cuánto aguanta un día (plan gratuito, 100.000 filas escritas).** Antes, un abuso desde una sola sala o con deshacer podía gastar el día entero y dejar a todos sin votos, sin Reto y sin salas. Ahora el cupo se reparte:

| Partida | Filas al día | Más o menos |
|---|---|---|
| votos | 40.000 | unos 3.900 votos: 260 batallas de 16 |
| salas | 22.000 | unas 1.000 batallas con sala |
| personajes | 14.000 | unos 2.200 votos |
| reto | 6.000 | unos 1.500 resultados: unas 750 personas |
| sistema | 8.000 | gasto, límites, uso, alarmas |

- **Al 95 % del total, todo pasa a solo lectura.** La web se sigue viendo y se juega en el móvil; los envíos esperan.
- **Una sola fuente gasta como mucho unas 8.000 filas al día en votos.** Hacen falta 5 fuentes para agotar los votos de todos.
- **Las cifras de las partidas son un punto de partida:** están en `PARTIDAS`, al principio de `src/worker.js`. Diego debería mirar el uso real en el panel de Cloudflare (Workers & Pages → movieretos → Metrics, y Durable Objects) y ajustarlas.

**Latencia media por voto en local:** 20,9 ms antes y entre 12 y 13 ms después. No es comparable con producción.

## Pruebas ejecutadas

Todos los resultados están en `2026-12-07/evidencias/fase-1/`.

| Prueba | Versión auditada (ab988b6) | Esta versión |
|---|---|---|
| `tools/pruebas/titulos.test.js` y `reto.test.js` (7) | 4 pasan, 3 fallan | 7 pasan |
| `tools/pruebas/servidor.test.js` (12) | 7 pasan, 4 fallan, 1 se salta | 12 pasan |
| `tools/test.js`, la prueba completa con navegador (24) | 24 pasan | 24 pasan, con un estado limpio como en la Action |
| `tools/check.js` | pasa | pasa |

**En la versión auditada:**

- **Fallan las 4 pruebas de servidor que reproducen problemas de la auditoría:**
  - deshacer sin coste;
  - amaño desde una fuente;
  - películas retiradas que suben;
  - salas sin fin.
- **La de degradación cerca del límite se salta:** esa versión no tenía presupuesto.
- **De las de títulos, fallan dos que reproducen problemas:**
  - los casos concretos;
  - el cambio de hora.
- **La del día de Nochevieja falla solo** porque la función antigua no aceptaba una hora de prueba. No es un fallo de esa versión.

**La batería de títulos:**

- Cada una de las 957 películas en juego se acierta con su título, en mayúsculas, sin tildes y sin signos.
- Ninguna acepta el título exacto de otra: todas contra todas, unas 900.000 comparaciones.
- Una errata en medio de cada título largo vale.
- Se prueban 45 casos concretos.

**Prueba completa con estado sucio:** con el estado que dejaron las pruebas de abuso, falló una vez la de los derbis, porque los derbis inventados tapaban el de la prueba. Con un estado limpio, como en la Action, pasan las 24.

**Las pruebas de abuso solo se lanzan contra un servidor local:** `servidor.test.js` y `medir.js` se niegan con cualquier otro.

## Riesgos que quedan

- **Si Cloudflare duerme el RankingStore antes de su alarma de un minuto, se pierde el recuento de ese último minuto.** Afecta al gasto y a los límites.
  - En local se ha visto: el simulador duerme el objeto a los pocos segundos sin peticiones.
  - En Cloudflare, un objeto sin peticiones dura más, pero no está garantizado.
  - El efecto es contar de menos (el freno es algo más generoso, nunca más estricto). El límite real de Cloudflare sigue ahí.
- **Peticiones:** el cupo de 100.000 peticiones al día se puede agotar desde una sola IP. Con una regla WAF del plan gratuito (abajo), una IP aún puede mandar unas 6 por segundo.
  - Con la portada en `run_worker_first` (SRV-3), sin cupo una persona nueva no abre la web.
  - Arreglarlo del todo es cosa del panel de Cloudflare (abajo).
- **Muchas IP** (ver «Qué garantías hay»).
- **La caché del ranking** se borra como mucho cada 5 s: el aviso «X sube al puesto N» puede tardar unos segundos más en verse.
- **Sin probar en Cloudflare:** la vuelta atrás en el tiempo, y que el Durable Object lea `peliculas.js` con `env.ASSETS`. Si no pudiera, el servidor acepta como antes y lo vuelve a intentar cada minuto.
- **No tocado en esta fase:**
  - GAME-2 («Batman» para «Batman: El caballero oscuro» sigue siendo «no»);
  - GAME-6 y GAME-8;
  - DATA-1 y DATA-2 (decide Diego);
  - LEG-2, LEG-3 y LEG-4 (retratos, vídeos y textos legales);
  - SRV-7 (`workers_dev`).

## Lo que tiene que hacer Diego en Cloudflare

No se ha cambiado ninguna configuración de producción.

1. **Regla de limitación de velocidad (gratis, una sola en este plan):** Security → WAF → Rate limiting rules → Create rule.
   - **Si llega:** «URI Path» «starts with» (o «contains») `/api/`. En el plan gratuito solo se puede filtrar por la ruta.
   - **Con las mismas características:** IP (es lo único que deja el plan).
   - **Cuando se pasa de:** 60 peticiones en 10 segundos.
   - **Entonces:** Block, durante 10 segundos.

   Quien juega no llega ni de lejos a 60 en 10 s. **Lo que no hace:** no protege el cupo del día de alguien decidido con una sola IP, que aún puede mandar 6 por segundo.
2. **Para que la portada no dependa del cupo (SRV-3):** hacer las redirecciones de los dominios alias con una Redirect Rule de la zona y, después, quitar `/` de `run_worker_first` en `wrangler.jsonc`. Esto último es un cambio de código: lo hago en otra PR cuando la regla esté puesta.
3. **Si el tráfico crece:** Workers Paid (5 $ al mes). Da 10 millones de peticiones y 50 millones de filas escritas al mes. Entonces conviene subir las cifras de `PARTIDAS`.
4. **Copias:** `npx wrangler secret put COPIA_CLAVE` con una clave de 30 caracteres o más, y una primera copia (ver [`../recuperacion.md`](../recuperacion.md)).
5. **Comprobar `workers.dev`:** que la dirección `movieretos.<cuenta>.workers.dev` esté desactivada (SRV-7, sin comprobar).

## Impacto en los datos que ya hay

- **No se borra ni se reinicia nada.**
- **Al arrancar, las tablas `duelos` y `pj_duelos` ganan una columna `c`** (si el duelo contó). Su valor por defecto es 1, así que todo lo que ya había sigue contando igual.
- **Los torneos terminados siguen con `done = 1`.** Los que lleguen terminados a partir de ahora pueden tener `done = 2` (terminado, sin título).
- **El índice parcial `torneos_hechos` (`done = 1`) no cambia.**
- **Dos filas nuevas en `meta`:** `gasto` y `limites`.
- **En el móvil:** `mr.reto` gana el campo `src`. Los retos guardados sin él se quedan como estaban.

## Cómo publicarlo y cómo volver atrás

- **Publicar:** fusionar la PR con `pruebas` en verde, cuando Diego dé el visto bueno. Cloudflare publica `main` solo.
  - `sw.js` sube a `movieretos-v130`, así que los móviles cogen la versión nueva a la primera.
- **Antes de publicar** (recomendado): poner `COPIA_CLAVE` y sacar una copia.
- **Volver atrás:** revertir el commit de la fusión en una PR (`git revert`).
  - El código anterior ignora la columna `c` y las filas `gasto` y `limites`, así que no hace falta tocar la base de datos.
  - **Un torneo de los de `done = 2`** no sale como campeona en ninguna de las dos versiones.
  - **Un cuidado:** el código anterior no sabe que un duelo no contó. Si alguien deshace con la versión anterior un duelo de esos (`c = 0`, guardado mientras estuvo la nueva), le restaría a esas películas una victoria y una derrota que nunca se sumaron. Lo mismo con el título de un torneo `done = 2`. Solo afecta a duelos que pasaron de un tope (abusos) y a quien los deshaga justo después de volver atrás. Se puede ver con `SELECT COUNT(*) FROM duelos WHERE c = 0`.

## Correcciones de la revisión (10 de diciembre de 2026)

- **Personajes de Infantil rechazados:** el servidor leía el catálogo de `personajes.js` exigiendo un género de una letra, y los 261 de Infantil lo tienen vacío. Toda batalla con uno de ellos recibía un 422 y el móvil la borraba de su cola sin avisar. Ahora acepta bando y género vacíos. Prueba: «las batallas de personajes de Infantil se aceptan».
- **Batallas de 512 sin título:** con el tope de 8 victorias por película y día, la campeona de una batalla de 512 (9 duelos) perdía siempre la final y el título. El tope pasa a 10. Prueba: «en una batalla de 512 la campeona gana sus 9 duelos y el título».
- Las dos pruebas fallan con el código de antes y pasan con el de ahora (en local, `wrangler dev`).
