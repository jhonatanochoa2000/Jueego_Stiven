// =====================================================================
// dibujos.js  ·  TODO EL ARTE DEL JUEGO
// No hay imágenes: cada dibujo se hace con líneas y curvas en el <canvas>.
// En casi todas las funciones el punto (0, 0) son los PIES del personaje,
// así que "hacia arriba" son números negativos en y.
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
const sombra = (g, ancho) => ovalo(g, 0, 0, ancho, ancho * .34, 'rgba(8,14,10,.34)');

// Dibuja una sola vez en una imagen guardada: repetirla es mucho más rápido
function prepararDibujo(ancho, alto, dibujar) {
  const c = document.createElement('canvas');
  c.width = ancho * 2; c.height = alto * 2;
  const g = c.getContext('2d'); g.scale(2, 2);
  dibujar(g);
  return c;
}

// =====================  EL CHAMUCO  ==================================
const PELO = '#dcd8cc', PELO_SOMBRA = '#a9a598', PELO_OSCURO = '#77746b';

function dibujarChamuco(g, c, t) {
  g.save(); g.translate(c.x, c.y);
  sombra(g, 24);
  g.scale(c.lado, 1);
  const andando = t - (c.movido || 0) < .1;
  if (c.corriendo && andando) chamucoCorriendo(g, c.paso);
  else chamucoParado(g, andando ? c.paso : null, t, c.garra > 0);
  g.restore();
}

function chamucoParado(g, paso, t, garra) {
  const z = paso === null ? 0 : Math.sin(paso) * 9, resp = Math.sin(t * 2) * .8;
  const alza = v => paso === null ? 0 : Math.max(0, v) * -4;
  // Patas traseras de perro: la rodilla va adelante y el talón atrás
  const pata = (x, dz, color) => palo(g, [[x, -46], [x + 7 + dz * .5, -30], [x - 5 + dz * .7, -16], [x + dz, -2 + alza(dz)], [x + 7 + dz, -1 + alza(dz)]], 5, color);
  pata(-4, -z, PELO_SOMBRA);
  // Brazo de atrás, larguísimo
  palo(g, [[4, -80 + resp], [9 - z * .4, -60], [8 - z, -40]], 4, PELO_SOMBRA);
  // Cola pelada
  palo(g, [[-7, -48], [-20, -44], [-22, -28 + Math.sin(t * 1.5) * 2]], 2.4, PELO_SOMBRA);
  pata(2, z, PELO);
  // Cuerpo: pecho con costillas y cintura muy hundida
  figura(g, `M-9 ${-84 + resp} C-15 -74 -13 -62 -6 -57 C-3 -53 -8 -49 -8 -45 L6 -45 C7 -50 3 -54 6 -58 C13 -66 13 -78 8 ${-85 + resp} Z`, PELO);
  g.strokeStyle = PELO_OSCURO; g.lineWidth = 1.7;
  for (let i = 0; i < 5; i++) {
    const y = -79 + i * 4.7 + resp * .6;
    g.beginPath(); g.moveTo(-9 + i * .8, y); g.quadraticCurveTo(-1, y + 5, 9 - i * .7, y - .5); g.stroke();
  }
  g.beginPath(); g.moveTo(-1, -56); g.lineTo(-1, -47); g.stroke();
  // Cuello
  palo(g, [[0, -83 + resp], [2, -94 + resp]], 7, PELO_SOMBRA);
  cabezaChamuco(g, 3, -99 + resp, Math.sin(t * .7) * .06);
  // Brazo de adelante: cuelga, o se levanta para rasguñar
  const mano = garra ? [34, -72] : [9 + z, -36];
  palo(g, [[-5, -79 + resp], garra ? [18, -96] : [-6 + z * .4, -58], mano], 4.6, PELO);
  for (const d of [-3, 0, 3]) palo(g, garra ? [mano, [mano[0] + 9, mano[1] + d * 2 + 3]] : [mano, [mano[0] + d, mano[1] + 9]], 1.3, '#3a372f', null);
}

function cabezaChamuco(g, x, y, giro) {
  g.save(); g.translate(x, y); g.rotate(giro);
  figura(g, 'M-7 -5 L-13 -19 L-1 -9 Z', PELO_SOMBRA);           // oreja de atrás
  // Cráneo y hocico largo
  figura(g, 'M-9 0 C-10 -10 0 -13 6 -9 C10 -6 15 -3 23 -2 C26 0 25 5 21 6 C13 8 8 9 2 8 C-5 8 -9 5 -9 0 Z', PELO);
  figura(g, 'M-3 -8 L-3 -24 L5 -9 Z', PELO);                    // oreja de adelante
  ovalo(g, 23, -.5, 2.8, 2.2, '#26231d');                       // nariz
  // Ojos totalmente blancos, hundidos en una sombra
  ovalo(g, 4.5, -3.4, 4.6, 3.8, '#2b2822'); ovalo(g, 4.8, -3.4, 2.8, 2.4, '#fff');
  // La boca cosida: una línea y puntadas de hilo que la cruzan
  g.strokeStyle = '#2b1517'; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(22, 3); g.quadraticCurveTo(13, 5.5, 4, 3); g.stroke();
  g.lineWidth = 1.1;
  for (let i = 0; i < 6; i++) { const px = 6 + i * 3; g.beginPath(); g.moveTo(px - 1, 1.4); g.lineTo(px + 1, 7); g.stroke(); }
  g.restore();
}

// Enojado corre en cuatro patas, a saltos, como un ciervo
function chamucoCorriendo(g, paso) {
  const s = Math.sin(paso), salto = -Math.max(0, Math.cos(paso)) * 14;
  g.translate(0, salto);
  const pata = (x, dz, color) => palo(g, [[x, -36], [x + dz * .5 - 3, -20], [x + dz, -3 - Math.abs(dz) * .25]], 4.4, color);
  pata(-20, s * 24, PELO_SOMBRA); pata(18, -s * 24, PELO_SOMBRA);
  palo(g, [[-25, -42], [-38, -48], [-46, -40 + s * 4]], 2.4, PELO_SOMBRA);
  figura(g, 'M-27 -44 C-18 -52 4 -54 22 -50 C30 -46 28 -32 18 -30 C6 -28 -6 -38 -14 -34 C-24 -30 -30 -36 -27 -44 Z', PELO);
  g.strokeStyle = PELO_OSCURO; g.lineWidth = 1.7;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-1 + i * 5, -49); g.quadraticCurveTo(3 + i * 5, -40, i * 4.6, -34); g.stroke(); }
  pata(-22, -s * 20 + 6, PELO); pata(20, s * 26, PELO);
  palo(g, [[22, -46], [34, -60]], 7, PELO);
  cabezaChamuco(g, 39, -64, .12 + s * .08);
}

// La cara gigante de "El chamuco te ha atrapado". abrir va de 0 a 1:
// la boca se abre a la fuerza y los hilos que la cosían se estiran.
function dibujarCaraChamuco(g, ancho, alto, abrir, t) {
  const e = Math.min(ancho / 520, alto / 560) * (1 + abrir * .22);
  g.save();
  g.translate(ancho / 2 + Math.sin(t * 47) * 5 * abrir, alto * .47 + Math.cos(t * 41) * 4 * abrir);
  g.scale(e, e);
  // Orejas
  figura(g, 'M-120 -110 L-190 -290 L-50 -185 Z', PELO_SOMBRA, BORDE, 6); figura(g, 'M120 -110 L200 -270 L50 -185 Z', PELO_SOMBRA, BORDE, 6);
  figura(g, 'M-122 -140 L-164 -245 L-80 -182 Z', '#6b5753', null); figura(g, 'M122 -140 L172 -232 L80 -182 Z', '#6b5753', null);
  const m = 70 + abrir * 120; // qué tanto baja la mandíbula
  const cara = new Path2D(`M-130 -90 C-130 -200 130 -200 130 -90 C135 -30 100 10 92 50 C90 ${m + 60} 60 ${m + 110} 0 ${m + 112} C-60 ${m + 110} -90 ${m + 60} -92 50 C-100 10 -135 -30 -130 -90 Z`);
  figura(g, cara, PELO, BORDE, 6);
  // Mejillas chupadas y arrugas
  g.save(); g.clip(cara); g.globalAlpha = .5; // clip: que la sombra no se salga de la cara
  figura(g, `M-118 -30 C-80 0 -80 40 -88 ${m} C-108 40 -125 5 -118 -30 Z`, PELO_OSCURO, null);
  figura(g, `M118 -30 C80 0 80 40 88 ${m} C108 40 125 5 118 -30 Z`, PELO_OSCURO, null);
  g.restore();
  g.strokeStyle = PELO_OSCURO; g.lineWidth = 5; g.lineCap = 'round';
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(s * 14, -120 - i * 17); g.quadraticCurveTo(s * 45, -140 - i * 16, s * 88, -122 - i * 15); g.stroke(); }
  // Ojos: huecos negros con el ojo todo blanco
  for (const s of [-1, 1]) {
    ovalo(g, s * 60, -68, 45, 38 + abrir * 8, '#161310', null, s * .25);
    ovalo(g, s * 58, -66, 27, 24 + abrir * 7, '#fdfdf8', null, s * .2);
    g.strokeStyle = '#c9c4b6'; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + s; g.beginPath(); g.moveTo(s * 58 + Math.cos(a) * 25, -66 + Math.sin(a) * 23); g.lineTo(s * 58 + Math.cos(a + .2) * 13, -66 + Math.sin(a + .2) * 11); g.stroke(); }
  }
  // Nariz
  figura(g, 'M-34 -8 C-30 -26 30 -26 34 -8 C30 14 10 22 0 24 C-10 22 -30 14 -34 -8 Z', '#211d18', '#0e0c0a', 4);
  ovalo(g, -14, 2, 7, 5, '#000'); ovalo(g, 14, 2, 7, 5, '#000');
  // Boca
  const arriba = 48, abajo = arriba + 8 + abrir * 118;
  figura(g, `M-74 ${arriba} C-40 ${arriba - 12} 40 ${arriba - 12} 74 ${arriba} C70 ${abajo} 40 ${abajo + 14} 0 ${abajo + 14} C-40 ${abajo + 14} -70 ${abajo} -74 ${arriba} Z`, '#1c0a0c', BORDE, 5);
  if (abrir > .25) {
    g.fillStyle = '#e9e2c8';
    for (let i = -3; i <= 3; i++) {
      const x = i * 19, l = (Math.abs(i) === 2 ? 34 : 18) * abrir;
      g.beginPath(); g.moveTo(x - 8, arriba - 6); g.lineTo(x + 8, arriba - 6); g.lineTo(x, arriba + l); g.fill();
      if (Math.abs(i) < 3) { g.beginPath(); g.moveTo(x - 7, abajo + 9); g.lineTo(x + 7, abajo + 9); g.lineTo(x, abajo + 9 - l * .8); g.fill(); }
    }
  }
  // Los hilos: algunos se rompen cuando grita
  g.strokeStyle = '#6e1f22'; g.lineWidth = 4;
  for (let i = -4; i <= 4; i++) {
    const x = i * 16, roto = abrir > .6 && i % 2 !== 0;
    g.beginPath(); g.moveTo(x - 3, arriba - 20);
    if (roto) { g.quadraticCurveTo(x + 6, arriba + 12, x - 4 + Math.sin(t * 20 + i) * 4, arriba + 34); g.moveTo(x + 3, abajo + 26); g.lineTo(x + 6, abajo + 4); }
    else g.lineTo(x + 4, abajo + 26);
    g.stroke();
  }
  g.restore();
}

// =====================  PERSONAS  ====================================
// "p" puede ser el jugador o un guardián de las pieles.
function dibujarPersona(g, p, opciones) {
  const { ropa, pantalon, piel, pieles, cyborg, armadura } = opciones;
  const s = p.andando ? Math.sin(p.paso) : 0, rebote = p.andando ? -Math.abs(Math.cos(p.paso)) * 2 : 0;
  g.save(); g.translate(p.x, p.y);
  sombra(g, 16);
  g.scale(p.lado, 1);
  const pierna = (x, z) => { palo(g, [[x, -20], [x + z * 7, -4 - Math.max(0, z) * 4]], 6.5, pantalon); palo(g, [[x + z * 7, -3 - Math.max(0, z) * 4], [x + z * 7 + 4, -2 - Math.max(0, z) * 4]], 5, pieles ? '#5b4530' : '#3b2c24'); };
  pierna(-4, -s); pierna(4, s);
  g.translate(0, rebote);
  palo(g, [[-8, -37], [-12 - s * 3, -24]], 5.5, ropa);                      // brazo de atrás
  if (!pieles) figura(g, 'M-15 -40 L-8 -40 L-8 -21 L-15 -22 Z', '#7c4f2c'); // maleta en la espalda
  figura(g, 'M-9 -40 C-11 -30 -10 -22 -9 -17 L9 -17 C10 -24 11 -32 8 -40 Z', ropa);
  if (armadura) { figura(g, 'M-9 -39 L8 -39 L9 -25 L0 -20 L-9 -25 Z', '#9aa3a3'); g.strokeStyle = '#5c6464'; g.beginPath(); g.moveTo(0, -38); g.lineTo(0, -21); g.stroke(); }
  if (pieles) {
    // Capa de piel con mechones, y la cabeza del oso como capucha
    figura(g, 'M-13 -44 L11 -44 L15 -22 L10 -26 L7 -18 L3 -25 L-1 -17 L-5 -25 L-9 -17 L-12 -25 L-17 -20 Z', '#6a4a2f');
    figura(g, 'M-13 -48 C-15 -66 13 -68 13 -50 L12 -42 L-11 -42 Z', '#59402a');
    ovalo(g, -8, -63, 4, 4, '#59402a', BORDE); ovalo(g, 7, -64, 4, 4, '#59402a', BORDE);
    figura(g, 'M-3 -52 C0 -55 11 -55 13 -50 L12 -42 L-1 -42 Z', '#1d1611', null);  // la cara queda en sombra
    ovalo(g, 4, -48, 1.5, 1.5, '#f0d9a0'); ovalo(g, 9.5, -48, 1.5, 1.5, '#f0d9a0');
    g.fillStyle = '#e9e2c8'; for (const x of [1, 5, 9]) { g.beginPath(); g.moveTo(x, -54); g.lineTo(x + 3, -54); g.lineTo(x + 1.5, -50.5); g.fill(); }
  } else {
    ovalo(g, 1, -50, 10, 10.5, piel, BORDE);
    if (cyborg) { figura(g, 'M1 -60 C10 -60 12 -54 11 -48 C10 -42 6 -40 2 -40 Z', '#a7b2b8', BORDE, 1.2); }
    figura(g, 'M-10 -48 C-13 -63 8 -67 12 -55 C5 -57 0 -56 -4 -54 C-5 -50 -7 -48 -10 -48 Z', '#33231a');
    ovalo(g, 4, -50, 1.5, 2, '#1a1410'); ovalo(g, 9, -50, cyborg ? 2.2 : 1.4, cyborg ? 2.2 : 2, cyborg ? '#ff3b30' : '#1a1410');
    g.strokeStyle = '#6b3a2a'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(4, -44.5); g.lineTo(8, -44.5); g.stroke();
  }
  g.restore();
}

function dibujarJugador(g, j) {
  if (j.enBano > 0) { // detrás del arbusto, con privacidad
    dibujarPersona(g, { ...j, andando: false, y: j.y - 4 }, { ropa: '#c8452f', pantalon: '#34495e', piel: '#d9a273' });
    g.save(); g.translate(j.x, j.y + 6);
    for (const [x, y, r] of [[-18, -10, 14], [0, -16, 17], [18, -10, 14], [0, -5, 14]]) ovalo(g, x, y, r, r * .9, '#3f6b38', '#1f3a20');
    g.restore(); return;
  }
  const cyborg = j.clase === 'cyborg';
  dibujarPersona(g, j, { ropa: cyborg ? '#5f6d78' : '#c8452f', pantalon: '#34495e', piel: '#d9a273', cyborg, armadura: j.armadura });
  // El brazo de adelante con lo que lleve en la mano, girado hacia el mouse
  g.save(); g.translate(j.x + j.lado * 5, j.y - 35);
  const giro = j.golpe > 0 && armaEnMano().tipo === 'cerca' ? Math.sin(j.golpe * 14) * 1.1 * j.lado : 0;
  g.rotate(j.mira - giro);
  const estira = j.golpe > 0 ? 6 : 0;
  palo(g, [[0, 0], [15 + estira, 0]], 5.5, cyborg ? '#a7b2b8' : '#b53b28');
  ovalo(g, 17 + estira, 0, 3.8, 3.8, '#d9a273', BORDE);
  g.translate(17 + estira, 0);
  if (j.lado < 0) g.scale(1, -1);
  const o = objetoEnMano();
  if (o) { g.scale(1.05, 1.05); dibujarObjeto(g, o.id, true); }
  g.restore();
  if (j.linterna) { // la linterna va en la otra mano
    g.save(); g.translate(j.x - j.lado * 4, j.y - 29); g.rotate(j.mira);
    palo(g, [[8, 0], [17, 0]], 4.5, '#3d4248'); palo(g, [[18, 0], [20, 0]], 7, '#ffe9a6'); g.restore();
  }
}

function dibujarSectario(g, c) {
  dibujarPersona(g, c, { ropa: '#7a5a3c', pantalon: '#4b3a2a', pieles: true });
  const ataca = c.preparando > 0 ? -12 : c.descanso > .8 ? 20 : 0;
  g.save(); g.translate(c.x + c.lado * 9, c.y - 30); g.scale(c.lado, 1); g.rotate(ataca ? -.05 : -1.1);
  g.translate(ataca, 0); dibujarObjeto(g, 'lanza', true); ovalo(g, 0, 0, 4, 4, '#6a4a2f', BORDE); g.restore();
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
    case 'armadura': figura(g, 'M-11 -10 L-4 -8 L4 -8 L11 -10 L10 4 L0 12 L-10 4 Z', '#9aa3a3'); break;
    case 'lanza': palo(g, enMano ? [[-22, 0], [42, 0]] : [[-16, 0], [8, 0]], 3, '#8a6238'); g.translate(enMano ? 42 : 8, 0); figura(g, 'M0 -5 L13 0 L0 5 Z', '#c4c9c6'); break;
    case 'hacha': palo(g, [[-6, 0], [18, 0]], 3.4, '#8a6238'); figura(g, 'M10 -1 L8 -13 C14 -14 20 -12 22 -9 L18 -1 Z', '#b9c0bf'); break;
    case 'mazo': palo(g, [[-6, 0], [16, 0]], 3.6, '#8a6238'); figura(g, 'M12 -10 L25 -10 L25 10 L12 10 Z', '#8b8f8d'); break;
    case 'shuriken': g.translate(enMano ? 5 : 0, 0); figura(g, 'M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3 Z', '#aeb6b8'); ovalo(g, 0, 0, 2, 2, '#1a1712'); break;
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
    else if (OBJETOS[id]?.tipo && OBJETOS[id].tipo !== 'comida') { g.translate(id === 'shuriken' ? 0 : -9, 3); g.scale(1.3, 1.3); }
    else g.scale(1.4, 1.4);
    dibujarObjeto(g, id);
  }).toDataURL();
}

// =====================  ANIMALES  ====================================
function dibujarCriatura(g, c) {
  if (c.tipo === 'sectario') return dibujarSectario(g, c);
  const s = c.andando ? Math.sin(c.paso) : 0;
  g.save(); g.translate(c.x, c.y);
  sombra(g, { conejo: 10, cerdo: 20, lobo: 22, oso: 32 }[c.tipo]);
  g.scale(c.lado, 1);
  if (c.preparando > 0) g.translate(-5, -3);
  const patas = (xs, alto, ancho, color) => xs.forEach((x, i) => palo(g, [[x, -alto], [x + (i % 2 ? s : -s) * alto * .35, -2]], ancho, color));
  if (c.tipo === 'conejo') {
    g.translate(0, -Math.abs(s) * 7);
    ovalo(g, -2, -8, 10, 8, '#a8927a', BORDE); ovalo(g, -12, -8, 4, 4, '#f2ece0', BORDE);
    figura(g, 'M5 -16 L1 -30 L8 -29 L10 -17 Z', '#a8927a'); ovalo(g, 9, -14, 6.5, 6, '#a8927a', BORDE);
    ovalo(g, 11, -15, 1.3, 1.6, '#1a1410'); patas([-5, 5], 5, 4, '#a8927a');
  } else if (c.tipo === 'cerdo') {
    patas([-12, -7, 9, 13], 10, 5, '#c98684');
    ovalo(g, 0, -17, 20, 12, '#e3a3a0', BORDE); ovalo(g, 18, -20, 10, 9, '#e3a3a0', BORDE);
    ovalo(g, 27, -18, 3.5, 5, '#c97e80', BORDE); figura(g, 'M12 -27 L10 -35 L19 -29 Z', '#c98684'); ovalo(g, 20, -23, 1.4, 1.7, '#1a1410');
    g.strokeStyle = BORDE; g.lineWidth = 2; g.beginPath(); g.arc(-23, -21, 3, 0, 5); g.stroke();
  } else if (c.tipo === 'lobo') {
    patas([-15, -10, 11, 15], 17, 4.5, '#4c5560');
    palo(g, [[-18, -24], [-30, -24], [-34, -14]], 6, '#5b6570');
    figura(g, 'M-20 -28 C-8 -34 8 -34 18 -32 L18 -17 C6 -14 -6 -20 -18 -16 Z', '#66717c');
    figura(g, 'M14 -34 L16 -47 L22 -38 L26 -46 L29 -36 L41 -30 L39 -25 L26 -23 L16 -22 Z', '#66717c');
    ovalo(g, 28, -33, 1.7, 1.7, '#ffd23e'); ovalo(g, 40, -29, 2, 1.8, '#1a1410');
  } else if (c.tipo === 'oso') {
    patas([-21, -13, 15, 22], 16, 9, '#40291a');
    figura(g, 'M-31 -30 C-26 -52 12 -56 24 -44 C32 -34 28 -14 20 -12 C4 -8 -18 -8 -27 -13 C-34 -17 -34 -24 -31 -30 Z', '#573822');
    ovalo(g, 23, -52, 5, 5, '#573822', BORDE); ovalo(g, 32, -41, 14, 12, '#573822', BORDE);
    ovalo(g, 43, -37, 6.5, 5, '#96714d', BORDE); ovalo(g, 47, -39, 2.4, 2, '#1a1410'); ovalo(g, 35, -44, 1.6, 1.8, '#1a1410');
  }
  g.restore();
}

// =====================  EL BOSQUE  ===================================
const imagenes = {};
function prepararBosque() {
  // Árboles: 3 formas distintas de cada tipo. La raíz queda en (70, 170).
  const copa = (g, bolas, oscuro, claro) => {
    for (const [x, y, r] of bolas) ovalo(g, x, y, r + 2, r + 1, '#152318');
    for (const [x, y, r] of bolas) ovalo(g, x, y, r, r - 1, oscuro);
    for (const [x, y, r] of bolas) ovalo(g, x - r * .22, y - r * .28, r * .62, r * .5, claro);
  };
  for (const tipo of ['pino', 'roble', 'manzano', 'naranjo', 'banano']) {
    imagenes[tipo] = [0, 1, 2].map(f => prepararDibujo(140, 180, g => {
      g.translate(70, 170); ovalo(g, 4, 0, 34, 11, 'rgba(8,14,10,.3)');
      if (tipo === 'pino') {
        const alto = 1 + f * .08;
        palo(g, [[0, -2], [0, -40]], 11, '#4a3526');
        g.scale(1, alto);
        for (let i = 0; i < 4; i++) {
          const y = -28 - i * 27, a = 44 - i * 9, pico = y - 46;
          figura(g, `M0 ${pico} L${a} ${y + 3} L${a * .62} ${y - 2} L${a * .34} ${y + 7} L0 ${y} L${-a * .34} ${y + 7} L${-a * .62} ${y - 2} L${-a} ${y + 3} Z`, ['#1d4032', '#214a38', '#27543f', '#2d5e46'][i], '#10241c');
          figura(g, `M0 ${pico + 4} L${-a * .8} ${y - 1} L${-a * .3} ${y - 6} Z`, 'rgba(130,175,130,.16)', null);
        }
      } else if (tipo === 'banano') {
        palo(g, [[0, -2], [-5, -50], [2, -92]], 11, '#9a8a52');
        g.strokeStyle = '#6b5f36'; g.lineWidth = 2; for (let y = -15; y > -85; y -= 14) { g.beginPath(); g.moveTo(-8, y); g.lineTo(4, y + 3); g.stroke(); }
        for (const [a, l] of [[-2.9, 54], [-2.3, 58], [-1.7, 50], [-1.1, 56], [-.4, 56], [.25, 46], [2.85, 46]]) {
          g.save(); g.translate(2, -94); g.rotate(a + f * .08);
          figura(g, `M0 0 C${l * .3} -14 ${l * .8} -12 ${l} 6 C${l * .7} 10 ${l * .3} 10 0 0 Z`, '#3d8042', '#17331c'); g.strokeStyle = '#7cb45c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(2, 0); g.quadraticCurveTo(l * .5, -3, l - 4, 5); g.stroke(); g.restore();
        }
      } else {
        palo(g, [[0, -2], [f - 1, -58]], 13, '#5a4130'); palo(g, [[0, -45], [18, -66]], 6, '#5a4130', null);
        const v = f * 5, tonos = { roble: ['#2f5a34', '#457544'], manzano: ['#386b35', '#548848'], naranjo: ['#2b6440', '#438257'] }[tipo];
        copa(g, [[-26, -78, 24], [26, -80 + v, 24], [0, -72, 25], [-14 + v, -104, 25], [16, -106, 22]], ...tonos);
      }
    }));
  }
  // El pasto: un cuadro que se repite por todo el piso
  imagenes.pasto = prepararDibujo(256, 256, g => {
    g.fillStyle = '#3c5b38'; g.fillRect(0, 0, 256, 256);
    // Lo que toca un borde se repite en el borde contrario, para que no se vea la unión
    const repetir = (x, y, f) => { for (const a of [0, -256, 256]) for (const b of [0, -256, 256]) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };
    for (let i = 0; i < 26; i++) { const r = azar(16, 42), c = elegir(['rgba(70,104,60,.28)', 'rgba(40,66,44,.3)', 'rgba(92,98,56,.16)']); repetir(azar(0, 256), azar(0, 256), () => ovalo(g, 0, 0, r, r * .6, c)); }
    for (let i = 0; i < 130; i++) {
      const c = elegir(['#557a46', '#2f4d30', '#6a8a4c']), h = azar(4, 8);
      repetir(azar(0, 256), azar(0, 256), () => { g.strokeStyle = c; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-3, 0); g.lineTo(-4, -h * .7); g.moveTo(0, 0); g.lineTo(0, -h); g.moveTo(3, 0); g.lineTo(5, -h * .7); g.stroke(); });
    }
  });
}

function dibujarSuelo(g, vista, t) {
  imagenes.patron ??= g.createPattern(imagenes.pasto, 'repeat');
  imagenes.patron.setTransform(new DOMMatrix([.5, 0, 0, .5, 0, 0])); // la imagen está al doble de tamaño
  g.fillStyle = imagenes.patron; g.fillRect(vista.x, vista.y, vista.ancho, vista.alto);
  const seVe = (o, r) => o.x + r > vista.x && o.x - r < vista.x + vista.ancho && o.y + r > vista.y && o.y - r < vista.y + vista.alto;

  for (const v of mundo.valles) if (seVe(v, v.r * 1.2)) {
    const luz = g.createRadialGradient(v.x, v.y, 30, v.x, v.y, v.r * 1.15);
    luz.addColorStop(0, 'rgba(158,186,92,.55)'); luz.addColorStop(1, 'rgba(158,186,92,0)');
    g.fillStyle = luz; g.fillRect(v.x - v.r * 1.2, v.y - v.r * 1.2, v.r * 2.4, v.r * 2.4);
  }
  const c = mundo.campamento;
  if (seVe(c, c.r * 1.2)) {
    const tierra = g.createRadialGradient(c.x, c.y, 80, c.x, c.y, c.r);
    tierra.addColorStop(0, 'rgba(112,86,58,.95)'); tierra.addColorStop(.7, 'rgba(100,80,55,.75)'); tierra.addColorStop(1, 'rgba(100,80,55,0)');
    g.fillStyle = tierra; g.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
  }
  for (const l of mundo.lagos) if (seVe(l, 240)) {
    ovalo(g, l.x, l.y, l.rx + 16, l.ry + 12, '#8c7b55'); ovalo(g, l.x, l.y, l.rx, l.ry, '#2f6d80');
    ovalo(g, l.x + 8, l.y + 8, l.rx * .78, l.ry * .72, '#245a70');
    g.strokeStyle = 'rgba(200,235,235,.4)'; g.lineWidth = 2;
    for (let i = 0; i < 7; i++) { const x = l.x + Math.sin(i * 2.4) * l.rx * .6 + Math.sin(t + i) * 6, y = l.y + Math.cos(i * 3.1) * l.ry * .6; g.beginPath(); g.moveTo(x - 13, y); g.quadraticCurveTo(x, y - 4, x + 13, y); g.stroke(); }
  }
  // Huella del accidente
  const a = mundo.avion;
  if (seVe(a, 420)) {
    g.fillStyle = 'rgba(58,44,30,.6)'; g.beginPath(); g.moveTo(a.x - 380, a.y - 92); g.quadraticCurveTo(a.x - 180, a.y - 62, a.x - 60, a.y - 30); g.lineTo(a.x + 110, a.y + 26); g.lineTo(a.x - 60, a.y + 34); g.quadraticCurveTo(a.x - 220, a.y - 15, a.x - 380, a.y - 72); g.fill();
  }
  for (const p of mundo.plantas) if (seVe(p, 40)) dibujarPlanta(g, p);
  for (const o of mundo.suelo) if (seVe(o, 40)) {
    ovalo(g, o.x, o.y + 6, 13, 5, 'rgba(8,14,10,.3)');
    g.save(); g.translate(o.x, o.y); g.rotate(o.giro); dibujarObjeto(g, o.id); g.restore();
  }
}

function dibujarPlanta(g, p) {
  g.save(); g.translate(p.x, p.y);
  if (p.tipo === 'zanahoria') {
    if (p.llena) { ovalo(g, 0, 2, 5, 3.5, '#e8792b', BORDE); for (const a of [-7, 0, 7]) palo(g, [[0, 0], [a * .5, -8], [a, -15]], 2.6, '#6fb04c', '#20401f'); }
    else ovalo(g, 0, 2, 7, 3, '#4d3c28');
  } else if (p.tipo === 'fresa') {
    for (const [x, y] of [[-8, 0], [8, 0], [0, -6], [0, 4]]) ovalo(g, x, y, 8, 5.5, '#4c8a3d', '#23451f');
    if (p.llena) for (const [x, y] of [[-7, 2], [6, 4], [1, -5]]) figura(g, `M${x - 4} ${y - 3} L${x + 4} ${y - 3} L${x} ${y + 5} Z`, '#d8303a', '#5c1016', 1);
  } else {
    ovalo(g, 0, 2, 22, 7, 'rgba(8,14,10,.3)');
    for (const [x, y, r] of [[-11, -8, 11], [11, -8, 11], [0, -15, 13]]) ovalo(g, x, y, r, r * .9, '#35663a', '#17301c');
    if (p.llena) for (const [x, y] of [[-12, -9], [-4, -17], [6, -8], [13, -12], [2, -22]]) ovalo(g, x, y, 3.3, 3.3, '#6b46b8', '#24143f');
  }
  g.restore();
}

function dibujarArbol(g, a, t) {
  g.save(); g.translate(a.x + (a.temblor > 0 ? Math.sin(t * 70) * 3 : 0), a.y);
  // Si el jugador queda detrás, el árbol se vuelve transparente
  if (!jugador.dentro && Math.abs(a.x - jugador.x) < 46 && jugador.y < a.y && jugador.y > a.y - 130) g.globalAlpha = .5;
  g.drawImage(imagenes[a.tipo][a.forma], -70, -170, 140, 180);
  const sitios = a.tipo === 'banano' ? [[-8, -80], [6, -78], [-1, -70]] : [[-22, -70], [20, -72], [2, -100]];
  for (let i = 0; i < a.frutas; i++) { g.save(); g.translate(...sitios[i]); g.scale(.8, .8); dibujarObjeto(g, a.fruta); g.restore(); }
  g.restore();
}

function dibujarFogata(g, f, t) {
  g.save(); g.translate(f.x, f.y);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; ovalo(g, Math.cos(a) * 19, Math.sin(a) * 9, 5.5, 4.5, '#7d7a72', BORDE); }
  palo(g, [[-12, 3], [11, -5]], 5, f.fuego > 0 ? '#5a3a22' : '#2c2824'); palo(g, [[-11, -5], [12, 3]], 5, f.fuego > 0 ? '#6b4527' : '#35302b');
  if (f.fuego > 0) {
    const h = .55 + Math.min(1, f.fuego / 25) * .6;
    const llama = (ancho, alto, color, fase) => { const m = Math.sin(t * 9 + fase) * 4; figura(g, `M${-ancho} -2 C${-ancho * 1.2} ${-alto * .5} ${-3 + m} ${-alto * .6} ${m} ${-alto} C${4 + m} ${-alto * .6} ${ancho * 1.2} ${-alto * .5} ${ancho} -2 Z`, color, null); };
    llama(13 * h, 46 * h, '#e8561f', 0); llama(9 * h, 33 * h, '#ff9d2e', 1.6); llama(5 * h, 19 * h, '#ffe58a', 3);
  }
  g.restore();
}

function dibujarCasa(g, c) {
  g.save(); g.translate(c.x, c.y);
  const n = c.nivel, w = 46 + n * 20, h = 34 + n * 16; // mitad del ancho, y alto de la pared
  ovalo(g, 0, 4, w + 20, 18, 'rgba(8,14,10,.32)');
  if (n === 0) { // la chocita: ramas recostadas y hojas
    figura(g, 'M-50 6 L0 -78 L50 6 Z', '#5d4427');
    for (let i = -5; i <= 5; i++) palo(g, [[i * 9, 6], [i * 1.6, -78 - Math.abs(i % 2) * 5]], 6, i % 2 ? '#8a6238' : '#775330');
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) ovalo(g, s * (12 + i * 10), -56 + i * 17, 13, 7, i % 2 ? '#4d7a3e' : '#3f6b38', '#1f3a20', s * .9);
    figura(g, 'M-15 6 L0 -36 L15 6 Z', '#1b130d');
  } else {
    for (let y = 0; y < h; y += 10) palo(g, [[-w, -y], [w, -y]], 9, (y / 10) % 2 ? '#8a6238' : '#7b5631');
    const pisos = n === 2 ? [0, 1] : [0];
    if (n === 2) { // la mansión tiene segundo piso
      for (let y = h + 6; y < h + 44; y += 10) palo(g, [[-w * .72, -y], [w * .72, -y]], 9, (y - h - 6) / 10 % 2 ? '#8a6238' : '#7b5631');
      figura(g, `M${-w - 10} ${-h} L${-w * .72} ${-h - 14} L${w * .72} ${-h - 14} L${w + 10} ${-h} Z`, '#4a5d34');
    }
    const base = n === 2 ? h + 44 : h, tw = n === 2 ? w * .72 : w;
    figura(g, `M${-tw - 14} ${-base + 2} L0 ${-base - 46} L${tw + 14} ${-base + 2} Z`, '#54693a');
    g.strokeStyle = '#33431f'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { const k = i / 4; g.beginPath(); g.moveTo((-tw - 14) * k, -base - 46 + 48 * k); g.lineTo((tw + 14) * k, -base - 46 + 48 * k); g.stroke(); }
    figura(g, `M-12 6 L-12 ${-h * .72} L12 ${-h * .72} L12 6 Z`, '#3a2615'); ovalo(g, 7, -h * .3, 2, 2, '#e8c35a');
    for (const p of pisos) for (const s of [-1, 1]) figura(g, new Path2D(`M${s * w * .5 - 8} ${-h * .35 - p * (h * .3 + 24)} h16 v-14 h-16 Z`), '#ffd27a');
  }
  g.restore();
}

function dibujarAvion(g, a, t) {
  g.save(); g.translate(a.x, a.y);
  ovalo(g, 5, 16, 125, 24, 'rgba(8,14,10,.34)'); g.rotate(.1);
  figura(g, 'M-20 -18 L22 -78 L48 -74 L30 -14 Z', '#b9beb8');                        // ala de atrás
  figura(g, 'M-104 -28 L-128 -76 L-102 -72 L-74 -30 Z', '#b5412d');                 // cola
  figura(g, 'M-108 -20 C-90 -44 40 -52 78 -40 C104 -32 112 -14 98 -2 C70 14 -60 12 -100 0 Z', '#dfe0d8');
  figura(g, 'M-104 -10 C-60 -4 60 -2 104 -12 C102 -4 90 4 70 7 C10 13 -70 9 -100 0 Z', '#b5412d', null);
  figura(g, 'M72 -39 C92 -34 100 -24 100 -18 L76 -18 Z', '#33505c');
  for (let i = 0; i < 5; i++) ovalo(g, -58 + i * 24, -24, 6, 7, i === 2 ? '#14191c' : '#33505c', BORDE);
  g.strokeStyle = '#2a2622'; g.lineWidth = 3; g.beginPath(); g.moveTo(6, -46); g.lineTo(-2, -30); g.lineTo(8, -20); g.lineTo(0, 6); g.stroke(); // grieta
  figura(g, 'M-14 2 L34 40 L62 34 L30 -2 Z', '#c9cdc6');                             // ala rota
  g.restore();
  for (let i = 0; i < 5; i++) { const k = (t * .16 + i / 5) % 1; ovalo(g, a.x + 84 + Math.sin(k * 5 + i) * 10 + k * 22, a.y - 42 - k * 130, 9 + k * 24, 8 + k * 20, `rgba(60,62,60,${.38 * (1 - k)})`); }
}

function dibujarCarpa(g, c) {
  g.save(); g.translate(c.x, c.y); ovalo(g, 0, 4, 62, 18, 'rgba(8,14,10,.34)');
  for (const s of [-1, 1]) palo(g, [[s * 12, -96], [-s * 8, -78]], 4, '#6b4a2c');
  figura(g, 'M-56 6 L0 -84 L56 6 C30 14 -30 14 -56 6 Z', '#7a5a3c');
  figura(g, 'M-34 -28 C-20 -36 -10 -20 -22 -10 C-34 -4 -44 -14 -34 -28 Z', '#59402a', null); figura(g, 'M20 -40 C32 -34 38 -18 26 -14 C16 -14 12 -34 20 -40 Z', '#94714d', null);
  figura(g, 'M-14 9 L0 -44 L16 9 Z', '#17100b'); g.restore();
}

function dibujarAltar(g, a, t) { // la estatua que adoran
  g.save(); g.translate(a.x, a.y); ovalo(g, 0, 4, 50, 16, 'rgba(8,14,10,.34)');
  figura(g, 'M-42 6 L-36 -14 L36 -14 L42 6 Z', '#6f6d66'); figura(g, 'M-28 -14 L-24 -30 L24 -30 L28 -14 Z', '#85827a');
  g.save(); g.translate(0, -28); g.scale(.85, .85); chamucoParado(g, null, 0, false); g.restore();
  for (const s of [-1, 1]) { const y = -14; palo(g, [[s * 34, y], [s * 34, y - 9]], 5, '#efe6d0'); ovalo(g, s * 34, y - 15 + Math.sin(t * 8 + s), 3, 5, '#ffb13d'); }
  g.restore();
}

function dibujarCofre(g, c) {
  g.save(); g.translate(c.x, c.y); ovalo(g, 0, 3, 24, 8, 'rgba(8,14,10,.34)');
  figura(g, 'M-20 4 L-20 -14 L20 -14 L20 4 Z', '#7a4c28');
  if (c.abierto) { figura(g, 'M-20 -14 L-17 -32 L17 -32 L20 -14 Z', '#5b3819'); figura(g, 'M-17 -14 L17 -14 L14 -8 L-14 -8 Z', '#17100b', null); }
  else { figura(g, 'M-20 -14 C-20 -28 20 -28 20 -14 Z', '#8f5b31'); figura(g, 'M-4 -17 h8 v9 h-8 Z', '#e8c35a'); }
  g.restore();
}

// =====================  PANTALLA DE INICIO  ==========================
function dibujarInicio(g, ancho, alto, t) {
  const cielo = g.createLinearGradient(0, 0, 0, alto);
  cielo.addColorStop(0, '#0d1a1c'); cielo.addColorStop(.6, '#2c4a45'); cielo.addColorStop(1, '#16231f');
  g.fillStyle = cielo; g.fillRect(0, 0, ancho, alto);
  const lx = ancho * .72, ly = alto * .34, r = alto * .23;
  const halo = g.createRadialGradient(lx, ly, r * .8, lx, ly, r * 2.6);
  halo.addColorStop(0, 'rgba(226,232,200,.42)'); halo.addColorStop(1, 'rgba(226,232,200,0)');
  g.fillStyle = halo; g.fillRect(0, 0, ancho, alto);
  ovalo(g, lx, ly, r, r, '#e4e6cc'); ovalo(g, lx - r * .3, ly - r * .25, r * .2, r * .16, '#cfd2b6'); ovalo(g, lx + r * .35, ly + r * .2, r * .27, r * .2, '#cfd2b6'); ovalo(g, lx + r * .1, ly - r * .55, r * .1, r * .08, '#cfd2b6');
  // Tres filas de pinos: las de atrás más claras, como con neblina
  const fila = (base, tam, paso, color, semilla) => {
    g.fillStyle = color;
    for (let i = -1; i * paso < ancho + paso; i++) {
      const x = i * paso + Math.sin(i * 7.3 + semilla) * paso * .3, h = tam * (.75 + Math.abs(Math.sin(i * 3.7 + semilla)) * .5);
      g.beginPath(); for (let k = 0; k < 4; k++) { const y = base - h * k * .22, a = h * (.24 - k * .045); g.moveTo(x, y - h * .36); g.lineTo(x + a, y); g.lineTo(x - a, y); } g.fill();
      g.fillRect(x - h * .02, base - 2, h * .04, alto - base);
    }
    g.fillRect(0, base - 1, ancho, alto);
  };
  const neblina = (y, a) => { const n = g.createLinearGradient(0, y - 70, 0, y + 50); n.addColorStop(0, 'rgba(180,205,190,0)'); n.addColorStop(.6, `rgba(180,205,190,${a})`); n.addColorStop(1, 'rgba(180,205,190,0)'); g.fillStyle = n; g.fillRect(0, y - 70, ancho, 120); };
  fila(alto * .74, alto * .34, alto * .1, '#25423d', 1); neblina(alto * .74, .24 + Math.sin(t * .4) * .05);
  fila(alto * .84, alto * .46, alto * .17, '#152b28', 4); neblina(alto * .84, .16);
  g.fillStyle = '#0b1614'; g.beginPath(); g.moveTo(0, alto * .93); g.quadraticCurveTo(ancho * .4, alto * .87, lx, alto * .885); g.quadraticCurveTo(ancho * .9, alto * .88, ancho, alto * .92); g.lineTo(ancho, alto); g.lineTo(0, alto); g.fill();
  // El chamuco, parado frente a la luna
  g.save(); g.translate(lx, alto * .895); const e = alto / 178; g.scale(-e, e); chamucoParado(g, null, t, false); g.restore();
  // Árboles oscuros que enmarcan
  g.fillStyle = '#060d0c';
  for (const [x, a] of [[-10, 50], [ancho - 28, 54]]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + a, 0); g.quadraticCurveTo(x + a * .75, alto * .6, x + a * 1.3, alto); g.lineTo(x - a * .3, alto); g.quadraticCurveTo(x + a * .2, alto * .5, x, 0); g.fill(); }
}
