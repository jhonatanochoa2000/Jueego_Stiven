// =====================================================================
// perro.js  ·  EL PERRO AYUDANTE (se compra con un diamante)
// Te sigue, muerde a los animales peligrosos y ladra si el chamuco se acerca.
// =====================================================================

function crearPerro() {
  return { tipo: 'perro', x: jugador.x + 50, y: jugador.y + 30, ang: 0, paso: 0, andando: false, espera: 0, ladrido: 0, casaX: 0 };
}

function actualizarPerro(dt) {
  const p = mundo.perro;
  if (!p) return;
  p.espera -= dt; p.ladrido -= dt;
  if (chamuco.visible && distancia(chamuco, p) < 700 && p.ladrido <= 0) { p.ladrido = 4; sonar('ladrido'); p.ang = Math.atan2(chamuco.y - p.y, chamuco.x - p.x); }

  const amo = jugador.dentro ? mundo.casa : jugador;
  const presa = mundo.criaturas.find(c => CRIATURAS[c.tipo].dano && c.tipo !== 'mamut' && distancia(c, amo) < 320);
  const meta = presa || amo, cerca = presa ? 38 : 85, d = distancia(p, meta);
  if (d > 1600) { p.x = amo.x + 40; p.y = amo.y + 40; } // si se perdió, aparece a tu lado
  p.andando = d > cerca;
  if (p.andando) {
    const v = d > 260 || presa ? 250 : 160;
    p.ang = Math.atan2(meta.y - p.y, meta.x - p.x);
    p.x += Math.cos(p.ang) * v * dt; p.y += Math.sin(p.ang) * v * dt; p.paso += dt * v / 13;
  } else if (presa && p.espera <= 0) { p.espera = 1.2; herirCriatura(presa, CONFIG.danoPerro, p.ang); }
  chocar(p, 9);
}
