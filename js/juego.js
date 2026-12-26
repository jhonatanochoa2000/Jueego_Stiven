// =====================================================================
// juego.js  ·  EL CORAZÓN DEL JUEGO
// Aquí está el "bucle": unas 60 veces por segundo el navegador llama a
// bucle(), que primero ACTUALIZA todo (posiciones, vida, hora) y después
// lo DIBUJA. Así funcionan casi todos los videojuegos.
// =====================================================================

const lienzo = $('lienzo'), g = lienzo.getContext('2d');
const oscuridad = document.createElement('canvas'), go = oscuridad.getContext('2d'); // capa negra de la noche
const teclas = {}, raton = { px: 0, py: 0, x: 0, y: 0, abajo: false };
const pocoMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;

const juego = {
  estado: 'menu',   // menu, jugando, pausa, atrapado o fin
  tiempo: 0, hora: 0, dia: 1, accion: null, sacudida: 0, garras: 0, relojAtrapado: 0,
};
const camara = { x: 0, y: 0 };

const esDeNoche = () => juego.hora >= CONFIG.segundosDeDia;

// Qué tan oscuro está: 0 = pleno día, 1 = noche cerrada
function nivelOscuridad() {
  const d = CONFIG.segundosDeDia, total = d + CONFIG.segundosDeNoche;
  if (juego.hora < d - 14) return juego.dia > 1 ? limitar(1 - juego.hora / 5, 0, 1) * .6 : 0;
  if (juego.hora < d) return (juego.hora - d + 14) / 14;
  return juego.hora > total - 6 ? 1 - (juego.hora - total + 6) / 6 * .4 : 1;
}

// ---- Empezar, ganar y perder ----
function empezar() {
  jugador = null;
  crearMundo(); crearJugador(progreso.clase); crearChamuco();
  Object.assign(juego, { estado: 'jugando', hora: 0, dia: 1, accion: null, sacudida: 0, garras: 0 });
  textoHud = {}; raton.abajo = false;
  camara.x = jugador.x; camara.y = jugador.y;
  $('interior').hidden = true;
  mostrarPantalla('');
  avisar('Ibas para el Amazonas y tu avión se cayó en este bosque.');
}

const FINALES = {
  hambre: ['Te venció el hambre', 'Pasaste demasiado tiempo sin comer. Guarda fruta y asa carne.'],
  sed: ['Te desmayaste de sed', 'Bebe en los lagos: son azules en el mapa.'],
  bano: ['No aguantaste más', 'Ve al baño junto a un árbol con la tecla B.'],
  carne: ['Te enfermaste', 'La carne cruda hace daño. Ásala en la fogata.'],
  sectario: ['Los guardianes te vencieron', 'Entra a su refugio con un arma y pelea con uno a la vez.'],
  lobo: ['Un lobo te alcanzó', 'Los lobos no se acercan al fuego.'],
  oso: ['Un oso te alcanzó', 'Si ves un oso y no tienes un arma fuerte, aléjate.'],
};
function perder(causa) {
  $('interior').hidden = true; jugador.dentro = false;
  if (causa === 'chamuco') { // primero el susto, después los botones
    juego.estado = 'atrapado'; juego.relojAtrapado = 0; mostrarPantalla(''); sonar('grito');
    return;
  }
  terminar(...FINALES[causa]);
}
function ganar() {
  progreso.monedas += CONFIG.monedasAlGanar; guardarProgreso();
  sonar('ganar');
  terminar(`¡Sobreviviste ${CONFIG.nochesParaGanar} noches!`, `Ganaste ${CONFIG.monedasAlGanar} monedas. El chamuco sigue en el bosque... y faltan más noches.`);
}
function terminar(titulo, texto) {
  juego.estado = 'fin';
  $('tituloFin').textContent = titulo; $('textoFin').textContent = texto;
  $('fin').classList.toggle('atrapado', juego.relojAtrapado > 0);
  mostrarPantalla('fin');
}
function irAlMenu() { juego.estado = 'menu'; juego.relojAtrapado = 0; mostrarPantalla('menu'); }

// ---- ACTUALIZAR ----
function actualizar(dt) {
  juego.tiempo += dt; juego.hora += dt;
  if (juego.hora >= CONFIG.segundosDeDia + CONFIG.segundosDeNoche) {
    if (juego.dia >= CONFIG.nochesParaGanar) return ganar();
    juego.hora = 0; juego.dia++;
    chamuco.vistoHoy = false; if (chamuco.visible) huir();
    jugador.durmiendo = false; if (jugador.dentro) mostrarCasa();
    amanecerMundo(); avisar(`Amaneció. Día ${juego.dia}: el bosque volvió a dar frutas.`);
  }
  const anochece = juego.hora >= CONFIG.segundosDeDia && juego.hora - dt < CONFIG.segundosDeDia;
  if (anochece) {
    chamuco.reloj = Math.min(chamuco.reloj, 8);
    avisar(juego.dia === 1 ? 'Es de noche. Prende la linterna con F y quédate junto al fuego.' : 'Es de noche. Él está cerca...');
  }

  // Cada noche el viento apaga el fuego un poco más rápido
  const viento = Math.min(2.5, 1 + (juego.dia - 1) * .15);
  for (const f of mundo.fogatas) f.fuego = Math.max(0, f.fuego - dt * (esDeNoche() ? viento : .5));
  for (const a of mundo.arboles) if (a.temblor > 0) a.temblor -= dt;

  actualizarJugador(dt);
  if (juego.estado !== 'jugando') return;
  actualizarCriaturas(dt); moverDisparos(dt); actualizarChamuco(dt); moverParticulas(dt);
  juego.sacudida -= dt; juego.garras -= dt;
}

// ---- DIBUJAR ----
let escala = 1, vista = { x: 0, y: 0, ancho: 0, alto: 0 };
function ajustarTamano() {
  const pixeles = Math.min(devicePixelRatio || 1, 1.5);
  lienzo.width = innerWidth * pixeles; lienzo.height = innerHeight * pixeles;
  escala = lienzo.height / CONFIG.altoVista;
  oscuridad.width = Math.ceil(lienzo.width / escala / 2); oscuridad.height = CONFIG.altoVista / 2;
}

function dibujar(dt) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (juego.estado === 'menu') return dibujarInicio(g, lienzo.width, lienzo.height, juego.tiempo);
  if (juego.estado === 'atrapado' || (juego.estado === 'fin' && juego.relojAtrapado > 0)) return dibujarAtrapado();

  // La cámara sigue al jugador con suavidad
  const ancho = lienzo.width / escala, alto = CONFIG.altoVista, T = CONFIG.tamanoMundo;
  camara.x += (jugador.x - camara.x) * Math.min(1, dt * 7); camara.y += (jugador.y - 20 - camara.y) * Math.min(1, dt * 7);
  camara.x = limitar(camara.x, Math.min(T / 2, ancho / 2), Math.max(T / 2, T - ancho / 2)); camara.y = limitar(camara.y, alto / 2, T - alto / 2);
  vista = { x: camara.x - ancho / 2, y: camara.y - alto / 2, ancho, alto };
  if (juego.sacudida > 0 && !pocoMovimiento) { vista.x += azar(-5, 5); vista.y += azar(-5, 5); }
  g.setTransform(escala, 0, 0, escala, -vista.x * escala, -vista.y * escala);

  const t = juego.tiempo;
  dibujarSuelo(g, vista, t);

  // Todo lo que está parado se ordena por "y": lo de más abajo tapa a lo de atrás
  const lista = [];
  const poner = (o, f, r = 150) => { if (o.x > vista.x - r && o.x < vista.x + ancho + r && o.y > vista.y - 40 && o.y < vista.y + alto + 190) lista.push({ y: o.y, f }); };
  for (const a of mundo.arboles) poner(a, () => dibujarArbol(g, a, t));
  for (const c of mundo.criaturas) poner(c, () => { dibujarCriatura(g, c); if (c.vida < CRIATURAS[c.tipo].vida) barraDeVida(c); });
  for (const f of mundo.fogatas) poner(f, () => dibujarFogata(g, f, t));
  for (const c of mundo.carpas) poner(c, () => dibujarCarpa(g, c));
  for (const c of mundo.cofres) poner(c, () => dibujarCofre(g, c));
  poner(mundo.altar, () => dibujarAltar(g, mundo.altar, t));
  poner(mundo.avion, () => dibujarAvion(g, mundo.avion, t), 300);
  if (mundo.casa) poner(mundo.casa, () => dibujarCasa(g, mundo.casa));
  if (chamuco.visible) poner(chamuco, () => dibujarChamuco(g, chamuco, t));
  if (!jugador.dentro) poner(jugador, () => dibujarJugador(g, jugador));
  lista.sort((a, b) => a.y - b.y).forEach(o => o.f());

  for (const d of mundo.disparos) {
    g.save(); g.translate(d.x, d.y); g.rotate(d.id === 'shuriken' ? t * 25 : d.ang);
    if (d.id === 'shuriken') { g.scale(.7, .7); dibujarObjeto(g, 'shuriken'); }
    else palo(g, [[-12, 0], [4, 0]], 3, d.id === 'canonLaser' ? '#53e0ff' : '#ffe9a6', null);
    g.restore();
  }
  for (const p of mundo.particulas) { g.globalAlpha = Math.min(1, p.vida * 2.5); g.fillStyle = p.color; g.fillRect(p.x, p.y, p.tam, p.tam); }
  g.globalAlpha = 1;

  const osc = nivelOscuridad();
  if (osc > 0) dibujarNoche(osc, ancho, alto, t);
  g.setTransform(escala, 0, 0, escala, 0, 0);
  dibujarEfectos(ancho, alto);
}

function barraDeVida(c) {
  const k = Math.max(0, c.vida / CRIATURAS[c.tipo].vida), y = c.y - (c.tipo === 'conejo' ? 38 : 76);
  g.fillStyle = '#1a1712'; g.fillRect(c.x - 19, y, 38, 6); g.fillStyle = '#e2574a'; g.fillRect(c.x - 18, y + 1, 36 * k, 4);
}

// La noche es una capa oscura a la que le "borramos" agujeros donde hay luz
function dibujarNoche(osc, ancho, alto, t) {
  go.setTransform(1, 0, 0, 1, 0, 0);
  go.globalCompositeOperation = 'source-over';
  go.clearRect(0, 0, oscuridad.width, oscuridad.height);
  go.fillStyle = `rgba(5,11,22,${.95 * osc})`; go.fillRect(0, 0, oscuridad.width, oscuridad.height);
  go.globalCompositeOperation = 'destination-out';
  go.setTransform(.5, 0, 0, .5, -vista.x / 2, -vista.y / 2);
  const agujero = (x, y, r, fuerza) => {
    const luz = go.createRadialGradient(x, y, 0, x, y, r);
    luz.addColorStop(0, `rgba(0,0,0,${fuerza})`); luz.addColorStop(.55, `rgba(0,0,0,${fuerza * .75})`); luz.addColorStop(1, 'rgba(0,0,0,0)');
    go.fillStyle = luz; go.beginPath(); go.arc(x, y, r, 0, 6.283); go.fill();
  };
  const encendidas = mundo.fogatas.filter(f => f.fuego > 0);
  for (const f of encendidas) agujero(f.x, f.y - 10, radioFuego(f) * 1.35 + Math.sin(t * 8) * 4, 1);
  agujero(mundo.altar.x, mundo.altar.y - 20, 190, .8);
  if (mundo.casa) agujero(mundo.casa.x, mundo.casa.y - 30, jugador.dentro ? 170 : 90, jugador.dentro ? .7 : .4);
  const j = jugador;
  if (!j.dentro) {
    agujero(j.x, j.y - 25, 105, .55);
    if (j.linterna) {
      const x = j.x, y = j.y - 28, r = ALCANCE_LINTERNA + 40;
      const luz = go.createRadialGradient(x, y, 10, x, y, r);
      luz.addColorStop(0, 'rgba(0,0,0,1)'); luz.addColorStop(.7, 'rgba(0,0,0,.85)'); luz.addColorStop(1, 'rgba(0,0,0,0)');
      go.fillStyle = luz;
      for (const abre of [ANCHO_LINTERNA, ANCHO_LINTERNA * .8]) { go.beginPath(); go.moveTo(x, y); go.arc(x, y, r, j.mira - abre, j.mira + abre); go.fill(); }
    }
  }
  for (const d of mundo.disparos) agujero(d.x, d.y, 60, .7);
  g.drawImage(oscuridad, vista.x, vista.y, oscuridad.width * 2, oscuridad.height * 2);

  // Color cálido del fuego
  g.globalCompositeOperation = 'lighter';
  for (const f of encendidas) {
    const r = radioFuego(f) * 1.2, luz = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
    luz.addColorStop(0, `rgba(255,130,40,${.3 * osc})`); luz.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = luz; g.fillRect(f.x - r, f.y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-over';
  // En lo más oscuro solo se le ven los ojos blancos
  if (chamuco.visible) {
    const c = chamuco, corre = c.corriendo && t - (c.movido || 0) < .1;
    const x = c.x + c.lado * (corre ? 44 : 8), y = c.y - (corre ? 67 : 102);
    ovalo(g, x, y, 10, 8, 'rgba(255,255,255,.14)'); ovalo(g, x, y, 3, 2.6, '#fff');
  }
}

function dibujarEfectos(ancho, alto) {
  const peligro = limitar((35 - jugador.vida) / 35, 0, 1);
  const borde = g.createRadialGradient(ancho / 2, alto / 2, alto * .45, ancho / 2, alto / 2, ancho * .62);
  borde.addColorStop(0, 'rgba(0,0,0,0)'); borde.addColorStop(1, `rgba(${Math.round(120 * peligro)},0,0,${.35 + peligro * .3})`);
  g.fillStyle = borde; g.fillRect(0, 0, ancho, alto);
  if (jugador.sed <= 0) { g.fillStyle = `rgba(0,0,0,${.35 + Math.sin(juego.tiempo * 1.6) * .25})`; g.fillRect(0, 0, ancho, alto); } // desmayo
  if (jugador.durmiendo) { g.fillStyle = 'rgba(4,8,18,.45)'; g.fillRect(0, 0, ancho, alto); }
  if (juego.garras > 0) { // tres rasguños que cruzan la pantalla
    g.globalAlpha = Math.min(1, juego.garras * 2);
    for (let i = 0; i < 4; i++) {
      const x = ancho * .3 + i * ancho * .11;
      figura(g, `M${x + 90} ${alto * .1} Q${x + 30} ${alto * .5} ${x - 60} ${alto * .9} Q${x + 58} ${alto * .52} ${x + 90} ${alto * .1} Z`, '#f3efe2', '#3a1012', 3);
    }
    g.globalAlpha = 1;
  }
}

function dibujarAtrapado() {
  const a = lienzo.width, h = lienzo.height, abrir = limitar((juego.relojAtrapado - .12) / .3, 0, 1);
  const f = g.createRadialGradient(a / 2, h * .45, 0, a / 2, h * .45, a * .6);
  f.addColorStop(0, '#5a1418'); f.addColorStop(1, '#0a0304'); g.fillStyle = f; g.fillRect(0, 0, a, h);
  dibujarCaraChamuco(g, a, h, abrir, juego.relojAtrapado < 1.8 && !pocoMovimiento ? juego.relojAtrapado : 0);
}

// ---- EL BUCLE ----
let anterior = 0;
function bucle(ahora) {
  const dt = Math.min(.05, (ahora - anterior) / 1000 || 0); // segundos desde el cuadro anterior
  anterior = ahora;
  if (juego.estado === 'jugando') {
    const v = lienzo.width / innerWidth / escala; // de pixeles de pantalla a posición en el bosque
    raton.x = vista.x + raton.px * v; raton.y = vista.y + raton.py * v;
    const veces = jugador.durmiendo ? 4 : 1;      // dormido, el tiempo pasa 4 veces más rápido
    for (let i = 0; i < veces && juego.estado === 'jugando'; i++) actualizar(dt);
    if (juego.estado === 'jugando') { juego.accion = buscarAccion(); actualizarHud(); dibujarMapa(); }
  } else if (juego.estado === 'menu') juego.tiempo += dt;
  else if (juego.relojAtrapado !== null && juego.estado === 'atrapado') {
    juego.relojAtrapado += dt;
    if (juego.relojAtrapado > 2) terminar('El chamuco te ha atrapado', 'No le gusta la luz: alúmbralo con la linterna o quédate junto al fuego.');
  }
  actualizarMusica(dt);
  dibujar(dt);
  requestAnimationFrame(bucle);
}

// ---- TECLADO Y MOUSE ----
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  encenderAudio();
  if (juego.estado === 'pausa' && (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'KeyC') && !e.repeat) return seguirJugando();
  if (juego.estado !== 'jugando') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
  teclas[e.code] = true;
  if (e.repeat) return;
  if (e.code.startsWith('Digit')) {
    const n = (Number(e.code.slice(5)) + 9) % 10; // 1..9 y el 0 es el espacio 10
    if (n < jugador.maleta.length) jugador.elegido = n;
  }
  switch (e.code) {
    case 'KeyE': buscarAccion()?.hacer(); break;
    case 'KeyF':
      if (jugador.dentro) break;
      if (jugador.bateria < 3) avisar('La linterna no tiene batería.');
      else { jugador.linterna = !jugador.linterna; sonar('recarga'); }
      break;
    case 'KeyC': abrirConstruir(); break;
    case 'KeyG': soltarDeLaMano(); break;
    case 'KeyB': irAlBano(); break;
    case 'KeyR': { const o = objetoEnMano(); if (o && o.balas < OBJETOS[o.id].balas && !o.recargando) { o.balas = 0; o.recargando = OBJETOS[o.id].recarga; } break; }
    case 'KeyM': alternarSilencio(); avisar(silencio ? 'Sonido apagado' : 'Sonido encendido'); break;
    case 'KeyP': case 'Escape': juego.estado = 'pausa'; mostrarPantalla('pausa'); break;
  }
});
addEventListener('keyup', e => { teclas[e.code] = false; });
addEventListener('blur', () => { // si cambia de ventana, soltar todo y pausar
  for (const k in teclas) teclas[k] = false;
  raton.abajo = false;
  if (juego.estado === 'jugando') { juego.estado = 'pausa'; mostrarPantalla('pausa'); }
});
addEventListener('pointermove', e => { raton.px = e.clientX; raton.py = e.clientY; });
addEventListener('pointerdown', encenderAudio);
lienzo.addEventListener('pointerdown', e => { if (e.button === 0) raton.abajo = true; });
addEventListener('pointerup', () => { raton.abajo = false; });
addEventListener('wheel', e => {
  if (juego.estado !== 'jugando') return;
  const n = jugador.maleta.length; jugador.elegido = (jugador.elegido + Math.sign(e.deltaY) + n) % n;
}, { passive: true });
addEventListener('resize', ajustarTamano);

// ---- BOTONES ----
$('botonJugar').onclick = empezar;
$('botonClases').onclick = () => { mostrarPantalla('clases'); mostrarClases(); };
$('botonAyuda').onclick = () => mostrarPantalla('ayuda');
$('botonSonido').onclick = () => { alternarSilencio(); $('botonSonido').textContent = silencio ? 'Prender sonido' : 'Apagar sonido'; };
for (const b of document.querySelectorAll('.volver')) b.onclick = irAlMenu;
$('botonSeguir').onclick = seguirJugando;
$('cerrarConstruir').onclick = seguirJugando;
$('botonFogata').onclick = () => { seguirJugando(); construirFogata(); };
$('botonCasa').onclick = () => { seguirJugando(); construirCasa(); };
$('botonOtra').onclick = () => { juego.relojAtrapado = 0; empezar(); };
$('botonSalir').onclick = salirDeCasa;
$('botonDormir').onclick = () => {
  $('botonDormir').blur();
  if (!jugador.durmiendo && !esDeNoche()) return avisar('Solo puedes dormir de noche.');
  jugador.durmiendo = !jugador.durmiendo; mostrarCasa();
};

// ---- ARRANCAR ----
$('botonSonido').textContent = silencio ? 'Prender sonido' : 'Apagar sonido';
prepararBosque(); ajustarTamano(); irAlMenu();
requestAnimationFrame(bucle);
