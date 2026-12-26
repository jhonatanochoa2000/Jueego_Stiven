# El chamuco

Juego de terror y supervivencia en 2D para PC. Se juega en el navegador, sin instalar nada.
Tu avión se cayó en un bosque. De noche aparece un perro blanco que camina en dos patas, y no le gusta la luz.

Esta es la primera versión: 3 noches. La meta es llegar a 100.

## Cómo abrirlo

En VS Code, clic derecho sobre `index.html` y **Open with Live Server**. También funciona con doble clic sobre `index.html`.

## Qué hace cada archivo

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Las pantallas, los botones y las barras |
| `estilos.css` | Colores, letras y posiciones |
| `js/config.js` | **Empieza aquí.** Los números: noches, vida, armas, comidas, clases |
| `js/mundo.js` | Crea el bosque, los lagos y el campamento |
| `js/dibujos.js` | Todo el arte, hecho con líneas y curvas |
| `js/jugador.js` | Movimiento, maleta, hambre, ataques y construcción |
| `js/criaturas.js` | Animales y guardianes de las pieles |
| `js/chamuco.js` | Cómo piensa el chamuco |
| `js/interfaz.js` | Tienda, maleta, casa y mapa |
| `js/sonido.js` | Música y efectos, fabricados con código |
| `js/juego.js` | El bucle que hace funcionar todo |

## Primer experimento

1. Abre `js/config.js`.
2. Cambia `segundosDeNoche: 60` por `segundosDeNoche: 20`.
3. Guarda con `Ctrl+S` y juega: la noche dura 20 segundos.

## Lo que falta

- Las 100 noches, con partida guardada
- Mamuts y águilas
- La pelea final de la noche 99: piedras, saltos y daño al chamuco
- La bengala, el avión y los dos soldados

## Licencia

El código, los dibujos y los sonidos tienen licencia [MIT](LICENSE): se pueden usar, cambiar y compartir.
Las letras Londrina Solid y Andika tienen licencia SIL Open Font, incluida en la carpeta `fuentes`.
