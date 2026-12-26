// =====================================================================
// defensas.js  ·  BARRERAS Y TORRETA DE PLASMA (clase Ingeniero)
// =====================================================================

function ponerDefensa(id) { // devuelve true si se pudo poner
  const p = lugarParaConstruir(22);
  if (!p) { avisar('Aquí no hay espacio.'); return false; }
  mundo.defensas.push({ tipo: id, x: p.x, y: p.y, giro: jugador.mira, vida: CONFIG.vidaBarrera, espera: 0, disparo: 0, mira: jugador.mira });
  sonar('recarga'); particulas(p.x, p.y, .5, '#7be0ff', 14);
  return true;
}

// La barrera es una pared corta: la tratamos como 3 círculos en fila
function circulosBarrera(d) {
  const lx = -Math.sin(d.giro), ly = Math.cos(d.giro);
  return [-30, 0, 30].map(k => ({ x: d.x + lx * k, y: d.y + ly * k }));
}

function actualizarDefensas(dt) {
  const T = CONFIG.torreta;
  for (const d of mundo.defensas) {
    d.espera -= dt; d.disparo -= dt;
    if (d.tipo !== 'torreta' || d.espera > 0) continue;
    // Primero busca al chamuco; si no está, a un enemigo cercano
    if (chamuco.visible && chamuco.estado !== 'huir' && distancia(d, chamuco) < T.alcance) {
      chamuco.paralizado = T.segundosParalizado; d.espera = T.recarga;
      rayo(d, chamuco); avisar('¡La torreta paralizó al chamuco!');
      continue;
    }
    const c = mundo.criaturas.find(c => CRIATURAS[c.tipo].dano && c.tipo !== 'mamut' && distancia(c, d) < T.alcance * .7);
    if (c) { d.espera = 1.5; rayo(d, c); herirCriatura(c, T.dano, Math.atan2(c.y - d.y, c.x - d.x)); }
  }
}
function rayo(d, meta) {
  d.disparo = .18; d.mira = Math.atan2(meta.y - d.y, meta.x - d.x); d.largo = distancia(d, meta) / PASOS;
  sonar('laser'); particulas(meta.x, meta.y, 1.3, '#7be0ff', 16);
}

// El chamuco rasguña la barrera que le estorba
function chamucoRompeBarrera() {
  const b = mundo.defensas.find(d => d.tipo === 'barrera' && circulosBarrera(d).some(c => distancia(c, chamuco) < 42));
  if (!b || chamuco.descanso > 0) return;
  chamuco.descanso = 1.6; chamuco.garra = .3; b.vida--;
  sonar('rasguno'); particulas(b.x, b.y, 1, '#7be0ff', 12);
  if (b.vida <= 0) { mundo.defensas.splice(mundo.defensas.indexOf(b), 1); avisar('El chamuco rompió una barrera.'); }
}
