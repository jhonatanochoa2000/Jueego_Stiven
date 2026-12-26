// =====================================================================
// jugador.js  ·  EL SOBREVIVIENTE
// Movimiento, maleta, hambre/sed/baño, ataques y la tecla E.
// =====================================================================

let jugador;

function crearJugador(idClase) {
  const clase = CLASES[idClase];
  jugador = {
    x: CONFIG.tamanoMundo / 2, y: CONFIG.tamanoMundo / 2 + 60,
    clase: idClase, vida: 100, armadura: false,
    hambre: CONFIG.hambreInicial, sed: CONFIG.sedInicial, bano: CONFIG.banoInicial,
    relojDano: { hambre: 0, sed: 0, bano: 0 }, // cuentan los segundos hasta el próximo daño
    maleta: new Array(clase.espacios).fill(null), // null = espacio vacío
    elegido: 0,        // espacio de la maleta que tiene en la mano
    ramas: 0,
    linterna: false, bateria: 100,
    mira: 0,           // ángulo hacia donde apunta el mouse
    lado: 1, andando: false, paso: 0,
    espera: 0, golpe: 0, invencible: 0,
    dentro: false, durmiendo: false,
    enBano: 0,         // segundos que faltan para terminar en el baño
    ultimoDano: '',    // sirve para saber de qué murió
  };
  clase.objetos.forEach((id, i) => { jugador.maleta[i] = crearObjeto(id); });
}

function crearObjeto(id, balas) {
  const datos = OBJETOS[id];
  return { id, balas: balas ?? datos.balas, recargando: 0 };
}

const objetoEnMano = () => jugador.maleta[jugador.elegido];
function armaEnMano() {
  const o = objetoEnMano();
  return o && OBJETOS[o.id].tipo !== 'comida' ? OBJETOS[o.id] : PUNO;
}

function guardarEnMaleta(id, balas) { // devuelve false si no cabe
  const libre = jugador.maleta.indexOf(null);
  if (libre < 0) { avisar('Tu maleta está llena. Suelta algo con G.'); return false; }
  jugador.maleta[libre] = crearObjeto(id, balas);
  return true;
}

function actualizarJugador(dt) {
  const j = jugador;
  j.espera -= dt; j.golpe -= dt; j.invencible -= dt;
  actualizarNecesidades(dt);
  recargar(dt);

  // La linterna gasta batería de noche y se carga sola de día
  if (j.linterna && !j.dentro) {
    j.bateria -= dt * 2.6;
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
  let dx = (teclas.KeyD || teclas.ArrowRight ? 1 : 0) - (teclas.KeyA || teclas.ArrowLeft ? 1 : 0);
  let dy = (teclas.KeyS || teclas.ArrowDown ? 1 : 0) - (teclas.KeyW || teclas.ArrowUp ? 1 : 0);
  const largo = Math.hypot(dx, dy);
  j.andando = largo > 0;
  if (j.andando) {
    const corre = teclas.ShiftLeft || teclas.ShiftRight;
    const v = corre ? CONFIG.velocidadCorrer : CONFIG.velocidad;
    if (corre) j.sed = Math.max(0, j.sed - dt * .9);
    j.x += dx / largo * v * dt; j.y += dy / largo * v * dt;
    j.paso += dt * v / 16;
    if (Math.floor(j.paso / Math.PI) !== Math.floor((j.paso - dt * v / 16) / Math.PI)) sonar('paso');
  }
  chocar(j, 12);

  j.mira = Math.atan2(raton.y - (j.y - 26), raton.x - j.x);
  j.lado = Math.cos(j.mira) < 0 ? -1 : 1;
  if (raton.abajo || teclas.Space) usarMano();

  if (!mundo.campamento.descubierto && distancia(j, mundo.campamento) < 480) {
    mundo.campamento.descubierto = true;
    avisar('Encontraste el refugio de los que adoran al chamuco. ¡Tienen lanzas!');
  }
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
  revisar('bano', j.bano >= 100, '¡No aguantas más! Ve junto a un árbol y pulsa B.');

  // Bien comido e hidratado se va curando
  if (j.hambre > 40 && j.sed > 40 && j.bano < 85) j.vida = Math.min(100, j.vida + dt * .9);
}

function quitarVida(cantidad, causa) {
  const j = jugador;
  if (juego.estado !== 'jugando') return;
  j.vida -= cantidad; j.ultimoDano = causa;
  juego.sacudida = .35;
  if (causa !== 'chamuco') sonar('dolor');
  if (j.vida <= 0) { j.vida = 0; perder(causa); }
}

// Un golpe de una criatura (la armadura protege, las necesidades no)
function golpearJugador(dano, causa) {
  if (jugador.invencible > 0 || jugador.dentro) return;
  jugador.invencible = .6; jugador.enBano = 0;
  quitarVida(jugador.armadura ? dano * .6 : dano, causa);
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

  if (arma.tipo === 'lejos') {
    if (o.recargando > 0) return;
    if (o.balas <= 0) { o.recargando = arma.recarga; return; }
    o.balas--; j.espera = arma.espera; j.golpe = .12;
    if (o.balas === 0) { o.recargando = arma.recarga; }
    mundo.disparos.push({
      x: j.x + Math.cos(j.mira) * 26, y: j.y - 26 + Math.sin(j.mira) * 26, ang: j.mira,
      v: arma.velocidad, dano: arma.dano, vida: .75, id: o.id,
    });
    sonar(o.id === 'canonLaser' ? 'laser' : o.id === 'shuriken' ? 'aire' : 'disparo');
    return;
  }

  // Golpe de cerca: alcanza lo que esté al frente y a la distancia del arma
  j.espera = arma.espera; j.golpe = .22;
  sonar('aire');
  const alFrente = (p, extra) => distancia(p, j) < arma.alcance + extra &&
    (distancia(p, j) < 24 || Math.abs(difAngulo(Math.atan2(p.y - j.y, p.x - j.x), j.mira)) < 1);
  let dio = false;
  for (const c of mundo.criaturas) if (alFrente(c, 14)) { herirCriatura(c, arma.dano, j.mira); dio = true; }
  if (chamuco.visible && alFrente(chamuco, 14)) { provocarChamuco(); dio = true; }
  if (dio) return;

  const arbol = mundo.arboles.find(a => alFrente(a, 12));
  if (arbol) golpearArbol(arbol, arma.tala || 1);
}

function golpearArbol(a, fuerza) {
  a.temblor = .3; a.golpes += fuerza;
  sonar('madera'); particulas(a.x, a.y - 40, '#6d8a4a', 4);
  if (a.golpes >= 3) {
    a.golpes = 0;
    if (a.ramas > 0) { a.ramas--; soltar('rama', a.x + azar(-30, 30), a.y + azar(20, 34)); }
    else avisar('Este árbol ya no tiene ramas sueltas. Prueba otro.');
  }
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
      const pies = { x: d.x, y: d.y + 22 };
      const c = mundo.criaturas.find(c => distancia(c, pies) < 26);
      if (c) { herirCriatura(c, d.dano, d.ang); d.vida = 0; }
      else if (chamuco.visible && distancia(chamuco, pies) < 34) { provocarChamuco(); d.vida = 0; }
      else if (mundo.arboles.some(a => Math.abs(a.x - pies.x) < 12 && Math.abs(a.y - pies.y) < 12)) {
        d.vida = 0; particulas(d.x, d.y, '#8a6a48', 4);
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

  const suelto = cerca(mundo.suelo, 46);
  if (suelto) return { texto: 'Recoger ' + nombreDe(suelto.id), hacer: () => recoger(suelto) };

  const planta = cerca(mundo.plantas.filter(p => p.llena), 46);
  if (planta) return { texto: 'Recoger ' + nombreDe(planta.tipo), hacer: () => { if (guardarEnMaleta(planta.tipo)) { planta.llena = false; sonar('recoger'); } } };

  const cofre = cerca(mundo.cofres.filter(c => !c.abierto), 62);
  if (cofre) return { texto: 'Saquear el cofre', hacer: () => abrirCofre(cofre) };

  const f = cerca(mundo.fogatas, 74);
  if (f) {
    const cruda = j.maleta.findIndex(o => o && o.id === 'carneCruda');
    if (f.fuego > 0 && cruda >= 0) return { texto: 'Asar la carne', hacer: () => { j.maleta[cruda] = crearObjeto('carneAsada'); sonar('asar'); } };
    if (f.fuego < CONFIG.fuegoMaximo - 3) return {
      texto: f.fuego > 0 ? 'Echar una rama al fuego' : 'Volver a prender la fogata (1 rama)',
      hacer: () => {
        if (j.ramas < 1) return avisar('No tienes ramas.');
        j.ramas--; f.fuego = Math.min(CONFIG.fuegoMaximo, f.fuego + CONFIG.segundosPorRama);
        sonar('asar'); particulas(f.x, f.y - 10, '#ffb14a', 8);
      },
    };
  }

  const casa = mundo.casa;
  if (casa && distancia(casa, j) < 78 + casa.nivel * 16) return { texto: 'Entrar a tu ' + CONFIG.casas[casa.nivel].nombre.toLowerCase(), hacer: entrarACasa };

  const arbol = cerca(mundo.arboles.filter(a => a.frutas > 0), 56);
  if (arbol) return { texto: 'Coger ' + nombreDe(arbol.fruta), hacer: () => { if (guardarEnMaleta(arbol.fruta)) { arbol.frutas--; arbol.temblor = .2; sonar('recoger'); } } };

  if (enAgua(j, 34)) return { texto: 'Beber agua', hacer: () => {
    if (j.sed > 97) return avisar('Ya no tienes sed.');
    j.sed = Math.min(100, j.sed + 25); j.bano = Math.min(100, j.bano + 5); sonar('beber');
  } };
  return null;
}

function nombreDe(id) {
  if (id === 'rama') return 'rama';
  if (id === 'armadura') return 'armadura';
  return OBJETOS[id].nombre.toLowerCase();
}

function recoger(o) {
  if (o.id === 'rama') jugador.ramas++;
  else if (o.id === 'armadura') { jugador.armadura = true; avisar('Te pusiste la armadura: los golpes duelen menos.'); }
  else if (!guardarEnMaleta(o.id, o.balas)) return;
  mundo.suelo.splice(mundo.suelo.indexOf(o), 1);
  sonar('recoger');
}

function soltarDeLaMano() { // tecla G
  const o = objetoEnMano();
  if (!o || jugador.dentro) return;
  soltar(o.id, jugador.x + jugador.lado * 26, jugador.y + 8, o.balas);
  jugador.maleta[jugador.elegido] = null;
}

function abrirCofre(c) {
  c.abierto = true; sonar('cofre');
  c.contenido.forEach((id, i) => soltar(id, c.x - 34 + i * 34, c.y + 34));
}

function irAlBano() { // tecla B
  const j = jugador;
  if (j.dentro || j.enBano > 0) return;
  if (j.bano < 15) return avisar('Todavía no tienes ganas.');
  if (!mundo.arboles.some(a => distancia(a, j) < 70)) return avisar('Aquí no: busca un árbol para taparte.');
  j.enBano = 2.5;
}

// ---- Construir ----
function lugarParaConstruir(radio) {
  const j = jugador;
  const p = { x: j.x + j.lado * (radio + 26), y: j.y };
  if (!lugarLibre(p, radio) || distancia(p, mundo.avion) < 110 + radio) return null;
  if (mundo.arboles.some(a => distancia(a, p) < radio + 10)) return null;
  if (mundo.fogatas.some(f => distancia(f, p) < radio + 30)) return null;
  if (mundo.casa && distancia(mundo.casa, p) < radio + 80) return null;
  return p;
}

function construirFogata() {
  const costo = CONFIG.ramasFogata;
  if (jugador.ramas < costo) return avisar(`Te faltan ${costo - jugador.ramas} ramas.`);
  const p = lugarParaConstruir(16);
  if (!p) return avisar('Aquí no hay espacio. Busca un claro.');
  jugador.ramas -= costo;
  mundo.fogatas.push({ x: p.x, y: p.y, fuego: 35 });
  sonar('asar'); avisar('La prendiste con tu encendedor. Al chamuco no le gusta la luz.');
}

function construirCasa() { // la primera vez hace la choza; después la agranda
  const nivel = mundo.casa ? mundo.casa.nivel + 1 : 0;
  const datos = CONFIG.casas[nivel];
  if (!datos) return;
  if (jugador.ramas < datos.ramas) return avisar(`Te faltan ${datos.ramas - jugador.ramas} ramas.`);
  if (!mundo.casa) {
    const p = lugarParaConstruir(50);
    if (!p) return avisar('Aquí no cabe. Busca un claro sin árboles.');
    mundo.casa = { x: p.x, y: p.y, nivel: 0, guardado: [], puerta: 0 };
  }
  jugador.ramas -= datos.ramas;
  const casa = mundo.casa;
  casa.nivel = nivel; casa.puerta = datos.resistencia;
  while (casa.guardado.length < datos.espacios) casa.guardado.push(null);
  sonar('madera'); particulas(casa.x, casa.y - 30, '#a5865c', 24, 160);
  avisar(`¡${datos.nombre} lista! Entra con E.`);
}

function entrarACasa() {
  jugador.dentro = true; jugador.linterna = false; jugador.andando = false;
  sonar('madera'); mostrarCasa();
}
function salirDeCasa() {
  const c = mundo.casa;
  jugador.dentro = false; jugador.durmiendo = false;
  jugador.x = c.x; jugador.y = c.y + 48 + c.nivel * 14;
  sonar('madera'); mostrarCasa();
}
