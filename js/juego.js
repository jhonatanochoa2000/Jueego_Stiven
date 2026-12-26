// =====================================================================
// juego.js  ·  EL CORAZÓN DEL JUEGO
// Aquí está el "bucle": unas 60 veces por segundo el navegador llama a
// bucle(), que primero ACTUALIZA todo (posiciones, vida, hora) y después
// lo DIBUJA. Así funcionan casi todos los videojuegos.
// =====================================================================

const lienzo = $('lienzo');
const teclas = {}, raton = { abajo: false };
const pocoMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;

const juego = {
  estado: 'menu',   // menu, jugando, pausa, atrapado o fin
  tiempo: 0, hora: 0, dia: 1, accion: null, sacudida: 0, garras: 0, relojAtrapado: 0, puntos: 0,
};
function sumarPuntos(por) { juego.puntos += CONFIG.puntos[por]; }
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
  camaraAlto = .08; jugador.mira = -Math.PI / 2 + .3; jugador.cuerpo = jugador.mira;
  Object.assign(juego, { estado: 'jugando', hora: 0, dia: 1, accion: null, sacudida: 0, garras: 0, relojAtrapado: 0, puntos: 0 });
  textoHud = {}; raton.abajo = false;
  montarMundo(); atraparMouse(); soltarDedos();
  $('interior').hidden = true;
  mostrarPantalla('');
  avisar('Tu avión se cayó. Junto al Monumento a los Lanceros hay un señor de ruana haciéndote señas.');
}

// La escena de atrás del menú es el mismo bosque: el protagonista junto al fuego,
// y el chamuco mirándolo desde los árboles.
function prepararMenu() {
  jugador = null;
  crearMundo(); crearJugador(progreso.clase); crearChamuco();
  const x = mundo.pantano.x + 20, y = mundo.pantano.y + 400; // frente al monumento
  mundo.criaturas = []; mundo.suelo = mundo.suelo.filter(o => distancia(o, { x, y }) > 120);
  mundo.fogatas = [{ x, y, fuego: 130, carbon: 0 }];
  Object.assign(jugador, { x: x - 34, y: y - 4, cuerpo: 1.15, mira: 1.15 });
  Object.assign(chamuco, { x: x + 62, y: y - 118, mira: 1.9, visible: true, estado: 'mirar' });
  mundo.arboles = mundo.arboles.filter(a => distancia(a, { x, y: y + 60 }) > 330);
  juego.hora = CONFIG.segundosDeDia - 5; juego.dia = 1; // al atardecer
  montarMundo();
}

const FINALES = {
  hambre: ['Te venció el hambre', 'Pasaste demasiado tiempo sin comer. Guarda fruta y asa carne.'],
  sed: ['Te desmayaste de sed', 'Bebe en los lagos: son azules en el mapa.'],
  bano: ['No aguantaste más', 'Ve al baño junto a un árbol antes de que se llene la barra.'],
  carne: ['Te enfermaste', 'La carne cruda hace daño. Ásala en la fogata.'],
  sectario: ['Los guardianes te vencieron', 'Entra a su refugio con un arma y pelea con uno a la vez.'],
  arquero: ['Una flecha te alcanzó', 'Escóndete detrás de un árbol o una barricada, y acércate por la espalda.'],
  bruto: ['El guardián del escudo te venció', 'Rodéalo: por la espalda no tiene protección.'],
  jabali: ['Un jabalí te embistió', 'Salta justo cuando te vaya a golpear.'],
  mamut: ['Un mamut te aplastó', 'Son tranquilos si no los molestas.'],
  lobo: ['Un lobo te alcanzó', 'Los lobos no se acercan al fuego.'],
  oso: ['Un oso te alcanzó', 'Si ves un oso y no tienes un arma fuerte, aléjate.'],
};
function perder(causa) {
  $('interior').hidden = true; jugador.dentro = false; soltarMouse();
  if (causa === 'chamuco') { // primero el susto, después los botones
    juego.estado = 'atrapado'; juego.relojAtrapado = 0; mostrarPantalla(''); sonar('grito');
    return;
  }
  terminar(...FINALES[causa]);
}
function ganar() {
  progreso.monedas += CONFIG.monedasAlGanar; guardarProgreso();
  sumarPuntos('ganar'); sonar('ganar'); soltarMouse();
  terminar(`¡Sobreviviste ${CONFIG.nochesParaGanar} noches!`, `Ganaste ${CONFIG.monedasAlGanar} monedas, más ${CONFIG.monedasPorNoche} por cada noche. ${jugador.clavadas >= LANZAS.necesarias ? 'El chamuco escapó. La próxima vez, atácalo la última noche.' : `El chamuco sigue libre: para encerrarlo devuelve ${LANZAS.necesarias} lanzas.`}`);
}
// El otro final: vencer al chamuco la última noche, con las lanzas en su sitio
function sellarChamuco() {
  chamuco.visible = false; particulas(chamuco.x, chamuco.y, 1.5, '#ffd27a', 60, 260);
  premiarFinal(LANZAS.diamantesAlSellar, 'sellar', '¡Encerraste al chamuco!',
    `El monumento lo guarda otra vez, pero desde adentro se oye un quejido, como si llamara a alguien. ${jugador.clavadas < NOTAS.length ? `Te faltaron ${NOTAS.length - jugador.clavadas} notas para saber por qué.` : 'Había otra forma de terminar...'}`);
}
function premiarFinal(diamantes, puntos, titulo, texto) {
  const monedas = CONFIG.monedasAlGanar + CONFIG.monedasPorNoche;
  progreso.monedas += monedas; progreso.diamantes += diamantes; guardarProgreso();
  sumarPuntos(puntos); sonar('ganar'); soltarMouse();
  terminar(titulo, `${texto} Ganaste ${monedas} monedas y ${diamantes} ${diamantes === 1 ? 'diamante' : 'diamantes'}.`);
}
function terminar(titulo, texto) {
  juego.estado = 'fin';
  $('tituloFin').textContent = titulo; $('textoFin').textContent = texto;
  const nuevo = juego.puntos > progreso.record;
  if (nuevo) { progreso.record = juego.puntos; guardarProgreso(); }
  $('puntaje').textContent = nuevo ? `¡Nuevo récord: ${juego.puntos} puntos!` : `${juego.puntos} puntos · Tu récord: ${progreso.record}`;
  $('fin').classList.toggle('atrapado', juego.relojAtrapado > 0);
  mostrarPantalla('fin');
}
function irAlMenu(repetir = true) {
  juego.estado = 'menu'; juego.relojAtrapado = 0;
  if (repetir) prepararMenu();
  mostrarPantalla('menu');
}

// ---- ACTUALIZAR ----
function actualizar(dt) {
  juego.tiempo += dt; juego.hora += dt;
  if (juego.hora >= CONFIG.segundosDeDia + CONFIG.segundosDeNoche) {
    sumarPuntos('noche'); progreso.monedas += CONFIG.monedasPorNoche; guardarProgreso();
    if (juego.dia >= CONFIG.nochesParaGanar) return ganar();
    juego.hora = 0; juego.dia++;
    chamuco.vistoHoy = false; if (chamuco.visible) huir();
    jugador.durmiendo = false; if (jugador.dentro) mostrarCasa();
    mundo.criaturas = mundo.criaturas.filter(c => { if (c.asalto) particulas(c.x, c.y, .6, '#cfd3cc', 14, 120); return !c.asalto; }); // el asalto se retira
    amanecerMundo(); avisar(`Amaneció: +${CONFIG.monedasPorNoche} moneda. Esta noche vienen ${listaAsalto(juego.dia).length} guardianes. ¡Prepara trampas y barricadas!`);
  }
  actualizarAsalto(juego.hora - dt, juego.hora);
  const anochece = juego.hora >= CONFIG.segundosDeDia && juego.hora - dt < CONFIG.segundosDeDia;
  if (anochece) {
    chamuco.reloj = Math.min(chamuco.reloj, 8);
    avisar(juego.dia === 1 ? 'Es de noche. Prende la linterna y quédate junto al fuego.' : 'Es de noche. Él está cerca...');
  }

  // El fuego se gasta. Con carbón se gasta a la mitad.
  for (const f of mundo.fogatas) {
    const antes = nivelFogata(f);
    f.fuego = Math.max(0, f.fuego - dt * (f.carbon > 0 ? .5 : 1)); f.carbon = Math.max(0, f.carbon - dt);
    if (antes > 0 && f.fuego <= 0) avisar('Se apagó una fogata.');
  }
  for (const a of mundo.arboles) if (a.temblor > 0) a.temblor -= dt;

  actualizarJugador(dt);
  if (juego.estado !== 'jugando') return;
  actualizarCriaturas(dt); moverDisparos(dt); actualizarChamuco(dt); actualizarDefensas(dt); actualizarPerro(dt); moverParticulas(dt);
  juego.sacudida -= dt; juego.garras -= dt;
}

// ---- Efectos de pantalla: rasguños, peligro y desmayo (son HTML y CSS) ----
function actualizarEfectos() {
  const jugando = juego.estado === 'jugando' || juego.estado === 'pausa', j = jugador;
  $('garras').style.opacity = jugando ? limitar(juego.garras * 2, 0, 1) : 0;
  $('peligro').style.opacity = jugando ? limitar((40 - j.vida) / 40, 0, 1) : 0;
  $('negro').style.opacity = !jugando ? 0 : j.sed <= 0 ? .4 + Math.sin(juego.tiempo * 1.6) * .3 : j.durmiendo ? .45 : 0;
  $('mira').hidden = !jugando || j.dentro; $('mira').classList.toggle('apuntando', !!j?.apuntando);
}

// ---- El mouse: queda "atrapado" para poder girar la cámara sin límite ----
let sueltoAProposito = false;
function atraparMouse() {
  if (tactil) return;
  sueltoAProposito = false;
  try { const p = lienzo.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* si no deja, la cámara gira igual moviendo el mouse */ }
}
function soltarMouse() { sueltoAProposito = true; raton.abajo = false; if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => { // Esc suelta el mouse: aprovechamos para pausar
  if (!document.pointerLockElement && !sueltoAProposito && juego.estado === 'jugando' && !jugador.dentro) pausar();
});
function pausar() { juego.estado = 'pausa'; soltarDedos(); soltarMouse(); mostrarPantalla('pausa'); }

// ---- EL BUCLE ----
let anterior = 0;
function bucle(ahora) {
  const dt = Math.min(.05, (ahora - anterior) / 1000 || 0); // segundos desde el cuadro anterior
  anterior = ahora;
  if (juego.estado === 'jugando') {
    if (!tactil && !document.pointerLockElement && !jugador.dentro) { // sin mouse atrapado, los bordes de la pantalla giran
      const b = raton.px < innerWidth * .06 ? -1 : raton.px > innerWidth * .94 ? 1 : 0; jugador.mira += b * dt * 2.2;
    }
    const veces = jugador.durmiendo ? 4 : 1;      // dormido, el tiempo pasa 4 veces más rápido
    for (let i = 0; i < veces && juego.estado === 'jugando'; i++) actualizar(dt);
    if (juego.estado === 'jugando') { juego.accion = buscarAccion(); actualizarHud(); dibujarMapa(); }
  } else if (juego.estado === 'menu') juego.tiempo += dt;
  else if (juego.estado === 'atrapado') {
    juego.relojAtrapado += dt;
    if (juego.relojAtrapado > 2) terminar('El chamuco te ha atrapado', 'No le gusta la luz: alúmbralo con la linterna o quédate junto al fuego.');
  }
  actualizarMusica(dt); actualizarEfectos();
  medirVelocidad(ahora); dibujar(dt); // en este orden: cambiar la calidad borra la imagen y hay que volver a dibujarla
  requestAnimationFrame(bucle);
}

// Si el PC va lento, baja la calidad solo
let cuadros60 = 0, desde = 0, yaBajo = false;
function medirVelocidad(ahora) {
  if (juego.estado !== 'jugando') { cuadros60 = 0; desde = ahora; return; }
  if (++cuadros60 < 90) return;
  const porSegundo = 90000 / (ahora - desde); cuadros60 = 0; desde = ahora;
  if (tactil && porSegundo < 26 && calidad === 'baja' && recorte > .6) { recorte -= .15; ajustarTamano(); } // en el celular, menos puntos
  else if (porSegundo < 26 && calidad !== 'baja' && !yaBajo) { yaBajo = calidad === 'media'; cambiarCalidad(calidad === 'alta' ? 'media' : 'baja'); }
}
function cambiarCalidad(c) { calidad = c; guardar('calidad', c); ajustarTamano(); $('botonCalidad').textContent = 'Calidad: ' + c; }

// ---- TECLADO Y MOUSE ----
let ultimoToque = 0; // cuándo se tocó por última vez la tecla de adelante
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  encenderAudio();
  if (juego.estado === 'pausa' && $('dialogo').hidden && (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'KeyC') && !e.repeat) return seguirJugando();
  if (juego.estado !== 'jugando') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
  usarTactil(false); teclas[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyW' || e.code === 'ArrowUp') { // dos toques seguidos: correr
    const ahora = performance.now() / 1000;
    if (ahora - ultimoToque < CONFIG.segundosDobleToque) jugador.corriendo = true;
    ultimoToque = ahora;
  }
  if (e.code.startsWith('Digit')) {
    const n = (Number(e.code.slice(5)) + 9) % 10; // 1..9 y el 0 es el espacio 10
    if (n < jugador.maleta.length) jugador.elegido = n;
  }
  switch (e.code) {
    case 'Space': saltar(); break;
    case 'KeyE': buscarAccion()?.hacer(); break;
    case 'KeyT': echarCarbon(); break;
    case 'KeyF': alternarLinterna(); break;
    case 'KeyC': abrirConstruir(); break;
    case 'KeyG': soltarDeLaMano(); break;
    case 'KeyB': irAlBano(); break;
    case 'KeyR': recargarYa(); break;
    case 'KeyM': alternarSilencio(); avisar(silencio ? 'Sonido apagado' : 'Sonido encendido'); break;
    case 'KeyP': case 'Escape': pausar(); break;
  }
});
function alternarLinterna() {
  if (jugador.dentro) return;
  if (jugador.bateria < 3) avisar('La linterna no tiene batería.');
  else { jugador.linterna = !jugador.linterna; sonar('recarga'); }
}
function recargarYa() {
  const o = objetoEnMano();
  if (o && OBJETOS[o.id].tipo === 'lejos' && o.balas < OBJETOS[o.id].balas && !o.recargando) { o.balas = 0; o.recargando = OBJETOS[o.id].recarga; }
}
addEventListener('keyup', e => { teclas[e.code] = false; });
addEventListener('blur', () => { // si cambia de ventana, soltar todo y pausar
  for (const k in teclas) teclas[k] = false;
  raton.abajo = false;
  if (juego.estado === 'jugando') pausar();
});
function girarCamara(x, y) { // apuntando gira más despacio, para afinar
  const k = jugador.apuntando ? .55 : 1;
  jugador.mira += x * k; camaraAlto = limitar(camaraAlto + y * k, -.35, 1.1);
}
addEventListener('mousemove', e => {
  raton.px = e.clientX;
  if (tactil || juego.estado !== 'jugando' || jugador.dentro) return;
  girarCamara(e.movementX * CONFIG.sensibilidad, e.movementY * CONFIG.sensibilidad);
});
addEventListener('pointerdown', encenderAudio);
addEventListener('contextmenu', e => { if (juego.estado === 'jugando') e.preventDefault(); });
lienzo.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || juego.estado !== 'jugando') return;
  if (e.button === 2) return apuntar(true);
  if (e.button !== 0) return; raton.abajo = true; if (!document.pointerLockElement && !jugador.dentro) atraparMouse(); });
addEventListener('pointerup', e => {
  if (e.pointerType === 'touch') return;
  if (e.button === 2 && jugador) jugador.apuntando = false; else raton.abajo = false;
});
document.addEventListener('visibilitychange', () => { if (document.hidden && juego.estado === 'jugando') pausar(); });
addEventListener('wheel', e => {
  if (juego.estado !== 'jugando') return;
  const n = jugador.maleta.length; jugador.elegido = (jugador.elegido + Math.sign(e.deltaY) + n) % n;
}, { passive: true });
addEventListener('resize', ajustarTamano);

// ---- BOTONES ----
$('botonJugar').onclick = () => { pantallaCompleta(); empezar(); };
$('botonClases').onclick = () => { mostrarPantalla('clases'); mostrarClases(); };
$('botonExtras').onclick = () => { mostrarPantalla('extras'); mostrarExtras(); };
$('botonAyuda').onclick = () => mostrarPantalla('ayuda');
$('botonHistoria').onclick = () => mostrarPantalla('historia');
$('botonSonido').onclick = () => { alternarSilencio(); $('botonSonido').textContent = silencio ? 'Prender sonido' : 'Apagar sonido'; };
for (const b of document.querySelectorAll('.volver')) b.onclick = () => irAlMenu(juego.estado !== 'menu');
$('botonSeguir').onclick = seguirJugando;
$('cerrarConstruir').onclick = seguirJugando;
$('botonFogata').onclick = () => { seguirJugando(); construirFogata(); };
$('botonCasa').onclick = () => { seguirJugando(); construirCasa(); };
$('botonTrampa').onclick = () => { seguirJugando(); construirDefensa('trampa'); };
$('botonBarricada').onclick = () => { seguirJugando(); construirDefensa('barricada'); };
$('botonOtra').onclick = empezar;
$('botonCalidad').onclick = () => cambiarCalidad({ baja: 'media', media: 'alta', alta: 'baja' }[calidad]);
$('botonSalir').onclick = salirDeCasa;
$('botonDormir').onclick = () => {
  $('botonDormir').blur();
  if (!jugador.durmiendo && !esDeNoche()) return avisar('Solo puedes dormir de noche.');
  jugador.durmiendo = !jugador.durmiendo; mostrarCasa();
};

// ---- ARRANCAR ----
$('botonSonido').textContent = silencio ? 'Prender sonido' : 'Apagar sonido';
$('botonCalidad').textContent = 'Calidad: ' + calidad;
crearTexturas(); matAviso.map = TEX.aviso; crearCopias(); crearPuntos(); crearReflejo(); prepararTactil(); irAlMenu();
requestAnimationFrame(bucle);
