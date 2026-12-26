// =====================================================================
// jugador.js  ·  EL SOBREVIVIENTE
// Movimiento, maleta, hambre/sed/baño, ataques y la tecla E.
// =====================================================================

let jugador;

function crearJugador(idClase) {
  const clase = CLASES[idClase];
  jugador = {
    x: CONFIG.tamanoMundo / 2, y: CONFIG.tamanoMundo / 2 + 60,
    clase: idClase, vida: 100, armadura: clase.armadura || null, // null, 'armaduraCuero' o 'armaduraHierro'
    lanza: false,      // ¿lleva una lanza perdida?
    clavadas: 0,       // cuántas devolvió al monumento
    poderes: [],
    saco: false, corriendo: false, apuntando: false,
    alto: 0, velAlto: 0, esperaSalto: 0, // el salto, en metros
    hambre: CONFIG.hambreInicial, sed: CONFIG.sedInicial, bano: CONFIG.banoInicial,
    relojDano: { hambre: 0, sed: 0, bano: 0 }, // cuentan los segundos hasta el próximo daño
    maleta: new Array(clase.espacios).fill(null), // null = espacio vacío
    elegido: 0,        // espacio de la maleta que tiene en la mano
    ramas: 0, madera: 0, carbon: 0, // esto no ocupa espacio en la maleta
    linterna: false, bateria: 100,
    mira: 0,           // ángulo hacia donde mira la cámara
    cuerpo: 0,         // ángulo hacia donde mira su cuerpo
    andando: false, paso: 0,
    espera: 0, golpe: 0, invencible: 0,
    dentro: false, durmiendo: false,
    enBano: 0,         // segundos que faltan para terminar en el baño
    ultimoDano: '',    // sirve para saber de qué murió
  };
  clase.objetos.forEach((id, i) => { jugador.maleta[i] = crearObjeto(id); });
  // Extras comprados con diamantes
  const tiene = id => progreso.extras.includes(id);
  if (tiene('armadura')) jugador.armadura = 'armaduraHierro';
  if (tiene('hacha')) jugador.maleta[clase.objetos.length] = crearObjeto('hacha');
  jugador.gastoLinterna = tiene('linterna') ? 1.3 : 2.6;
  if (tiene('perro')) mundo.perro = crearPerro();
}

function crearObjeto(id, balas) {
  const datos = OBJETOS[id];
  return { id, balas: balas ?? datos.balas, recargando: 0 };
}

const tienePoder = id => jugador.poderes.includes(id);
const fuerza = () => tienePoder('brazo') ? 1.3 : 1;

const objetoEnMano = () => jugador.maleta[jugador.elegido];
function armaEnMano() {
  const o = objetoEnMano();
  return o && (OBJETOS[o.id].tipo === 'cerca' || OBJETOS[o.id].tipo === 'lejos') ? OBJETOS[o.id] : PUNO;
}

function guardarEnMaleta(id, balas) { // devuelve false si no cabe
  const libre = jugador.maleta.indexOf(null);
  if (libre < 0) { avisar(ctl('Tu maleta está llena. Suelta algo con G.', 'Tu maleta está llena. Toca Más y luego Soltar.')); return false; }
  jugador.maleta[libre] = crearObjeto(id, balas);
  return true;
}

function actualizarJugador(dt) {
  const j = jugador;
  j.espera -= dt; j.golpe -= dt; j.invencible -= dt;
  actualizarNecesidades(dt);
  recargar(dt);
  moverSalto(dt);

  // La linterna gasta batería de noche y se carga sola de día
  if (j.linterna && !j.dentro) {
    j.bateria -= dt * j.gastoLinterna * (tienePoder('luz') ? .5 : 1);
    if (j.bateria <= 0) { j.bateria = 0; j.linterna = false; avisar('La linterna se quedó sin batería. Se carga de día.'); }
  } else j.bateria = Math.min(100, j.bateria + dt * (esDeNoche() ? .8 : 3));

  if (j.enBano > 0) {
    j.enBano -= dt; j.andando = false;
    if (j.enBano <= 0) { j.bano = 0; j.relojDano.bano = 0; avisar('¡Qué alivio!'); sonar('alivio'); }
    return; // mientras está en el baño no se mueve
  }
  if (j.dentro) return;

  // Movimiento: sumamos las teclas y dividimos por el largo para que
  // en diagonal no vaya más rápido.
  let dx = (teclas.KeyD || teclas.ArrowRight ? 1 : 0) - (teclas.KeyA || teclas.ArrowLeft ? 1 : 0) + palanca.x;
  let dy = (teclas.KeyS || teclas.ArrowDown ? 1 : 0) - (teclas.KeyW || teclas.ArrowUp ? 1 : 0) + palanca.y;
  const largo = Math.hypot(dx, dy);
  j.andando = largo > 0;
  if (dy >= 0 || j.apuntando) j.corriendo = false; // solo se corre hacia adelante; al soltar la tecla, para
  if (j.andando) {
    const barro = mundo.pantano.charcos.some(q => distancia(q, j) < q.r) ? .6 : 1; // en el pantano se camina lento
    const v = (j.corriendo ? CONFIG.velocidadCorrer * (tienePoder('marcha') ? 1.15 : 1) : j.apuntando ? CONFIG.velocidadApuntando : CONFIG.velocidad) * barro * Math.min(1, largo);
    if (j.corriendo && !tienePoder('marcha')) j.sed = Math.max(0, j.sed - dt * .9);
    // "Adelante" es hacia donde mira la cámara: giramos el movimiento con seno y coseno
    const adelante = -dy / largo, derecha = dx / largo, c = Math.cos(j.mira), s = Math.sin(j.mira);
    const mx = c * adelante - s * derecha, my = s * adelante + c * derecha;
    j.x += mx * v * dt; j.y += my * v * dt;
    if (j.golpe <= 0 && !j.linterna && !j.apuntando) j.cuerpo = Math.atan2(my, mx);
    j.paso += dt * v / 16;
    if (Math.floor(j.paso / Math.PI) !== Math.floor((j.paso - dt * v / 16) / Math.PI) && !j.alto) sonar('paso');
  }
  chocar(j, 12);

  if (j.golpe > 0 || j.linterna || j.apuntando) j.cuerpo = j.mira; // para pegar o alumbrar mira al frente
  if (raton.abajo) usarMano();

  for (const s of mundo.sitios) if (!s.descubierto && distancia(j, s) < s.r + 260) {
    s.descubierto = true;
    avisar(s.tipo === 'refugio' ? '¡El refugio de los que adoran al chamuco! Tienen lanzas.'
      : s.tipo === 'pantano' ? 'Pantano de Vargas, Paipa, Boyacá. Aquí cargaron los 14 lanceros de Rondón el 25 de julio de 1819. El monumento se hundió, y dos guardianes cuidan su cofre.'
      : s.tipo === 'mina' ? 'Encontraste la mina: aquí hay carbón para la fogata.'
      : s.tipo === 'hospital' ? 'Encontraste el hospital abandonado. Hay vendajes y kits en los estantes.'
      : `Encontraste ${ESTRUCTURAS[s.tipo].nombre}. ¡Busca el cofre!`);
  }
}

// ---- Las lanzas del monumento ----
function clavarLanza() {
  const j = jugador;
  j.lanza = false; j.clavadas++; j.espera = .6; sumarPuntos('lanza');
  sonar('ganar'); juego.sacudida = .4; particulas(mundo.base.x, mundo.base.y, 1.5, '#ffd27a', 40, 200);
  if (chamuco.visible) huir();
  const libres = Object.keys(PODERES).filter(id => !tienePoder(id)).sort(() => Math.random() - .5);
  if (libres.length) escogerPoder(libres.slice(0, 2)); // interfaz.js
}

// ---- Saltar: sube con impulso y la gravedad lo baja ----
function saltar() {
  const j = jugador;
  if (j.alto > 0 || j.esperaSalto > 0 || j.dentro || j.enBano > 0) return;
  j.velAlto = CONFIG.salto.fuerza; j.alto = .01; j.sed = Math.max(0, j.sed - .5); sonar('aire');
}
function moverSalto(dt) {
  const j = jugador; j.esperaSalto -= dt;
  if (j.alto <= 0) return;
  j.velAlto -= CONFIG.salto.gravedad * dt; j.alto += j.velAlto * dt;
  if (j.alto <= 0) { j.alto = 0; j.esperaSalto = CONFIG.salto.espera; sonar('paso'); }
}
const enElAire = () => jugador.alto > CONFIG.salto.altoParaEsquivar;

function apuntar(si) { // clic derecho, o el botón Apuntar en el celular
  jugador.apuntando = si && !jugador.dentro && armaEnMano().tipo === 'lejos';
  if (si && !jugador.apuntando && !jugador.dentro) avisar('Para apuntar necesitas un arma que dispare.');
}

// ---- Hambre, sed y baño ----
function actualizarNecesidades(dt) {
  const j = jugador, dia = CONFIG.segundosDeDia + CONFIG.segundosDeNoche;
  j.hambre = Math.max(0, j.hambre - 100 / (CONFIG.diasSinComer * dia) * dt);
  j.sed = Math.max(0, j.sed - 100 / (CONFIG.diasSinBeber * dia) * dt);
  j.bano = Math.min(100, j.bano + 100 / (CONFIG.diasSinBano * dia) * dt);

  const revisar = (nombre, malo, aviso) => {
    if (!malo) { j.relojDano[nombre] = 0; return; }
    if (j.relojDano[nombre] === 0) avisar(aviso);
    j.relojDano[nombre] += dt;
    if (j.relojDano[nombre] >= CONFIG.segundosEntreDanos) {
      j.relojDano[nombre] = 0.001;
      quitarVida(CONFIG.danoPorNecesidad, nombre);
      avisar(aviso);
    }
  };
  revisar('hambre', j.hambre <= 0, '¡Te mueres de hambre! Busca comida ya.');
  revisar('sed', j.sed <= 0, '¡Te estás desmayando de sed! Busca un lago.');
  revisar('bano', j.bano >= 100, ctl('¡No aguantas más! Ve junto a un árbol y pulsa B.', '¡No aguantas más! Ve junto a un árbol y toca Más, Baño.'));

  // Bien comido e hidratado se va curando
  if (j.hambre > 40 && j.sed > 40 && j.bano < 85) j.vida = Math.min(100, j.vida + dt * (tienePoder('aliento') ? 2.7 : .9));
}

function quitarVida(cantidad, causa) {
  const j = jugador;
  if (juego.estado !== 'jugando') return;
  j.vida -= cantidad; j.ultimoDano = causa;
  juego.sacudida = .35;
  if (causa !== 'chamuco') sonar('dolor');
  if (j.vida <= 0) { j.vida = 0; perder(causa); }
}

const proteccion = id => id ? EQUIPO[id].protege : 0;

// Un golpe de una criatura (la armadura protege, las necesidades no)
function golpearJugador(dano, causa) {
  if (jugador.invencible > 0 || jugador.dentro) return;
  if (enElAire()) { jugador.invencible = .3; return avisar('¡Lo esquivaste con un salto!'); }
  jugador.invencible = .6; jugador.enBano = 0;
  quitarVida(dano * (1 - proteccion(jugador.armadura)), causa);
}

function comer(indice) {
  const o = jugador.maleta[indice], d = OBJETOS[o.id];
  jugador.hambre = Math.min(100, jugador.hambre + d.hambre);
  jugador.sed = Math.min(100, jugador.sed + d.sed);
  jugador.bano = Math.min(100, jugador.bano + 5);
  jugador.maleta[indice] = null;
  sonar('comer');
  if (d.dano) { quitarVida(d.dano, 'carne'); avisar('¡Puaj! La carne cruda hace daño. Ásala en una fogata.'); }
  else jugador.vida = Math.min(100, jugador.vida + 4);
}

// ---- Clic: usar lo que hay en la mano ----
function usarMano() {
  const j = jugador, o = objetoEnMano(), arma = armaEnMano();
  if (j.espera > 0 || j.enBano > 0) return;
  if (o && OBJETOS[o.id].tipo === 'comida') { comer(j.elegido); j.espera = .5; return; }

  if (o && OBJETOS[o.id].tipo === 'curar') {
    if (j.vida > 99) { j.espera = .5; return avisar('Tu vida ya está completa.'); }
    j.vida = Math.min(100, j.vida + OBJETOS[o.id].vida); j.maleta[j.elegido] = null; j.espera = .5;
    sonar('alivio'); return avisar(`Usaste ${o.id === 'vendaje' ? 'un vendaje: +10% de vida' : 'el kit médico: vida completa'}.`);
  }
  if (o && OBJETOS[o.id].tipo === 'poner') { // torreta y barreras
    j.espera = .5;
    if (ponerDefensa(o.id) && --o.balas <= 0) j.maleta[j.elegido] = null;
    return;
  }

  if (arma.tipo === 'lejos') {
    if (o.recargando > 0) return;
    if (o.balas <= 0) { o.recargando = arma.recarga; return; }
    o.balas--; j.espera = arma.espera; j.golpe = .12;
    if (o.balas === 0) { o.recargando = arma.recarga; }
    const mejor = j.apuntando ? CONFIG.danoApuntando : 1, base = tactil ? ayudaDePunteria() : j.mira;
    for (let i = 0; i < (arma.perdigones || 1); i++) {
      const ang = base + (j.apuntando ? 0 : azar(-1, 1) * CONFIG.desvioSinApuntar) + (arma.perdigones ? (i - 2) * .06 : 0);
      mundo.disparos.push({
        x: j.x + Math.cos(ang) * 26, y: j.y + Math.sin(ang) * 26, ang,
        alto: alturaEn(j.x, j.y) + 1.05 + j.alto, // metros sobre el nivel cero
        v: arma.velocidad, dano: arma.dano * mejor * fuerza(), vida: arma.duracion || .75, id: o.id,
      });
    }
    sonar(o.id === 'canonLaser' ? 'laser' : arma.ruido ? 'disparo' : 'aire');
    if (arma.ruido) hacerRuido(j, arma.ruido);
    return;
  }

  // Golpe de cerca: alcanza lo que esté al frente y a la distancia del arma
  j.espera = arma.espera; j.golpe = .22;
  sonar('aire');
  const alFrente = (p, extra) => distancia(p, j) < arma.alcance + extra &&
    (distancia(p, j) < 24 || Math.abs(difAngulo(Math.atan2(p.y - j.y, p.x - j.x), j.mira)) < 1);
  let dio = false;
  for (const c of mundo.criaturas) if (alFrente(c, 14)) { herirCriatura(c, arma.dano * fuerza(), Math.atan2(c.y - j.y, c.x - j.x), false, true); dio = true; }
  if (chamuco.visible && alFrente(chamuco, 14)) { provocarChamuco(arma.dano * fuerza()); dio = true; }
  if (dio) return;

  const arbol = arbolesCerca(j).filter(a => alFrente(a, 16)).sort((a, b) => distancia(a, j) - distancia(b, j))[0];
  if (arbol) golpearArbol(arbol, arma.tala || 1);
}

// Con el dedo es difícil apuntar: el tiro se va hacia el enemigo que esté casi al frente
function ayudaDePunteria() {
  const j = jugador, angulo = c => Math.atan2(c.y - j.y, c.x - j.x), blancos = mundo.criaturas.filter(c => distancia(c, j) < 700);
  if (chamuco.visible) blancos.push(chamuco);
  const cerca = blancos.map(c => ({ ang: angulo(c), giro: Math.abs(difAngulo(angulo(c), j.mira)) })).sort((a, b) => a.giro - b.giro)[0];
  return cerca && cerca.giro < .2 ? cerca.ang : j.mira;
}

// Talar: cada golpe cuenta, y al llegar a golpesPorArbol el árbol cae
function golpearArbol(a, fuerza) {
  if (a.caido) return;
  a.temblor = .3; a.golpes += fuerza;
  sonar('madera'); particulas(a.x, a.y, 1.1, '#a5865c', 6);
  if (a.golpes >= CONFIG.golpesPorArbol) {
    talarArbol(a); sumarPuntos('arbol');
    for (let i = 0; i < CONFIG.maderaPorArbol; i++) soltar('madera', a.x + azar(-45, 45), a.y + azar(-45, 45));
    for (let i = 0; i < 2; i++) soltar('rama', a.x + azar(-50, 50), a.y + azar(-50, 50));
    for (let i = 0; i < a.frutas; i++) soltar(a.fruta, a.x + azar(-50, 50), a.y + azar(-50, 50));
    sonar('caida');
  } else avisar(`Talando: ${a.golpes} de ${CONFIG.golpesPorArbol}`);
}

// ---- La fogata y sus 5 niveles ----
const FUEGO_MAXIMO = CONFIG.nivelesFogata[CONFIG.nivelesFogata.length - 1];
const cabeEn = f => f.fuego < FUEGO_MAXIMO - 5;
function nivelFogata(f) { // busca el primer nivel donde quepa el fuego que tiene
  return f.fuego <= 0 ? 0 : CONFIG.nivelesFogata.findIndex(maximo => f.fuego <= maximo) + 1;
}
function alimentarFogata(f, con) {
  const j = jugador, antes = nivelFogata(f);
  if (!j[con]) return;
  j[con]--;
  if (con === 'carbon') f.carbon += CONFIG.segundosPorCarbon;
  else f.fuego = Math.min(FUEGO_MAXIMO, f.fuego + (con === 'madera' ? CONFIG.segundosPorMadera : CONFIG.segundosPorRama));
  sonar('asar'); particulas(f.x, f.y, .5, '#ffb14a', 14);
  const nivel = nivelFogata(f);
  if (con === 'carbon') avisar('Con carbón la fogata se apaga más despacio.');
  else if (nivel > antes) { sonar('moneda'); avisar(nivel === 5 ? '¡Fogata nivel 5, el máximo! Dura unos 5 minutos.' : `¡La fogata subió al nivel ${nivel}!`); }
}
function echarCarbon() { // tecla T
  const f = mundo.fogatas.find(f => distancia(f, jugador) < 74 && f.fuego > 0);
  if (!f || jugador.dentro) return;
  if (!jugador.carbon) return avisar('No tienes carbón. Hay una mina en el bosque.');
  alimentarFogata(f, 'carbon');
}

function recargar(dt) {
  for (const o of jugador.maleta) {
    if (o && o.recargando > 0) {
      o.recargando -= dt;
      if (o.recargando <= 0) { o.recargando = 0; o.balas = OBJETOS[o.id].balas; sonar('recarga'); }
    }
  }
}

function moverDisparos(dt) {
  for (const d of mundo.disparos) {
    d.vida -= dt;
    // Avanza en pasos cortos para que una bala rápida no atraviese a nadie
    for (let i = 0; i < 4 && d.vida > 0; i++) {
      d.x += Math.cos(d.ang) * d.v * dt / 4; d.y += Math.sin(d.ang) * d.v * dt / 4;
      const pies = d;
      if (d.de) { // es una flecha de un arquero: la paran el jugador y las barricadas
        if (distancia(d, jugador) < 20 && !jugador.dentro) { golpearJugador(d.dano, d.de); d.vida = 0; continue; }
        const b = mundo.defensas.find(q => esPared(q) && circulosBarrera(q).some(p => distancia(p, d) < 18));
        if (b) { d.vida = 0; particulas(d.x, d.y, 1, '#a5865c', 5); continue; }
      }
      const c = !d.de && mundo.criaturas.find(c => distancia(c, pies) < 26);
      if (c) { herirCriatura(c, d.dano, d.ang, OBJETOS[d.id].fuego, true); d.vida = 0; }
      else if (!d.de && chamuco.visible && distancia(chamuco, pies) < 34) { provocarChamuco(d.dano); d.vida = 0; }
      else if (arbolesCerca(d).some(a => distancia(a, d) < a.r) || paredEn(d)) {
        d.vida = 0; particulas(d.x, d.y, 1, '#8a6a48', 5);
      }
    }
  }
  mundo.disparos = mundo.disparos.filter(d => d.vida > 0);
}

// ---- Tecla E ----
// Mira qué hay cerca y devuelve { texto, hacer } con la acción disponible.
function buscarAccion() {
  const j = jugador;
  if (j.dentro) return { texto: 'Salir', hacer: salirDeCasa };
  if (j.enBano > 0) return null;
  const cerca = (lista, d) => lista.filter(o => distancia(o, j) < d).sort((a, b) => distancia(a, j) - distancia(b, j))[0];

  if (sePuedeLlamar() && distancia(mundo.base, j) < 200) return { texto: 'Llamar a Lucero por su nombre', hacer: llamarALucero };
  if (j.lanza && distancia(mundo.base, j) < 110) return { texto: 'Clavar la lanza en el monumento', hacer: clavarLanza };
  if (mundo.anselmo.trato !== 'echado' && distancia(mundo.anselmo, j) < 80) return { texto: 'Hablar con don Anselmo', hacer: hablarConAnselmo };
  const perdida = cerca(mundo.lanzas.filter(l => !l.tomada), 62);
  if (perdida) return { texto: 'Tomar la lanza perdida', hacer: () => {
    if (j.lanza) return avisar('Solo puedes cargar una. Primero llévala al monumento.');
    perdida.tomada = true; j.lanza = true; sonar('cofre'); hacerRuido(perdida, 420);
    leerNota(); // historia.js
  } };

  const suelto = cerca(mundo.suelo, 46);
  if (suelto) return { texto: 'Recoger ' + nombreDe(suelto.id), hacer: () => recoger(suelto) };

  const planta = cerca(mundo.plantas.filter(p => p.llena), 46);
  if (planta) return { texto: 'Recoger ' + nombreDe(planta.tipo), hacer: () => { if (guardarEnMaleta(planta.tipo)) { planta.llena = false; mundo.cambio = true; sonar('recoger'); } } };

  const cofre = cerca(mundo.cofres.filter(c => !c.abierto), 62);
  if (cofre) return { texto: 'Saquear el cofre', hacer: () => abrirCofre(cofre) };

  const veta = cerca(mundo.vetas.filter(v => v.carbon > 0), 72);
  if (veta) return { texto: 'Picar carbón', hacer: () => {
    if (j.espera > 0) return;
    veta.carbon--; j.carbon++; j.espera = .4; j.golpe = .22; mundo.cambio = true;
    if (Math.random() < CONFIG.suerteDiamanteMina) ganarDiamantes(1);
    sonar('piedra'); particulas(veta.x, veta.y, .8, '#33353a', 9);
  } };

  const f = cerca(mundo.fogatas, 74);
  if (f) {
    const cruda = j.maleta.findIndex(o => o && o.id === 'carneCruda');
    if (f.fuego > 0 && cruda >= 0) return { texto: 'Asar la carne', hacer: () => { j.maleta[cruda] = crearObjeto('carneAsada'); sonar('asar'); } };
    if (cabeEn(f) && (j.madera || j.ramas)) return {
      texto: (f.fuego > 0 ? 'Echar ' : 'Volver a prender con ') + (j.madera ? 'madera' : 'una rama') + (j.carbon && f.fuego > 0 && !tactil ? '   ·   T  Echar carbón' : ''),
      hacer: () => alimentarFogata(f, j.madera ? 'madera' : 'ramas'),
    };
    if (f.fuego <= 0) return { texto: 'Necesitas ramas o madera', hacer: () => avisar('No tienes ramas ni madera.') };
    if (j.carbon) return { texto: 'Echar carbón', hacer: () => alimentarFogata(f, 'carbon') };
  }

  const d = cerca(mundo.defensas, 62);
  if (d) return { texto: 'Recoger ' + nombreDe(d.tipo), hacer: () => {
    const ya = j.maleta.find(o => o && o.id === d.tipo); // si ya lleva barreras, las suma
    if (ya) ya.balas++; else if (!guardarEnMaleta(d.tipo, 1)) return;
    mundo.defensas.splice(mundo.defensas.indexOf(d), 1); sonar('recoger');
  } };

  const casa = mundo.casa;
  if (casa && distancia(casa, j) < 100 + casa.nivel * 34) return { texto: 'Entrar a tu ' + CONFIG.casas[casa.nivel].nombre.toLowerCase(), hacer: entrarACasa };

  const arbol = cerca(arbolesCerca(j).filter(a => a.frutas > 0), 60);
  if (arbol) return { texto: 'Coger ' + nombreDe(arbol.fruta), hacer: () => { if (guardarEnMaleta(arbol.fruta)) { arbol.frutas--; mundo.cambio = true; sonar('recoger'); } } };

  if (enAgua(j, 34)) return { texto: 'Beber agua', hacer: () => {
    if (j.sed > 97) return avisar('Ya no tienes sed.');
    j.sed = Math.min(100, j.sed + 25); j.bano = Math.min(100, j.bano + 5); sonar('beber');
  } };
  return null;
}

function nombreDe(id) {
  if (id === 'rama' || id === 'madera') return id;
  if (id === 'carbon') return 'carbón';
  return (OBJETOS[id] || EQUIPO[id]).nombre.toLowerCase();
}

function recoger(o) {
  if (o.id === 'rama') jugador.ramas++;
  else if (o.id === 'madera') jugador.madera++;
  else if (o.id === 'carbon') jugador.carbon += 2;
  else if (EQUIPO[o.id]) { if (!ponerseEquipo(o.id)) return; }
  else if (!guardarEnMaleta(o.id, o.balas)) return;
  mundo.suelo.splice(mundo.suelo.indexOf(o), 1); mundo.cambio = true;
  sonar('recoger');
}

const leSirve = id => !EQUIPO[id] || (id === 'sacoBueno' ? !jugador.saco : EQUIPO[id].protege > proteccion(jugador.armadura));

function ponerseEquipo(id) { // devuelve false si ya tiene uno igual o mejor
  if (!leSirve(id)) { avisar('Ya llevas uno igual o mejor.'); return false; }
  if (id === 'sacoBueno') {
    jugador.saco = true;
    for (let i = 0; i < EQUIPO.sacoBueno.espacios; i++) jugador.maleta.push(null);
    avisar(`¡Un saco bueno! Ahora te caben ${jugador.maleta.length} cosas.`);
  } else {
    jugador.armadura = id;
    avisar(`Te pusiste la ${nombreDe(id)}: los golpes duelen ${Math.round(EQUIPO[id].protege * 100)}% menos.`);
  }
  return true;
}

function soltarDeLaMano() { // tecla G
  const o = objetoEnMano();
  if (!o || jugador.dentro) return;
  soltar(o.id, jugador.x + Math.cos(jugador.mira) * 34, jugador.y + Math.sin(jugador.mira) * 34, o.balas);
  jugador.maleta[jugador.elegido] = null;
}

function abrirCofre(c) {
  c.abierto = true; sonar('cofre'); sumarPuntos('cofre');
  if (c.diamantes) ganarDiamantes(c.diamantes);
  const id = sortear(c.premios);
  soltar(id, c.x, c.y + 38);
  avisar(`Del cofre salió: ${nombreDe(id)}.`);
}

// Saca un solo premio. Cada uno tiene tantas boletas como diga su número, y no
// entran al sorteo las armaduras ni el saco que ya no le sirven al jugador.
function sortear(premios) {
  const posibles = Object.keys(premios).filter(leSirve);
  let boleta = Math.random() * posibles.reduce((suma, id) => suma + premios[id], 0);
  return posibles.find(id => (boleta -= premios[id]) < 0) || posibles[0];
}

function ganarDiamantes(n) { // se guardan de una vez, aunque pierdas la partida
  progreso.diamantes += n; guardarProgreso(); sonar('moneda');
  avisar(`¡Encontraste ${n === 1 ? 'un diamante' : n + ' diamantes'}! Úsalo en Extras.`);
}

function irAlBano() { // tecla B
  const j = jugador;
  if (j.dentro || j.enBano > 0) return;
  if (j.bano < 15) return avisar('Todavía no tienes ganas.');
  if (!arbolesCerca(j).some(a => distancia(a, j) < 80)) return avisar('Aquí no: busca un árbol para taparte.');
  j.enBano = 2.5;
}

// ---- Construir ----
function lugarParaConstruir(radio) {
  const j = jugador;
  const p = { x: j.x + Math.cos(j.mira) * (radio + 40), y: j.y + Math.sin(j.mira) * (radio + 40) };
  if (enAgua(p, radio) || paredEn(p) || Math.hypot((p.x - mundo.avion.x) / 200, (p.y - mundo.avion.y) / 70) < 1) return null;
  if (arbolesCerca(p).some(a => distancia(a, p) < radio + 10)) return null;
  if (mundo.fogatas.some(f => distancia(f, p) < radio + 30)) return null;
  if (mundo.casa && distancia(mundo.casa, p) < radio + 80) return null;
  if (mundo.columnas.some(c => distancia(c, p) < c.r + radio) || mundo.cofres.some(c => distancia(c, p) < radio + 30) || mundo.defensas.some(d => distancia(d, p) < radio + 34)) return null;
  return p;
}

// Ramas y madera juntas: un tronco cuenta como 4 ramas
const material = () => jugador.ramas + jugador.madera * CONFIG.ramasPorMadera;
function gastarMaterial(costo) {
  const ramas = Math.min(jugador.ramas, costo); // primero gasta las ramas
  jugador.ramas -= ramas;
  const troncos = Math.ceil((costo - ramas) / CONFIG.ramasPorMadera);
  jugador.madera -= troncos;
  jugador.ramas += troncos * CONFIG.ramasPorMadera - (costo - ramas); // y devuelve lo que sobre
}

function construirFogata() {
  const costo = CONFIG.ramasFogata;
  if (material() < costo) return avisar(`Te faltan ${costo - material()} ramas.`);
  const p = lugarParaConstruir(16);
  if (!p) return avisar('Aquí no hay espacio. Busca un claro.');
  gastarMaterial(costo);
  mundo.fogatas.push({ x: p.x, y: p.y, fuego: 40, carbon: 0 });
  sonar('asar'); avisar('La prendiste con tu encendedor. Al chamuco no le gusta la luz.');
}

function construirCasa() { // la primera vez hace la choza; después la agranda
  const nivel = mundo.casa ? mundo.casa.nivel + 1 : 0;
  const datos = CONFIG.casas[nivel];
  if (!datos) return;
  if (material() < datos.ramas) return avisar(`Te faltan ${datos.ramas - material()} ramas. Cada tronco vale por ${CONFIG.ramasPorMadera}.`);
  if (!mundo.casa) {
    const p = lugarParaConstruir(50);
    if (!p) return avisar('Aquí no cabe. Busca un claro sin árboles.');
    mundo.casa = { x: p.x, y: p.y, nivel: 0, guardado: [], puerta: 0 };
  }
  gastarMaterial(datos.ramas);
  const casa = mundo.casa;
  casa.nivel = nivel; casa.puerta = datos.resistencia;
  while (casa.guardado.length < datos.espacios) casa.guardado.push(null);
  sonar('madera'); particulas(casa.x, casa.y, 1.5, '#a5865c', 30, 160);
  avisar(`¡${datos.nombre} lista! Acércate para entrar.`);
}

function entrarACasa() {
  jugador.dentro = true; jugador.linterna = false; jugador.apuntando = false; jugador.andando = false;
  sonar('madera'); mostrarCasa(); soltarMouse();
}
function salirDeCasa() {
  const c = mundo.casa;
  jugador.dentro = false; jugador.durmiendo = false; if (juego.estado === 'jugando') atraparMouse();
  jugador.x = c.x; jugador.y = c.y + 74 + c.nivel * 30;
  sonar('madera'); mostrarCasa();
}
