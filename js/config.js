// =====================================================================
// config.js  ·  LOS NÚMEROS DEL JUEGO
// Este es el mejor archivo para empezar a experimentar: cambia un número,
// guarda (Ctrl+S) y mira qué pasa en el navegador.
// =====================================================================

const CONFIG = {
  nochesParaGanar: 3,      // la meta final es 100; por ahora probamos con 3
  segundosDeDia: 90,
  segundosDeNoche: 60,
  monedasAlGanar: 100,

  tamanoMundo: 3200,       // ancho y alto del bosque, en pixeles
  altoVista: 620,          // cuánto bosque se ve: más grande = cámara más lejos

  velocidad: 165,          // caminar (pixeles por segundo)
  velocidadCorrer: 225,    // correr con Shift (da más sed)

  // Necesidades. "En 3 días sin comer empieza el daño, y con 3 daños se muere".
  diasSinComer: 3,
  diasSinBeber: 1.5,
  diasSinBano: 2,
  segundosEntreDanos: 10,
  danoPorNecesidad: 34,    // 34 x 3 = 102, o sea que el tercer golpe mata
  // Cómo empieza el jugador: viene de un accidente, ya trae algo de hambre y sed.
  hambreInicial: 55, sedInicial: 70, banoInicial: 20,

  // Construcción: cuántas ramas cuesta cada cosa
  ramasFogata: 5,
  segundosPorRama: 7,      // cuánto dura el fuego con cada rama
  fuegoMaximo: 70,
  casas: [
    { nombre: 'Choza',   ramas: 10, espacios: 4,  resistencia: 3 },
    { nombre: 'Casa',    ramas: 25, espacios: 10, resistencia: 6 },
    { nombre: 'Mansión', ramas: 50, espacios: 20, resistencia: 10 },
  ],

  // El chamuco
  chamuco: {
    primerDia: 2,          // el día 1 no aparece
    primeraNocheAtaca: 3,  // desde esta noche también rasguña la puerta
    caminar: 78, correr: 238, huir: 340,
    dano: 25, alcance: 52,
    segundosDeLuz: 0.55,   // cuánto hay que alumbrarlo para que huya
    paciencia: 5,          // segundos viéndote en lo oscuro antes de enojarse
  },
};

// ---------------------------------------------------------------------
// OBJETOS: todo lo que cabe en la maleta.
// Para crear una comida o un arma nueva, copia una línea y cámbiala.
// (Su dibujo se hace en dibujos.js, en la función dibujarObjeto.)
// ---------------------------------------------------------------------
const OBJETOS = {
  // comidas: cuánta hambre y sed quitan
  baya:      { nombre: 'Bayas',     tipo: 'comida', hambre: 10, sed: 5 },
  zanahoria: { nombre: 'Zanahoria', tipo: 'comida', hambre: 16, sed: 3 },
  fresa:     { nombre: 'Fresas',    tipo: 'comida', hambre: 12, sed: 8 },
  banano:    { nombre: 'Banano',    tipo: 'comida', hambre: 22, sed: 2 },
  manzana:   { nombre: 'Manzana',   tipo: 'comida', hambre: 18, sed: 8 },
  naranja:   { nombre: 'Naranja',   tipo: 'comida', hambre: 14, sed: 16 },
  carneCruda:  { nombre: 'Carne cruda',  tipo: 'comida', hambre: 8,  sed: 0, dano: 10 },
  carneAsada:  { nombre: 'Carne asada',  tipo: 'comida', hambre: 45, sed: 0 },

  // armas de cerca: alcance en pixeles, espera = segundos entre golpes
  lanza:        { nombre: 'Lanza',        tipo: 'cerca', dano: 3, alcance: 95, espera: 0.55 },
  hacha:        { nombre: 'Hacha',        tipo: 'cerca', dano: 4, alcance: 65, espera: 0.55, tala: 3 },
  mazo:         { nombre: 'Mazo',         tipo: 'cerca', dano: 6, alcance: 65, espera: 0.9 },
  espadaLaser:  { nombre: 'Espada láser', tipo: 'cerca', dano: 7, alcance: 80, espera: 0.4, tala: 2 },

  // armas de lejos: balas = cuántos tiros antes de recargar
  shuriken:     { nombre: 'Shuriken',     tipo: 'lejos', dano: 2, espera: 0.4, balas: 5, recarga: 1.5, velocidad: 520 },
  revolver:     { nombre: 'Revólver',     tipo: 'lejos', dano: 4, espera: 0.4, balas: 6, recarga: 2.2, velocidad: 900 },
  rifle:        { nombre: 'Rifle',        tipo: 'lejos', dano: 10, espera: 0.3, balas: 1, recarga: 1.8, velocidad: 1200 },
  canonLaser:   { nombre: 'Cañón láser',  tipo: 'lejos', dano: 9, espera: 0.3, balas: 2, recarga: 2.5, velocidad: 1000 },
};
const PUNO = { nombre: 'Puño', tipo: 'cerca', dano: 1, alcance: 50, espera: 0.35 };

// ---------------------------------------------------------------------
// CLASES: se compran en el inicio con las monedas que da ganar.
// ---------------------------------------------------------------------
const CLASES = {
  normal:   { nombre: 'Viajero',   precio: 0,   espacios: 5,  objetos: [],
              texto: 'Solo tus puños, la linterna y el encendedor.' },
  maleta:   { nombre: 'Mochilero', precio: 100, espacios: 10, objetos: [],
              texto: 'Una maleta más grande: caben 10 cosas.' },
  cazador:  { nombre: 'Cazador',   precio: 100, espacios: 5,  objetos: ['rifle'],
              texto: 'Empieza con un rifle: muy fuerte, pero de una sola bala.' },
  cyborg:   { nombre: 'Cyborg',    precio: 300, espacios: 5,  objetos: ['canonLaser', 'espadaLaser'],
              texto: 'Mitad máquina: cañón láser y espada láser.' },
};

// ---------------------------------------------------------------------
// CRIATURAS (el chamuco tiene su propio archivo: chamuco.js)
// ---------------------------------------------------------------------
const CRIATURAS = {
  conejo:   { nombre: 'conejo', vida: 1,  velocidad: 170, huye: true, vision: 130, carne: 1, cantidad: 9 },
  cerdo:    { nombre: 'cerdo',  vida: 4,  velocidad: 120, huye: true, vision: 90,  carne: 2, cantidad: 6 },
  lobo:     { nombre: 'lobo',   vida: 5,  velocidad: 150, vision: 190, dano: 8,  alcance: 42, carne: 1, cantidad: 5 },
  oso:      { nombre: 'oso',    vida: 14, velocidad: 125, vision: 150, dano: 20, alcance: 55, carne: 3, cantidad: 2 },
  sectario: { nombre: 'guardián de las pieles', vida: 6, velocidad: 128, vision: 270, dano: 10, alcance: 72, carne: 0, cantidad: 5 },
};
