// =====================================================================
// defensas.js  ·  TRAMPAS, BARRICADAS, BARRERAS Y TORRETA
// =====================================================================

function ponerDefensa(id) { // devuelve true si se pudo poner
  const p = lugarParaConstruir(22);
  if (!p) { avisar('Aquí no hay espacio.'); return false; }
  mundo.defensas.push({ tipo: id, x: p.x, y: p.y, giro: jugador.mira, vida: (id === 'barricada' ? CONFIG.barricada.vida : CONFIG.vidaBarrera) * (tienePoder('guardia') ? 2 : 1), espera: 0, disparo: 0, mira: jugador.mira });
  sonar('recarga'); particulas(p.x, p.y, .5, deMadera(id) ? '#a5865c' : '#7be0ff', 14);
  return true;
}
const deMadera = id => id === 'trampa' || id === 'barricada';
const esPared = d => d.tipo === 'barrera' || d.tipo === 'barricada';

function construirDefensa(id) { // trampa o barricada, con ramas
  const costo = CONFIG[id].ramas;
  if (material() < costo) return avisar(`Te faltan ${costo - material()} ramas.`);
  if (ponerDefensa(id)) { gastarMaterial(costo); avisar(id === 'trampa' ? 'Trampa lista: atrapa al primer enemigo que la pise.' : 'Barricada lista: frena enemigos y flechas.'); }
}

// La trampa se cierra una sola vez
function actualizarTrampas() {
  const T = CONFIG.trampa;
  for (const d of mundo.defensas.filter(d => d.tipo === 'trampa')) {
    const c = mundo.criaturas.find(c => CRIATURAS[c.tipo].dano && distancia(c, d) < 26);
    const chamucoCae = !c && chamuco.visible && distancia(chamuco, d) < 30;
    if (!c && !chamucoCae) continue;
    mundo.defensas.splice(mundo.defensas.indexOf(d), 1);
    sonar('piedra'); particulas(d.x, d.y, .3, '#a5865c', 14);
    if (chamucoCae) { chamuco.paralizado = T.segundos * .7; avisar('¡El chamuco cayó en tu trampa!'); }
    else { c.atrapada = T.segundos; avisar(`¡Cayó un ${CRIATURAS[c.tipo].nombre} en tu trampa!`); herirCriatura(c, T.dano, c.ang); }
  }
}

// Un enemigo del asalto golpea la pared que le estorba
function golpearPared(c) {
  const b = mundo.defensas.find(d => esPared(d) && circulosBarrera(d).some(q => distancia(q, c) < 44));
  if (!b || c.descanso > 0) return;
  c.descanso = 1.3; danarPared(b);
}
function danarPared(b) {
  b.vida--; sonar(b.tipo === 'barricada' ? 'madera' : 'rasguno'); particulas(b.x, b.y, 1, b.tipo === 'barricada' ? '#a5865c' : '#7be0ff', 12);
  if (b.vida <= 0) { mundo.defensas.splice(mundo.defensas.indexOf(b), 1); avisar('Rompieron una de tus defensas.'); }
}

// La barrera es una pared corta: la tratamos como 3 círculos en fila
function circulosBarrera(d) {
  const lx = -Math.sin(d.giro), ly = Math.cos(d.giro);
  return [-30, 0, 30].map(k => ({ x: d.x + lx * k, y: d.y + ly * k }));
}

function actualizarDefensas(dt) {
  actualizarTrampas();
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
  const b = mundo.defensas.find(d => esPared(d) && circulosBarrera(d).some(c => distancia(c, chamuco) < 42));
  if (!b || chamuco.descanso > 0) return;
  chamuco.descanso = 1.6; chamuco.garra = .3;
  danarPared(b);
}
