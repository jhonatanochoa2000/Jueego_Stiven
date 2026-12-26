// =====================================================================
// criaturas.js  ·  ANIMALES Y GUARDIANES DE LAS PIELES
// Todas siguen las mismas reglas; lo que cambia son sus datos en config.js
//
// Para jugar con estrategia:
//  - Ven bien hacia adelante y mal hacia atrás: llega por la espalda, sin correr.
//  - Si no te han visto (alerta = 0), tu golpe vale doble.
//  - Las armas de fuego hacen ruido y atraen a los que estén cerca.
//  - El guardián con escudo solo se puede herir por detrás o cuando ataca.
// =====================================================================

function crearCriatura(tipo, x, y) {
  return { tipo, x, y, casaX: x, casaY: y, vida: CRIATURAS[tipo].vida, paso: azar(0, 6), andando: false,
    ang: azar(0, 6.28), reloj: azar(0, 3), preparando: 0, descanso: 0, dolor: 0, asustada: 0,
    alerta: 0,      // segundos que le quedan buscándote
    aviso: 0,       // muestra el signo ! sobre su cabeza
    busca: null,    // sitio de donde vino un ruido
    atrapada: 0,    // segundos dentro de una trampa
    asalto: false,  // true = vino de noche por ti
  };
}

const esSecta = c => CRIATURAS[c.tipo].secta;

function actualizarCriaturas(dt) {
  const j = jugador;
  for (const c of mundo.criaturas) {
    const d = CRIATURAS[c.tipo], dist = distancia(c, j);
    if (dist > 1500 && !c.asalto && !c.ruta) continue; // las que están muy lejos descansan: ahorra trabajo
    c.dolor -= dt; c.descanso -= dt; c.asustada -= dt; c.reloj -= dt; c.alerta -= dt; c.aviso -= dt;
    if (c.atrapada > 0) { c.atrapada -= dt; c.andando = false; continue; }
    const haciaJugador = Math.atan2(j.y - c.y, j.x - c.x);
    let v = 0;

    if (c.preparando > 0) {
      // Está levantando el arma o la garra: da tiempo de esquivar
      c.preparando -= dt;
      if (c.preparando <= 0) {
        c.descanso = d.dispara ? 1.8 : 1;
        if (d.dispara) dispararFlecha(c, d);
        else if (dist < d.alcance + 14) golpearJugador(d.dano, c.tipo);
      }
    } else if (d.huye) {
      if (dist < d.vision && !j.dentro) c.asustada = 1.2;
      if (c.asustada > 0) { c.ang = haciaJugador + Math.PI + Math.sin(c.paso * .3) * .4; v = d.velocidad; }
      else v = pasear(c, d);
    } else {
      const casaLejos = d.secta && !c.asalto && !c.ruta && Math.hypot(c.x - c.casaX, c.y - c.casaY) > 520;
      if (loVe(c, d, dist, haciaJugador) && !casaLejos) {
        if (c.alerta <= 0) { c.aviso = 1; if (d.secta) sonar('alerta'); }
        c.alerta = 5; c.busca = null; c.ang = haciaJugador; v = d.velocidad;
        if (dist < d.alcance) {
          v = 0;
          if (c.descanso <= 0) c.preparando = d.dispara ? .8 : d.escudo ? .7 : .45;
          else if (d.dispara && dist < 150) { c.ang = haciaJugador + Math.PI; v = d.velocidad * .8; } // el arquero no te deja acercar
        }
        if (c.asalto) golpearPared(c);
      } else if (casaLejos) { c.ang = Math.atan2(c.casaY - c.y, c.casaX - c.x); v = d.velocidad; }
      else if (c.asalto) v = asaltarCasa(c, d);
      else if (c.busca) { // va a mirar qué sonó
        c.ang = Math.atan2(c.busca.y - c.y, c.busca.x - c.x); v = d.velocidad * .75;
        if (distancia(c, c.busca) < 60 || c.alerta <= 0) c.busca = null;
      } else if (c.ruta) v = patrullar(c, d);
      else v = pasear(c, d);
    }

    c.andando = v > 0;
    if (v > 0) {
      c.x += Math.cos(c.ang) * v * dt; c.y += Math.sin(c.ang) * v * dt; c.paso += dt * v / 14;
    } else if (c.preparando > 0) c.ang = haciaJugador;
    chocar(c, c.tipo === 'mamut' ? 40 : 12);
  }
}

// ¿Se dio cuenta de que estás ahí?
function loVe(c, d, dist, haciaJugador) {
  const j = jugador;
  if (j.dentro || (!d.secta && fuegoCercano(j))) return false; // los animales le temen al fuego
  if (c.asalto) return true;
  if (c.tipo === 'mamut') return c.alerta > 0 && dist < 500; // solo si lo molestas
  const deFrente = Math.abs(difAngulo(haciaJugador, c.ang)) < 1.25;
  return dist < d.vision * (j.lanza ? LANZAS.visionExtra : 1) * (c.alerta > 0 ? 1.5 : deFrente ? 1 : j.corriendo ? .8 : .3);
}

function pasear(c, d) { // camina un rato, para un rato
  if (c.reloj <= 0) {
    c.reloj = azar(1.5, 4); c.quieta = Math.random() < .5;
    const lejos = Math.hypot(c.x - c.casaX, c.y - c.casaY) > 180;
    c.ang = lejos ? Math.atan2(c.casaY - c.y, c.casaX - c.x) : azar(0, 6.28);
  }
  return c.quieta ? 0 : d.velocidad * .3;
}

function patrullar(c, d) { // el grupo va de una estructura a otra
  const m = c.ruta.meta, meta = { x: m.x + c.puesto, y: m.y + m.r + 130 };
  if (distancia(c, meta) < 90) c.ruta.meta = elegir(mundo.sitios.filter(s => ESTRUCTURAS[s.tipo]).slice(1));
  c.ang = Math.atan2(meta.y - c.y, meta.x - c.x) + Math.sin(c.paso * .05) * .3; // el vaivén evita que se atasque
  return d.velocidad * .45;
}

// ---- El asalto de la noche ----
function asaltarCasa(c, d) { // estás adentro: van a la puerta
  if (!jugador.dentro) return 0;
  const casa = mundo.casa, puerta = { x: casa.x, y: casa.y + 74 + casa.nivel * 30 };
  c.ang = Math.atan2(puerta.y - c.y, puerta.x - c.x); golpearPared(c);
  if (distancia(c, puerta) > 55) return d.velocidad;
  if (c.descanso <= 0) { c.descanso = 2; golpearPuerta(.05); }
  return 0;
}
function golpearPuerta(fuerza) { // devuelve true si la rompió
  const casa = mundo.casa, puerta = { x: casa.x, y: casa.y + 74 + casa.nivel * 30 };
  casa.puerta -= fuerza; jugador.durmiendo = false;
  sonar(fuerza < 1 ? 'madera' : 'rasguno'); particulas(puerta.x, puerta.y, 1.2, '#a5865c', 12); juego.sacudida = .25;
  mostrarCasa();
  if (casa.puerta > .01) { avisar(fuerza < 1 ? '¡Están golpeando la puerta!' : 'Está rasguñando la puerta... ¡necesitas una fogata afuera!'); return false; }
  casa.puerta = CONFIG.casas[casa.nivel].resistencia;
  avisar(fuerza < 1 ? '¡Los guardianes rompieron la puerta!' : '¡El chamuco rompió la puerta!');
  salirDeCasa(); return true;
}

// Los enemigos llegan en dos grupos: uno al comenzar la noche y otro a la mitad
function listaAsalto(noche) {
  const ultima = Math.max(...Object.keys(ASALTOS)), lista = ASALTOS[Math.min(noche, ultima)] || [];
  let todos = noche <= ultima ? lista : [...lista, ...new Array(noche - ultima).fill('sectario')];
  if (mundo.anselmo.trato === 'echado' && lista.length) todos = [...todos, 'sectario']; // los avisó
  return tienePoder('guardia') ? todos.slice(1) : todos;
}
function actualizarAsalto(antes, ahora) {
  const lista = listaAsalto(juego.dia), mitad = Math.ceil(lista.length / 2), inicio = CONFIG.segundosDeDia;
  const paso = s => antes < inicio + s && ahora >= inicio + s;
  if (paso(12)) llegarAsalto(lista.slice(0, mitad)); else if (paso(38)) llegarAsalto(lista.slice(mitad));
}
function llegarAsalto(tipos) {
  if (!tipos.length) return;
  const centro = jugador.dentro ? mundo.casa : jugador;
  let p, ang;
  for (let i = 0; i < 30; i++) {
    ang = azar(0, 6.28); p = { x: centro.x + Math.cos(ang) * 850, y: centro.y + Math.sin(ang) * 850 };
    if (!enAgua(p, 60) && Math.min(p.x, p.y) > 100 && Math.max(p.x, p.y) < CONFIG.tamanoMundo - 100) break;
  }
  tipos.forEach((tipo, i) => mundo.criaturas.push({ ...crearCriatura(tipo, p.x + i * 45, p.y + (i % 2) * 45), asalto: true }));
  const lado = ['el oriente', 'el sur', 'el occidente', 'el norte'][(Math.round(ang / (Math.PI / 2)) + 4) % 4];
  sonar('cuerno'); avisar(`¡Asalto! Vienen ${tipos.length} guardianes desde ${lado}.`);
}

// ---- Ruido y flechas ----
function hacerRuido(p, radio) {
  for (const c of mundo.criaturas) if ((esSecta(c) || c.tipo === 'lobo') && distancia(c, p) < radio) {
    if (c.alerta <= 0) c.aviso = 1;
    c.alerta = Math.max(c.alerta, 8); c.busca = { x: p.x, y: p.y };
  }
}
function dispararFlecha(c, d) {
  const ang = Math.atan2(jugador.y - c.y, jugador.x - c.x) + azar(-.06, .06);
  mundo.disparos.push({ x: c.x + Math.cos(ang) * 24, y: c.y + Math.sin(ang) * 24, ang, alto: alturaEn(c.x, c.y) + 1.2, v: 430, dano: d.dano, vida: 1.1, id: 'flecha', de: c.tipo });
  sonar('aire');
}

// "propio" = true cuando el golpe es del jugador (no del perro ni de la torreta)
function herirCriatura(c, dano, ang, conFuego = false, propio = false) {
  const d = CRIATURAS[c.tipo];
  if (propio && !d.huye && c.alerta <= 0) { dano *= CONFIG.danoSorpresa; avisar('¡Ataque sorpresa! Doble daño.'); }
  else if (d.escudo && c.preparando <= 0 && !(c.atrapada > 0) && Math.abs(difAngulo(ang + Math.PI, c.ang)) < 1) {
    dano *= .15; sonar('piedra'); if (propio) avisar('Su escudo lo cubre. Rodéalo, o pégale cuando levante el mazo.');
  }
  c.vida -= dano; c.dolor = .2; c.asustada = 4; c.alerta = Math.max(c.alerta, 6);
  if (!d.escudo) { c.preparando = 0; c.x += Math.cos(ang) * 14; c.y += Math.sin(ang) * 14; }
  sonar('golpe'); particulas(c.x, c.y, .8, '#e8dcc0', 6);
  if (c.vida > 0) return;
  sumarPuntos('criatura');
  // Sin sangre: desaparece en una nube de humo
  particulas(c.x, c.y, .6, '#cfd3cc', 26, 140);
  mundo.criaturas.splice(mundo.criaturas.indexOf(c), 1);
  for (let i = 0; i < d.carne; i++) soltar(conFuego ? 'carneAsada' : 'carneCruda', c.x + azar(-22, 22), c.y + azar(-8, 12));
  if (d.suelta && Math.random() < d.suerte) soltar(d.suelta, c.x, c.y);
}
