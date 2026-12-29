# Máquinas de estado de movieRetos

> **Generado** por `node tools/estados.js` desde la tabla `MAQUINAS` de `public/app.js` y `SALA_MAQUINA` y `PROTOCOLO` de `src/worker.js`. No lo edites a mano: cambia la tabla y vuelve a ejecutarlo. `npm run check` falla si no está al día.

Cada juego, la sala y la conexión van pasando por estados. En el código casi ninguno se guarda en un solo campo: sale de varios datos a la vez. Aquí cada máquina tiene nombre, sus estados y a dónde se puede ir desde cada uno.

## Cómo se usa

- **En el juego:** `vigilarEstados()` lee todas las máquinas después de cada pintado, de cada cambio de lo que hay encima (`#layer`) y de cada mensaje de la sala. Apunta los cambios (los últimos 80) y, si uno no está en la tabla, escribe en la consola `[estados] transición no prevista: máquina: de → a`. Solo mira: nunca cambia el juego.
- **En las pruebas:** `tools/test.js` convierte cualquier `[estados]` de la consola en un error. Si un cambio del código hace un camino nuevo, o es un fallo o hay que añadirlo a la tabla.
- **Para agentes y depuración:** `window.movieRetos.estado()` devuelve `{pantalla, maquinas, historial, avisos}` (sin películas ni respuestas) y `window.movieRetos.maquinas()`, las tablas. `<body data-fase>` lleva el estado de la máquina de la pantalla en la que estás. En una sala, cada mensaje `state` lleva `fase`, el estado de la sala en el servidor.
- **Para añadir o cambiar un estado:** cámbialo en la tabla (`estados` con su explicación y `va` con a dónde puede ir), ejecuta `node tools/estados.js` y pasa `npm test`. Una máquina `libre` puede ir de cualquier estado a cualquiera (la pantalla, lo que hay encima, quién lleva el turno…).

## Índice

- [pantalla](#pantalla): En qué pantalla estás (S.view).
- [capa](#capa): Lo que está abierto encima de la pantalla (#layer, un solo hueco): una hoja o el cartel de la ronda.
- [batalla](#batalla): La Batalla de películas (S.game).
- [votacion](#votacion): La votación de un duelo con sala, en la pantalla principal (Batalla y Personajes).
- [sala](#sala): La conexión de este móvil con una sala (SALA), como pantalla principal o como jugador.
- [creativo](#creativo): El turno de Creativo (S.cr.phase).
- [creativoMando](#creativomando): Quién lleva el turno de Creativo con sala: lo decide en cada pintado si el móvil de quien representa está en la sala (act).
- [creativoReloj](#creativoreloj): El reloj del turno de Creativo (c.end, c.hand.left, c.drop.left).
- [cartelera](#cartelera): La ronda de Cartelera (S.ne.phase).
- [reto](#reto): El Reto del día de este móvil (mr.reto).
- [esconde](#esconde): «Esconde una película» (S.es para esconderla; mr.escondidas para las que te llegan).
- [personajes](#personajes): La batalla de personajes (S.pjg).
- [mbc](#mbc): Una partida de Matar, besar o casar (S.mbc, no se guarda).
- [vistas](#vistas): «¿Cuántas has visto?» (S.vi.paso; lo marcado se guarda en mr.vistas).
- [compat](#compat): «¿Sois compatibles?» (S.cp, guardado en mr.compat).
- [red](#red): Si este móvil llega al servidor del ranking (NET.state).
- [envios](#envios): Votos, resultados del reto y rondas de Personajes que faltan por subir (mr.pending, mr.retoq, mr.pjq).
- [Sala (servidor)](#sala-servidor) y su [protocolo](#protocolo-de-la-sala)

## pantalla

En qué pantalla estás (S.view). Se cambia con go(); el botón «atrás» del móvil cierra lo que haya encima, pregunta antes de salir de una partida o vuelve al inicio.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `home` | Inicio | cualquiera |
| `btsetup` | Preparar la Batalla | cualquiera |
| `duel` | Duelo de la Batalla | cualquiera |
| `champ` | Campeona de la Batalla | cualquiera |
| `ranking` | Clasificación | cualquiera |
| `reglas` | Cómo se juega | cualquiera |
| `crsetup` | Preparar Creativo | cualquiera |
| `cr` | Creativo | cualquiera |
| `nesetup` | Preparar Cartelera | cualquiera |
| `ne` | Cartelera | cualquiera |
| `reto` | Reto del día | cualquiera |
| `retop` | Prórroga: el reto de ayer, para salvar la racha | cualquiera |
| `join` | Unirse a una sala | cualquiera |
| `sala` | Móvil de un jugador en una sala | cualquiera |
| `pj` | Personajes | cualquiera |
| `pjsetup` | Preparar la batalla de personajes | cualquiera |
| `pjduel` | Duelo de personajes | cualquiera |
| `pjchamp` | Personaje campeón | cualquiera |
| `pjrank` | Clasificación de personajes | cualquiera |
| `mbcsetup` | Preparar Matar, besar o casar | cualquiera |
| `mbc` | Matar, besar o casar | cualquiera |
| `vistas` | ¿Cuántas has visto? | cualquiera |
| `compat` | ¿Sois compatibles? | cualquiera |
| `videoclub` | El videoclub: la clasificación en directo, recomendadas, descubrimientos y géneros | cualquiera |
| `historias` | ¿Te gustan las historias? Libros y audiolibros que recomienda Diego | cualquiera |
| `rebobinar` | Rebobinar: tu año en movieRetos | cualquiera |
| `pjalbum` | Álbum de cromos de Personajes | cualquiera |
| `esconde` | Esconde una película: elegirla y mandar el enlace | cualquiera |
| `escondida` | Una película que te han escondido | cualquiera |

## capa

Lo que está abierto encima de la pantalla (#layer, un solo hueco): una hoja o el cartel de la ronda. Lo que se abre sustituye a lo que hubiera.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `nada` | No hay nada encima | cualquiera |
| `hoja` | Una hoja abierta (ficha, ayuda, resultado, empate, salir…) | cualquiera |
| `cartel` | El cartel de la ronda («Octavos de final…») | cualquiera |

## batalla

La Batalla de películas (S.game). Guardada en mr.current mientras dura.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `ninguna` | No hay batalla empezada | `cartel`, `duelo`, `pausa` |
| `cartel` | El cartel de la ronda está encima del duelo | `duelo`, `pausa`, `ninguna` |
| `duelo` | Dos películas en pantalla: se toca la que gana | `eligiendo`, `cartel`, `campeona`, `pausa`, `ninguna` |
| `eligiendo` | Se acaba de elegir (0,7 s antes del siguiente duelo) | `duelo`, `cartel`, `campeona`, `pausa`, `ninguna` |
| `campeona` | Ha terminado: la campeona | `duelo`, `cartel`, `pausa`, `ninguna` |
| `pausa` | Guardada, con otra pantalla delante (se puede continuar) | `duelo`, `cartel`, `campeona`, `ninguna` |

```mermaid
stateDiagram-v2
  state "ninguna" as s0
  state "cartel" as s1
  state "duelo" as s2
  state "eligiendo" as s3
  state "campeona" as s4
  state "pausa" as s5
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s5
  s1 --> s2
  s1 --> s5
  s1 --> s0
  s2 --> s3
  s2 --> s1
  s2 --> s4
  s2 --> s5
  s2 --> s0
  s3 --> s2
  s3 --> s1
  s3 --> s4
  s3 --> s5
  s3 --> s0
  s4 --> s2
  s4 --> s1
  s4 --> s5
  s4 --> s0
  s5 --> s2
  s5 --> s1
  s5 --> s4
  s5 --> s0
```

## votacion

La votación de un duelo con sala, en la pantalla principal (Batalla y Personajes). La clave del duelo (duelKey, pjKey) cambia con cada duelo, «Repetir la votación» (vtry) y «Deshacer» (vn): el servidor ignora un duelo con la misma clave.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `fuera` | No hay un duelo con sala en pantalla | `sin mandar`, `sin conexión`, `votando`, `resultado`, `empate`, `decidido` |
| `sin conexión` | La sala no está conectada | `fuera`, `sin mandar`, `votando`, `resultado`, `empate`, `decidido` |
| `sin mandar` | El duelo aún no ha llegado a la sala (o es el cartel de la ronda) | `votando`, `fuera`, `sin conexión` |
| `votando` | Los móviles están votando | `resultado`, `empate`, `decidido`, `sin mandar`, `fuera`, `sin conexión` |
| `resultado` | Han votado todos: hay ganadora y se enseña quién votó qué | `decidido`, `sin mandar`, `fuera`, `sin conexión` |
| `empate` | Empate o nadie ha votado: repetir, Óscar, moneda o el más veterano | `sin mandar`, `decidido`, `fuera`, `sin conexión` |
| `decidido` | La pantalla principal ha decidido: pasa al siguiente duelo | `sin mandar`, `votando`, `fuera`, `sin conexión` |

```mermaid
stateDiagram-v2
  state "fuera" as s0
  state "sin conexión" as s1
  state "sin mandar" as s2
  state "votando" as s3
  state "resultado" as s4
  state "empate" as s5
  state "decidido" as s6
  [*] --> s0
  s0 --> s2
  s0 --> s1
  s0 --> s3
  s0 --> s4
  s0 --> s5
  s0 --> s6
  s1 --> s0
  s1 --> s2
  s1 --> s3
  s1 --> s4
  s1 --> s5
  s1 --> s6
  s2 --> s3
  s2 --> s0
  s2 --> s1
  s3 --> s4
  s3 --> s5
  s3 --> s6
  s3 --> s2
  s3 --> s0
  s3 --> s1
  s4 --> s6
  s4 --> s2
  s4 --> s0
  s4 --> s1
  s5 --> s2
  s5 --> s6
  s5 --> s0
  s5 --> s1
  s6 --> s2
  s6 --> s3
  s6 --> s0
  s6 --> s1
```

## sala

La conexión de este móvil con una sala (SALA), como pantalla principal o como jugador. Se reconecta sola con esperas que crecen hasta 8 s.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `apagada` | Sin sala | `conectando`, `reconectando` |
| `conectando` | Abriendo la conexión | `entrando`, `en directo`, `reconectando`, `rechazada`, `apagada` |
| `entrando` | Conectado: esperando el estado de la sala | `en directo`, `reconectando`, `rechazada`, `apagada` |
| `en directo` | Recibiendo la sala al momento | `reconectando`, `rechazada`, `apagada`, `conectando` |
| `reconectando` | Se ha cortado: vuelve a intentarlo sola | `conectando`, `entrando`, `en directo`, `rechazada`, `apagada` |
| `rechazada` | La sala ha dicho que no (no existe, llena, nombre cogido, fuera…): espera a que la persona lo cambie | `conectando`, `reconectando`, `apagada` |

```mermaid
stateDiagram-v2
  state "apagada" as s0
  state "conectando" as s1
  state "entrando" as s2
  state "en directo" as s3
  state "reconectando" as s4
  state "rechazada" as s5
  [*] --> s0
  s0 --> s1
  s0 --> s4
  s1 --> s2
  s1 --> s3
  s1 --> s4
  s1 --> s5
  s1 --> s0
  s2 --> s3
  s2 --> s4
  s2 --> s5
  s2 --> s0
  s3 --> s4
  s3 --> s5
  s3 --> s0
  s3 --> s1
  s4 --> s1
  s4 --> s2
  s4 --> s3
  s4 --> s5
  s4 --> s0
  s5 --> s1
  s5 --> s4
  s5 --> s0
```

## creativo

El turno de Creativo (S.cr.phase). Guardado en mr.cr. Con sala, el turno se juega en el móvil de quien representa (ver creativoMando).

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `ninguna` | No hay partida | `pass`, `card`, `play`, `end` |
| `pass` | Le toca a alguien: aún no ha visto su carta | `card`, `end`, `ninguna` |
| `card` | Ve su carta y tira el dado (y la vocal) | `play`, `pass`, `end`, `ninguna` |
| `play` | Representa la película, con el reloj en marcha | `pass`, `end`, `ninguna` |
| `end` | Fin de la partida | `pass`, `ninguna` |

```mermaid
stateDiagram-v2
  state "ninguna" as s0
  state "pass" as s1
  state "card" as s2
  state "play" as s3
  state "end" as s4
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s3
  s0 --> s4
  s1 --> s2
  s1 --> s4
  s1 --> s0
  s2 --> s3
  s2 --> s1
  s2 --> s4
  s2 --> s0
  s3 --> s1
  s3 --> s4
  s3 --> s0
  s4 --> s1
  s4 --> s0
```

## creativoMando

Quién lleva el turno de Creativo con sala: lo decide en cada pintado si el móvil de quien representa está en la sala (act). Cambia cuando entra o sale un móvil, así que es libre.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `fuera` | No hay un turno de Creativo en pantalla | cualquiera |
| `este móvil` | Se juega en este móvil (sin sala, el anfitrión o «Jugar su turno en este móvil») | cualquiera |
| `su móvil` | Se juega en el móvil de quien representa | cualquiera |
| `esperando` | Le toca a alguien cuyo móvil no está en la sala: el turno empieza solo cuando entre | cualquiera |
| `desconectado` | El móvil de quien representa se ha caído con el turno empezado: no se enseña su carta y el reloj se para | cualquiera |

## creativoReloj

El reloj del turno de Creativo (c.end, c.hand.left, c.drop.left).

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `sin reloj` | Fuera del turno o sin límite de tiempo | `en marcha`, `mano`, `caída`, `agotado` |
| `en marcha` | Corriendo | `mano`, `caída`, `agotado`, `sin reloj` |
| `mano` | Parado: alguien ha levantado la mano y responde en alto | `en marcha`, `caída`, `agotado`, `sin reloj` |
| `caída` | Parado: el móvil de quien representa se ha desconectado | `en marcha`, `mano`, `sin reloj` |
| `agotado` | Se ha acabado el tiempo | `sin reloj` |

```mermaid
stateDiagram-v2
  state "sin reloj" as s0
  state "en marcha" as s1
  state "mano" as s2
  state "caída" as s3
  state "agotado" as s4
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s3
  s0 --> s4
  s1 --> s2
  s1 --> s3
  s1 --> s4
  s1 --> s0
  s2 --> s1
  s2 --> s3
  s2 --> s4
  s2 --> s0
  s3 --> s1
  s3 --> s2
  s3 --> s0
  s4 --> s0
```

## cartelera

La ronda de Cartelera (S.ne.phase). Guardada en mr.ne.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `ninguna` | No hay partida | `ready`, `writing`, `check`, `judge`, `end` |
| `ready` | Lista para encender el cartel | `writing`, `end`, `ninguna` |
| `writing` | Las letras se van encendiendo | `check`, `judge`, `ready`, `end`, `ninguna` |
| `check` | Alguien ha dicho «¡La tengo!»: ¿es correcta? | `judge`, `writing`, `ready`, `end`, `ninguna` |
| `judge` | ¿Quién se lleva los puntos? | `ready`, `end`, `ninguna` |
| `end` | Fin de la partida | `ready`, `ninguna` |

```mermaid
stateDiagram-v2
  state "ninguna" as s0
  state "ready" as s1
  state "writing" as s2
  state "check" as s3
  state "judge" as s4
  state "end" as s5
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s3
  s0 --> s4
  s0 --> s5
  s1 --> s2
  s1 --> s5
  s1 --> s0
  s2 --> s3
  s2 --> s4
  s2 --> s1
  s2 --> s5
  s2 --> s0
  s3 --> s4
  s3 --> s2
  s3 --> s1
  s3 --> s5
  s3 --> s0
  s4 --> s1
  s4 --> s5
  s4 --> s0
  s5 --> s1
  s5 --> s0
```

## reto

El Reto del día de este móvil (mr.reto). Cambia a medianoche de España: lo que se toque después enseña el reto nuevo sin gastar nada (rtCur).

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `cargando` | Bajando el calendario de retos | `sin empezar`, `jugando`, `terminado`, `votado` |
| `sin empezar` | Hoy aún no se ha abierto | `jugando`, `cargando` |
| `jugando` | Poniendo letras e intentando el título (tres intentos) | `terminado`, `sin empezar` |
| `terminado` | Acertado o perdido: falta el duelo del día | `votado`, `sin empezar`, `jugando` |
| `votado` | Hecho y votado el duelo del día | `sin empezar`, `jugando` |

```mermaid
stateDiagram-v2
  state "cargando" as s0
  state "sin empezar" as s1
  state "jugando" as s2
  state "terminado" as s3
  state "votado" as s4
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s3
  s0 --> s4
  s1 --> s2
  s1 --> s0
  s2 --> s3
  s2 --> s1
  s3 --> s4
  s3 --> s1
  s3 --> s2
  s4 --> s1
  s4 --> s2
```

## esconde

«Esconde una película» (S.es para esconderla; mr.escondidas para las que te llegan). La película y el mensaje viajan en el enlace, sin servidor.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `fuera` | En otra pantalla | `eligiendo`, `lista`, `jugando`, `resuelta` |
| `eligiendo` | Buscando qué película esconder | `lista`, `fuera` |
| `lista` | Película elegida: mensaje, nombre y mandar el enlace | `eligiendo`, `jugando`, `resuelta`, `fuera` |
| `jugando` | Resolviendo la que te han escondido | `resuelta`, `fuera` |
| `resuelta` | Acertada o perdida: el mensaje a la vista | `eligiendo`, `lista`, `fuera` |

```mermaid
stateDiagram-v2
  state "fuera" as s0
  state "eligiendo" as s1
  state "lista" as s2
  state "jugando" as s3
  state "resuelta" as s4
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s3
  s0 --> s4
  s1 --> s2
  s1 --> s0
  s2 --> s1
  s2 --> s3
  s2 --> s4
  s2 --> s0
  s3 --> s4
  s3 --> s0
  s4 --> s1
  s4 --> s2
  s4 --> s0
```

## personajes

La batalla de personajes (S.pjg). Guardada en mr.pjcur.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `ninguna` | No hay batalla de personajes | `cartel`, `duelo`, `pausa` |
| `cartel` | El cartel de la ronda | `duelo`, `pausa`, `ninguna` |
| `duelo` | Dos personajes en pantalla | `eligiendo`, `cartel`, `campeón`, `pausa`, `ninguna` |
| `eligiendo` | Se acaba de elegir | `duelo`, `cartel`, `campeón`, `pausa`, `ninguna` |
| `campeón` | Ha terminado | `duelo`, `cartel`, `pausa`, `ninguna` |
| `pausa` | Guardada, con otra pantalla delante | `duelo`, `cartel`, `campeón`, `ninguna` |

```mermaid
stateDiagram-v2
  state "ninguna" as s0
  state "cartel" as s1
  state "duelo" as s2
  state "eligiendo" as s3
  state "campeón" as s4
  state "pausa" as s5
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s5
  s1 --> s2
  s1 --> s5
  s1 --> s0
  s2 --> s3
  s2 --> s1
  s2 --> s4
  s2 --> s5
  s2 --> s0
  s3 --> s2
  s3 --> s1
  s3 --> s4
  s3 --> s5
  s3 --> s0
  s4 --> s2
  s4 --> s1
  s4 --> s5
  s4 --> s0
  s5 --> s2
  s5 --> s1
  s5 --> s4
  s5 --> s0
```

## mbc

Una partida de Matar, besar o casar (S.mbc, no se guarda). Con sala, el resultado de cada ronda llega del servidor (mres).

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `ninguna` | No hay partida | `pick` |
| `pick` | Elegir a quién matas, besas y con quién te casas | `reveal`, `resultado`, `end`, `ninguna` |
| `reveal` | Lo que ha hecho la gente (sin sala) | `pick`, `end`, `ninguna` |
| `resultado` | Lo que ha elegido cada uno en la sala | `pick`, `end`, `ninguna` |
| `end` | Fin de la partida | `ninguna`, `pick` |

```mermaid
stateDiagram-v2
  state "ninguna" as s0
  state "pick" as s1
  state "reveal" as s2
  state "resultado" as s3
  state "end" as s4
  [*] --> s0
  s0 --> s1
  s1 --> s2
  s1 --> s3
  s1 --> s4
  s1 --> s0
  s2 --> s1
  s2 --> s4
  s2 --> s0
  s3 --> s1
  s3 --> s4
  s3 --> s0
  s4 --> s0
  s4 --> s1
```

## vistas

«¿Cuántas has visto?» (S.vi.paso; lo marcado se guarda en mr.vistas). Las películas salen en un orden fijo, el mismo para todo el mundo, en tandas de 20.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `fuera` | En otra pantalla | `inicio`, `carta`, `tanda`, `lista` |
| `inicio` | La portada: la presentación o el carné con tu cifra | `carta`, `lista`, `fuera` |
| `carta` | Una película en pantalla: vista, quiero verla o no | `tanda`, `inicio`, `fuera` |
| `tanda` | Fin de una tanda de 20: cuántas has visto | `carta`, `inicio`, `lista`, `fuera` |
| `lista` | Tus listas: pendientes y vistas | `inicio`, `fuera` |

```mermaid
stateDiagram-v2
  state "fuera" as s0
  state "inicio" as s1
  state "carta" as s2
  state "tanda" as s3
  state "lista" as s4
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s3
  s0 --> s4
  s1 --> s2
  s1 --> s4
  s1 --> s0
  s2 --> s3
  s2 --> s1
  s2 --> s0
  s3 --> s2
  s3 --> s1
  s3 --> s4
  s3 --> s0
  s4 --> s1
  s4 --> s0
```

## compat

«¿Sois compatibles?» (S.cp, guardado en mr.compat). El test viaja en el enlace (películas y respuestas), sin servidor: quien lo empieza lo manda; quien lo recibe vota los mismos duelos y ve el resultado.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `fuera` | En otra pantalla | `intro`, `duelo`, `enviar`, `resultado` |
| `intro` | La presentación (para quien lo empieza o para quien lo recibe) | `duelo`, `fuera` |
| `duelo` | Dos películas: ¿cuál prefieres? | `enviar`, `resultado`, `fuera` |
| `enviar` | Quien lo empezó ha terminado: toca mandar el enlace | `intro`, `fuera` |
| `resultado` | El porcentaje y en qué coincidís | `intro`, `fuera` |

```mermaid
stateDiagram-v2
  state "fuera" as s0
  state "intro" as s1
  state "duelo" as s2
  state "enviar" as s3
  state "resultado" as s4
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s3
  s0 --> s4
  s1 --> s2
  s1 --> s0
  s2 --> s3
  s2 --> s4
  s2 --> s0
  s3 --> s1
  s3 --> s0
  s4 --> s1
  s4 --> s0
```

## red

Si este móvil llega al servidor del ranking (NET.state). Sin servidor, el inicio lo avisa y se puede jugar sin conexión.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `connecting` | Aún no lo ha intentado | `live`, `stale`, `error` |
| `live` | Datos recién llegados del servidor | `stale`, `error` |
| `stale` | No llega: se enseña la última copia guardada | `live`, `error` |
| `error` | No llega y no hay copia | `live`, `stale` |

```mermaid
stateDiagram-v2
  state "connecting" as s0
  state "live" as s1
  state "stale" as s2
  state "error" as s3
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s3
  s1 --> s2
  s1 --> s3
  s2 --> s1
  s2 --> s3
  s3 --> s1
  s3 --> s2
```

## envios

Votos, resultados del reto y rondas de Personajes que faltan por subir (mr.pending, mr.retoq, mr.pjq). Se suben solos al volver la conexión.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `al día` | Todo subido | cualquiera |
| `pendientes` | Hay algo por subir | cualquiera |
| `sin conexión` | Hay algo por subir y el último intento no llegó | cualquiera |

## Sala (servidor)

Una sala (Durable Object Sala, uno por código). La pantalla principal la lleva de un estado a otro; los móviles solo votan, eligen su nombre y, en Creativo, juegan su turno.

El estado lo calcula `faseSala(st)` y va en el campo `fase` de cada mensaje `state`.

| Estado | Qué significa | Puede ir a |
|---|---|---|
| `vacía` | Nadie la ha abierto (o se ha borrado tras 12 h sin uso) | `espera`, `votando`, `creativo`, `cartelera`, `mbc votando`, `campeona` |
| `espera` | Abierta, sin nada que votar: «Esperando a que empiece» | `votando`, `creativo`, `cartelera`, `mbc votando`, `campeona` |
| `votando` | Un duelo abierto: cada móvil vota una vez y no se cambia; se cierra sola cuando han votado todos los apuntados | `cerrada`, `decidida`, `votando`, `espera`, `campeona`, `creativo`, `cartelera`, `mbc votando` |
| `cerrada` | Votación cerrada con su recuento (ganadora o empate): la pantalla principal decide | `decidida`, `votando`, `espera`, `campeona`, `creativo`, `cartelera`, `mbc votando` |
| `decidida` | La pantalla principal ha elegido la ganadora del duelo | `votando`, `espera`, `campeona`, `creativo`, `cartelera`, `mbc votando` |
| `campeona` | Batalla terminada: la campeona en todos los móviles | `votando`, `espera`, `creativo`, `cartelera`, `mbc votando` |
| `creativo` | Turno de Creativo: la carta va en privado a quien representa (priv) y los trazos se reenvían al momento | `cartelera`, `espera`, `votando`, `campeona`, `mbc votando` |
| `cartelera` | Ronda de Cartelera: el rótulo con huecos en todos los móviles | `creativo`, `espera`, `votando`, `campeona`, `mbc votando` |
| `mbc votando` | Ronda de Matar, besar o casar abierta | `mbc resultado`, `mbc votando`, `espera`, `votando`, `campeona`, `creativo`, `cartelera` |
| `mbc resultado` | Ronda de Matar, besar o casar cerrada: quién hizo qué | `mbc votando`, `espera`, `votando`, `campeona`, `creativo`, `cartelera` |

```mermaid
stateDiagram-v2
  state "vacía" as s0
  state "espera" as s1
  state "votando" as s2
  state "cerrada" as s3
  state "decidida" as s4
  state "campeona" as s5
  state "creativo" as s6
  state "cartelera" as s7
  state "mbc votando" as s8
  state "mbc resultado" as s9
  [*] --> s0
  s0 --> s1
  s0 --> s2
  s0 --> s6
  s0 --> s7
  s0 --> s8
  s0 --> s5
  s1 --> s2
  s1 --> s6
  s1 --> s7
  s1 --> s8
  s1 --> s5
  s2 --> s3
  s2 --> s4
  s2 --> s1
  s2 --> s5
  s2 --> s6
  s2 --> s7
  s2 --> s8
  s3 --> s4
  s3 --> s2
  s3 --> s1
  s3 --> s5
  s3 --> s6
  s3 --> s7
  s3 --> s8
  s4 --> s2
  s4 --> s1
  s4 --> s5
  s4 --> s6
  s4 --> s7
  s4 --> s8
  s5 --> s2
  s5 --> s1
  s5 --> s6
  s5 --> s7
  s5 --> s8
  s6 --> s7
  s6 --> s1
  s6 --> s2
  s6 --> s5
  s6 --> s8
  s7 --> s6
  s7 --> s1
  s7 --> s2
  s7 --> s5
  s7 --> s8
  s8 --> s9
  s8 --> s1
  s8 --> s2
  s8 --> s5
  s8 --> s6
  s8 --> s7
  s9 --> s8
  s9 --> s1
  s9 --> s2
  s9 --> s5
  s9 --> s6
  s9 --> s7
```

## Protocolo de la sala

Mensajes por el WebSocket `/api/sala/ABCD/ws`. Lo que no cumple sus condiciones se ignora sin contestar.

| Mensaje | Quién lo manda | Qué hace |
|---|---|---|
| `ping` | todos | Sigo aquí. El exacto lo contesta el servidor sin despertar la sala; cualquier otro cuenta para el ritmo |
| `hello` | todos | Presentarse: la pantalla principal con su clave (la primera la abre) y cada jugador con su pid y su nombre |
| `duel` | principal | Abrir un duelo (películas o personajes). Con la misma clave que el actual se ignora: para repetir, otra clave |
| `hand` | principal y jugadores | Principal: votos a mano alzada del duelo abierto. Jugador: «¡Yo lo sé!» en Creativo (solo en play, no quien representa) |
| `hostvote` | principal | El voto del anfitrión en el duelo abierto (uno, no se cambia) |
| `vote` | jugadores | Su voto en el duelo abierto (uno por persona y duelo, no se cambia) |
| `close` | principal | Cerrar la votación ya (duelo o ronda de Matar, besar o casar) |
| `result` | principal | La ganadora decidida del duelo actual (cierra la votación si seguía abierta) |
| `champ` | principal | La campeona de la batalla |
| `idle` | principal | Nada que votar ahora, con un texto para los móviles |
| `hname` | principal | Cambiar el nombre del anfitrión |
| `kick` | principal | Sacar a un jugador de la lista (solo la pantalla principal conoce los pid) |
| `cr` | principal | El estado público del turno de Creativo o de la ronda de Cartelera (sin la película) |
| `priv` | principal | Lo privado de quien representa (su carta, su dado, su vocal): solo en memoria, solo a su móvil |
| `stroke` | principal y quien representa | Trazos de la pizarra, en tandas; se guardan en memoria para quien entra tarde |
| `gres` | principal | La respuesta a lo que ha escrito un jugador en Cartelera (casi, no) |
| `who` | jugadores | Quién soy de la lista de Creativo o Cartelera (no el anfitrión, no un nombre que tenga otro móvil conectado) |
| `act` | quien representa | Sus pulsaciones en el turno de Creativo (ver carta, otra, cara, empezar, nadie la adivina, correcta, falla) |
| `guess` | jugadores | Un título escrito en Cartelera (como mucho uno cada 0,7 s) |
| `mbc` | principal | Abrir una ronda de Matar, besar o casar (la misma ronda otra vez se ignora) |
| `hostmbc` | principal | La elección del anfitrión en la ronda abierta |
| `mbcvote` | jugadores | Su elección en la ronda abierta (una por persona, no se cambia) |
| `leave` | jugadores | Salir de la sala: deja libre su nombre |
