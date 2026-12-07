# movieRetos: auditoría técnica integral

**Fecha:** 7 de diciembre de 2026.
**Alcance:** rama `ccr-58f13052-ppcg1q`, idéntica a `origin/main` (commit `ab988b6`, PR #70).
**Reglas:** solo auditoría. No se ha cambiado ningún archivo, no hay commits y no se ha publicado nada (`git status` está limpio al terminar).

## Cómo leer este informe

**Qué significa cada marca de verificación:**

- **[V] Verificado:** visto en el código, ejecutado en local o medido.
- **[S] Sospecha:** deducido del código o de conocimiento general, sin reproducirlo.

**Qué significa cada gravedad:**

- **P0:** fallo grave que ya se está explotando o puede explotarse ahora. No se ha encontrado ninguno.
- **P1:** riesgo alto; hay que tratarlo este mes.
- **P2:** riesgo medio.
- **P3:** riesgo bajo o mejora.

**Esfuerzo:** S es menos de medio día, M de uno a tres días y L más de una semana.

---

## Resumen ejecutivo

movieRetos está mejor construido de lo que suele estarlo un proyecto de una persona:

- La prueba completa con navegador pasa: 24 de 24 en 4 min 18 s, ejecutada en esta auditoría.
- No hay XSS: todo lo que llega de otros jugadores o de un enlace se escapa.
- Toda la SQL usa parámetros.
- La CSP es estricta y el modo sin conexión es robusto.
- El sorteo está bien hecho: Fisher-Yates con `crypto.getRandomValues`. Además he comprobado que la regla del triple se cumple: 3,00 en 20.000 sorteos.

Sus debilidades no están en el código, sino en tres sitios:

1. **Depende del plan gratuito de Cloudflare, y cualquiera puede agotar ese cupo.** Una persona con un portátil puede gastar en menos de una hora las filas de SQLite o las peticiones del Worker. Si lo hace, dejan de funcionar el ranking, las salas y el Reto para todo el mundo hasta las 00:00 UTC.
2. **El ranking global se amaña sin esfuerzo.** Con una sola IP, en una hora, cualquier película puede quedar la primera en `/ranking`, en el top 3 de la portada y en «Últimas campeonas». Ahora que el ranking es el escaparate de la web en los buscadores, esto pesa.
3. **Riesgo legal ligado a la monetización.** Desde el 23 de noviembre hay enlaces de afiliado, así que la web tiene uso comercial. Eso cambia el peso de dos cosas:
   - los retratos con IA de personajes protegidos;
   - el mazo y las secciones infantiles, porque Amazon no admite webs dirigidas a menores de 13 años.

   Ninguna de las dos es una infracción demostrada, pero las dos son riesgos reales.

**Problema de fondo: la complejidad crece más deprisa que el producto.**

- `app.js` es un único archivo de 447 KB con 355 funciones, 43 variables globales que cambian y varios motores duplicados.
- `CLAUDE.md` tiene más de 20.000 palabras y ya no coincide con la realidad en al menos 5 puntos.
- Hay mucho trabajo en efectos (cinta en 3D, WebGL, vídeos, cartón gastado) y casi ninguno en el anti-trampas o en el cupo, que es lo que puede tumbar la web.

---

## FASE 0. Reconocimiento

### Arquitectura real (verificada)

| Pieza | Realidad |
|---|---|
| Interfaz | `public/`, estática y sin build. `app.js` (447 KB, 5.979 líneas, una sola función que lo envuelve todo), `style.css` (155 KB), datos en JS y JSON |
| Servidor | `src/worker.js` (1.319 líneas) con 2 Durable Objects: `RankingStore` (uno solo, global, con SQLite) y `Sala` (uno por código). Las páginas `/ranking`, `/pelicula/*` y `/uso` se generan en el servidor |
| Dependencias | **Ninguna en producción.** En desarrollo, `wrangler ^4.157.0`. `vendor/qrcode.js` lleva su licencia MIT |
| Despliegue | Cloudflare Workers Builds publica `main` al hacer push. El único filtro es `node tools/check.js` (`build.command`). **La prueba con navegador no bloquea la publicación** |
| CI | `.github/workflows/pruebas.yml`: `check.js` más `test.js` (Playwright contra `wrangler dev`) en cada PR y en cada push a `main`. Las últimas 40 ejecuciones salieron en verde y no hay ningún aviso `prueba-en-rojo` abierto ni cerrado |
| Ramas | `main` y la de esta sesión. Antes se trabajó en `claude/movie-test-descriptions-3op6l7` y `libros-estanteria-afiliados` |
| Historial | **Este clon solo trae los 50 últimos commits** (desde el 8 de noviembre de 2026, PR #28). Autores: Diego Pérez (24), la cuenta del repositorio (19) y Claude (7) |
| Pruebas | Ni unitarias ni de integración. Hay un validador estático (`check.js`, 329 líneas) y una prueba de extremo a extremo (`test.js`, 778 líneas, 24 escenarios) |

### Funcionalidades: inventario real

| Funcionalidad | Estado | Evidencia |
|---|---|---|
| Batalla (8–512, deshacer, empates, sala) | Terminada | `startBattle` app.js:1161, `pick` 1197 y `undo` 1258. La prueba completa la cubre |
| Cartelera | Terminada | `neStart` 2306 y `neRun` 2383 |
| Creativo, con sala y mano alzada | Terminada, muy compleja | `FACES` 171, `crHand` 1963 y `crJudge` 1971. Falta jugarlo por videollamada sin pantalla principal (Pendiente nº 1) |
| Reto del día | Terminada | `retoFor` 2478 y `matchTitle` 2561. Hay calendario hasta el 2 de noviembre de 2028 |
| Personajes (dos batallas y Matar, besar o casar) | **Experimental (beta)** | `pjPick` 4031. 218 retratos para 934 personajes |
| Tu videoclub (vistas, compatibles, esta noche) | Terminada | `cpAbre` 4689 |
| Videoclub en directo, Derbis, página por película | Terminada | `vcDirecto`, `/api/derbis`, `src/pelicula.js` |
| Rebobinar | Terminada, de temporada | `rbTemporada`: del 1 de diciembre al 15 de enero |
| Álbum de cromos | Terminada | `albumPega` |
| Cromos con vida (WebGL), cinta en 3D, libro en 3D | Terminadas (efectos) | `vidaMount`, `caja3dMount`, `libroMount` |
| Vídeos de personajes | **Experimental** (6 vídeos) | `pjVideoMount`, `public/pj/v/` |
| Libros y afiliados de Amazon | Terminada y activa | `AMAZON.tag` puesto, 22 libros |
| Voto del día desde el videoclub | **Incompleta** (sin código) | Está en CLAUDE.md, esperando a Diego |
| Reloj de votación del servidor (`secs`, `deadline`) | **Abandonada** (código muerto) | worker.js, en la parte de `Sala`. El cliente siempre manda `secs:0` |
| **«Mímica», «Reconocimiento cinematográfico», «Retos visuales»** | **No existen como modos.** | La mímica es la cara «Teatro» del dado de Creativo (app.js:172). Lo visual son las caras Dibujar y Neón. Adivinar por el título es Cartelera y el Reto. Ningún código usa «reconocimiento» ni «retos visuales» |

### Código muerto y duplicado

- **Muerto (cliente):** solo `derbiTxt` (app.js:5008), que nunca se usa. Es un resultado notable: no hay TODO, FIXME ni código comentado.
- **Muerto (servidor):** todo el reloj de votación (`secs`, `deadline`, `phoneClosed`, `dl`, `pclosed`) y los formatos antiguos de `meta` (worker.js:~375).
- **Archivos huérfanos:** 5 logos de `public/logo/` (logo-claro, logo-negro, mr, mr-claro, mr-negro; unos 64 KB) se publican, pero ningún archivo los usa.
- **Duplicado (CODE-1):** el motor de eliminatorias existe dos veces, una para películas y otra para personajes: `pick` ≈ `pjPick`, `undo` ≈ `pjUndo` y `tapPick` ≈ `pjTap`.

### Documentación que no coincide con el código (verificado)

| CLAUDE.md dice | Realidad |
|---|---|
| «La portada pesa unos 190 KB comprimida en 21 peticiones» | Medido en local: **26 peticiones y 477 KB** a los 10 s (330 KB sin `fichas.json`) |
| «Portadas reales… en `public/libros/`» | **`public/libros/` no existe.** Los 22 libros salen con portada inventada (check.js lo avisa 22 veces) |
| `/api/film` usa el índice `pairs_w` | El índice se borra (worker.js:~349). Usa la clave primaria, que también sirve |
| «Las texturas… 82 KB» | Coincide (96 KB en disco). Correcto |
| «LCP 0,85 s» | Mide la **portada de arranque**, no el juego (ver PERF-1) |

---

## FASE 1. Arquitectura

**Lo que está bien:**

- **Web estática sin build y Worker con Durable Objects:** es la arquitectura más barata y simple posible para este producto.
- **Cero dependencias en producción:** no hay superficie de ataque de npm en lo que se publica.
- **Las páginas para buscadores se generan en el servidor**, sin scripts y con caché.
- **Consistencia:** procesar los votos de uno en uno en un único DO evita condiciones de carrera.

**Lo que está mal:**

- **ARQ-1 · P2 · [V] El monolito `app.js`.**
  - Las cifras: 447 KB, 355 funciones, 227 `const` y 43 `let` globales, más los objetos globales `S` (27 campos), `SALA`, `RETO` y `VIDA`. 73 líneas pasan de 300 caracteres.
  - Hay plantillas HTML de varios KB, como `salaCrHTML` (4,3 KB) y `salaPerformHTML` (4,1 KB).
  - **Todos los modos se descargan y se analizan al abrir la portada**: unos 145 KB comprimidos, también para quien solo juega el Reto.
  - Separar datos, interfaz y lógica depende solo de la disciplina de quien escribe: no hay módulos.
  - **Solución:** partir en módulos ES nativos (`import`), sin build ni herramientas nuevas:
    - un núcleo: estado, vistas comunes y red;
    - un archivo por modo (`batalla.js`, `creativo.js`, `personajes.js`…), cargado con `import()` al entrar.
  - **Esfuerzo:** L. **Impacto:** alto en mantenimiento y medio en rendimiento.
- **ARQ-2 · P2 · [V] Gestión de errores del servidor.**
  - `route()` no tiene `try/catch` (worker.js:83).
  - Si un DO falla o se acaba el cupo, `/api/*` devuelve la página HTML 1101 de Cloudflare en vez de JSON.
  - Si `meta.snap` se corrompe, el `JSON.parse` de `init()` deja el `RankingStore` roto **para siempre**.
  - **Solución:** un `try/catch` que devuelva `503` en JSON con `retry-after`, y proteger ese `parse`. **Esfuerzo:** S.
- **ARQ-3 · P2 · [V] El estado de seguridad vive solo en memoria.**
  - `hits`, `budget`, `mbcIp`, `retoIp` y `usoHits` son `new Map()` (worker.js:331, 417, 428 y 437).
  - Cloudflare desaloja el objeto cuando no hay tráfico y al reiniciarlo, así que **los límites por hora se ponen a cero**. Basta con esperar entre ráfagas.
  - **Solución:** contadores por hora en SQLite, que cuestan una fila por IP y hora, o Rate Limiting binding. **Esfuerzo:** M.
- **ARQ-4 · P3 · [V] Mucha complejidad accidental en el service worker y las versiones.**
  - Para no mezclar versiones hacen falta `CORE_SET`, `mark`, márgenes de 3 y 15 s, recargas automáticas y `/reparar`.
  - Funciona y está probado, pero es la parte más frágil ante cualquier cambio. Su origen es servir archivos sin huella de versión en el nombre.
  - **Solución:** a medio plazo, nombres con huella (`app.3f9a.js`) generados por `check.js`, que ya existe. Así se puede borrar casi toda esa lógica. **Esfuerzo:** M.

### ¿Qué pasa con 10× y 100× usuarios?

| Recurso | Hoy | 10× | 100× |
|---|---|---|---|
| Filas escritas en SQLite (unas 100.000 al día en el plan gratuito, 7–8 por voto) | Unos 12–14.000 votos al día de límite, compartidos por todos | **Se agota a diario.** Desde la hora del corte, el ranking, el Reto y las salas no guardan nada | Imposible en el plan gratuito |
| Peticiones al Worker (100.000 al día; cada visita hace 5–10: `/`, ranking, reto, uso, pj) | Unas 10–20.000 visitas al día de límite | **Agotado.** La portada pasa por el Worker, así que un móvil nuevo no la puede abrir | Imposible |
| `RankingStore`, un solo DO | Menos de 1 ms por voto | Sobrado | Probablemente sobrado (unas 1.000 peticiones/s por DO): **el límite no es el diseño, es el plan** |
| Caché de `/api/ranking` (15 s, se borra con cada voto) | Útil | Con más de un voto cada 15 s en un centro de datos, casi todo llega al DO (SRV-4) | Sin efecto |
| Videoclub en directo (una petición cada 20 s por espectador) | Despreciable | Notable | Una parte importante del cupo |

**Conclusión:** a 10× hace falta Workers Paid (5 $ al mes, con 10 millones de peticiones y 50 millones de filas escritas al mes). También hay que agrupar los envíos de los torneos: por ronda en vez de por duelo. A 100×, además, el ranking necesita resistir manipulación (SEC-1) y la Batalla con sala necesita pruebas de carga. **Las cifras de la tabla son estimaciones**, sacadas del código y de los límites publicados. No se han medido.

---

## FASE 2. Motor de juegos

**Verificado como correcto:**

- `rnd` usa `crypto.getRandomValues` y `shuffle` es un Fisher-Yates correcto (app.js:74–75).
- En ningún sitio se usa `sort(() => Math.random() - .5)`.
- La regla del triple, medida en 20.000 sorteos:
  - `mixPick` Normal: 2,997 y 3,003. Infantil: 3,002.
  - `mixDeck`: 3,000 y 2,991.
- Un sorteo de 512 da 512 ids distintos.
- El orden de letras del Reto (`rtOrder`, FNV más mulberry32) sale igual en todos los móviles.
- Los enlaces de compatibilidad rotos o manipulados abren la portada sin error.
- No he encontrado estados sin salida.

**Problemas:**

- **GAME-1 · P2 · [V] Un título corto con coma cuesta un intento del Reto.**
  - Causa: `splitTitle` (app.js:2559) solo corta por «:» o « - ».
  - Ejecutado: «Alien» para *Alien, el octavo pasajero* da `no`. «Gru» para *Gru, mi villano favorito* da `no`. Lo mismo con Torrente, Babe, Flow, Kiki, Marcelino, Amanece, Jamón, 1898… (17 casos).
  - Al revés, «Monstruos» para *Monstruos, S.A.* da `ok`, y «Ace Ventura» da `ambig`, que no gasta intento. **La regla no es coherente.**
  - **Consecuencia:** el jugador pierde un intento con la respuesta obvia, en el modo que mide la racha diaria.
  - **Solución:** cortar también por «, » y tratar la primera parte igual que la que va antes de los dos puntos. **Esfuerzo:** S. **Confianza:** alta.
- **GAME-5 · P2 · [V] Si falla la carga del calendario, ese móvil juega otra película todo el día.**
  - Si no llega `reto.json` (sin conexión la primera vez, o durante un bloqueo de LaLiga), `retoFor` (2478) elige con `hashN(day)`, sin pesos ni el calendario de todos.
  - `retoState` (2493) lo guarda en `mr.reto` y ya no lo cambia cuando llega el calendario.
  - **Consecuencia:**
    - su resultado va a `/api/reto` mezclado con el de los demás;
    - el texto para compartir «Reto nº N» no coincide con el de sus amigos;
    - en un domingo de bloqueos afecta a mucha gente a la vez.
  - **Solución:** guardar `src: "plan" | "hash"` y rehacer el reto si aún no se ha empezado. **Esfuerzo:** S.
- **GAME-4 · P3 · [V] El Reto se puede tantear gratis.**
  - Cualquier comienzo del título que tenga varias palabras da «Casi», sin gastar intento. Se pueden probar «Star Wars», «Harry Potter»… tantas veces como se quiera.
  - Al revés, repetir el mismo intento fallido sí gasta otra vida (no se mira `r.tries`).
  - **Esfuerzo:** S.
- **GAME-2 · P3 · [V] Las respuestas que son el título exacto de otra película se rechazan con `no`.** Pasa en 12 casos, como «Batman» para *Batman: El caballero oscuro* o «El padrino» para *Parte II*. Defendible, pero un `ambig` sería más justo. **Esfuerzo:** S.
- **GAME-6 · P3 · [V] Una partida guardada de Creativo o Cartelera puede sacar películas retiradas.** `mr.cr` y `mr.ne` guardan el mazo entero barajado, y `crDraw` y `ne-go` no miran `RETIRED`. **Esfuerzo:** S.
- **GAME-7 · P3 · [V] El día del cambio de hora, el aviso «Te quedan…» se equivoca en una hora.** `retoLeftMins` supone que todos los días tienen 24 h. El día en sí está bien calculado. **Esfuerzo:** S.
- **GAME-8 · P3 · [V] Una partida de Batalla guardada y dañada no se rechaza al reanudar.** `resume` (5609) no comprueba que `g.round` sea una lista, así que la pantalla falla y se recupera por `healOnce`: cuesta una recarga, pero hay salida. `pj-resume` sí lo comprueba. **Esfuerzo:** S.
- **GAME-9 · P3 · [S] Cartelera: el primer `setTimeout` de 250 ms de `neRun` no se cancela.** Dos pintados seguidos podrían encender dos letras a la vez. Además, los mensajes de la sala reinician el intervalo y frenan el encendido.
- **GAME-10 · P3 · [S] Creativo con sala, jugadores sin móvil y sin límite de tiempo:** el turno solo acaba cuando quien representa pulsa «Nadie la adivina».
- **GAME-11 · P3 · [S] Si dos manos se alzan a la vez, la segunda se descarta sin avisar a ese jugador.**
- **DATA-6 · P3 · [V] El calendario del Reto se acaba el 2 de noviembre de 2028.** Después se elige con `hashN` sin pesos, y la película del día cambiaría al cambiar el mazo. Que `check.js` avise cuando queden menos de 90 días. **Esfuerzo:** S.

---

## FASE 3. Rendimiento

**Medido en esta auditoría**, en local con `wrangler dev` y Chromium:

- móvil de 390 × 844 con la CPU 4 veces más lenta;
- red de 1,6 Mbps de bajada y 150 ms de latencia;
- sin service worker.

| Métrica | Valor medido |
|---|---|
| FCP y LCP | **1,20 s**: la portada de arranque `.boot-home` |
| CLS | **0,004** |
| Juego pintado (`body[data-view]`) | **3,6 s** |
| Tareas largas en el hilo principal | 725 ms en total |
| Peticiones y bytes a los 10 s | **26 peticiones, 477 KB** (`fichas.json` 147 KB, `app.js` 145 KB, `style.css` 36 KB, `peliculas.js` 35 KB, 4 texturas 86 KB, 8 fuentes unos 115 KB) |
| Memoria JS tras la portada | Unos 4–10 MB (poco) |
| `fichas.json` | 401 KB sin comprimir y 147 KB con gzip, **bajado en la portada a los pocos segundos** |

**Hallazgos:**

- **PERF-1 · P2 · [V] El LCP de 0,85–1,2 s mide un cartel de carga, no el juego.**
  - La portada de arranque está pensada para que su texto sea lo más grande de la pantalla.
  - Para un buscador está bien, pero quien juega ve el inicio a los **3,6 s**.
  - **Solución:** medir y vigilar el tiempo hasta `data-view`, y bajarlo con ARQ-1: cargar los modos solo cuando hacen falta.
- **PERF-2 · P2 · [V] `fichas.json` se baja entero aunque no se abra ninguna ficha.**
  - Son 147 KB con gzip en cada primera visita, más del doble de lo que pesa `app.js`… en datos.
  - **Solución:** partirlo por colección, o pedir solo la ficha de la película que se abre. **Esfuerzo:** S–M.
- **PERF-3 · P3 · [V] 8 fuentes y 4 texturas de desgaste en la portada, unos 200 KB de adorno.** Se podría bajar a 2 texturas y diferir VT323 y Courier Prime.
- **PERF-4 · P3 · [S] Los efectos 3D y WebGL** (cintas 3D, cromos con vida) están bien protegidos: un solo contexto, se apagan si el móvil va lento y respetan «reducir movimiento». En esta auditoría no se han medido FPS en un móvil real.
- **PERF-5 · P3 · [V] Los vídeos de personajes pasan por el Worker** (`/pj/v/*`, por trozos). Cada vídeo visto gasta de 1 a 3 peticiones del cupo. Hoy es poco, pero va en contra del recurso más escaso.
- **Coste:** hoy son unos 10–12 € al año (el dominio). Con éxito, el salto obligatorio son 5 $ al mes (Workers Paid). **No hay ningún coste que se dispare solo**, salvo que se agote el cupo, y entonces lo que hay es una caída, no una factura.

**Sin conexión:** verificado por la prueba completa. Abre sin red, juega y no borra la copia si el servidor no responde.

---

## FASE 4. Seguridad y privacidad

**Verificado como correcto:**

- **XSS:** `esc` (app.js:73) se aplica a nombres de jugadores, listas de la sala, nombres de los enlaces de compatibilidad, `?peli` (validado contra `BY_ID`) y `?sala`. Los intentos se pintan con `textContent`. Las páginas del servidor escapan todo y el JSON-LD escapa «<». El único hueco es `cr.vowel` (app.js:3280), de 1 carácter y enviado por el anfitrión: sin riesgo práctico.
- **SQL:** todas las consultas llevan parámetros.
- **Cuerpos de las peticiones:** `readBody` corta aunque no llegue `Content-Length`.
- **Clave del anfitrión:** unos 143 bits de `getRandomValues`, guardada solo como hash.
- **`pid`:** no se reparte a los demás móviles.
- **Peticiones desde otras webs:** `Origin` del mismo dominio y JSON obligatorio. No hay CORS.
- **CSP:** idéntica en `_headers` y en el Worker, con `script-src 'self'`. HSTS activo.
- **Afiliados:** sin identificador hasta que se da permiso, `rel` correcto, sin redirecciones propias y sin premios por tocar los enlaces.
- **Privacidad:** no hay cookies propias ni identificadores en los recuentos de uso, se respeta GPC y «No rastrear», y no se guarda la IP.

**Problemas:**

- **SEC-1 · P1 · [V] Una sola persona puede amañar el ranking público.**
  - Dónde: worker.js:298–326, `overBudget` y `ipKey`.
  - El servidor solo comprueba que el cuadro sea una eliminatoria coherente, pero **quien vota elige las dos películas**.
  - Con cuadros de 16, la película elegida suma 4 victorias por torneo. A 30 torneos por hora, son 120 victorias y 30 títulos por hora y por IP, contra rivales fuertes elegidos para ganar más Elo.
  - Con unos cientos de duelos reales en total, **una hora basta para ponerla la primera** en `/ranking`, en el top 3 de la portada y en las 10 «Últimas campeonas».
  - En IPv6 se agrupa por /64. Un túnel IPv6 gratuito da un /48, que son 65.536 grupos distintos.
  - El control de `Origin` solo frena a los navegadores, no a un script.
  - **Solución:**
    1. agrupar IPv6 por /48;
    2. limitar cuántas victorias puede dar una misma IP a una película al día;
    3. contar solo los torneos que pasan por las rondas en un tiempo razonable (un torneo de 16 en 2 segundos no es humano);
    4. Cloudflare Turnstile (gratis) al **crear** torneo, no en cada voto.
  - **Esfuerzo:** M. **Confianza:** alta.
- **SRV-1 · P1 · [V] Las salas pueden agotar el cupo diario de escrituras.**
  - Dónde: worker.js:~1227, el mensaje `idle` del anfitrión, que se guarda con `save()` como mucho una vez por segundo y sala.
  - El límite de 20 conexiones por IP es **por sala**, y nada limita cuántas salas abre una IP.
  - 30 salas con `idle` cambiando cada segundo son unas 100.000 filas en menos de una hora.
  - **Consecuencia:** caída de votos, Reto, salas y recuentos para toda la cuenta hasta las 00:00 UTC.
  - **Solución:** no guardar en disco `idle` (es cosmético) y limitar las salas nuevas por IP. **Esfuerzo:** S–M.
  - **Confianza:** media. No he medido cuántas filas cuenta Cloudflare por cada escritura de clave y valor.
- **SRV-2 · P1 · [V] Deshacer no cuenta para el presupuesto de votos.**
  - Alternar `[A>B]` y `[]` en el mismo torneo escribe unas 7 filas cada vez, sin gastar presupuesto.
  - Con 2 o 3 IPs se vacía el cupo diario.
  - **Solución:** cobrar también los duelos deshechos y poner un techo global de escrituras por hora en el DO. **Esfuerzo:** S.
- **SRV-3 · P1 · [V] Cualquier petición GET gasta cupo del Worker, porque `/` y `/api/*` pasan por él** (`run_worker_first`).
  - 100.000 peticiones son unos minutos de `curl`. Después, **un móvil nuevo no abre la portada.**
  - La regla de limitación recomendada en CLAUDE.md (100 peticiones cada 10 s) permite unas 864.000 al día por IP, así que no protege el cupo.
  - **Solución:**
    - quitar `/` de `run_worker_first` y hacer la redirección de los dominios alias con una Redirect Rule (ya está en CLAUDE.md como idea);
    - una regla WAF mucho más estricta para `/api/`;
    - Workers Paid.
  - **Esfuerzo:** S (configuración).
- **SRV-4 · P2 · [V] Borrar la caché del ranking con cada voto la anula cuando hay tráfico** (worker.js:~224 y ~233). Es mejor dejar que caduque a los 15 s: el móvil ya aplica su propio voto. **Esfuerzo:** S.
- **SEC-2 · P2 · [V] Cualquiera puede llenar con basura la lista de errores de `/uso`.** Los 25 huecos de errores del día se llenan por orden de llegada (src/uso.js:68–72), así que 9 peticiones dejan fuera los errores reales. **Solución:** quedarse con los más frecuentes. **Esfuerzo:** S.
- **SEC-3 · P3 · [V] Cómo se guarda la clave de `/uso`.**
  - Es un SHA-256 sin sal y está en el repositorio, así que una clave débil se descifraría si el repositorio se filtrara.
  - Además va en la dirección, así que queda en el historial del navegador.
  - **Solución:** guardarla como secreto del Worker (`wrangler secret`). **Esfuerzo:** S.
- **SEC-4 · P3 · [V] Los códigos de sala son cortos (24⁴, unos 332.000) y se pueden tantear.**
  - Una sala que no existe responde `noexiste`, así que se sabe cuáles están vivas.
  - Dentro de una sala se puede ocupar el sitio de alguien desconectado en Creativo y recibir su carta secreta.
  - **Solución:** 5–6 letras y límite de intentos fallidos. **Esfuerzo:** S.
- **SEC-5 · P3 · [V] `isFilm` acepta ids de 001 a 128 en cualquier serie, aunque la película no exista o esté retirada** (worker.js:25). `isPj` acepta hasta 999. Así se pueden inflar `/api/ranking` y `/api/pj` con filas basura. **Solución:** validar contra la lista real, que el servidor ya lee en `parseFilms`. **Esfuerzo:** S.
- **SEC-6 · P3 · [V] `retoCapped` se vacía entero al pasar de 20.000 claves**, así que un atacante puede ponérselo a cero a todos. **Esfuerzo:** S.
- **SRV-7 · P2 · [S] `wrangler.jsonc` no pone `workers_dev: false`.** Si la dirección `*.workers.dev` está activa, sirve la web sin la caché del borde y es una segunda puerta para inundar el servidor. No he podido comprobarlo: hay que mirarlo en el panel. **Esfuerzo:** S.
- **DEP-1 · P3 · [V]** `npm audit` da 3 vulnerabilidades altas (`ws` en miniflare y wrangler). **Son solo de desarrollo y no se publican.** Se arreglan actualizando wrangler. **Esfuerzo:** S.
- **PRIV-1 · P3 · [V] La identidad de Diego está publicada.** `legal.html:77–78` publica el NIF y el domicilio particular. La LSSI exige identificarse cuando hay ingresos, pero se puede dar una dirección profesional o un apartado de correos y reducir así la exposición. **Esfuerzo:** S (consultar a un abogado).

---

## FASE 5. Datos cinematográficos y recursos

**Verificado:**

- Las cifras de CLAUDE.md cuadran con los archivos:

  | Dato | Valor |
  |---|---|
  | Películas | 1.043, de las que 86 están retiradas y 957 en juego |
  | Populares | 615 |
  | Con `fam` | 188 |
  | Fichas | 1.043, todas de 25 a 45 palabras |
  | Sitemap | 960 direcciones |
  | Retratos | 218, con su versión bien calculada |
  | Retenidos en `public/pj` | Ninguno |

- No hay películas repetidas exactas. Los títulos que coinciden son de años distintos.
- Ninguna película retirada aparece en días futuros del Reto, ni en Recomendadas, Descubrimientos, el núcleo ni los libros.
- Revisión por muestreo: unas 250 películas (año, dirección y Óscar competitivos), unos 30 datos de videoclub y 25 sinopsis de películas con giro. **No he encontrado errores claros ni destripes.** Los Óscar de las películas de 2025 no los puedo comprobar.
- Las 6 ISBN-10 de los libros en papel tienen bien el dígito de control. Los ASIN tienen el formato correcto. **No he podido comprobar si los enlaces de Amazon funcionan**: no hay acceso a la red.
- **No hay sonidos que auditar:** todo se sintetiza con Web Audio.
- **No hay guiones ni citas:** el modo citas está pendiente.

**Problemas:**

- **LEG-1 · P1 · [V] Afiliados de Amazon junto a contenido infantil.**
  - La nota «El dependiente recomienda» (`notaDepHTML`, pintada en app.js:1056) sale **justo debajo del interruptor Normal / Infantil**, también con Infantil elegido.
  - La web tiene un mazo, una colección y una categoría de Personajes infantiles, y `/legal` habla de «modos pensados para jugar en familia».
  - El libro «¡Salva al gato!» enlaza «Si te gustó…» con *Aladdín* (az079, `fam`) en la página de los libros, junto a los enlaces de afiliado. La ficha de la película sí lo oculta; la página de los libros no.
  - **Consecuencia:** Amazon puede cerrar la cuenta o retener comisiones. Es un **riesgo, no una infracción demostrada**: lo decide la interpretación de Amazon.
  - **Solución:** ocultar la nota y la tarjeta de libros con Infantil elegido, aplicar la misma regla de `fam` en la página de los libros y que el abogado revise la redacción. **Esfuerzo:** S.
- **LEG-2 · P1 · [riesgo] Retratos con IA de personajes protegidos en una web con ingresos.**
  - Diseños muy fieles al original («nivel 3»): RoboCop, Bane, Catwoman, el Depredador, Darth Maul y el Hombre de Malvavisco.
  - Personajes de Lucasfilm, Marvel, DC y Warner con marcas registradas.
  - **82 retratos hechos a partir de fotos (prompt v3) siguen sin revisar**, con riesgo de derechos de imagen de los actores (LO 1/1982).
  - Hay personajes interpretados por niños: Kevin McCallister, Matilda, Elliott…
  - Mitigaciones que ya existen: retirada a petición, aviso de proyecto independiente y explicación del método en `/legal`.
  - **Solución:**
    1. revisar los 82 de v3;
    2. rehacer o retirar los de nivel 3;
    3. apuntar la fecha y la herramienta de cada retrato.
  - **Esfuerzo:** M–L.
- **LEG-3 · P2 · [riesgo]** Los 6 vídeos tienen el mismo riesgo que los retratos.
- **LEG-4 · P2 · [V] `/legal#afiliacion` está incompleto.** Habla de las suscripciones de Audible y Kindle, pero no de los enlaces a libros concretos en Kindle y en papel. **Esfuerzo:** S.
- **LEG-5 · P3 · [V] Faltan avisos de copyright de las fuentes.** `fonts/LICENSE-OFL.txt` solo lleva «Google Inc.», y faltan los de Big Shoulders, Figtree, Courier Prime, VT323 y Tilt Neon (cláusula 2 de la OFL). **Esfuerzo:** S.
- **DATA-1 · P2 · [S] Adolescentes que siguen en Matar, besar o casar.**
  - Ghostface (pt004): los asesinos de *Scream* son estudiantes de instituto.
  - Paul Atreides (pa117): unos 15–17 años.
  - Dudosos: Biff (ph011), Robin (ps144) y David (pt063).
  - Contradice la regla con la que se quitó a Danny Zuko, Sandy y Katniss.
  - **Solución:** proponérselos a Diego para que decida. **Esfuerzo:** S.
- **DATA-2 · P2 · [V] Los 23 Descubrimientos («poco conocidas») cuentan como populares.** 22 están en `NUCLEO_EXTRA` y el otro es de la serie Rosa. Salen el triple, lo contrario de lo que promete la pegatina. Hay que preguntárselo a Diego.
- **DATA-3 · P3 · [S] Secuelas en juego que no figuran en las excepciones documentadas:** Reliquias 2, Shrek 2, Del revés 2, Avatar 2, Dune 2, Kill Bill 2, Indiana Jones y la última cruzada, No Way Home, El caballero oscuro junto a Begins, Creed y Minions. Pueden estar entre las 52 dudosas. **No se retira nada sin Diego.**
- **DATA-4 · P3 · [S] `fam` dudosos con el criterio de 7 a 10 años:** Cazafantasmas 1 y 2, Los Goonies y Mortadelo y Filemón.
- **DATA-5 · P3 · [V] Unos 45 títulos de película de Personajes no coinciden con el catálogo.**
  - Ejemplos: «Léon: El profesional», «Scarface» frente a «El precio del poder (Scarface)», «Cazafantasmas II».
  - Pennywise de 1990 es de una **miniserie**, no de una película.
  - **Esfuerzo:** M.
- **AST-1 · P3 · [V]** Hay 5 logos huérfanos publicados. Además, `public/pj` son 7,3 MB de imágenes y 3,5 MB de vídeo, todos usados.

---

## FASE 6. Calidad y despliegue

| Aspecto | Valoración |
|---|---|
| Pruebas unitarias | **No hay.** `matchTitle`, `adjElo`, el cálculo de diferencias del torneo y `cpEnc`/`cpDec` son funciones puras y críticas sin pruebas propias. Los fallos GAME-1 y GAME-2 los habría cazado una tabla de casos |
| Integración y extremo a extremo | **Muy buena para su tamaño:** 24 escenarios con varios móviles, salas, el modo sin conexión, `/reparar` y las máquinas de estado. Tarda 4 min 18 s y la he ejecutado: **24 de 24** |
| Validación estática (`check.js`) | Excelente. Es el único filtro real antes de publicar |
| CI/CD | Las pruebas corren en cada PR y en `main`. **Pero Cloudflare publica `main` sin esperar a la prueba completa** (está documentado). La «norma» de no subir a `main` sin verde solo depende de que se cumpla |
| Volver atrás | No está documentado. Cloudflare guarda versiones (Deployments → Rollback) y se puede revertir en git, pero **las migraciones del DO y los datos de SQLite no tienen vuelta ni copia de seguridad**. No hay export del `RankingStore` |
| Observabilidad | Los recuentos anónimos de `/uso` y los logs de Cloudflare (sin `invocation_logs`). **No hay alerta de producción:** si el cupo se agota a las 15:00, nadie se entera. El aviso `prueba-en-rojo` solo vigila la CI |
| Documentación | Muy abundante, **demasiada:** CLAUDE.md tiene unas 20.000 palabras y 124 KB, y hay 5 puntos que ya no coinciden con el código (ver la fase 0). Es a la vez memoria del producto, especificación, diario y manual del agente |
| Protocolo de publicación | Claro y aplicado: rama, PR, verde y squash. El historial lo confirma: ningún push directo sin PR en lo visible |

- **OPS-1 · P1 · [V] No hay copia de seguridad de los datos del ranking.**
  - Todo el valor acumulado (duelos, pares, campeonas, el Reto) vive en un único SQLite de un DO.
  - Un error en una migración, o un `DELETE` mal escrito en un PR, lo borra sin vuelta atrás.
  - **Solución:** un `GET /api/export` protegido con clave, más un cron de la Action que guarde un JSON al día como artefacto privado. **Esfuerzo:** S–M.
- **OPS-2 · P2 · [V] No hay aviso cuando falla producción.**
  - **Solución:** una comprobación programada, por ejemplo una Action cada hora, que haga un `GET /api/ranking` y abra un issue si da 5xx o 429. Así se reutiliza `aviso.sh`, que ya existe. **Esfuerzo:** S.
- **OPS-3 · P2 · [V] Faltan pruebas unitarias de las funciones puras críticas.** Bastan unas tablas de casos con `node:test`, sin dependencias. **Esfuerzo:** S.

---

## FASE 7. Auditoría adversarial

### Los cinco puntos más débiles

1. **Cualquiera puede tumbar la web entera** (SRV-1, SRV-2 y SRV-3): el plan gratuito y el cupo compartido se agotan con un portátil.
2. **El ranking se amaña** (SEC-1), y es el contenido que se enseña a los buscadores (`/ranking` y `/pelicula/*`).
3. **No hay copia de seguridad de los datos** (OPS-1).
4. **Riesgo legal acumulado al monetizar** (LEG-1 y LEG-2).
5. **Un monolito que solo se mantiene con un manual de 20.000 palabras** (ARQ-1 y la documentación): un proyecto de una persona que depende de que el agente lea y cumpla CLAUDE.md.

### Tres decisiones técnicas discutibles

1. **Pasar `/` por el Worker** solo para las redirecciones de los dominios alias: la portada se vuelve dependiente del cupo.
2. **Mandar el torneo entero en cada duelo y borrar la caché con cada voto:** es lo que más escribe y más llega al servidor, y se agrupaba fácilmente por ronda.
3. **Invertir en efectos antes que en defensa:** cinta y libro en 3D, WebGL en los cromos, vídeos, cartón gastado, recargo por retraso… frente a un ranking sin anti-trampas real y unos datos sin copia.

### Complejidad que no se gana su sitio

- **Creativo con sala:** turno privado, mano alzada, validación, desconexiones, espejo del Neón… Son unos 25 KB de código y el mayor número de estados del proyecto, para un uso que no consta en `/uso`. Conviene medirlo antes de seguir ampliándolo.
- **El reloj de votación del servidor:** está muerto, pero sigue en el código y en el protocolo.
- **Vídeos de personajes:** gastan peticiones del Worker y tienen riesgo legal, y solo hay 6.
- **La lógica de versiones del service worker** (ver ARQ-4).
- **CLAUDE.md:** gobierna el proyecto, pero ya diverge del código.

### Problemas que aún no han salido, pero pueden salir

- **El primer fin de semana viral:** el cupo se agota por éxito, no por ataque, y la portada deja de abrir para los recién llegados justo cuando llegan.
- **Un competidor o un troll pone una película absurda la primera** en `/ranking`, y lo indexa Google.
- **Amazon revisa la cuenta**, ve el mazo Infantil y retiene comisiones (LEG-1).
- **Un estudio escribe por un retrato de nivel 3.** El procedimiento existe, pero al haber ingresos la conversación sería distinta.
- **Una migración del DO falla y se pierde todo el ranking** (OPS-1).
- **El 3 de noviembre de 2028 se acaba el calendario del Reto** (DATA-6).

### Por qué podría volverse insostenible

- Una sola persona mantiene un producto con 16 máquinas de estado, 2 tipos de servidor, unas 10 experiencias distintas, contenido legal y afiliados.
- Lo mantiene casi siempre a través de sesiones de IA guiadas por un documento enorme.
- Cada funcionalidad nueva se apila sobre el mismo archivo y el mismo documento.

---

## FASE 8. Puntuación (0–10)

| # | Área | Nota | Por qué |
|---|---|---|---|
| 1 | Arquitectura | **6,5** | Pila mínima y bien elegida: estático, Worker y DO, sin dependencias, con las páginas para buscadores generadas en el servidor. Resta: el monolito de cliente, `/` atado al Worker y un único almacén sin copia |
| 2 | Calidad del código | **5,5** | Escapado cuidadoso, sorteo correcto, casi sin código muerto y nombres coherentes. Resta: un archivo de 447 KB, 43 globales que cambian, el motor duplicado y plantillas HTML de 4 KB en una línea |
| 3 | Seguridad | **6** | Ni XSS ni inyección SQL, CSP estricta, protección contra peticiones desde otras webs y sin datos personales. Resta mucho: el ranking se amaña y el cupo se agota desde fuera, y los límites viven solo en memoria |
| 4 | Rendimiento | **6,5** | CLS de 0,004 y la primera pintura a 1,2 s (medidos), y buen modo sin conexión. Resta: el juego útil a los 3,6 s, todo el JS de golpe y 147 KB de fichas sin pedirlas |
| 5 | Escalabilidad | **3,5** | El diseño escalaría, pero el plan gratuito y la escritura por duelo ponen el techo en unos 10–20.000 visitas o 12–14.000 votos al día, y lo puede agotar un tercero |
| 6 | Fiabilidad | **6,5** | Se recupera sola en el móvil (`healOnce`, `/reparar`, bloqueos de LaLiga) y la prueba completa está en verde. Resta: sin copia, sin alertas, sin `try/catch` en el servidor y un único punto de fallo (el cupo) |
| 7 | Mantenibilidad | **4,5** | El monolito, la duplicación, la documentación que diverge y un conocimiento que vive en un documento de 124 KB. Suma: `check.js` y la prueba completa |
| 8 | Accesibilidad | **6,5** | `inert` y foco en los diálogos, `aria-live`, zonas táctiles de 44 px, contraste comprobado y «reducir movimiento» (21 reglas). **No he pasado axe ni un lector de pantalla:** es una nota sin verificar del todo |
| 9 | Calidad técnica de los juegos | **7** | Reglas coherentes, sorteo y pesos verificados, máquinas de estado vigiladas, deshacer exacto y salas sólidas. Resta: `matchTitle` (GAME-1 y GAME-4) y el Reto alternativo (GAME-5) |
| 10 | Preparación para monetizar | **5** | La parte técnica de los afiliados es ejemplar: permiso, `rel` y sin identificador por defecto. Resta: el riesgo con el público infantil, la propiedad intelectual de los retratos en una web comercial, ninguna medida de conversión más allá de los toques y un tráfico que el plan gratuito no aguantaría |

---

## FASE 9. Informe final

### Registro de problemas (de mayor a menor prioridad)

| ID | Grav. | Evidencia | Consecuencia | Solución | Esf. | Impacto | Confianza |
|---|---|---|---|---|---|---|---|
| SRV-3 | P1 | wrangler.jsonc:14 (`/` en `run_worker_first`); cupo de 100.000/día | La portada no abre para nadie nuevo tras una inundación o un pico | Redirect Rule y quitar `/`; WAF estricto; Workers Paid | S | Alto | Alta |
| SRV-1 | P1 | worker.js:~1227 `idle` y `save()`; límites por sala | Se acaba el cupo de escrituras: caen votos, Reto y salas | No guardar `idle`; límite de salas por IP | S–M | Alto | Media |
| SRV-2 | P1 | worker.js:~399–419: deshacer no se cobra | Igual que SRV-1 | Cobrar los deshechos; techo global por hora | S | Alto | Alta |
| SEC-1 | P1 | worker.js:298–326 y `ipKey` /64 | Ranking público amañado | /48, límite por IP y película, ritmo humano, Turnstile | M | Alto | Alta |
| OPS-1 | P1 | No existe ningún export ni copia | Pérdida irreversible del ranking | Endpoint de export y copia diaria | S–M | Alto | Alta |
| LEG-1 | P1 | app.js:1056 `notaDepHTML` bajo el interruptor Infantil; az079 en «Si te gustó…» | Riesgo de cierre de la cuenta de afiliado | Ocultar con Infantil; filtrar `fam`; abogado | S | Alto | Media |
| LEG-2 | P1 | Retratos de nivel 3 y 82 de v3 sin revisar | Reclamación de un estudio o de un actor | Revisar, rehacer y apuntar el método | M–L | Alto | Media (es riesgo) |
| ARQ-3 | P2 | worker.js:331, 417, 428, 437 (`new Map`) | Los límites se ponen a cero al reiniciar el DO | Contadores persistentes | M | Medio | Alta |
| ARQ-2 / SRV-5 | P2 | worker.js:83 sin `try/catch`; `JSON.parse(m.snap)` | Errores en HTML; DO roto para siempre | `try/catch` con 503; proteger el `parse` | S | Medio | Alta |
| GAME-1 | P2 | app.js:2559 `splitTitle`; 17 casos ejecutados | Intento perdido con la respuesta obvia | Cortar también por «, » | S | Medio | Alta |
| GAME-5 | P2 | app.js:2478/2493 | Película del Reto distinta durante bloqueos | Marcar el origen y rehacer | S | Medio | Alta |
| SRV-4 | P2 | worker.js:~224/233 | Caché anulada con tráfico | No borrar con cada voto | S | Medio | Alta |
| SRV-7 | P2 | wrangler.jsonc sin `workers_dev:false` | Segunda puerta sin caché | Desactivar workers.dev | S | Medio | Baja (sin comprobar) |
| SEC-2 | P2 | src/uso.js:68–72 | Errores reales ocultos | Quedarse con los más frecuentes | S | Bajo | Alta |
| PERF-1 | P2 | Medido: LCP 1,2 s, juego a 3,6 s | Espera real ocultada por la métrica | Medir `data-view`; ARQ-1 | — | Medio | Alta |
| PERF-2 | P2 | `fichas.json` de 147 KB gz en la portada | Datos y batería gastados | Pedirlas por partes | S–M | Medio | Alta |
| ARQ-1 | P2 | app.js: 447 KB, 355 funciones, 43 `let` globales | Mantenimiento y carga | Módulos ES y `import()` por modo | L | Alto | Alta |
| OPS-2 | P2 | Sin vigilancia de producción | Caídas que nadie ve | Action cada hora con `aviso.sh` | S | Medio | Alta |
| OPS-3 | P2 | Sin pruebas unitarias | Regresiones como GAME-1 | `node:test` con tablas de casos | S | Medio | Alta |
| DATA-1 | P2 | pt004, pa117 y dudosos | Contradice la regla de menores | Decide Diego | S | Medio | Media |
| DATA-2 | P2 | 23 de 23 Descubrimientos en el núcleo | La pegatina miente | Decide Diego | S | Bajo | Alta |
| LEG-3 | P2 | 6 vídeos | Como LEG-2 | Revisión | S | Medio | Media |
| LEG-4 | P2 | legal.html, `#afiliacion` | Información incompleta | Completarla | S | Bajo | Alta |
| GAME-4, 2, 6, 7, 8 | P3 | Ver la fase 2 | Pequeñas injusticias o recargas | Ver la fase 2 | S | Bajo | Alta |
| SEC-3, 4, 5, 6 | P3 | Ver la fase 4 | Ver la fase 4 | Ver la fase 4 | S | Bajo | Alta |
| CODE-1 | P3 | `pick`/`pjPick`, `undo`/`pjUndo` | Arreglos que se olvidan en uno de los dos | Un solo motor | M | Medio | Alta |
| DATA-3, 4, 5, 6 | P3 | Ver la fase 5 | Coherencia | Proponérselo a Diego, normalizar, aviso en `check.js` | S–M | Bajo | Media |
| LEG-5, AST-1, DEP-1, PRIV-1 | P3 | Ver arriba | Menores | Ver arriba | S | Bajo | Alta |
| DOC-1 | P3 | 5 puntos que no coinciden; 124 KB | El agente decide con datos falsos | Dividir: un README técnico corto, decisiones en `docs/` y comprobar con `check.js` lo comprobable | M | Medio | Alta |

**Cómo reproducir los problemas principales.** Los de servidor se reproducen en local con `wrangler dev`, nunca contra producción:

- **SEC-1:** con `curl` y `Origin: http://127.0.0.1:8787`, crear torneos de 16 en los que la película X gana los 4 duelos. Comparar `/api/ranking` antes y después de 30 envíos.
- **SRV-2:** alternar `{duels:["a>b"]}` y `{duels:[]}` sobre el mismo `id` y `key`, contando `rowsWritten` como describe CLAUDE.md.
- **GAME-1:** en el Reto del día con *Alien, el octavo pasajero*, escribir «Alien»: se pierde un intento.

### Qué hacer con cada funcionalidad

| Decisión | Funcionalidades |
|---|---|
| **MANTENER** | Batalla, Cartelera, Reto del día, la clasificación y sus páginas `/ranking` y `/pelicula/*`, el modo sin conexión y `/reparar`, las salas para Batalla, «¿Cuántas has visto?», «¿Sois compatibles?», «¿Qué vemos esta noche?», el buscador y los recuentos anónimos de uso |
| **MEJORAR** | El anti-trampas del ranking (SEC-1), `matchTitle` (GAME-1, 2 y 4), el Reto alternativo (GAME-5), la protección del cupo (SRV-1, 2 y 3), los afiliados (LEG-1 y LEG-4), la observabilidad (OPS-1 y 2) y Matar, besar o casar (DATA-1) |
| **SIMPLIFICAR** | `app.js` (módulos por modo), el motor de eliminatorias duplicado, el versionado del service worker, Creativo con sala (medir su uso antes de ampliarlo), CLAUDE.md (dividirlo), los adornos de la portada (texturas y fuentes) |
| **ELIMINAR** | El reloj de votación del servidor (`secs`, `deadline`, `pclosed`), `derbiTxt`, los formatos antiguos de `meta` y los 5 logos huérfanos de `public/logo/` (moverlos a `brand/`) |
| **POSPONER** | Más vídeos de personajes y retratos de nivel 3 (hasta la revisión legal), más afiliados (Awin, `/go/`) hasta resolver LEG-1 y LEG-2, el voto del día del videoclub (necesita escrituras: primero el cupo), el modo citas y cualquier efecto 3D o WebGL nuevo |

### Plan de actuación

**En 7 días** (todo de esfuerzo S; en total unos 2–3 días de trabajo):

1. Quitar `/` de `run_worker_first` y crear una Redirect Rule (SRV-3). Comprobar `workers_dev` (SRV-7).
2. Dejar de guardar `idle` en la sala, cobrar los duelos deshechos y poner un techo global de escrituras por hora (SRV-1 y SRV-2).
3. Hacer un export del `RankingStore` con una copia diaria automática (OPS-1).
4. Añadir el `try/catch` de `route()` y proteger `init()` (ARQ-2).
5. Ocultar los libros con el mazo Infantil y filtrar `fam` en «Si te gustó…» de la página de los libros (LEG-1).
6. Arreglar GAME-1 y GAME-5, con sus casos en una primera prueba unitaria (OPS-3).
7. Crear una Action cada hora que compruebe producción y avise con `aviso.sh` (OPS-2).

**En 30 días:**

1. Anti-trampas del ranking: /48, límite por IP y película al día, ritmo mínimo entre duelos y Turnstile al crear torneo (SEC-1). Contadores persistentes (ARQ-3).
2. Decidir si pasar a Workers Paid (5 $ al mes): es el seguro más barato contra SRV-1, 2 y 3.
3. Revisión legal: abogado para afiliados con público familiar, NIF y domicilio (LEG-1 y PRIV-1); revisar los 82 retratos v3 y rehacer los de nivel 3 (LEG-2); completar `/legal#afiliacion` (LEG-4); avisos de las fuentes (LEG-5).
4. Agrupar los envíos de los torneos por ronda y dejar de borrar la caché con cada voto (SRV-4).
5. Pedir las fichas por partes (PERF-2).
6. Llevar a Diego las decisiones de datos: DATA-1, 2, 3 y 4.
7. Eliminar el código muerto (ELIMINAR).

**En 90 días:**

1. Pasar `app.js` a módulos ES con un archivo por modo cargado con `import()` (ARQ-1), empezando por Personajes y Creativo, que son los más grandes y los menos jugados. Objetivo: el juego útil en menos de 2 s con 4G lenta.
2. Unificar el motor de eliminatorias (CODE-1).
3. Nombres de archivo con huella de versión y un service worker más simple (ARQ-4).
4. Dividir CLAUDE.md, con `check.js` vigilando que lo verificable siga siendo cierto (DOC-1).
5. Con los datos de `/uso`, decidir qué se simplifica o se retira. Por ejemplo, si Creativo con sala o los vídeos no se usan, congelarlos.
6. Pasar axe y una prueba con lector de pantalla para confirmar la nota de accesibilidad.

---

## Limitaciones de esta auditoría

- **La web publicada no es accesible desde este entorno:** el proxy bloquea movieretos.com. **No se ha podido comparar producción con el código** ni medir Core Web Vitals reales, cabeceras servidas, compresión Brotli del CDN, si workers.dev está activo ni el estado real del cupo. Se supone que producción = `main` (`ab988b6`), porque Cloudflare publica `main`, pero no está verificado.
- **Las mediciones de rendimiento son locales** (`wrangler dev`, sin la latencia ni la compresión del CDN) y con un móvil emulado. Sirven para comparar, no son las cifras de campo.
- **Las vulnerabilidades del servidor no se han explotado.** SEC-1 y SRV-1, 2 y 3 se han verificado leyendo el código y con unas pocas peticiones locales que no destruyen nada. No ha habido pruebas de carga ni nada contra producción. Las cifras de filas por operación salen de CLAUDE.md y del código, no de una medición nueva.
- **El historial de git es parcial:** clon superficial de 50 commits, desde el 8 de noviembre de 2026. No se ha auditado el historial anterior, que según CLAUDE.md incluye retratos retirados por derechos.
- **La comprobación de los datos se ha hecho por muestreo** (unas 250 películas y unos 30 datos curiosos) y con conocimiento propio. Los Óscar de 2025 no se han podido comprobar.
- **Los enlaces de Amazon y JustWatch no se han probado** (sin red); solo su formato.
- **No hay valoración jurídica:** los puntos LEG son **riesgos potenciales**, no infracciones demostradas, y los tiene que valorar un abogado.
- **Accesibilidad:** solo se ha revisado el código. No se ha pasado axe ni un lector de pantalla.
- **No se han revisado** el Excel de Diego, el gestor de retratos ni las páginas privadas de Claude (afiliados, retratos), ni el panel de Cloudflare (reglas WAF, Redirect Rules, Email Routing).
- **Cómo se ha hecho:** la lectura detallada se repartió entre tres revisiones independientes (servidor y seguridad; motor de juegos; datos y licencias). Sus hallazgos de gravedad P1 y P2 los he vuelto a comprobar en el código (`isFilm`, `ipKey`, `overBudget`, `idle`, los `new Map`, `notaDepHTML`, `retoFor`/`retoState`, `splitTitle` ejecutado con «Alien» y «Gru», y los 23 Descubrimientos en el núcleo).
