# movieRetos

El juego de películas para jugar en casa desde el móvil: **movieretos.com**

- **Batalla**: dos películas, votáis y la que gana pasa de ronda, hasta coronar a la mejor.
- **Cartelera**: el título se enciende letra a letra, como un rótulo de neón. Quien lo adivina antes gana más puntos.
- **Creativo**: robas carta, tiras el dado y haces que la adivinen con mímica, dibujos o vocales.
- **Reto del día**: una película escondida en un letrero de cine, la misma para todo el mundo.
- **Personajes**: quién te gusta más, quién ganaría una pelea y Matar, besar o casar.
- **Tu videoclub**: cuántas has visto, si sois compatibles y qué veis esta noche.
- **Clasificación global**: se mueve con cada duelo que se juega, de cualquier persona.

Se puede jugar con un solo móvil o cada uno con el suyo (salas con código y QR).

## Cómo se publica

Este repositorio está conectado a Cloudflare: lo que llega a la rama `main` se publica solo en movieretos.com.
Por eso nada se sube directamente a `main`: cada cambio va en su rama, con su PR, y se fusiona cuando la prueba
automática (`pruebas`) sale en verde. Los detalles están en `CLAUDE.md` («Cómo llega un cambio a la web»).

## Cómo pedir cambios

Abre Claude Code en este repositorio y pide lo que quieras con tus palabras. El archivo `CLAUDE.md` explica a Claude cómo está montado todo.

## Qué cuesta

- Dominio: unos 10-12 € al año, en Cloudflare.
- Alojamiento y ranking: plan gratuito de Cloudflare.
