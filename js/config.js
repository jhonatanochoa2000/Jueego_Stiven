// =====================================================================
// config.js  ·  LOS NÚMEROS DEL JUEGO
// Este es el mejor archivo para empezar a experimentar: cambia un número,
// guarda (Ctrl+S) y mira qué pasa en el navegador.
// =====================================================================

const CONFIG = {
  nochesParaGanar: 3,      // la meta final es 100; por ahora probamos con 3
  segundosDeDia: 150,
  segundosDeNoche: 75,
  monedasPorNoche: 1,      // por cada noche que sobrevives
  monedasAlGanar: 10,      // además, por llegar a la última

  // Diamantes: otra moneda, solo para los extras. Se ganan jugando.
  diamantesRefugio: 1,     // en el cofre del fondo del refugio enemigo
  suerteDiamanteMina: 0.1, // 0.1 = 1 de cada 10 veces que picas carbón
  danoPerro: 2,

  // Puntaje de la partida (el récord queda guardado)
  puntos: { noche: 100, cofre: 25, criatura: 5, arbol: 2, ganar: 300 },

  lobosPorNoche: 3,        // cuántos lobos más aparecen cada día

  // Las distancias están en "pasos": 32 pasos = 1 metro.
  tamanoMundo: 9000,       // ancho y alto del bosque (unos 280 metros)
  arboles: 1500,
  distanciaCamara: 3.6,    // metros entre la cámara y el protagonista
  sensibilidad: 0.0024,    // qué tan rápido gira la cámara con el mouse

  velocidad: 165,          // caminar (pasos por segundo)
  velocidadCorrer: 225,    // correr con doble toque hacia adelante (da más sed)
  segundosDobleToque: 0.35, // tiempo máximo entre los dos toques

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
  ramasPorMadera: 4,       // un tronco sirve como 4 ramas para construir

  // La fogata. Cada nivel dice hasta cuántos segundos de fuego llega.
  // El nivel 5 guarda 300 segundos: 5 minutos en apagarse.
  nivelesFogata: [45, 80, 130, 200, 300],
  segundosPorRama: 7,      // la rama la sube poquito
  segundosPorMadera: 30,   // la madera la sube mucho más rápido
  segundosPorCarbon: 60,   // durante este tiempo se gasta a la mitad

  // Talar
  golpesPorArbol: 15,
  maderaPorArbol: 3,
  casas: [
    { nombre: 'Choza',   ramas: 10, espacios: 4,  resistencia: 3 },
    { nombre: 'Casa',    ramas: 25, espacios: 10, resistencia: 6 },
    { nombre: 'Mansión', ramas: 50, espacios: 20, resistencia: 10 },
  ],

  // Defensas del ingeniero
  vidaBarrera: 4,          // rasguños que aguanta
  torreta: { alcance: 420, segundosParalizado: 4, recarga: 10, dano: 3 },

  // El chamuco
  chamuco: {
    primerDia: 2,          // el día 1 no aparece
    primeraNocheAtaca: 3,  // desde esta noche también rasguña la puerta
    caminar: 78, correr: 238, huir: 340,
    dano: 25, alcance: 52,
    masDificil: 0.12,      // cada noche es 12% más rápido, más fuerte y aguanta más la luz
    segundosDeLuz: 0.55,   // cuánto hay que alumbrarlo para que huya
    paciencia: 5,          // segundos viéndote en lo oscuro antes de enojarse
  },
};

// ---------------------------------------------------------------------
// OBJETOS: todo lo que cabe en la maleta.
// Para crear una comida o un arma nueva, copia una línea y cámbiala.
// (Su figura 3D se hace en modelos.js y su icono en dibujos.js.)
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

  // curación: cuánta vida devuelve (la vida completa es 100)
  vendaje:     { nombre: 'Vendaje',     tipo: 'curar', vida: 10 },
  botiquin:    { nombre: 'Kit médico',  tipo: 'curar', vida: 100 },

  // armas de cerca: alcance en pasos, espera = segundos entre golpes
  lanza:        { nombre: 'Lanza',        tipo: 'cerca', dano: 3, alcance: 95, espera: 0.55 },
  hacha:        { nombre: 'Hacha',        tipo: 'cerca', dano: 4, alcance: 65, espera: 0.55, tala: 2 }, // tala = lo que vale cada golpe a un árbol
  hachaBuena:   { nombre: 'Hacha buena',  tipo: 'cerca', dano: 5, alcance: 65, espera: 0.5, tala: 3 }, // 5 hachazos por árbol
  mazo:         { nombre: 'Mazo',         tipo: 'cerca', dano: 6, alcance: 65, espera: 0.9 },
  espadaLaser:  { nombre: 'Espada láser', tipo: 'cerca', dano: 7, alcance: 80, espera: 0.4, tala: 2 },

  // armas de lejos: balas = cuántos tiros antes de recargar
  shuriken:     { nombre: 'Shuriken',     tipo: 'lejos', dano: 2, espera: 0.4, balas: 5, recarga: 1.5, velocidad: 520 },
  revolver:     { nombre: 'Revólver',     tipo: 'lejos', dano: 4, espera: 0.4, balas: 6, recarga: 2.2, velocidad: 900 },
  rifle:        { nombre: 'Rifle',        tipo: 'lejos', dano: 10, espera: 0.3, balas: 1, recarga: 1.8, velocidad: 1200 },
  canonLaser:   { nombre: 'Cañón láser',  tipo: 'lejos', dano: 9, espera: 0.3, balas: 2, recarga: 2.5, velocidad: 1000 },
  arcoFuego:    { nombre: 'Arco de fuego', tipo: 'lejos', dano: 4, espera: 0.6, balas: 3, recarga: 1.6, velocidad: 700, fuego: true },

  // cosas que se ponen en el piso (balas = cuántas trae)
  torreta:      { nombre: 'Torreta de plasma', tipo: 'poner', balas: 1 },
  barrera:      { nombre: 'Barreras',          tipo: 'poner', balas: 4 },
};

// EQUIPO: se pone solo al recogerlo y no ocupa espacio en la maleta.
// protege = qué parte del golpe quita (0.4 es el 40%)
const EQUIPO = {
  armaduraCuero:  { nombre: 'Armadura de cuero',  protege: 0.2 },
  armaduraHierro: { nombre: 'Armadura de hierro', protege: 0.4 },
  sacoBueno:      { nombre: 'Saco bueno', espacios: 5 }, // espacios que le suma a la maleta
};
const PUNO = { nombre: 'Puño', tipo: 'cerca', dano: 1, alcance: 50, espera: 0.35 };

// ---------------------------------------------------------------------
// CLASES: se compran en el inicio con las monedas que da ganar.
// ---------------------------------------------------------------------
const CLASES = {
  normal:    { nombre: 'Viajero',   precio: 0,   espacios: 5,  objetos: [],
               texto: 'Solo tus puños, la linterna y el encendedor.' },
  maleta:    { nombre: 'Mochilero', precio: 10,  espacios: 10, objetos: [],
               texto: 'Un saco más grande: caben 10 cosas.' },
  cazador:   { nombre: 'Cazador',   precio: 50,  espacios: 5,  objetos: ['rifle'],
               texto: 'Empieza con un rifle: muy fuerte, pero de una sola bala.' },
  arquero:   { nombre: 'Arquero',   precio: 200, espacios: 5,  objetos: ['arcoFuego'],
               texto: 'Sus flechas de fuego cocinan la carne de una vez.' },
  caballero: { nombre: 'Caballero', precio: 600, espacios: 5,  objetos: ['rifle'], armadura: 'armaduraHierro',
               texto: 'Empieza con armadura de hierro y un rifle.' },
  ingeniero: { nombre: 'Ingeniero', precio: 600, espacios: 6,  objetos: ['torreta', 'barrera'],
               texto: 'Pone barreras y una torreta de plasma que paraliza al chamuco.' },
  cyborg:    { nombre: 'Cyborg',    precio: 600, espacios: 5,  objetos: ['canonLaser', 'espadaLaser'],
               texto: 'Mitad máquina: cañón láser y espada láser.' },
};

// ---------------------------------------------------------------------
// EXTRAS: se compran una sola vez, con diamantes, y sirven con cualquier clase.
// ---------------------------------------------------------------------
const EXTRAS = {
  perro:    { nombre: 'Perro ayudante',   precio: 1, texto: 'Te sigue, muerde a los lobos y ladra si el chamuco se acerca.' },
  armadura: { nombre: 'Armadura inicial', precio: 1, texto: 'Empiezas cada partida con armadura de hierro.' },
  hacha:    { nombre: 'Hacha inicial',    precio: 1, texto: 'Empiezas con un hacha: talas en 8 golpes, no en 15.' },
  linterna: { nombre: 'Pilas grandes',    precio: 1, texto: 'La batería de la linterna dura el doble.' },
};

// ---------------------------------------------------------------------
// CRIATURAS (el chamuco tiene su propio archivo: chamuco.js)
// ---------------------------------------------------------------------
const CRIATURAS = {
  conejo:   { nombre: 'conejo', vida: 1,  velocidad: 170, huye: true, vision: 130, carne: 1, cantidad: 26 },
  cerdo:    { nombre: 'cerdo',  vida: 4,  velocidad: 120, huye: true, vision: 90,  carne: 2, cantidad: 18 },
  lobo:     { nombre: 'lobo',   vida: 5,  velocidad: 150, vision: 190, dano: 8,  alcance: 42, carne: 1, cantidad: 14 },
  oso:      { nombre: 'oso',    vida: 14, velocidad: 125, vision: 150, dano: 20, alcance: 55, carne: 3, cantidad: 6 },
  mamut:    { nombre: 'mamut',  vida: 30, velocidad: 110, vision: 0, dano: 30, alcance: 90, carne: 6, cantidad: 3 }, // tranquilo, si no lo molestas
  sectario: { nombre: 'guardián de las pieles', vida: 6, velocidad: 128, vision: 270, dano: 10, alcance: 72, carne: 0, cantidad: 7 },
};

// ---------------------------------------------------------------------
// ESTRUCTURAS con cofres. De cada cofre sale una sola cosa, a la suerte.
// ---------------------------------------------------------------------
const GUARDIAS_POR_ESTRUCTURA = 2; // la primera cabaña no tiene, para aprender a jugar
const ESTRUCTURAS = {
  cabana:     { nombre: 'una cabaña abandonada',  cantidad: 4, radio: 170 },
  torre:      { nombre: 'una torre de vigilancia', cantidad: 3, radio: 120 },
  ruina:      { nombre: 'unas ruinas de piedra',  cantidad: 3, radio: 180 },
  campamento: { nombre: 'un campamento vacío',    cantidad: 3, radio: 160 },
  hospital:   { nombre: 'el hospital abandonado', cantidad: 1, radio: 260, lejos: 2600 },
};
// El número es la suerte: entre más alto, más sale. Los de "cofre" suman 100,
// así que cada uno es un porcentaje.
const PREMIOS = {
  cofre: {
    vendaje: 22, armaduraCuero: 12, lanza: 12, hacha: 12, revolver: 10, sacoBueno: 10,
    hachaBuena: 8, botiquin: 6, rifle: 4, armaduraHierro: 4,
  },
  primero: { hacha: 1 }, // la cabaña cercana siempre trae un hacha
  refugio: { mazo: 1, shuriken: 1, hachaBuena: 1, rifle: 1, armaduraHierro: 1 },
  pantano: { lanza: 1, revolver: 1, rifle: 1, armaduraHierro: 1 },
};
const ESTANTES_HOSPITAL = { vendaje: 5, botiquin: 3 }; // sin cofre, y no se vuelven a llenar
