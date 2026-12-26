// =====================================================================
// dibujos.js  ·  LOS ICONOS EN 2D
// Los dibujitos de la maleta. No hay imágenes: se hacen con líneas y curvas
// en un <canvas>. Lo que se ve en 3D está en modelos.js.
// =====================================================================

// ---- Herramientas de dibujo ----
const BORDE = '#1a1712';
// Una línea gruesa con borde oscuro: sirve para brazos, piernas y ramas
function palo(g, puntos, ancho, color, borde = BORDE) {
  g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(...puntos[0]);
  if (puntos.length === 3) g.quadraticCurveTo(...puntos[1], ...puntos[2]);
  else for (const p of puntos.slice(1)) g.lineTo(...p);
  if (borde) { g.strokeStyle = borde; g.lineWidth = ancho + 3; g.stroke(); }
  g.strokeStyle = color; g.lineWidth = ancho; g.stroke();
}
// Una figura cerrada con borde. "camino" usa las órdenes de los dibujos SVG.
function figura(g, camino, color, borde = BORDE, grosor = 1.8) {
  const p = typeof camino === 'string' ? new Path2D(camino) : camino;
  g.lineJoin = 'round';
  g.fillStyle = color; g.fill(p);
  if (borde) { g.strokeStyle = borde; g.lineWidth = grosor; g.stroke(p); }
}
function ovalo(g, x, y, rx, ry, color, borde = null, giro = 0) {
  g.beginPath(); g.ellipse(x, y, rx, ry, giro, 0, 6.283);
  g.fillStyle = color; g.fill();
  if (borde) { g.strokeStyle = borde; g.lineWidth = 1.8; g.stroke(); }
}
// Dibuja una sola vez en una imagen guardada: repetirla es mucho más rápido
function prepararDibujo(ancho, alto, dibujar) {
  const c = document.createElement('canvas');
  c.width = ancho * 2; c.height = alto * 2;
  const g = c.getContext('2d'); g.scale(2, 2);
  dibujar(g);
  return c;
}

// =====================  OBJETOS  =====================================
// enMano = true lo dibuja saliendo de la mano hacia la derecha
function dibujarObjeto(g, id, enMano = false) {
  if (!enMano) g.save();
  switch (id) {
    case 'rama': palo(g, [[-13, 4], [0, 0], [13, -5]], 4, '#8a6238'); palo(g, [[1, -1], [6, -9]], 2.6, '#8a6238'); break;
    case 'baya': for (const [x, y] of [[-5, 2], [5, 2], [0, -5], [0, 6]]) ovalo(g, x, y, 5, 5, '#5b3a9a', BORDE); ovalo(g, -1, -7, 1.4, 1.4, '#c7b2ff'); break;
    case 'zanahoria': figura(g, 'M-8 -5 C-2 -10 4 -4 2 0 L-1 1 L-11 12 C-13 8 -12 0 -8 -5 Z', '#e8792b'); palo(g, [[-1, -6], [6, -12]], 2.6, '#4f9a3c', null); palo(g, [[0, -5], [9, -7]], 2.6, '#4f9a3c', null); break;
    case 'fresa': figura(g, 'M-9 -4 C-7 -10 7 -10 9 -4 C9 4 3 10 0 12 C-3 10 -9 4 -9 -4 Z', '#d8303a'); figura(g, 'M-7 -8 L0 -4 L7 -8 L2 -12 L-2 -12 Z', '#4f9a3c', null); g.fillStyle = '#ffd98a'; for (const [x, y] of [[-4, 0], [3, 1], [0, 6]]) g.fillRect(x, y, 1.6, 2.2); break;
    case 'banano': figura(g, 'M-11 -7 C-8 6 4 11 12 5 C13 3 12 2 11 2 C3 4 -5 0 -8 -9 Z', '#f0c93a'); break;
    case 'manzana': figura(g, 'M0 -6 C-12 -11 -13 5 -5 10 C-2 12 2 12 5 10 C13 5 12 -11 0 -6 Z', '#c92f2c'); palo(g, [[0, -6], [2, -12]], 2, '#5b3d24', null); ovalo(g, 6, -11, 4, 2, '#4f9a3c', null, -.4); break;
    case 'naranja': ovalo(g, 0, 1, 10, 9.5, '#f08c1e', BORDE); ovalo(g, 3, -8, 4, 2, '#4f9a3c', null, -.3); break;
    case 'carneCruda': case 'carneAsada': {
      const a = id === 'carneAsada';
      palo(g, [[4, 4], [12, 10]], 4, '#efe6d0'); figura(g, 'M-12 -4 C-10 -13 6 -12 9 -3 C11 5 4 9 -3 8 C-10 7 -13 2 -12 -4 Z', a ? '#8a4a22' : '#d9707a');
      g.strokeStyle = a ? '#5a2c12' : '#f3b3b6'; g.lineWidth = 2; g.beginPath(); g.moveTo(-7, -3); g.lineTo(-1, -7); g.moveTo(-3, 3); g.lineTo(4, -2); g.stroke(); break;
    }
    case 'lanza': palo(g, enMano ? [[-22, 0], [42, 0]] : [[-16, 0], [8, 0]], 3, '#8a6238'); g.translate(enMano ? 42 : 8, 0); figura(g, 'M0 -5 L13 0 L0 5 Z', '#c4c9c6'); break;
    case 'hacha': palo(g, [[-6, 0], [18, 0]], 3.4, '#8a6238'); figura(g, 'M10 -1 L8 -13 C14 -14 20 -12 22 -9 L18 -1 Z', '#b9c0bf'); break;
    case 'machete': palo(g, [[-14, 6], [-6, 3]], 5, '#6e4526'); figura(g, 'M-6 0 L14 -9 C17 -8 16 -3 13 -1 L-5 6 Z', '#c4ccd0'); break;
    case 'lanzaRondon': palo(g, [[-16, 10], [8, -6]], 3, '#8a6238'); figura(g, 'M5 -8 L17 -13 L10 -2 Z', '#e3b04a'); figura(g, 'M-4 3 L4 -3 L8 2 L0 8 Z', '#f2c81e', null); figura(g, 'M0 8 L8 2 L10 5 L2 11 Z', '#1f4fa3', null); figura(g, 'M2 11 L10 5 L12 8 L4 14 Z', '#c8262c', null); break;
    case 'honda': palo(g, [[0, 13], [0, 2], [-8, -8]], 4, '#8a6238'); palo(g, [[0, 2], [8, -8]], 4, '#8a6238'); palo(g, [[-8, -8], [0, -3], [8, -8]], 1.6, '#3a2417', null); break;
    case 'ballesta': palo(g, [[-14, 0], [12, 0]], 4, '#8a6238'); g.strokeStyle = '#b9c0bf'; g.lineWidth = 3; g.beginPath(); g.arc(-2, 0, 13, -1.2, 1.2); g.stroke(); palo(g, [[3, -12], [-3, 0], [3, 12]], 1.2, '#eee', null); break;
    case 'escopeta': palo(g, [[-4, -2], [15, -7]], 3, '#33383c'); palo(g, [[-3, 1], [15, -4]], 3, '#33383c'); figura(g, 'M-3 -3 L-14 4 L-13 10 L-1 3 Z', '#6e4526'); break;
    case 'trampa': g.strokeStyle = '#9aa2a6'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 4, 13, 6, 0, 0, 6.3); g.stroke(); for (const x of [-10, -5, 0, 5, 10]) figura(g, `M${x - 2.5} 3 L${x} -7 L${x + 2.5} 3 Z`, '#c4ccd0', null); break;
    case 'barricada': for (const x of [-10, -3, 4, 11]) figura(g, `M${x - 3} 12 L${x - 3} -6 L${x} -13 L${x + 3} -6 L${x + 3} 12 Z`, '#a8784a'); palo(g, [[-14, 2], [14, 2]], 3, '#6e4526'); break;
    case 'hachaBuena': palo(g, [[-8, 0], [18, 0]], 3.8, '#a8322a'); figura(g, 'M9 0 L5 -14 C12 -17 20 -15 24 -10 L19 0 Z', '#e2ebee'); figura(g, 'M10 0 L8 9 L19 9 L18 0 Z', '#e2ebee'); break;
    case 'mazo': palo(g, [[-6, 0], [16, 0]], 3.6, '#8a6238'); figura(g, 'M12 -10 L25 -10 L25 10 L12 10 Z', '#8b8f8d'); break;
    case 'shuriken': g.translate(enMano ? 5 : 0, 0); figura(g, 'M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3 Z', '#aeb6b8'); ovalo(g, 0, 0, 2, 2, '#1a1712'); break;
    case 'vendaje': figura(g, 'M-12 -7 L6 -7 L6 8 L-12 8 Z', '#efe8d8'); ovalo(g, 6, .5, 5, 7.5, '#fff', BORDE); ovalo(g, 6, .5, 2, 3, '#cfc4ae', BORDE); palo(g, [[-12, 4], [-15, 12]], 3, '#efe8d8'); break;
    case 'botiquin': figura(g, 'M-13 -7 L13 -7 L13 11 L-13 11 Z', '#d2382f'); palo(g, [[-5, -8], [-4, -12], [5, -12], [6, -8]], 2, '#eee'); g.fillStyle = '#fff'; g.fillRect(-2.5, -4, 5, 12); g.fillRect(-6, -.5, 12, 5); break;
    case 'madera': figura(g, 'M-14 -6 L9 -6 L9 7 L-14 7 Z', '#7a5535'); ovalo(g, 9, .5, 4, 6.5, '#d8b07c', BORDE); ovalo(g, 9, .5, 1.6, 3, '#a87a48'); break;
    case 'carbon': figura(g, 'M-11 4 L-7 -8 L4 -10 L12 -1 L7 9 L-5 10 Z', '#2a2c31'); figura(g, 'M-7 -8 L0 -2 L4 -10 Z', '#565a63', null); break;
    case 'arcoFuego': g.strokeStyle = BORDE; g.lineWidth = 5; g.beginPath(); g.arc(-6, 0, 15, -1.3, 1.3); g.stroke(); g.strokeStyle = '#9a6a3c'; g.lineWidth = 2.6; g.stroke(); palo(g, [[-2, -14.5], [-2, 14.5]], .8, '#eee', null); palo(g, [[-8, 0], [16, 0]], 1.8, '#d9b98a'); figura(g, 'M13 -5 C20 -5 23 0 25 0 C22 3 18 5 13 5 C10 2 10 -2 13 -5 Z', '#ff8a2a'); break;
    case 'torreta': figura(g, 'M-10 12 L-5 0 L5 0 L10 12 Z', '#59636b'); figura(g, 'M-8 -10 L6 -10 L6 1 L-8 1 Z', '#7d8a94'); palo(g, [[6, -5], [16, -5]], 4, '#53e0ff'); break;
    case 'barrera': for (const x of [-10, 10]) palo(g, [[x, -10], [x, 11]], 4, '#59636b'); figura(g, 'M-8 -8 L8 -8 L8 9 L-8 9 Z', '#53e0ffaa', '#c8f6ff'); break;
    case 'revolver': figura(g, 'M-3 -4 L17 -4 L17 0 L6 1 L3 3 L1 10 L-5 9 L-3 1 Z', '#5a6064'); ovalo(g, 4, -1.5, 3, 2.6, '#8f979b', BORDE); break;
    case 'rifle': figura(g, 'M-14 -1 L0 -4 L10 -4 L10 1 L0 2 L-12 8 Z', '#7a4c28'); palo(g, [[8, -2.5], [34, -2.5]], 2.8, '#565d61'); break;
    case 'canonLaser': figura(g, 'M-6 -7 L18 -7 L24 -4 L24 4 L18 7 L-6 7 Z', '#7d8a94'); palo(g, [[0, 0], [16, 0]], 3, '#53e0ff'); break;
    case 'espadaLaser': palo(g, [[-6, 0], [3, 0]], 4, '#4a525a'); palo(g, [[6, 0], [38, 0]], 5, '#ff5a4d', '#ff5a4d66'); palo(g, [[6, 0], [38, 0]], 2, '#fff', null); break;
  }
  if (!enMano) g.restore();
}
const iconos = {}; // guarda cada icono como imagen para la maleta
function iconoDe(id) {
  return iconos[id] ??= prepararDibujo(48, 48, g => {
    g.translate(24, 24);
    const largo = { rifle: .72, espadaLaser: .85, lanza: .95, canonLaser: 1.1 }[id];
    if (largo) { g.rotate(-.6); g.scale(largo, largo); g.translate(id === 'lanza' ? 0 : -12, 0); }
    else if (OBJETOS[id]?.tipo && ['cerca', 'lejos'].includes(OBJETOS[id].tipo)) { g.translate(id === 'shuriken' ? 0 : -9, 3); g.scale(1.3, 1.3); }
    else g.scale(1.4, 1.4);
    dibujarObjeto(g, id);
  }).toDataURL();
}

