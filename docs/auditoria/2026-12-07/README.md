# Auditoría técnica del 7 de diciembre de 2026

- **Versión auditada:** commit `ab988b6ec207b180da59167f0d2e420ad5f348f8` (PR #70, `main` el 7 de diciembre de 2026).
- **Informe:** [`informe.md`](informe.md), tal cual se entregó, sin retocar. Los números de línea que cita son los de ese commit.
- **Qué se arregló después:** la fase 1 («Estabilización y blindaje»). Lo que se resolvió y lo que queda está en [`../fase-1.md`](../fase-1.md).

## Evidencias

Son los scripts con los que se comprobaron los hallazgos. Se conservan tal cual se ejecutaron:

- Leen los archivos desde `/home/user/movieretos` con rutas absolutas.
- Algunos sacan funciones de `app.js` por número de línea.
- **Solo valen contra el commit auditado.** Para repetirlos, saca ese commit en una carpeta aparte (`git archive ab988b6 | tar -x -C <carpeta>`) y cambia la ruta de `h.js` y `load.js`.

| Carpeta | Qué comprueba |
|---|---|
| `evidencias/motor/` | `h.js` carga del commit auditado las funciones del sorteo y del Reto (`mixPick`, `mixDeck`, `matchTitle`, `rtOrder`) en una máquina virtual de Node. Cada prueba: <br>• `t4.js`: títulos con coma (GAME-1: «Alien» y «Gru» dan `no`) <br>• `t5.js`: la regla del triple (3,00 en 20.000 sorteos) <br>• `t1`–`t3` y `t6`: duplicados en el sorteo, el calendario del Reto y los enlaces de compatibilidad <br>• `dead.js`: busca código sin usar |
| `evidencias/datos/` | Recuentos del catálogo, de Personajes y de los libros: retiradas, núcleo, Descubrimientos dentro del núcleo (DATA-2), Matar, besar o casar e ISBN |
| `evidencias/rendimiento/` | `m.js`: carga en un móvil emulado (CPU ×4, 1,6 Mbps, 150 ms), con LCP, CLS y el tiempo hasta `body[data-view]`. `r.js`: lo que pesa cada archivo que baja la portada. Medido contra `wrangler dev` en local, no en producción |
| `evidencias/prueba-completa-24.log` | Salida de `node tools/test.js` sobre el commit auditado: 24 de 24 |

Las pruebas que reproducen los fallos y comprueban los arreglos ya no son scripts sueltos: están en `tools/pruebas/` y se ejecutan con `npm test`.
