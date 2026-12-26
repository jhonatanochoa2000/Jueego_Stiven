// =====================================================================
// chamuco.js  ·  EL CHAMUCO
//
// Funciona como una "máquina de estados": siempre está en UN estado, y en
// cada momento solo revisa si debe pasar a otro.
//
//   oculto ──> mirar ──> acechar ──> perseguir
//      ^         │           │            │
//      └───── huir <─────────┴────────────┘   (cuando lo alumbras)
// =====================================================================

let chamuco;

function crearChamuco() {
  chamuco = { x: 0, y: 0, estado: 'oculto', visible: false, reloj: 0, mira: 0, paso: 0,
    luz: 0, enojo: 0, descanso: 0, garra: 0, vida: LANZAS.vidaChamuco, vistoHoy: false, giro: 1, paralizado: 0 };
}

// 1 la primera noche que aparece, y sube un poco con cada noche (hasta el doble)
const masCadaNoche = () => Math.min(2, 1 + Math.max(0, juego.dia - CONFIG.chamuco.primerDia) * CONFIG.chamuco.masDificil) * (1 - jugador.clavadas * LANZAS.debilita);
// La última noche, con las lanzas en su sitio, se le puede ganar
const sePuedeSellar = () => jugador.clavadas >= LANZAS.necesarias && juego.dia >= CONFIG.nochesParaGanar && esDeNoche();

function cambiarEstado(nuevo, segundos = 0) {
  chamuco.estado = nuevo; chamuco.reloj = segundos; chamuco.visible = nuevo !== 'oculto';
}

function actualizarChamuco(dt) {
  const c = chamuco, datos = CONFIG.chamuco, j = jugador;
  if (juego.dia < datos.primerDia) return; // el día 1 no aparece
  const noche = esDeNoche();
  c.reloj -= dt; c.descanso -= dt; c.garra -= dt;
  if (c.paralizado > 0) { c.paralizado -= dt; return; } // la torreta lo dejó quieto
  if (c.visible && c.estado !== 'huir' && noche) chamucoRompeBarrera();
  // Si el jugador está en su casa, el chamuco va hacia la casa
  const meta = j.dentro ? { x: mundo.casa.x, y: mundo.casa.y + 74 + mundo.casa.nivel * 30 } : j;
  const dist = distancia(c, meta);

  if (c.estado === 'oculto') {
    if (c.reloj > 0) return;
    if (noche) aparecer(j.dentro ? meta : j, 520);
    else if (!c.vistoHoy && juego.hora > CONFIG.segundosDeDia * .35) {
      // De día sale una sola vez: se queda mirando el refugio
      c.vistoHoy = true;
      aparecer(mundo.casa && distancia(mundo.casa, j) < 700 ? mundo.casa : j, 560);
    }
    return;
  }

  // --- ¿Lo está alumbrando la linterna? ---
  c.luz = loAlumbran() ? c.luz + dt : Math.max(0, c.luz - dt);
  const aguante = datos.segundosDeLuz * masCadaNoche() * (tienePoder('luz') ? .5 : 1) * (c.estado === 'perseguir' ? 1.8 : 1);
  if (c.luz > aguante && c.estado !== 'huir') { sonar('quejido'); huir(); }

  if (c.estado === 'huir') {
    mover(Math.atan2(c.y - meta.y, c.x - meta.x), datos.huir, dt, true);
    if (c.reloj <= 0 || dist > 900) cambiarEstado('oculto', azar(9, 15) - Math.min(6, juego.dia));
    return;
  }
  c.mira = Math.atan2(meta.y - c.y, meta.x - c.x); // siempre te está mirando

  if (!noche && c.estado !== 'perseguir') { // de día solo mira, y se va si te acercas
    if (c.reloj <= 0 || dist < 260) huir();
    return;
  }

  if (c.estado === 'mirar') {
    if (c.reloj <= 0) cambiarEstado('acechar');
    return;
  }

  // --- La fogata: no puede entrar en su luz, se queda en el borde mirando ---
  const refugio = j.dentro ? mundo.casa : j, fuego = fuegoCercano(refugio) || fuegoCercano(c);
  if (fuego) {
    const borde = radioFuego(fuego) + 34, df = distancia(c, fuego);
    const ang = Math.atan2(c.y - fuego.y, c.x - fuego.x);
    if (df < borde) { mover(ang, 170, dt); return; }
    if (fuegoCercano(refugio)) {
      c.enojo = Math.max(0, c.enojo - dt); // se calma mientras estés en la luz
      if (c.estado === 'perseguir') cambiarEstado('acechar');
      if (df > borde + 30) mover(ang + Math.PI, datos.caminar, dt);
      else { if (Math.random() < dt * .2) c.giro *= -1; mover(ang + Math.PI / 2 * c.giro, 32, dt); }
      return;
    }
  }

  // --- Está dentro de la casa y sin fuego cerca: rasguña la puerta ---
  if (j.dentro) {
    if (juego.dia < datos.primeraNocheAtaca) { if (dist > 260) mover(anguloA(meta), datos.caminar, dt); return; }
    if (dist > 26) { mover(anguloA(meta), datos.caminar * 1.4, dt); return; }
    if (c.descanso <= 0) {
      c.descanso = 2.6; c.garra = .3;
      if (golpearPuerta(1)) { rasgunar(); cambiarEstado('perseguir', 20); }
    }
    return;
  }

  if (c.estado === 'acechar') {
    mover(anguloA(j), datos.caminar + juego.dia * 4, dt);
    // Te ve en lo oscuro: se va enojando
    if (dist < 300) c.enojo += dt;
    // (la primera noche que aparece tiene el doble de paciencia)
    if (c.enojo > datos.paciencia * (juego.dia === datos.primerDia ? 2 : 1) || dist < 60) enojarse();
  } else { // perseguir: corre como un ciervo
    if (dist > datos.alcance * .7) {
      // Después de rasguñar queda lento un momento: esa es tu oportunidad de escapar
      if (c.descanso > 0) mover(anguloA(j), datos.caminar, dt);
      else mover(anguloA(j), datos.correr * masCadaNoche(), dt, true);
    }
    if (c.reloj <= 0) noche ? cambiarEstado('acechar') : huir();
  }
  if (distancia(c, j) < datos.alcance && c.descanso <= 0) rasgunar();
}

const anguloA = p => Math.atan2(p.y - chamuco.y, p.x - chamuco.x);

function mover(ang, v, dt, corriendo = false) {
  const c = chamuco;
  c.x += Math.cos(ang) * v * dt; c.y += Math.sin(ang) * v * dt;
  c.paso += dt * v / (corriendo ? 34 : 15);
  c.corriendo = corriendo; c.movido = juego.tiempo;
  if (corriendo) c.mira = ang;
  chocar(c, 12);
}

function aparecer(cerca, lejos) {
  for (let i = 0; i < 30; i++) {
    const ang = azar(0, 6.28);
    chamuco.x = limitar(cerca.x + Math.cos(ang) * lejos, 60, CONFIG.tamanoMundo - 60);
    chamuco.y = limitar(cerca.y + Math.sin(ang) * lejos, 80, CONFIG.tamanoMundo - 60);
    if (!enAgua(chamuco, 10) && !fuegoCercano(chamuco) && distancia(chamuco, jugador) > 180) break;
  }
  chamuco.luz = 0; chamuco.enojo = 0; chamuco.corriendo = false;
  cambiarEstado('mirar', esDeNoche() ? Math.max(2, 7 - juego.dia) : 14);
  sonar('aparece');
}

function huir() { cambiarEstado('huir', 2.6); chamuco.enojo = 0; }
function enojarse() {
  if (chamuco.estado === 'perseguir') return;
  cambiarEstado('perseguir', 9); chamuco.enojo = 0; sonar('grunido');
}

// Pegarle solo sirve la última noche y con las lanzas clavadas
function provocarChamuco(dano) {
  particulas(chamuco.x, chamuco.y, 1.6, '#ffffff', 6); sonar('golpe');
  if (sePuedeSellar()) {
    chamuco.vida -= dano;
    if (chamuco.vida <= 0) return sellarChamuco();
    avisar(`¡Le dolió! Le queda ${Math.ceil(chamuco.vida / LANZAS.vidaChamuco * 100)}% de fuerza.`);
    if (chamuco.estado !== 'huir') enojarse();
    return;
  }
  if (chamuco.estado === 'huir') return;
  avisar('¡Las armas no le hacen nada... y ahora está furioso!');
  enojarse();
}

function rasgunar() {
  chamuco.descanso = 2.4; chamuco.garra = .3;
  if (jugador.invencible > 0) return;
  if (enElAire()) return avisar('¡Lo esquivaste con un salto!');
  juego.garras = .7; sonar('rasguno');
  golpearJugador(CONFIG.chamuco.dano * masCadaNoche(), 'chamuco');
}

// La linterna alumbra un cono: hay que estar cerca Y en la dirección correcta
const ALCANCE_LINTERNA = 480, ANCHO_LINTERNA = .32;
function loAlumbran() {
  const j = jugador;
  if (!j.linterna || j.dentro || distancia(j, chamuco) > ALCANCE_LINTERNA) return false;
  const ang = Math.atan2(chamuco.y - j.y, chamuco.x - j.x);
  return Math.abs(difAngulo(ang, j.mira)) < ANCHO_LINTERNA;
}
