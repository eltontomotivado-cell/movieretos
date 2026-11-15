# Retratos a rehacer: RoboCop, Bane y Catwoman

Revisión del 15 de noviembre de 2026. Son los tres retratos publicados que siguen más de cerca el diseño de su película (nivel 3: «diseño protegido»). Si un estudio escribe a hola@movieretos.com, serán los primeros que pida quitar. Mientras tanto siguen publicados, porque Diego los mandó.

La regla es la del prompt v4: el personaje se reconoce por **la idea**, no por copiar el traje pieza a pieza. En nivel 3 se cambian **al menos tres** rasgos del diseño original y se mantiene lo que lo hace reconocible a nivel de tipo: el material, la silueta y la actitud. Las mismas pruebas de siempre: ¿se reconoce al actor? (tiene que ser que no) y ¿se reconoce el personaje sin leer la carta? (tiene que ser que sí).

## RoboCop (pa110, Alex Murphy)

**Qué copia ahora:** el casco con la visera negra horizontal, la boca y la barbilla al descubierto, el peto con la rejilla de ventilación y el color plata azulado. Es el diseño de 1987 casi tal cual.

**Qué cambiar (al menos tres):**
- Visera: en vez de la franja negra recta, una visera en V o un visor de cristal con un brillo naranja.
- Casco: de forma más angulosa, con placas, sin la oreja redonda del original.
- Peto: sin la rejilla; placas lisas con un número de serie inventado (no «OCP»).
- Color: acero pavonado oscuro, o plata con detalles de cobre.

**Lo que se queda:** policía-cíborg, boca humana a la vista, mandíbula seria, aire de máquina pesada.

## Bane (ps199)

**Qué copia ahora:** la máscara de *El caballero oscuro: La leyenda renace* (2012): el bozal de rejilla con los tubos a los lados de la boca, el abrigo de borrego con el cuello de piel y el chaleco táctico. Es el conjunto de la película.

**Qué cambiar (al menos tres):**
- Máscara: un respirador distinto, por ejemplo un bozal de cuero con remaches o una placa metálica con un solo tubo central, sin los tubos laterales.
- Abrigo: sin el cuello de borrego; un abrigo militar largo o una chaqueta acolchada.
- Chaleco: sin las correas cruzadas de la película.
- Cicatriz: otra cicatriz, en otro sitio.

**Lo que se queda:** mole calva, mirada fría, algo que le tapa la boca, aire de líder de un ejército.

## Catwoman (ps201, Selina Kyle, *Batman vuelve*, 1992)

**Qué copia ahora:** el traje de vinilo negro con las costuras blancas en zigzag por todo el cuerpo y la capucha con las orejas cosidas. Es el diseño más reconocible de esa película.

**Qué cambiar (al menos tres):**
- Costuras: sin las puntadas blancas; si se quiere un detalle de «cosido a mano», una sola costura roja pequeña, no un patrón por todo el traje.
- Capucha: un antifaz de gata con orejas en una diadema, o una capucha lisa de otra forma.
- Material: cuero mate en vez de vinilo brillante, o un traje de calle (gabardina, guantes con garras).
- Color: negro con un acento de color (gafas de soldar subidas, un collar).

**Lo que se queda:** ladrona felina, orejas de gata, garras, mirada de lado, labios rojos.

## Cómo se publica el nuevo

1. Diego lo genera con estos cambios y lo deja en `_NUEVOS`.
2. Claude lo coloca en `DIBUJOS/<categoría>/<id>_<nombre>.png` (el viejo, a `_ALTERNATIVAS`) y ejecuta `python3 tools/personajes.py <excel> --dibujos <carpeta DIBUJOS>`.
3. Con la versión del retrato (`?v=`), los móviles dejan de enseñar el viejo en cuanto abren la web con conexión.
4. Se quita el aviso de la columna «nota» del Excel y su línea de «Publicados que conviene mejorar» en CLAUDE.md.
