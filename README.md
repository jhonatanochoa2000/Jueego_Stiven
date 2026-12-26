# El chamuco

Juego de terror y supervivencia en 3D para PC y celular, ambientado en el Pantano de Vargas (Paipa, Boyacá). Se juega en el navegador, sin instalar nada.
Tu avión se cayó junto al Monumento a los Lanceros. De noche aparece un perro blanco que camina en dos patas, y no le gusta la luz. Con las lanzas perdidas lo puedes encerrar... o averiguar quién es.

La batalla del 25 de julio de 1819 y los catorce lanceros de Rondón son historia real. El chamuco, don Anselmo, Lucero y las notas son inventados.

Esta versión tiene 3 noches. La meta es llegar a 100.

## Cómo abrirlo

En VS Code, clic derecho sobre `index.html` y **Open with Live Server**. También funciona con doble clic sobre `index.html`.

## Qué hace cada archivo

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Las pantallas, los botones y las barras |
| `estilos.css` | Colores, letras y posiciones |
| `js/config.js` | **Empieza aquí.** Los números: noches, armas, clases, precios, fogata |
| `js/mundo.js` | Dónde está cada cosa: lomas, lagos, árboles, mina, estructuras |
| `js/jugador.js` | Movimiento, maleta, hambre, talar, fogata y construcción |
| `js/historia.js` | Los diálogos, las notas y los finales |
| `js/criaturas.js` | Animales, guardianes, patrullas y asaltos |
| `js/chamuco.js` | Cómo piensa el chamuco |
| `js/perro.js`, `js/defensas.js` | El perro ayudante, las trampas, las barricadas y la torreta |
| `js/texturas.js` | Pinta la corteza, el pasto, la camiseta y el pelo |
| `js/modelos.js` | Las figuras 3D |
| `js/escena.js` | La cámara, las luces y todo lo que se ve en 3D |
| `js/dibujos.js` | Los iconos de la maleta |
| `js/interfaz.js` | Tiendas, maleta, casa y mapa |
| `js/sonido.js` | Música y efectos, fabricados con código |
| `js/tactil.js` | Los controles del celular |
| `js/juego.js` | El bucle que hace funcionar todo |
| `lib/three.min.js` | Three.js 0.185.1, la librería libre que dibuja en 3D |

Las reglas (`mundo`, `jugador`, `chamuco`...) no dibujan nada: `escena.js` solo lee sus datos y los muestra.

## Primer experimento

1. Abre `js/config.js`.
2. Cambia `segundosDeNoche: 75` por `segundosDeNoche: 20`.
3. Guarda con `Ctrl+S` y juega: la noche dura 20 segundos.

## Si va lento

En el inicio, cambia **Calidad** a `baja`. El juego también la baja solo si el PC no alcanza.

## Lo que falta

- Las 100 noches, con partida guardada, y las águilas
- Que el chamuco tire piedras y salte en la pelea final, la bengala, el avión y los dos soldados
- Jugar con amigos

## Licencia

El código, las figuras y los sonidos tienen licencia [MIT](LICENSE): se pueden usar, cambiar y compartir.
[Three.js](https://threejs.org) tiene licencia MIT (`lib/LICENCIA-three.txt`). Las letras Londrina Solid y Andika tienen licencia SIL Open Font (carpeta `fuentes`).
