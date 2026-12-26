// =====================================================================
// tactil.js  ·  CONTROLES PARA EL CELULAR
// Mitad izquierda de la pantalla: una palanca para caminar.
// Mitad derecha: arrastrar el dedo gira la cámara. Y los botones, encima.
// Cada dedo tiene un número (pointerId), así sabemos cuál hace qué.
// =====================================================================

const palanca = { x: 0, y: 0 };          // la leen las reglas de caminar (jugador.js)
let dedoPalanca = null, dedoCamara = null, dedoUsar = null; // { id, x, y }
const RADIO_PALANCA = 46, GIRO_DEDO = .0062;

function usarTactil(si) {
  if (tactil === si) return;
  tactil = si; prepararTactil();
}
function prepararTactil() {
  document.body.classList.toggle('tactil', tactil);
  textoHud = {}; // para que vuelva a escribir los textos con "toca" o "pulsa"
  ajustarTamano();
}
function soltarDedos() {
  dedoPalanca = dedoCamara = dedoUsar = null; raton.abajo = false; palanca.x = palanca.y = 0;
  $('palanca').firstElementChild.style.transform = ''; $('palanca').classList.remove('activa', 'corre'); $('masBotones').hidden = true;
}

const zona = $('tactil');
zona.addEventListener('pointerdown', e => {
  if (juego.estado !== 'jugando') return;
  const boton = e.target.closest('button'), dedo = { id: e.pointerId, x: e.clientX, y: e.clientY };
  if (boton) {
    pulsarBoton(boton.dataset.hacer);
    if (boton.dataset.hacer === 'usar') { raton.abajo = true; dedoUsar = e.pointerId; } // se puede girar mientras se dispara
    if (!dedoCamara && (boton.dataset.hacer === 'usar' || boton.dataset.hacer === 'apuntar')) dedoCamara = dedo;
  } else if (e.clientX < innerWidth * .45 && !dedoPalanca) {
    dedoPalanca = dedo;
    const p = $('palanca'); p.classList.add('activa'); p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px';
  } else if (!dedoCamara) dedoCamara = dedo;
  try { zona.setPointerCapture(e.pointerId); } catch { /* algunos navegadores no lo permiten */ }
  e.preventDefault();
});
zona.addEventListener('pointermove', e => {
  if (juego.estado !== 'jugando') return;
  if (dedoPalanca?.id === e.pointerId) {
    let x = (e.clientX - dedoPalanca.x) / RADIO_PALANCA, y = (e.clientY - dedoPalanca.y) / RADIO_PALANCA;
    const largo = Math.hypot(x, y);
    jugador.corriendo = largo > 1.35 && y < -.7 * largo; // empujar la palanca hasta el fondo, hacia adelante: correr
    if (largo > 1) { x /= largo; y /= largo; }
    palanca.x = largo < .18 ? 0 : x; palanca.y = largo < .18 ? 0 : y;
    $('palanca').firstElementChild.style.transform = `translate(${x * RADIO_PALANCA}px, ${y * RADIO_PALANCA}px)`;
    $('palanca').classList.toggle('corre', jugador.corriendo);
  } else if (dedoCamara?.id === e.pointerId && !jugador.dentro) {
    girarCamara((e.clientX - dedoCamara.x) * GIRO_DEDO, (e.clientY - dedoCamara.y) * GIRO_DEDO * .7);
    dedoCamara.x = e.clientX; dedoCamara.y = e.clientY;
  }
});
function levantarDedo(e) {
  if (dedoPalanca?.id === e.pointerId) {
    dedoPalanca = null; palanca.x = palanca.y = 0; if (jugador) jugador.corriendo = false;
    $('palanca').classList.remove('activa', 'corre'); $('palanca').firstElementChild.style.transform = '';
  }
  if (dedoCamara?.id === e.pointerId) dedoCamara = null;
  if (dedoUsar === e.pointerId) { dedoUsar = null; raton.abajo = false; }
}
zona.addEventListener('pointerup', levantarDedo);
zona.addEventListener('pointercancel', levantarDedo);
function pulsarBoton(nombre) {
  const hacer = {
    saltar, apuntar: () => apuntar(!jugador.apuntando), luz: alternarLinterna, construir: abrirConstruir, pausa: pausar,
    accion: () => buscarAccion()?.hacer(), mas: () => { $('masBotones').hidden = !$('masBotones').hidden; },
    bano: irAlBano, soltar: soltarDeLaMano, carbon: echarCarbon, recargar: recargarYa,
  }[nombre];
  if (hacer) hacer();
}

// Si alguien toca la pantalla de un portátil, aparecen los controles
addEventListener('pointerdown', e => usarTactil(e.pointerType === 'touch'), true);
// iPhone solo deja sonar cuando se levanta el dedo
addEventListener('touchend', encenderAudio);

// Pantalla completa y acostada, donde el celular lo permita (iPhone no lo permite)
function pantallaCompleta() {
  if (!tactil) return;
  try {
    const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    p?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  } catch { /* sin pantalla completa también se juega */ }
}
