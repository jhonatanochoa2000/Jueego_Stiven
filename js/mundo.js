// =====================================================================
// mundo.js  ·  EL BOSQUE (solo los datos, sin dibujos)
//
// Aquí se decide DÓNDE está cada cosa. El mapa es un plano visto desde
// arriba: x es izquierda-derecha y y es norte-sur, en pasos (32 = 1 metro).
// escena.js lee estos datos y los muestra en 3D.
// =====================================================================

// ---- Pequeñas ayudas matemáticas que usan todos los archivos ----
const azar = (min, max) => min + Math.random() * (max - min);
const elegir = lista => lista[Math.floor(Math.random() * lista.length)];
const limitar = (n, min, max) => Math.max(min, Math.min(max, n));
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const suavizar = (a, b, n) => { const k = limitar((n - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// Diferencia entre dos ángulos, siempre entre -PI y PI
const difAngulo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const PASOS = 32;                 // pasos que hay en un metro
let mundo;                        // el bosque de la partida actual

function crearMundo() {
  const T = CONFIG.tamanoMundo, centro = T / 2;
  mundo = {
    avion: { x: centro, y: centro - 130 },
    lagos: [], valles: [], arboles: [], tocones: [], plantas: [], suelo: [], lanzas: [], notas: 0, anselmo: null, base: null, rocas: [], matas: [],
    sitios: [],        // refugio, mina y estructuras con cofres
    cofres: [], paredes: [], columnas: [], vetas: [], fogatas: [], carpas: [],
    casa: null, defensas: [], criaturas: [], disparos: [], particulas: [],
    cambio: true,      // true = escena.js debe volver a acomodar los árboles y objetos
  };
  // "ocupado" es la lista de zonas que ya tienen algo, para no encimar cosas
  const ocupado = [{ x: centro, y: centro, r: 330 }];
  const sitio = (r, cerca, lejos) => {
    let p;
    for (let i = 0; i < 400; i++) {
      const ang = azar(0, 6.283), d = azar(cerca, lejos);
      p = { x: centro + Math.cos(ang) * d, y: centro + Math.sin(ang) * d, r };
      const adentro = p.x > r + 200 && p.y > r + 200 && p.x < T - r - 200 && p.y < T - r - 200;
      if (adentro && ocupado.every(o => distancia(o, p) > o.r + r + 90)) break;
    }
    ocupado.push(p); return p;
  };

  // El Pantano de Vargas siempre queda a la vista del avión, sin nada que lo tape
  const lado = -Math.PI / 2 + .52, hacia = d => ({ x: centro + Math.cos(lado) * d, y: centro + Math.sin(lado) * d });
  const pantano = { ...hacia(1190), r: 460 };
  ocupado.push(pantano, { ...hacia(560), r: 170 });

  // Lagos: el primero siempre queda cerca del avión
  for (let i = 0; i < 9; i++) {
    const rx = azar(190, 330), p = sitio(rx, i ? 900 : 620, i ? 4200 : 800);
    mundo.lagos.push({ x: p.x, y: p.y, rx, ry: rx * azar(.62, .85) });
  }
  ponerRefugio(sitio(430, 2100, 2700));
  ponerMina(sitio(330, 1000, 1500));
  ponerPantano(pantano);
  let primera = true;
  for (const tipo in ESTRUCTURAS) for (let i = 0; i < ESTRUCTURAS[tipo].cantidad; i++) {
    // La primera cabaña está cerca y siempre trae un hacha
    ponerEstructura(tipo, sitio(ESTRUCTURAS[tipo].radio, primera ? 700 : ESTRUCTURAS[tipo].lejos || 1100, primera ? 1000 : 4100), primera ? PREMIOS.primero : PREMIOS.cofre);
    primera = false;
  }
  for (let i = 0; i < 6; i++) mundo.valles.push(sitio(azar(260, 380), i ? 1000 : 600, i ? 4000 : 1000));

  for (let i = 0; i < 520; i++) mundo.matas.push({ ...puntoAlAzar(), giro: azar(0, 6.28), tam: azar(.6, 1.3) }); // helechos

  esconderLanzas(); crearAnselmo();
  crearAlturas();
  sembrarArboles();
  ponerPlantas('baya', 170);
  ponerPlantas('zanahoria', 150);
  for (const v of mundo.valles) ponerPlantas('fresa', 14, v);
  for (let i = 0; i < 420; i++) { const p = puntoAlAzar(); mundo.rocas.push({ ...p, tam: azar(.15, .7), giro: azar(0, 6) }); }
  ponerRamas(700);
  // Unas ramas cerca del avión para que el comienzo no sea frustrante
  for (let i = 0; i < 12; i++) { const ang = azar(0, 6.28), d = azar(150, 330); soltar('rama', centro + Math.cos(ang) * d, centro + 40 + Math.sin(ang) * d); }
  for (const tipo in CRIATURAS) reponerCriaturas(tipo);
  const c = mundo.pantano.cofre; // los 2 guardianes del cofre del pantano
  for (const s of [-1, 1]) mundo.criaturas.push(crearCriatura('sectario', c.x + s * 70, c.y + 45));
  const lugares = mundo.sitios.filter(s => ESTRUCTURAS[s.tipo]).slice(1); // slice(1) se salta la primera
  for (const s of lugares) for (let i = 0; i < GUARDIAS_POR_ESTRUCTURA; i++) mundo.criaturas.push(crearCriatura('sectario', s.x - 60 + i * 120, s.y + s.r));
  for (let i = 0; i < PATRULLAS.cantidad; i++) {
    const p = { ...elegir(lugares) }, ruta = { meta: elegir(lugares) }; // el grupo comparte la misma ruta
    PATRULLAS.grupo.forEach((tipo, k) => mundo.criaturas.push({ ...crearCriatura(tipo, p.x + k * 50, p.y + p.r + 120), ruta, puesto: k * 55 }));
  }
}

// ---- El refugio enemigo, la mina y las estructuras ----
function ponerRefugio(p) {
  mundo.campamento = { ...p, tipo: 'refugio', descubierto: false };
  mundo.sitios.push(mundo.campamento);
  mundo.altar = { x: p.x, y: p.y - 40 };
  mundo.columnas.push({ ...mundo.altar, r: 40 });
  const cofre = (dx, dy) => mundo.cofres.push({ x: p.x + dx, y: p.y + dy, abierto: false, premios: PREMIOS.refugio });
  for (const [dx, dy] of [[-250, -110], [250, -100], [-150, -290], [160, -290]]) {
    mundo.carpas.push({ x: p.x + dx, y: p.y + dy, pieles: true, giro: Math.atan2(-dx, -dy) });
    mundo.columnas.push({ x: p.x + dx, y: p.y + dy, r: 62 });
  }
  cofre(-170, 20); cofre(170, 30); cofre(0, -200);
  mundo.cofres[mundo.cofres.length - 1].diamantes = CONFIG.diamantesRefugio;
}

// Pantano de Vargas (Paipa, Boyacá): en el juego, el Monumento a los Lanceros
// quedó hundido y destruido, y al lado hay un cofre con dos guardianes.
const ESCALA_MONUMENTO = 1.6;
function ponerPantano(p) {
  const s = mundo.pantano = { ...p, tipo: 'pantano', descubierto: false, charcos: [] };
  mundo.sitios.push(s);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 110 + i * 34; s.charcos.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: azar(85, 150) }); }
  const e = ESCALA_MONUMENTO;
  for (const [dx, dy, r] of [[-190, -40, 40], [-130, -70, 42], [-70, -100, 40], [10, -125, 30], [130, -80, 40], [-30, 30, 34], [190, 60, 30]]) mundo.columnas.push({ x: p.x + dx * e, y: p.y + dy * e, r: r * e });
  s.cofre = { x: p.x + 90, y: p.y + 190, abierto: false, premios: PREMIOS.pantano };
  mundo.cofres.push(s.cofre);
}

function ponerMina(p) {
  mundo.mina = { ...p, tipo: 'mina', descubierto: false };
  mundo.sitios.push(mundo.mina);
  mundo.penascos = [];
  // Un círculo de peñascos con la entrada hacia el sur, y las vetas por dentro
  for (let i = 0; i < 17; i++) {
    const ang = Math.PI / 2 + .5 + i / 16 * (6.283 - 1);
    const o = { x: p.x + Math.cos(ang) * 250, y: p.y + Math.sin(ang) * 250, r: 56, tam: azar(2.3, 3.3), giro: azar(0, 6) };
    mundo.penascos.push(o); mundo.columnas.push(o);
    if (i % 2 === 1) {
      const v = { x: p.x + Math.cos(ang) * 178, y: p.y + Math.sin(ang) * 178, r: 20, carbon: 5, giro: azar(0, 6) };
      mundo.vetas.push(v); mundo.columnas.push(v);
    }
  }
}

function ponerEstructura(tipo, p, premios) {
  const s = { ...p, tipo, descubierto: false };
  mundo.sitios.push(s);
  const cofre = (dx, dy) => mundo.cofres.push({ x: p.x + dx, y: p.y + dy, abierto: false, premios });
  const pared = (dx, dy, ancho, fondo) => mundo.paredes.push({ x: p.x + dx, y: p.y + dy, ancho, fondo }); // ancho y fondo son la mitad
  if (tipo === 'cabana') { // 4 paredes, con el hueco de la puerta al sur
    pared(0, -92, 118, 5); pared(-113, 0, 5, 92); pared(113, 0, 5, 92); pared(-73, 92, 45, 5); pared(73, 92, 45, 5);
    cofre(-60, -58);
  } else if (tipo === 'hospital') {
    pared(0, -125, 190, 6); pared(-185, 0, 6, 125); pared(185, 0, 6, 125); pared(-110, 125, 80, 6); pared(110, 125, 80, 6); pared(55, -65, 6, 60);
    // Los vendajes y los kits están a la vista, en los estantes del fondo
    for (let i = 0; i < ESTANTES_HOSPITAL.vendaje; i++) soltar('vendaje', p.x - 150 + i * 32, p.y - 104, undefined, ALTO_ESTANTE);
    for (let i = 0; i < ESTANTES_HOSPITAL.botiquin; i++) soltar('botiquin', p.x + 90 + i * 34, p.y - 104, undefined, ALTO_ESTANTE);
    for (const [dx, dy] of [[-140, 10], [-140, 75], [130, 40]]) mundo.columnas.push({ x: p.x + dx, y: p.y + dy, r: 20 }); // camillas
  } else if (tipo === 'torre') {
    for (const a of [-1, 1]) for (const b of [-1, 1]) mundo.columnas.push({ x: p.x + a * 58, y: p.y + b * 58, r: 9 });
    cofre(0, 0);
  } else if (tipo === 'ruina') {
    s.pilares = [];
    for (let i = 0; i < 8; i++) {
      const o = { x: p.x + Math.cos(i * .785) * 130, y: p.y + Math.sin(i * .785) * 130, r: 17, alto: azar(.9, 3.6) };
      s.pilares.push(o); mundo.columnas.push(o);
    }
    cofre(0, 0);
  } else {
    for (const [dx, dy] of [[-85, -40], [85, -50]]) {
      mundo.carpas.push({ x: p.x + dx, y: p.y + dy, pieles: false, giro: Math.atan2(-dx, 60) });
      mundo.columnas.push({ x: p.x + dx, y: p.y + dy, r: 52 });
    }
    cofre(0, -70);
  }
}

// ---- Las lomas del terreno ----
// Guardamos la altura (en metros) en una cuadrícula: un punto cada 64 pasos.
const CELDA = 64, MARGEN = 1600;
let ladoAlturas, alturas;
function crearAlturas() {
  const T = CONFIG.tamanoMundo;
  ladoAlturas = Math.floor((T + MARGEN * 2) / CELDA) + 1;
  alturas = new Float32Array(ladoAlturas * ladoAlturas);
  const fase = azar(0, 100);
  // Sumar ondas de distinto tamaño da lomas que parecen naturales
  const lomas = (x, y) => Math.sin(x / 610 + fase) * Math.cos(y / 720 + fase * 2) * 1.9
    + Math.sin(x / 270 + y / 330 + fase) * .7 + Math.sin(x / 120 - y / 150) * .14;
  const planos = [{ x: T / 2, y: T / 2, r: 330 }, ...mundo.sitios].map(p => ({ ...p, h: lomas(p.x, p.y) }));
  for (const l of mundo.lagos) l.nivel = lomas(l.x, l.y) - .25; // altura del agua
  for (let j = 0; j < ladoAlturas; j++) for (let i = 0; i < ladoAlturas; i++) {
    const x = i * CELDA - MARGEN, y = j * CELDA - MARGEN;
    let h = lomas(x, y);
    for (const p of planos) h += (p.h - h) * (1 - suavizar(p.r, p.r + 260, Math.hypot(x - p.x, y - p.y)));
    for (const l of mundo.lagos) {
      const d = Math.hypot((x - l.x) / l.rx, (y - l.y) / l.ry);
      if (d < 1.9) { h += (l.nivel + .22 - h) * (1 - suavizar(1.1, 1.9, d)); h -= 1.5 * (1 - suavizar(.55, 1.05, d)); }
    }
    // Las montañas que rodean el mapa
    h += suavizar(T / 2 - 40, T / 2 + 1300, Math.max(Math.abs(x - T / 2), Math.abs(y - T / 2))) * (15 + Math.sin(x / 310) * 4 + Math.cos(y / 270) * 4);
    alturas[j * ladoAlturas + i] = h;
  }
}
// Altura del piso en cualquier punto: mezcla las esquinas del triángulo donde cae
function alturaEn(x, y) {
  const fx = limitar((x + MARGEN) / CELDA, 0, ladoAlturas - 1.001), fy = limitar((y + MARGEN) / CELDA, 0, ladoAlturas - 1.001);
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * ladoAlturas + i;
  const a = alturas[k], b = alturas[k + 1], c = alturas[k + ladoAlturas], d = alturas[k + ladoAlturas + 1];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

// ---- Árboles ----
// Son muchos, así que los repartimos en cuadros de 200 pasos: para saber cuáles
// están cerca solo miramos 9 cuadros en vez de los 1500 árboles.
const CUADRO = 200;
let cuadros;
const claveCuadro = (x, y) => Math.floor(x / CUADRO) * 1000 + Math.floor(y / CUADRO);
function arbolesCerca(p) {
  const lista = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const c = cuadros.get(claveCuadro(p.x + a * CUADRO, p.y + b * CUADRO));
    if (c) lista.push(...c);
  }
  return lista;
}
function agregarArbol(x, y, tipo, borde) {
  const fruta = { manzano: 'manzana', naranjo: 'naranja', banano: 'banano' }[tipo] || null;
  const a = { x, y, tipo, fruta, frutas: fruta ? 3 : 0, golpes: 0, r: 13, temblor: 0, borde, giro: azar(0, 6.28), tam: azar(.82, 1.25), tono: azar(.78, 1.12) };
  mundo.arboles.push(a);
  const k = claveCuadro(x, y);
  if (!cuadros.has(k)) cuadros.set(k, []);
  cuadros.get(k).push(a);
}
function sembrarArboles() {
  cuadros = new Map();
  const T = CONFIG.tamanoMundo;
  const tipos = ['pino', 'pino', 'pino', 'pino', 'roble', 'roble', 'roble', 'manzano', 'naranjo', 'banano'];
  for (let i = 0; i < 12000 && mundo.arboles.length < CONFIG.arboles; i++) {
    const p = { x: azar(60, T - 60), y: azar(60, T - 60) };
    if (!lugarLibre(p, 60) || distancia(p, { x: T / 2, y: T / 2 }) < 330 || mundo.valles.some(v => distancia(p, v) < v.r)) continue;
    if (arbolesCerca(p).some(b => distancia(p, b) < 105) || tapaElMonumento(p)) continue;
    agregarArbol(p.x, p.y, elegir(tipos), false);
  }
  // Un muro de pinos en las montañas de afuera
  for (let i = 0; i < 520; i++) {
    const lado = i % 4, a = azar(-700, T + 700), b = azar(30, 750);
    agregarArbol(lado < 2 ? a : lado === 2 ? -b : T + b, lado < 2 ? (lado ? -b : T + b) : a, 'pino', true);
  }
}
// ¿Está en medio de la línea que va del avión al monumento?
function tapaElMonumento(p) {
  const a = { x: CONFIG.tamanoMundo / 2, y: CONFIG.tamanoMundo / 2 }, m = mundo.pantano, k = limitar(((p.x - a.x) * (m.x - a.x) + (p.y - a.y) * (m.y - a.y)) / distancia(a, m) ** 2, 0, 1);
  return distancia(p, { x: a.x + (m.x - a.x) * k, y: a.y + (m.y - a.y) * k }) < 210;
}

// ---- Las lanzas perdidas: una por cada tipo de sitio, en el más cercano ----
function esconderLanzas() {
  const centro = { x: CONFIG.tamanoMundo / 2, y: CONFIG.tamanoMundo / 2 };
  const corre = { cabana: [40, 30], torre: [95, 60], ruina: [60, 60], campamento: [0, 100], mina: [0, 0], hospital: [-60, 40], refugio: [80, 70] };
  for (const tipo of LANZAS.sitios) {
    const s = mundo.sitios.filter(s => s.tipo === tipo).sort((a, b) => distancia(a, centro) - distancia(b, centro))[0];
    mundo.lanzas.push({ x: s.x + corre[tipo][0], y: s.y + corre[tipo][1], tomada: false });
  }
  // Donde se clavan: al frente del monumento, del lado del avión
  const m = mundo.pantano; mundo.base = { x: m.x - 60, y: m.y + 215 };
}
function talarArbol(a) {
  a.caido = true; mundo.cambio = true;
  mundo.arboles.splice(mundo.arboles.indexOf(a), 1);
  const c = cuadros.get(claveCuadro(a.x, a.y)); c.splice(c.indexOf(a), 1);
  mundo.tocones.push(a);
  mostrarCaida(a); // la animación está en escena.js
}

// ---- Lugares libres ----
function lugarLibre(p, margen) {
  return !enAgua(p, margen) && mundo.sitios.every(s => distancia(p, s) > s.r + margen);
}
// Un lago es una elipse: si el resultado es menor que 1, el punto está adentro
function enAgua(p, margen = 0) {
  return mundo.lagos.some(l => ((p.x - l.x) / (l.rx + margen)) ** 2 + ((p.y - l.y) / (l.ry + margen)) ** 2 < 1);
}
function puntoAlAzar(margen = 30) {
  const T = CONFIG.tamanoMundo;
  for (let i = 0; i < 60; i++) {
    const p = { x: azar(100, T - 100), y: azar(100, T - 100) };
    if (lugarLibre(p, margen) && distancia(p, mundo.avion) > 200) return p;
  }
  return { x: T / 2, y: T / 2 + 300 };
}

function ponerPlantas(tipo, cuantas, valle) {
  for (let i = 0; i < cuantas; i++) {
    let p = puntoAlAzar();
    if (valle) {
      const ang = azar(0, 6.28), d = Math.sqrt(Math.random()) * valle.r * 0.85;
      p = { x: valle.x + Math.cos(ang) * d, y: valle.y + Math.sin(ang) * d };
    }
    mundo.plantas.push({ ...p, tipo, llena: true, giro: azar(0, 6.28) });
  }
}
function ponerRamas(cuantas) {
  for (let i = 0; i < cuantas; i++) { const p = puntoAlAzar(); soltar('rama', p.x, p.y); }
}
// Deja un objeto en el suelo. "balas" conserva los tiros que le quedaban al arma.
const ALTO_ESTANTE = .8; // metros
function soltar(id, x, y, balas, alto = 0) { // alto: metros sobre el piso
  mundo.suelo.push({ id, x, y, balas, alto, giro: azar(0, 6.28) }); mundo.cambio = true;
}

function reponerCriaturas(tipo) {
  const vivas = CRIATURAS[tipo].secta ? 0 : mundo.criaturas.filter(c => c.tipo === tipo).length;
  for (let i = vivas; i < CRIATURAS[tipo].cantidad + (tipo === 'lobo' ? (juego.dia - 1) * CONFIG.lobosPorNoche : 0); i++) {
    let p;
    if (CRIATURAS[tipo].secta) {
      const ang = azar(0, 6.28);
      p = { x: mundo.campamento.x + Math.cos(ang) * 260, y: mundo.campamento.y + Math.sin(ang) * 220 };
    } else {
      // Los animales peligrosos nacen lejos del avión y del jugador
      const lejos = CRIATURAS[tipo].huye ? 350 : 1000;
      for (let k = 0; k < 40; k++) {
        p = puntoAlAzar();
        if (distancia(p, mundo.avion) > lejos && (!jugador || distancia(p, jugador) > lejos)) break;
      }
    }
    mundo.criaturas.push(crearCriatura(tipo, p.x, p.y));
  }
}

// Cada amanecer el bosque se recupera
function amanecerMundo() {
  for (const a of mundo.arboles) if (a.fruta) a.frutas = 3;
  for (const p of mundo.plantas) p.llena = true;
  for (const v of mundo.vetas) v.carbon = 5;
  ponerRamas(Math.max(0, 600 - mundo.suelo.filter(o => o.id === 'rama').length));
  for (const tipo in CRIATURAS) if (!CRIATURAS[tipo].secta) reponerCriaturas(tipo);
  mundo.cambio = true;
}

// ---- Fuego: mientras más nivel, más lejos alumbra ----
const radioFuego = f => f.fuego <= 0 ? 0 : 120 + nivelFogata(f) * 30;
function fuegoCercano(p) { // devuelve la fogata que está alumbrando este punto, si hay
  return mundo.fogatas.find(f => f.fuego > 0 && distancia(f, p) < radioFuego(f));
}

// ---- Choques: empuja a "p" hacia afuera de los obstáculos ----
const paredEn = p => mundo.paredes.some(w => Math.abs(p.x - w.x) < w.ancho && Math.abs(p.y - w.y) < w.fondo);
function chocar(p, radio) {
  const T = CONFIG.tamanoMundo;
  const circulo = (o, r) => {
    const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), min = r + radio;
    if (d < min && d > 0.01) { p.x = o.x + dx / d * min; p.y = o.y + dy / d * min; }
  };
  for (const a of arbolesCerca(p)) circulo(a, a.r);
  for (const c of mundo.columnas) circulo(c, c.r);
  for (const [dx, r] of [[-150, 40], [-75, 48], [0, 52], [75, 52], [140, 40]]) circulo({ x: mundo.avion.x + dx, y: mundo.avion.y }, r);
  for (const c of mundo.cofres) circulo(c, 17);
  for (const f of mundo.fogatas) circulo(f, 16);
  for (const d of mundo.defensas) if (d.tipo === 'trampa') continue; else if (esPared(d)) for (const c of circulosBarrera(d)) circulo(c, 16); else circulo(d, 14);
  if (mundo.casa) circulo(mundo.casa, 52 + mundo.casa.nivel * 30);
  for (const w of mundo.paredes) { // el punto más cercano de la pared, y lo alejamos de ahí
    const cx = limitar(p.x, w.x - w.ancho, w.x + w.ancho), cy = limitar(p.y, w.y - w.fondo, w.y + w.fondo);
    circulo({ x: cx, y: cy }, 0);
  }
  for (const l of mundo.lagos) { // sacar del agua, a lo largo de la línea que va al centro
    const dx = (p.x - l.x) / (l.rx + radio * .5), dy = (p.y - l.y) / (l.ry + radio * .5), d = Math.hypot(dx, dy);
    if (d < 1 && d > 0.01) { p.x = l.x + (p.x - l.x) / d; p.y = l.y + (p.y - l.y) / d; }
  }
  p.x = limitar(p.x, 20, T - 20); p.y = limitar(p.y, 20, T - 20);
}

// ---- Partículas: polvo, astillas, chispas y humo ----
// "alto" son metros sobre el piso
function particulas(x, y, alto, color, cuantas, fuerza = 90) {
  for (let i = 0; i < cuantas; i++) {
    const ang = azar(0, 6.28), v = azar(.2, 1) * fuerza;
    mundo.particulas.push({ x, y, h: alturaEn(x, y) + alto, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, vh: azar(.4, 2.6), vida: azar(.4, 1), color });
  }
}
function moverParticulas(dt) {
  for (const p of mundo.particulas) { p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.vh -= 5 * dt; p.vx *= .95; p.vy *= .95; p.vida -= dt; }
  mundo.particulas = mundo.particulas.filter(p => p.vida > 0);
}
