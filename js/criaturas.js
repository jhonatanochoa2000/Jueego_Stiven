// =====================================================================
// criaturas.js  ·  ANIMALES Y GUARDIANES DE LAS PIELES
// Todas siguen las mismas reglas; lo que cambia son sus datos en config.js
// =====================================================================

function crearCriatura(tipo, x, y) {
  return { tipo, x, y, casaX: x, casaY: y, vida: CRIATURAS[tipo].vida, paso: azar(0, 6), andando: false,
    ang: azar(0, 6.28), reloj: azar(0, 3), preparando: 0, descanso: 0, dolor: 0, asustada: 0 };
}

// Solo pelean con el jugador; cada guardián vuelve a su puesto si se aleja
function actualizarCriaturas(dt) {
  for (const c of mundo.criaturas) {
    const d = CRIATURAS[c.tipo], dist = distancia(c, jugador);
    if (dist > 1500) continue; // las que están muy lejos descansan: ahorra trabajo al PC
    c.dolor -= dt; c.descanso -= dt; c.asustada -= dt; c.reloj -= dt;
    const haciaJugador = Math.atan2(jugador.y - c.y, jugador.x - c.x);
    let v = 0;

    if (c.preparando > 0) {
      // Está levantando el arma o la garra: da tiempo de esquivar
      c.preparando -= dt;
      if (c.preparando <= 0) {
        c.descanso = 1;
        if (dist < d.alcance + 14) golpearJugador(d.dano, c.tipo);
      }
    } else if (d.huye) {
      if (dist < d.vision && !jugador.dentro) c.asustada = 1.2;
      if (c.asustada > 0) { c.ang = haciaJugador + Math.PI + Math.sin(c.paso * .3) * .4; v = d.velocidad; }
      else v = pasear(c, d);
    } else {
      const casaLejos = c.tipo === 'sectario' && Math.hypot(c.x - c.casaX, c.y - c.casaY) > 520;
      // Los animales le temen al fuego; los guardianes no
      const temeFuego = c.tipo !== 'sectario' && fuegoCercano(jugador);
      const vision = c.tipo === 'mamut' ? (c.asustada > 0 ? 500 : 0) : d.vision * (c.asustada > 0 ? 2 : 1);
      const loVe = dist < vision && !jugador.dentro && !temeFuego && !casaLejos;
      if (loVe) {
        c.ang = haciaJugador; v = d.velocidad;
        if (dist < d.alcance) { v = 0; if (c.descanso <= 0) c.preparando = .45; }
      } else if (casaLejos) { c.ang = Math.atan2(c.casaY - c.y, c.casaX - c.x); v = d.velocidad; }
      else v = pasear(c, d);
    }

    c.andando = v > 0;
    if (v > 0) {
      c.x += Math.cos(c.ang) * v * dt; c.y += Math.sin(c.ang) * v * dt; c.paso += dt * v / 14;
    } else if (c.preparando > 0) c.ang = haciaJugador;
    chocar(c, c.tipo === 'mamut' ? 40 : 12);
  }
}

function pasear(c, d) { // camina un rato, para un rato
  if (c.reloj <= 0) {
    c.reloj = azar(1.5, 4); c.quieta = Math.random() < .5;
    const lejos = Math.hypot(c.x - c.casaX, c.y - c.casaY) > 180;
    c.ang = lejos ? Math.atan2(c.casaY - c.y, c.casaX - c.x) : azar(0, 6.28);
  }
  return c.quieta ? 0 : d.velocidad * .3;
}

function herirCriatura(c, dano, ang, conFuego = false) {
  const d = CRIATURAS[c.tipo];
  c.vida -= dano; c.dolor = .2; c.asustada = 4; c.preparando = 0;
  c.x += Math.cos(ang) * 14; c.y += Math.sin(ang) * 14;
  sonar('golpe'); particulas(c.x, c.y, .8, '#e8dcc0', 6);
  if (c.vida > 0) return;
  sumarPuntos('criatura');
  // Sin sangre: desaparece en una nube de humo
  particulas(c.x, c.y, .6, '#cfd3cc', 26, 140);
  mundo.criaturas.splice(mundo.criaturas.indexOf(c), 1);
  for (let i = 0; i < d.carne; i++) soltar(conFuego ? 'carneAsada' : 'carneCruda', c.x + azar(-22, 22), c.y + azar(-8, 12));
  if (c.tipo === 'sectario' && Math.random() < .4) soltar('lanza', c.x, c.y);
}
