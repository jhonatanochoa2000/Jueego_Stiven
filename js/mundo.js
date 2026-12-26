// =====================================================================
// mundo.js  ·  EL BOSQUE
// Crea árboles, lagos, comida, el campamento enemigo y las construcciones.
// Cada cosa del bosque es un objeto con su posición: { x, y, ... }
// =====================================================================

// ---- Pequeñas ayudas matemáticas que usan todos los archivos ----
const azar = (min, max) => min + Math.random() * (max - min);
const elegir = lista => lista[Math.floor(Math.random() * lista.length)];
const limitar = (n, min, max) => Math.max(min, Math.min(max, n));
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Diferencia entre dos ángulos, siempre entre -PI y PI
const difAngulo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

let mundo; // aquí queda guardado el bosque de la partida actual

function crearMundo() {
  const T = CONFIG.tamanoMundo;
  mundo = {
    avion: { x: T / 2, y: T / 2 - 60 },
    lagos: [
      { x: 1180, y: 1830, rx: 180, ry: 115 },
      { x: 2330, y: 1420, rx: 150, ry: 100 },
      { x: 800,  y: 760,  rx: 210, ry: 130 },
      { x: 1950, y: 2650, rx: 190, ry: 120 },
    ],
    valles: [{ x: 2080, y: 2020, r: 250 }, { x: 1050, y: 1230, r: 230 }],
    campamento: { x: 2560, y: 640, r: 300, descubierto: false },
    arboles: [], plantas: [], suelo: [], cofres: [], fogatas: [],
    casa: null,        // se llena cuando el jugador construye la choza
    criaturas: [], disparos: [], particulas: [],
  };

  const c = mundo.campamento;
  mundo.carpas = [{ x: c.x - 150, y: c.y - 90 }, { x: c.x + 150, y: c.y - 80 }, { x: c.x + 10, y: c.y - 190 }];
  mundo.altar = { x: c.x, y: c.y - 30 };
  mundo.cofres = [
    { x: c.x - 150, y: c.y + 10,  abierto: false, contenido: ['lanza', 'armadura', 'carneAsada'] },
    { x: c.x + 150, y: c.y + 20,  abierto: false, contenido: ['revolver', 'hacha'] },
    { x: c.x + 10,  y: c.y - 110, abierto: false, contenido: ['rifle', 'mazo', 'shuriken'] },
  ];

  // Árboles: probamos posiciones al azar y solo dejamos las que no estorban
  const tipos = ['pino', 'pino', 'pino', 'roble', 'roble', 'manzano', 'naranjo', 'banano'];
  const frutaDe = { manzano: 'manzana', naranjo: 'naranja', banano: 'banano' };
  for (let intento = 0; intento < 2500 && mundo.arboles.length < 330; intento++) {
    const a = { x: azar(60, T - 60), y: azar(60, T - 60) };
    if (!lugarLibre(a, 40) || distancia(a, mundo.avion) < 210) continue;
    if (mundo.valles.some(v => distancia(a, v) < v.r)) continue;
    if (mundo.arboles.some(b => distancia(a, b) < 72)) continue;
    a.tipo = elegir(tipos);
    a.fruta = frutaDe[a.tipo] || null;
    a.frutas = a.fruta ? 3 : 0;
    a.ramas = 3; a.golpes = 0; a.r = 13; a.temblor = 0;
    a.forma = Math.floor(azar(0, 3));
    mundo.arboles.push(a);
  }
  // Un muro de pinos alrededor, para que se note dónde termina el bosque
  for (let i = 0; i < T; i += 58) {
    for (const [x, y] of [[i, 8], [i, T + 10], [8, i], [T - 8, i]]) {
      mundo.arboles.push({ x: x + azar(-8, 8), y: y + azar(-8, 8), tipo: 'pino', forma: i % 3, r: 13, frutas: 0, ramas: 0, golpes: 0, temblor: 0 });
    }
  }

  // Plantas con comida
  ponerPlantas('baya', 34);
  ponerPlantas('zanahoria', 30);
  for (const v of mundo.valles) ponerPlantas('fresa', 12, v);

  ponerRamas(120);
  // Unas ramas cerca del avión para que el comienzo no sea frustrante
  for (let i = 0; i < 9; i++) {
    const ang = azar(0, 6.28), d = azar(110, 230);
    soltar('rama', T / 2 + Math.cos(ang) * d, T / 2 + Math.sin(ang) * d);
  }
  for (const tipo in CRIATURAS) reponerCriaturas(tipo);
}

// ¿Se puede poner algo aquí sin caer en un lago ni en el campamento?
function lugarLibre(p, margen) {
  if (enAgua(p, margen)) return false;
  return distancia(p, mundo.campamento) > mundo.campamento.r + margen;
}

// Un lago es una elipse: si el resultado es menor que 1, el punto está adentro
function enAgua(p, margen = 0) {
  return mundo.lagos.some(l => ((p.x - l.x) / (l.rx + margen)) ** 2 + ((p.y - l.y) / (l.ry + margen)) ** 2 < 1);
}

function puntoAlAzar(margen = 30) {
  for (let i = 0; i < 60; i++) {
    const p = { x: azar(100, CONFIG.tamanoMundo - 100), y: azar(100, CONFIG.tamanoMundo - 100) };
    if (lugarLibre(p, margen)) return p;
  }
  return { x: 1600, y: 1900 };
}

function ponerPlantas(tipo, cuantas, valle) {
  for (let i = 0; i < cuantas; i++) {
    let p = puntoAlAzar();
    if (valle) {
      const ang = azar(0, 6.28), d = Math.sqrt(Math.random()) * valle.r * 0.85;
      p = { x: valle.x + Math.cos(ang) * d, y: valle.y + Math.sin(ang) * d };
    }
    mundo.plantas.push({ ...p, tipo, llena: true });
  }
}

function ponerRamas(cuantas) {
  for (let i = 0; i < cuantas; i++) { const p = puntoAlAzar(); soltar('rama', p.x, p.y); }
}

// Deja un objeto en el suelo. "balas" conserva los tiros que le quedaban al arma.
function soltar(id, x, y, balas) {
  mundo.suelo.push({ id, x, y, balas, giro: azar(-0.6, 0.6) });
}

function reponerCriaturas(tipo) {
  const vivas = mundo.criaturas.filter(c => c.tipo === tipo).length;
  for (let i = vivas; i < CRIATURAS[tipo].cantidad; i++) {
    let p;
    if (tipo === 'sectario') {
      const ang = azar(0, 6.28);
      p = { x: mundo.campamento.x + Math.cos(ang) * 190, y: mundo.campamento.y + Math.sin(ang) * 150 };
    } else {
      // Los animales peligrosos nacen lejos del avión y del jugador
      const lejos = CRIATURAS[tipo].huye ? 250 : 620;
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
  for (const a of mundo.arboles) { if (a.fruta) a.frutas = 3; if (a.golpes >= 0) a.ramas = 3; }
  for (const p of mundo.plantas) p.llena = true;
  ponerRamas(Math.max(0, 100 - mundo.suelo.filter(o => o.id === 'rama').length));
  for (const tipo in CRIATURAS) if (tipo !== 'sectario') reponerCriaturas(tipo);
}

// ---- Fuego y luz ----
const radioFuego = f => f.fuego <= 0 ? 0 : 95 + 85 * Math.min(1, f.fuego / 20);
function fuegoCercano(p) { // devuelve la fogata que está alumbrando este punto, si hay
  return mundo.fogatas.find(f => f.fuego > 0 && distancia(f, p) < radioFuego(f));
}

// ---- Choques: empuja a "p" hacia afuera de los obstáculos ----
function chocar(p, radio) {
  const T = CONFIG.tamanoMundo;
  const circulo = (o, r) => {
    const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), min = r + radio;
    if (d < min && d > 0.01) { p.x = o.x + dx / d * min; p.y = o.y + dy / d * min; }
  };
  for (const a of mundo.arboles) if (Math.abs(a.x - p.x) < 40 && Math.abs(a.y - p.y) < 40) circulo(a, a.r);
  circulo({ x: mundo.avion.x - 45, y: mundo.avion.y }, 34);
  circulo({ x: mundo.avion.x + 15, y: mundo.avion.y }, 34);
  circulo({ x: mundo.avion.x + 70, y: mundo.avion.y }, 28);
  circulo(mundo.altar, 34);
  for (const c of mundo.carpas) circulo(c, 48);
  for (const c of mundo.cofres) circulo(c, 14);
  for (const f of mundo.fogatas) circulo(f, 12);
  if (mundo.casa) circulo({ x: mundo.casa.x, y: mundo.casa.y - 14 }, 40 + mundo.casa.nivel * 14);
  for (const l of mundo.lagos) { // sacar del agua, a lo largo de la línea que va al centro
    const dx = (p.x - l.x) / (l.rx + radio * .5), dy = (p.y - l.y) / (l.ry + radio * .5), d = Math.hypot(dx, dy);
    if (d < 1 && d > 0.01) { p.x = l.x + (p.x - l.x) / d; p.y = l.y + (p.y - l.y) / d; }
  }
  p.x = limitar(p.x, 35, T - 35); p.y = limitar(p.y, 45, T - 30);
}

// ---- Partículas: polvo, hojas, chispas y humo ----
function particulas(x, y, color, cuantas, fuerza = 90) {
  for (let i = 0; i < cuantas; i++) {
    const ang = azar(0, 6.28), v = azar(.2, 1) * fuerza;
    mundo.particulas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 30, vida: azar(.3, .8), color, tam: azar(2, 5) });
  }
}
function moverParticulas(dt) {
  for (const p of mundo.particulas) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; p.vida -= dt; }
  mundo.particulas = mundo.particulas.filter(p => p.vida > 0);
}
