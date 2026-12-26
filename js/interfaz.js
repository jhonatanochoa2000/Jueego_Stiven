// =====================================================================
// interfaz.js  ·  BOTONES, BARRAS, MALETA Y TIENDA
// Conecta el HTML (index.html) con lo que pasa en el juego.
// =====================================================================

const $ = id => document.getElementById(id); // atajo para buscar un elemento por su id

// ¿Se está jugando con los dedos? tactil.js lo cambia si tocas la pantalla o una tecla
let tactil = matchMedia('(pointer: coarse)').matches;
const ctl = (enPC, enCelular) => tactil ? enCelular : enPC; // escoge el texto según el aparato

// ---- Lo que se recuerda entre partidas (monedas y clases compradas) ----
// localStorage guarda textos en este navegador; try/catch por si está bloqueado.
function leer(clave, siNoHay) {
  try { const v = localStorage.getItem('chamuco.' + clave); return v === null ? siNoHay : JSON.parse(v); } catch { return siNoHay; }
}
function guardar(clave, valor) {
  try { localStorage.setItem('chamuco.' + clave, JSON.stringify(valor)); } catch { /* sin guardado */ }
}
const progreso = {
  monedas: leer('monedas', 0),
  compradas: leer('compradas', ['normal']),
  clase: leer('clase', 'normal'),
  diamantes: leer('diamantes', 0),
  extras: leer('extras', []),
  record: leer('record', 0),
};
function guardarProgreso() { for (const k in progreso) guardar(k, progreso[k]); }

// ---- Cambiar de pantalla: solo se ve la que se llame "nombre" ----
function mostrarPantalla(nombre) {
  for (const p of document.querySelectorAll('.pantalla')) p.hidden = p.id !== nombre;
  $('hud').hidden = !(juego.estado === 'jugando' || juego.estado === 'pausa');
  for (const e of document.querySelectorAll('.monedas')) e.textContent = progreso.monedas;
  for (const e of document.querySelectorAll('.diamantes')) e.textContent = progreso.diamantes;
  $('record').textContent = progreso.record;
  $('claseActual').textContent = CLASES[progreso.clase].nombre;
}

// ---- Tienda de clases ----
function mostrarClases() {
  $('listaClases').replaceChildren(...Object.entries(CLASES).map(([id, c]) => {
    const tiene = progreso.compradas.includes(id), usando = progreso.clase === id;
    const caja = document.createElement('article');
    caja.className = usando ? 'usando' : '';
    const dibujo = document.createElement('canvas'); dibujo.width = dibujo.height = 260;
    fotoClase(id, dibujo); // foto en 3D (escena.js)
    const titulo = document.createElement('h3'); titulo.textContent = c.nombre;
    const texto = document.createElement('p'); texto.textContent = c.texto;
    const boton = document.createElement('button');
    boton.textContent = usando ? 'Elegida' : tiene ? 'Elegir' : `Comprar: ${c.precio} monedas`;
    boton.disabled = usando || (!tiene && progreso.monedas < c.precio);
    boton.onclick = () => {
      if (!tiene) { progreso.monedas -= c.precio; progreso.compradas.push(id); sonar('moneda'); }
      progreso.clase = id; guardarProgreso(); prepararMenu(); mostrarPantalla('clases'); mostrarClases();
    };
    caja.append(dibujo, titulo, texto, boton);
    return caja;
  }));
}

// ---- Extras: se pagan con diamantes ----
function mostrarExtras() {
  $('listaExtras').replaceChildren(...Object.entries(EXTRAS).map(([id, x]) => {
    const tiene = progreso.extras.includes(id), caja = document.createElement('article');
    const titulo = document.createElement('h3'), texto = document.createElement('p'), boton = document.createElement('button');
    titulo.textContent = x.nombre; texto.textContent = x.texto;
    boton.textContent = tiene ? 'Ya es tuyo' : `Comprar: ${x.precio} ${x.precio === 1 ? 'diamante' : 'diamantes'}`;
    boton.disabled = tiene || progreso.diamantes < x.precio;
    boton.onclick = () => { progreso.diamantes -= x.precio; progreso.extras.push(id); guardarProgreso(); sonar('moneda'); mostrarPantalla('extras'); mostrarExtras(); };
    caja.append(titulo, texto, boton); return caja;
  }));
}

// ---- Barras, reloj y maleta durante el juego ----
let textoHud = {}; // recuerda lo último escrito para no tocar el HTML sin necesidad
function escribir(id, texto) { if (textoHud[id] !== texto) { textoHud[id] = texto; $(id).textContent = texto; } }

function actualizarHud() {
  const j = jugador;
  const barra = (id, valor, alerta) => { $(id).style.transform = `scaleX(${valor / 100})`; $(id).parentElement.classList.toggle('alerta', alerta); };
  barra('barraVida', j.vida, j.vida < 30);
  barra('barraHambre', j.hambre, j.hambre < 20);
  barra('barraSed', j.sed, j.sed < 20);
  barra('barraBano', j.bano, j.bano > 80);
  barra('barraBateria', j.bateria, j.bateria < 15);
  const noche = esDeNoche(), falta = Math.ceil(noche ? CONFIG.segundosDeDia + CONFIG.segundosDeNoche - juego.hora : CONFIG.segundosDeDia - juego.hora);
  escribir('reloj', `${noche ? 'Noche' : 'Día'} ${juego.dia} de ${CONFIG.nochesParaGanar}`);
  escribir('falta', `${noche ? 'Amanece' : 'Anochece'} en ${falta} s`);
  escribir('ramas', String(j.ramas)); escribir('madera', String(j.madera)); escribir('carbon', String(j.carbon));
  // Estado de la fogata más cercana
  const f = mundo.fogatas.filter(f => distancia(f, j) < 700).sort((a, b) => distancia(a, j) - distancia(b, j))[0];
  $('fuego').hidden = !f;
  if (f) { const s = Math.ceil(f.fuego); escribir('fuego', f.fuego > 0 ? `Fogata nivel ${nivelFogata(f)} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${f.carbon > 0 ? ' · con carbón' : ''}` : 'Fogata apagada'); }
  escribir('objetivo', objetivoActual()); escribir('puntos', juego.puntos + ' puntos');
  const accion = juego.accion;
  $('accion').hidden = !accion || j.dentro;
  if (accion) { escribir('textoAccion', accion.texto); escribir('botonAccion', accion.texto); }
  $('botonAccion').hidden = !accion || j.dentro;

  // La maleta solo se vuelve a dibujar cuando cambia
  const huella = JSON.stringify([j.maleta.map(o => o && [o.id, o.balas, o.recargando > 0]), j.elegido]);
  if (huella !== textoHud.maleta) {
    textoHud.maleta = huella;
    $('maleta').replaceChildren(...j.maleta.map((o, i) => botonObjeto(o, i, () => { j.elegido = i; })));
    const o = objetoEnMano();
    escribir('enMano', o ? OBJETOS[o.id].nombre + ({ comida: ctl(': clic para comer', ': toca Usar para comer'), poner: ctl(': clic para ponerla', ': toca Usar para ponerla'), curar: ctl(': clic para curarte', ': toca Usar para curarte') }[OBJETOS[o.id].tipo] || '') : 'Puño');
    if (j.dentro) mostrarCasa();
  }
}

function botonObjeto(o, i, alHacerClic) {
  const b = document.createElement('button');
  b.className = 'espacio' + (alHacerClic && i === jugador.elegido ? ' elegido' : '');
  b.title = o ? OBJETOS[o.id].nombre : 'Vacío';
  if (o) {
    const img = new Image(); img.src = iconoDe(o.id); img.alt = OBJETOS[o.id].nombre; b.append(img);
    if (o.balas !== undefined) { const s = document.createElement('small'); s.textContent = o.recargando > 0 ? '...' : o.balas; b.append(s); }
  }
  // Se quita el foco para que la barra espaciadora no vuelva a pulsar el botón
  b.onclick = () => { b.blur(); alHacerClic(); };
  return b;
}

// Le dice al jugador qué hacer: es el tutorial
function objetivoActual() {
  const j = jugador, casa = mundo.casa, fuego = mundo.fogatas.some(f => f.fuego > 0), noche = esDeNoche();
  if (j.bano > 85) return ctl('Ve junto a un árbol y pulsa B para ir al baño', 'Ve junto a un árbol y toca Más, Baño');
  if (j.sed < 25) return 'Busca un lago (azul en el mapa) y bebe';
  if (j.hambre < 25) return ctl('Come algo: elígelo en la maleta y haz clic', 'Come algo: elígelo en la maleta y toca Usar');
  if (noche && chamuco.visible && !j.dentro && !fuegoCercano(j)) return '¡Alúmbralo con la linterna o corre al fuego!';
  if (sePuedeLlamar()) return 'Es la última noche. Ve al monumento y llámalo por su nombre';
  if (sePuedeSellar()) return '¡Es la noche final! Tus armas ya le hacen daño: enciérralo';
  if (j.lanza) return 'Lleva la lanza al Monumento a los Lanceros (P en el mapa)';
  if (!mundo.fogatas.length) return material() < CONFIG.ramasFogata ? `Recoge ramas del piso: ${j.ramas} de ${CONFIG.ramasFogata} para la fogata` : ctl('Pulsa C y construye una fogata', 'Toca Construir y haz una fogata');
  if (!casa) return material() < CONFIG.casas[0].ramas ? `Reúne ramas para tu choza: ${material()} de ${CONFIG.casas[0].ramas}, o tala un árbol` : ctl('Pulsa C y construye tu choza cerca del fuego', 'Toca Construir y haz tu choza cerca del fuego');
  if (!noche && mundo.anselmo.trato === 'nuevo') return 'Habla con el señor de la ruana, junto al monumento (P en el mapa)';
  if (!noche && mundo.anselmo.trato === 'conocido' && mundo.notas >= NOTA_DEL_ENGANO) return 'Pregúntale a don Anselmo por lo que leíste';
  if (noche && !fuego) return '¡Tu fogata se apagó! Échale una rama';
  if (noche && mundo.criaturas.some(c => c.asalto)) return '¡Asalto! Defiéndete: están en rojo en el mapa';
  if (juego.dia > 1 && !noche && !mundo.defensas.length) return `Esta noche vienen ${listaAsalto(juego.dia).length} guardianes: construye trampas y barricadas`;
  if (noche) return 'Quédate cerca del fuego o duerme en tu casa';
  if (!mundo.cofres.some(c => c.abierto) && !j.clavadas) return 'Busca los signos ? del mapa: hay cofres con armas';
  if (j.clavadas < LANZAS.necesarias) return `Busca las lanzas perdidas, en dorado en el mapa: ${j.clavadas} de ${LANZAS.necesarias} para encerrarlo`;
  if (j.clavadas < NOTAS.length) return `Ya lo puedes encerrar. ¿Y si buscas las que faltan? ${j.clavadas} de ${NOTAS.length} lanzas`;
  if (!mundo.fogatas.some(f => nivelFogata(f) >= 5)) return 'Tala árboles y sube la fogata al nivel 5. En la mina hay carbón';
  return 'Junta comida para la noche y agranda tu casa';
}

// ---- Conversaciones, notas y decisiones: el juego se pausa mientras lees ----
// Cada opción es { titulo, texto, hacer }: "hacer" es lo que pasa si la escoges.
function conversar({ quien, texto, opciones }) {
  juego.estado = 'pausa'; soltarMouse(); soltarDedos(); mostrarPantalla('dialogo');
  $('quienHabla').textContent = quien; $('loQueDice').textContent = texto;
  $('respuestas').replaceChildren(...opciones.map(o => {
    const b = document.createElement('button'), t = document.createElement('b'); t.textContent = o.titulo; b.append(t);
    if (o.texto) { const s = document.createElement('span'); s.textContent = o.texto; b.append(s); }
    b.onclick = () => { seguirJugando(); o.hacer(); };
    return b;
  }));
}

function escogerPoder(ids) { // te quedas solo con uno
  const faltan = LANZAS.necesarias - jugador.clavadas;
  conversar({
    quien: 'El monumento tiembla',
    texto: `${faltan > 0 ? `El chamuco se debilita. ${faltan === 1 ? 'Falta 1 lanza' : `Faltan ${faltan} lanzas`} para poder encerrarlo.` : 'Ya se puede encerrar: la última noche tus armas le harán daño.'} Escoge un poder:`,
    opciones: ids.map(id => ({ titulo: PODERES[id].nombre, texto: PODERES[id].texto, hacer: () => { jugador.poderes.push(id); sonar('moneda'); avisar(`Ganaste: ${PODERES[id].nombre}.`); } })),
  });
}

let relojAviso;
function avisar(texto) {
  $('aviso').textContent = texto; $('aviso').classList.add('ver');
  clearTimeout(relojAviso); relojAviso = setTimeout(() => $('aviso').classList.remove('ver'), 3600);
}

// ---- Menú de construir (el juego se pausa mientras eliges) ----
function abrirConstruir() {
  if (jugador.dentro) return;
  juego.estado = 'pausa'; soltarMouse(); soltarDedos(); mostrarPantalla('construir');
  const siguiente = CONFIG.casas[mundo.casa ? mundo.casa.nivel + 1 : 0];
  $('ramasConstruir').textContent = material();
  $('costoFogata').textContent = CONFIG.ramasFogata + ' ramas';
  for (const [id, boton] of [['trampa', 'Trampa'], ['barricada', 'Barricada']]) { $('costo' + boton).textContent = `${CONFIG[id].ramas} ramas`; $('boton' + boton).disabled = material() < CONFIG[id].ramas; }
  $('nombreCasa').textContent = !siguiente ? 'Ya tienes la mansión' : mundo.casa ? 'Agrandar a ' + siguiente.nombre.toLowerCase() : siguiente.nombre;
  $('costoCasa').textContent = siguiente ? `${siguiente.ramas} ramas · guarda ${siguiente.espacios} cosas` : 'No se puede agrandar más';
  $('botonFogata').disabled = material() < CONFIG.ramasFogata;
  $('botonCasa').disabled = !siguiente || material() < siguiente.ramas;
}
function seguirJugando() { juego.estado = 'jugando'; mostrarPantalla(''); if (!jugador.dentro) atraparMouse(); }

// ---- Dentro de la casa: cobija, linterna, encendedor y lo guardado ----
function mostrarCasa() {
  const j = jugador, casa = mundo.casa;
  $('interior').hidden = !j.dentro;
  if (!j.dentro) return;
  const datos = CONFIG.casas[casa.nivel];
  $('nombreInterior').textContent = 'Tu ' + datos.nombre.toLowerCase();
  $('puerta').textContent = `La puerta aguanta ${Math.ceil(casa.puerta)} rasguños más.`;
  $('botonDormir').textContent = j.durmiendo ? 'Despertar' : 'Dormir en la cobija';
  $('guardado').replaceChildren(...casa.guardado.map((o, i) => botonObjeto(o, -1, () => mudar(casa.guardado, i, j.maleta))));
  $('maletaCasa').replaceChildren(...j.maleta.map((o, i) => botonObjeto(o, -1, () => mudar(j.maleta, i, casa.guardado))));
  dibujarInterior($('dibujoInterior').getContext('2d'), casa.nivel);
}
function mudar(desde, i, hacia) { // pasa un objeto de la maleta a la casa, o al revés
  const libre = hacia.indexOf(null);
  if (!desde[i]) return;
  if (libre < 0) return avisar('No hay espacio.');
  hacia[libre] = desde[i]; desde[i] = null; sonar('recoger'); mostrarCasa();
}
function dibujarInterior(g, nivel) {
  g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#2a1c11'; g.fillRect(0, 0, 340, 130);
  for (let x = 0; x < 340; x += 20) palo(g, [[x + 10, -4], [x + 10, 84]], 16, (x / 20) % 2 ? '#6b4a2a' : '#5e4024');
  g.fillStyle = '#4a3420'; g.fillRect(0, 88, 340, 42);
  if (nivel > 0) for (let i = 0; i < nivel; i++) { figura(g, new Path2D(`M${150 + i * 110} 20 h44 v34 h-44 Z`), '#16232f'); ovalo(g, 180 + i * 110, 32, 7, 7, '#e4e6cc'); }
  figura(g, 'M22 118 C24 98 50 94 80 96 L136 98 C146 102 146 116 140 120 Z', '#a83d2c');           // la cobija
  g.strokeStyle = '#e8c35a'; g.lineWidth = 3; for (const x of [60, 85, 110]) { g.beginPath(); g.moveTo(x, 97); g.lineTo(x + 5, 118); g.stroke(); }
  figura(g, 'M24 104 C24 94 50 92 52 102 C52 110 26 112 24 104 Z', '#e8e0cc');
  figura(g, 'M190 116 L190 88 C190 82 232 82 232 88 L232 116 Z', '#7c4f2c'); figura(g, 'M198 116 L198 100 L224 100 L224 116 Z', '#93623a'); // la maleta
  palo(g, [[254, 112], [276, 112]], 8, '#3d4248'); palo(g, [[279, 112], [282, 112]], 13, '#ffe9a6');   // la linterna
  figura(g, 'M302 116 L302 98 L314 98 L314 116 Z', '#c23b2a'); ovalo(g, 308, 92, 3, 6, '#ffb13d');       // el encendedor
}

// ---- Minimapa ----
function dibujarMapa() {
  const c = $('mapa'), g = c.getContext('2d'), k = c.width / CONFIG.tamanoMundo;
  g.fillStyle = '#2c4630'; g.fillRect(0, 0, c.width, c.height);
  for (const v of mundo.valles) ovalo(g, v.x * k, v.y * k, v.r * k, v.r * k, '#6f8a48');
  for (const l of mundo.lagos) ovalo(g, l.x * k, l.y * k, l.rx * k, l.ry * k, '#5cb6d0');
  ovalo(g, mundo.avion.x * k, mundo.avion.y * k, 6, 4, '#e3e3da');
  for (const f of mundo.fogatas) if (f.fuego > 0) ovalo(g, f.x * k, f.y * k, 5, 5, '#ff9d2e');
  g.font = '900 24px "Londrina Solid"'; g.textAlign = 'center';
  for (const s of mundo.sitios) { // ? = por descubrir, M = mina, X = refugio, P = pantano, cuadrito = estructura
    g.fillStyle = s.tipo === 'refugio' && s.descubierto ? '#ff8a76' : '#ffd98a';
    if (!s.descubierto || 'mina refugio pantano'.includes(s.tipo)) g.fillText(!s.descubierto ? '?' : { mina: 'M', refugio: 'X', pantano: 'P' }[s.tipo], s.x * k, s.y * k + 8);
    else g.fillRect(s.x * k - 5, s.y * k - 5, 10, 10);
  }
  if (mundo.casa) figura(g, `M${mundo.casa.x * k - 8} ${mundo.casa.y * k + 5} l8 -14 l8 14 Z`, '#d8a45e');
  for (const l of mundo.lanzas) if (!l.tomada) figura(g, `M${l.x * k} ${l.y * k - 11} l5 9 l-5 9 l-5 -9 Z`, '#ffc93c');
  // En rojo, los enemigos que ya te vieron
  for (const e of mundo.criaturas) if (e.alerta > 0 && CRIATURAS[e.tipo].dano && distancia(e, jugador) < 1500) ovalo(g, e.x * k, e.y * k, 4, 4, '#ff3b2e');
  // El jugador es una flecha que apunta hacia donde mira
  g.save(); g.translate(jugador.x * k, jugador.y * k); g.rotate(jugador.mira); figura(g, 'M11 0 L-7 -7 L-3 0 L-7 7 Z', '#fff', '#c8452f'); g.restore();
}
