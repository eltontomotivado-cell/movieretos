# Copias y recuperación de los datos

*Fase 1 (diciembre de 2026). Contrastado con la documentación oficial de Cloudflare el 7 de diciembre de 2026.*

## Dónde están los datos

Todo lo que no está en el repositorio vive en Cloudflare, en dos clases de Durable Object con SQLite. **No es D1.**

- **`RankingStore`**: un solo objeto, «global». Guarda torneos, duelos, la clasificación, los pares de los derbis, el Reto del día, Personajes, los recuentos de uso, el gasto del día y los límites.
- **`Sala`**: un objeto por código de sala. Se borra solo a las 12 h de no usarse. No hace falta copiarlo.

Lo que el móvil guarda (`mr.*`) está solo en cada móvil.

## Lo que da Cloudflare: D1 Time Travel no sirve aquí

La auditoría hablaba de «Time Travel de D1». **No se aplica**: esta web no usa D1.

- **D1 Time Travel:** vuelve atrás una base de datos D1 hasta 7 días en el plan gratuito o 30 en el de pago (`wrangler d1 time-travel`, `wrangler d1 export`).
- **El equivalente para un Durable Object con SQLite** es la recuperación a un momento dado (PITR):
  - **Hasta dónde:** cualquier momento de los **últimos 30 días**, a cualquier segundo.
  - **Sin activar nada:** viene puesto de serie.
  - **Desde dentro del código:** no hay botón en el panel ni orden de `wrangler`.
  - **Funciones del objeto:**
    - `ctx.storage.getBookmarkForTime(fecha)` da un «marcador» de ese momento.
    - `ctx.storage.onNextSessionRestoreBookmark(marcador)` deja la vuelta atrás programada y devuelve un marcador para deshacerla.
    - `ctx.abort()` reinicia el objeto y la vuelta atrás se aplica al arrancar.
  - **Vuelve todo el objeto entero:** todas sus tablas, no una sola. Los votos de después de esa fecha se pierden, salvo que se deshaga con el marcador que devuelve.
- **Copia independiente:** Cloudflare no saca una copia de un Durable Object fuera de Cloudflare. Hay que leer las tablas. Para eso está `tools/copia.js`.

## Lo que hay ahora en el código

| Qué | Dónde | Quién llega |
|---|---|---|
| `GET /api/copia` | Lista de tablas y filas | Solo con la clave de copias |
| `GET /api/copia/tabla?t=X&desde=N` | Hasta 2.000 filas de la tabla X | Solo con la clave de copias |
| `GET /api/copia/marca?t=FECHA` | El marcador de ese momento (solo lee, no cambia nada) | Solo con la clave de copias |
| `POST /api/_restaura` | Carga una copia en la base de datos | **Solo en local** (`127.0.0.1`, `localhost`) |
| `node tools/copia.js saca / restaura / marca` | La herramienta que usa todo lo anterior | Quien tenga la clave |

- **La clave de copias es un secreto del Worker** (`COPIA_CLAVE`, 20 caracteres o más) y no va en el repositorio.
- **Sin el secreto puesto**, `/api/copia` responde como una dirección que no existe: es lo que pasa hoy en producción.
- **La clave se compara por su resumen** (SHA-256), y las respuestas no se guardan en caché (`no-store`, `noindex`).

**No hay en el código nada que vuelva atrás la base de datos de producción.** Restaurar se hace a mano, con los pasos de abajo.

## Permisos

- **Poner el secreto:** hace falta poder editar el Worker en la cuenta de Cloudflare. Hoy, solo Diego. Se pone así:

  ```
  npx wrangler secret put COPIA_CLAVE
  ```

  Pega una clave inventada de 30 caracteres o más y guárdala en tu gestor de contraseñas.
- **Sacar copias:** basta con la clave, sin acceso a Cloudflare.
- **Volver atrás en el tiempo:** hace falta publicar código, igual que para cualquier cambio.

## Qué gasta del cupo

| Operación | Coste |
|---|---|
| Una copia completa | Lee cada fila **dos veces**: una al contar (`/api/copia`) y otra al copiarla. Va al cupo de **filas leídas**: 5 millones al día en el plan gratuito. Con los datos de hoy son miles de filas: menos del 1 %. |
| Escrituras | Ninguna. |
| Peticiones | Una por cada 2.000 filas, más dos. |
| El marcador | Una petición. |
| Restaurar en local | Nada del cupo de producción. |

## Protocolo

### Copia de seguridad (recomendado: cada semana y antes de cada cambio de servidor)

1. `COPIA_CLAVE=… node tools/copia.js saca https://movieretos.com copias/AAAA-MM-DD`
2. **Guarda la carpeta fuera del repositorio**, en un sitio privado (tu disco o tu nube).
   - Lleva identificadores aleatorios de móvil (`reto_who.who`) y resúmenes de claves de torneo. No son nombres ni IP, pero son datos de la web: no se publican.
   - **Nunca la subas a GitHub.**
3. Comprueba que se puede usar: restáurala en local (siguiente apartado) y abre `http://127.0.0.1:8787/ranking`.

### Restaurar una copia en una base de datos de prueba (nunca en producción)

```
npx wrangler dev --port 8787 --persist-to /tmp/prueba-restaura
node tools/copia.js restaura http://127.0.0.1:8787 copias/AAAA-MM-DD
```

La herramienta se niega con cualquier servidor que no sea local, y el Worker solo atiende `/api/_restaura` desde `127.0.0.1` o `localhost`.

### Volver atrás en producción (solo si se han perdido o estropeado datos, y solo con el visto bueno de Diego)

1. **Antes que nada, saca una copia** (paso 1 de arriba): es la red si la vuelta atrás sale mal.
2. **Elige el momento** (los votos de después se perderán) y pide su marcador:

   ```
   COPIA_CLAVE=… node tools/copia.js marca https://movieretos.com 2026-12-06T21:00:00Z
   ```

3. **Añade en una rama, solo para esta vez**, una ruta protegida con la misma clave. Por ejemplo, dentro de `copia()` en `RankingStore`, para `POST /copia/vuelve`:

   ```js
   const deshacer = await this.ctx.storage.onNextSessionRestoreBookmark(marca);
   // devolver `deshacer` en la respuesta y GUARDARLO, y después:
   this.ctx.abort();
   ```

4. **PR, prueba en verde y visto bueno de Diego.** Publica, llama a la ruta una vez y guarda el marcador `deshacer` que devuelve.
5. **Comprueba** `/ranking` y `/api/ranking`. Si algo ha ido mal, la misma ruta con el marcador `deshacer` vuelve al estado de antes.
6. **Quita la ruta** en otro PR.

En local (`wrangler dev`) no se ha podido probar la vuelta atrás en el tiempo: la documentación no dice que el simulador local la tenga. Lo que sí está probado en local es sacar una copia y restaurarla.

## Idea pendiente (decide Diego)

**Copia automática semanal con una GitHub Action** que guarde la copia como artefacto privado de la ejecución, borrado a los 90 días.

- **Le hace falta** el secreto `COPIA_CLAVE` también en GitHub.
- **No está hecha.** Guardaría datos de la web en GitHub, aunque fuera en privado, y eso lo decide el titular.
