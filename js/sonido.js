// =====================================================================
// sonido.js  ·  MÚSICA Y EFECTOS
// No hay archivos de audio: el navegador fabrica cada sonido con
// osciladores (notas) y ruido. Por eso todo es propio y libre.
// =====================================================================

let audio = null, salida = null, ruidoBase = null;
// (leer está en interfaz.js)
let silencio = leer('silencio', false);

// Los navegadores solo dejan sonar después de un clic o una tecla
function encenderAudio() {
  if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
  const Clase = window.AudioContext || window.webkitAudioContext;
  if (!Clase) return;
  audio = new Clase();
  salida = audio.createGain();
  salida.gain.value = silencio ? 0 : .7;
  const compresor = audio.createDynamicsCompressor(); // evita que algo suene demasiado duro
  salida.connect(compresor); compresor.connect(audio.destination);
  ruidoBase = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const datos = ruidoBase.getChannelData(0);
  for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  encenderZumbido();
}

function alternarSilencio() {
  silencio = !silencio; guardar('silencio', silencio);
  if (salida) salida.gain.value = silencio ? 0 : .7;
}

// Una nota: frecuencia (Hz), duración (s), volumen y opciones
function nota(f, dur, vol, { tipo = 'sine', hasta = f, espera = 0, ataque = .01 } = {}) {
  if (!audio) return;
  const t = audio.currentTime + espera, o = audio.createOscillator(), g = audio.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, hasta), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(salida); o.start(t); o.stop(t + dur + .05);
}

// Ruido filtrado: viento, golpes, rasguños...
function ruido(dur, vol, f, { q = 1, hasta = f, espera = 0, tipo = 'bandpass' } = {}) {
  if (!audio) return;
  const t = audio.currentTime + espera, s = audio.createBufferSource(), g = audio.createGain(), filtro = audio.createBiquadFilter();
  s.buffer = ruidoBase; s.loop = true; filtro.type = tipo; filtro.Q.value = q;
  filtro.frequency.setValueAtTime(f, t); filtro.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(filtro); filtro.connect(g); g.connect(salida); s.start(t, Math.random()); s.stop(t + dur + .05);
}

const EFECTOS = {
  paso:    () => ruido(.07, .05, 500),
  recoger: () => { nota(420, .1, .12, { tipo: 'triangle', hasta: 640 }); },
  comer:   () => { for (let i = 0; i < 3; i++) ruido(.08, .25, 1500, { espera: i * .13 }); },
  beber:   () => { for (let i = 0; i < 3; i++) nota(300, .1, .15, { hasta: 520, espera: i * .14 }); },
  asar:    () => ruido(.6, .15, 4000, { q: .5 }),
  madera:  () => { nota(170, .1, .3, { tipo: 'triangle', hasta: 80 }); ruido(.08, .2, 900); },
  caida:   () => { ruido(1.1, .5, 500, { hasta: 120, espera: .5 }); nota(90, .5, .6, { hasta: 35, espera: 1 }); },
  piedra:  () => { nota(900, .06, .15, { tipo: 'square', hasta: 400 }); ruido(.12, .35, 2600); },
  ladrido: () => { for (let i = 0; i < 2; i++) { nota(420, .13, .3, { tipo: 'sawtooth', hasta: 190, espera: i * .22 }); ruido(.1, .2, 900, { espera: i * .22 }); } },
  golpe:   () => { nota(130, .13, .4, { hasta: 50 }); ruido(.08, .2, 700); },
  aire:    () => ruido(.14, .1, 900, { hasta: 2600 }),
  disparo: () => { ruido(.3, .6, 1800, { hasta: 200, q: .4 }); nota(140, .2, .4, { hasta: 40 }); },
  laser:   () => nota(1500, .25, .16, { tipo: 'sawtooth', hasta: 160 }),
  recarga: () => { ruido(.04, .25, 3000); ruido(.05, .3, 2000, { espera: .12 }); },
  alerta:  () => { nota(620, .09, .13, { tipo: 'square' }); nota(830, .14, .13, { tipo: 'square', espera: .1 }); },
  cuerno:  () => { nota(147, 1.3, .3, { tipo: 'sawtooth', hasta: 165, ataque: .15 }); nota(220, 1.3, .14, { tipo: 'sawtooth', hasta: 247, ataque: .15 }); },
  cofre:   () => { nota(200, .4, .1, { tipo: 'sawtooth', hasta: 320 }); [523, 659, 784].forEach((f, i) => nota(f, .3, .1, { espera: .3 + i * .09 })); },
  alivio:  () => nota(300, .4, .15, { tipo: 'triangle', hasta: 500 }),
  dolor:   () => nota(260, .22, .25, { tipo: 'square', hasta: 110 }),
  moneda:  () => { nota(988, .1, .12, { tipo: 'square' }); nota(1319, .3, .12, { tipo: 'square', espera: .09 }); },
  ganar:   () => [392, 494, 587, 784, 988].forEach((f, i) => nota(f, .7, .16, { tipo: 'triangle', espera: i * .16 })),
  // --- El chamuco ---
  aparece: () => { nota(740, 2.4, .07, { ataque: 1 }); nota(784, 2.4, .07, { ataque: 1 }); nota(55, 2, .35, { ataque: .5 }); },
  quejido: () => { nota(900, .7, .16, { tipo: 'triangle', hasta: 340 }); nota(930, .7, .12, { tipo: 'sawtooth', hasta: 300 }); },
  grunido: () => { nota(75, 1.1, .5, { tipo: 'sawtooth', hasta: 48 }); ruido(1, .35, 320, { q: 2 }); },
  rasguno: () => { for (let i = 0; i < 3; i++) ruido(.2, .4, 3200, { hasta: 900, q: 3, espera: i * .05 }); },
  grito:   () => {
    ruido(1.7, .55, 1800, { q: 1.2, hasta: 900 });
    for (const f of [520, 553, 741, 1108]) nota(f, 1.7, .16, { tipo: 'sawtooth', hasta: f * .55, ataque: .03 });
    nota(60, 1.6, .6, { tipo: 'sawtooth', hasta: 32 });
  },
  latido:  () => { nota(62, .16, .5, { hasta: 38 }); nota(56, .18, .4, { hasta: 34, espera: .2 }); },
};
function sonar(nombre) { if (audio && !silencio) EFECTOS[nombre](); }

// ---- Música: un zumbido grave constante + notas sueltas muy inquietantes ----
let zumbido = null, proximaNota = 0, proximoLatido = 0, pasoMelodia = 0;
function encenderZumbido() {
  zumbido = audio.createGain(); zumbido.gain.value = 0;
  const filtro = audio.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 230;
  for (const f of [55, 55.6, 82.2]) { const o = audio.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(filtro); o.start(); }
  filtro.connect(zumbido); zumbido.connect(salida);
}

// La melodía del inicio, como una cajita de música vieja. 0 = silencio.
const MELODIA = [440, 0, 523, 494, 0, 440, 415, 0, 440, 0, 659, 622, 0, 523, 494, 0, 349, 0, 440, 415, 0, 349, 330, 0, 0, 0];

function actualizarMusica(dt) {
  if (!audio || silencio) return;
  const enMenu = juego.estado === 'menu', noche = juego.estado === 'jugando' && esDeNoche();
  const volumen = enMenu ? .16 : noche ? .15 : juego.estado === 'jugando' ? .025 : .08;
  zumbido.gain.setTargetAtTime(volumen, audio.currentTime, 1.2);
  proximaNota -= dt;
  if (proximaNota <= 0) {
    if (enMenu) {
      const f = MELODIA[pasoMelodia++ % MELODIA.length];
      if (f) { nota(f, 1.9, .11, { tipo: 'triangle' }); nota(f * 2.01, 1.2, .035); }
      if (pasoMelodia % 9 === 0) ruido(3.5, .12, 300, { hasta: 700, q: 3 });
      proximaNota = .52;
    } else if (noche) {
      const f = elegir([220, 233, 311, 330, 466]);
      nota(f, 3.5, .05, { ataque: 1.2 }); nota(f * 1.06, 3.5, .035, { ataque: 1.6 });
      if (Math.random() < .5) ruido(3, .08, 350, { hasta: 600, q: 4 });
      proximaNota = azar(3, 6);
    } else { // de día, pajaritos
      const f = azar(1900, 2900);
      for (let i = 0; i < 3; i++) nota(f, .09, .025, { hasta: f * 1.25, espera: i * .13 });
      proximaNota = azar(2.5, 6);
    }
  }
  // El corazón late más rápido cuanto más cerca está
  if (juego.estado === 'jugando' && chamuco.visible) {
    const d = distancia(chamuco, jugador);
    proximoLatido -= dt;
    if (d < 480 && proximoLatido <= 0) { sonar('latido'); proximoLatido = .45 + d / 420; }
  }
}
