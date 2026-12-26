// =====================================================================
// escena.js  ·  EL MUNDO EN 3D
//
// Three.js es una librería libre que dibuja en 3D usando la tarjeta de video.
// Necesita tres cosas: una ESCENA (los objetos), una CÁMARA (desde dónde se
// mira) y un RENDERIZADOR (el que saca la "foto" 60 veces por segundo).
//
// Este archivo NO decide nada del juego: solo mira los datos de "mundo",
// "jugador" y "chamuco" y los muestra. En 3D, x es x, la y del mapa es z,
// y la altura es y.
// =====================================================================

const visor = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: true, powerPreference: 'high-performance' });
visor.toneMapping = THREE.ACESFilmicToneMapping;
visor.shadowMap.enabled = true; visor.shadowMap.type = THREE.PCFShadowMap;
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(62, 1, .08, 420);
escena.fog = new THREE.Fog('#9fb0a4', 12, 80);

const m3 = n => n / PASOS;                                               // de pasos a metros
const en3D = (o, alto = 0) => V3(m3(o.x), alturaEn(o.x, o.y) + alto, m3(o.y)); // del mapa a la escena
const giroDe = ang => Math.PI / 2 - ang;                                 // de ángulo del mapa a giro 3D
let VER = 76;                                                           // hasta cuántos metros se ve

// ---- Luces ----
const luzCielo = new THREE.HemisphereLight('#cfe0ea', '#5a5038', 1); escena.add(luzCielo);
const sol = new THREE.DirectionalLight('#fff', 1); sol.castShadow = true; escena.add(sol, sol.target);
Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 130 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = .04;
const lucesFuego = [0, 1].map(() => { const l = new THREE.PointLight('#ff8f3c', 0, 24, 1.5); escena.add(l); return l; });
const luzLugar = new THREE.PointLight('#ffb45a', 0, 22, 1.6); escena.add(luzLugar); // farol de la mina, velas del altar o ventana
const luzLinterna = new THREE.SpotLight('#fff1cf', 0, 28, .5, .6, 1.1); escena.add(luzLinterna, luzLinterna.target);
const luzSusto = new THREE.PointLight('#ff5a44', 0, 6, 1); escena.add(luzSusto);

const tiempoGlobal = { value: 0 };
// ---- Cielo: una esfera gigante con degradado, luna y estrellas ----
const cielo = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { arriba: { value: new THREE.Color() }, abajo: { value: new THREE.Color() }, noche: { value: 0 }, uT: tiempoGlobal, luna: { value: V3(-.45, .36, -.8).normalize() } },
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 arriba, abajo, luna; uniform float noche, uT;
    float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + vec2(1., 1.), vec2(127.1, 311.7)))) * 43758.54); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
    float az(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.54); }
    void main(){ vec3 n = normalize(d); vec3 c = mix(abajo, arriba, smoothstep(.0, .55, n.y));
      float nube = 0.;
      if (n.y > .02) { vec2 p = n.xz / (n.y + .16) * 1.1 + uT * .006; float k = ruido(p) * .5 + ruido(p * 2.1 + 7.) * .3 + ruido(p * 4.3 + 3.) * .2;
        nube = smoothstep(.45, .8, k) * smoothstep(.02, .25, n.y); c = mix(c, mix(vec3(.93, .94, .93), vec3(.05, .07, .1), noche) * (1.1 - k * .3), nube * .75); }
      float ds = max(dot(n, normalize(vec3(.5, .75, .3))), 0.); c += (1. - noche) * (pow(ds, 700.) * 1.5 + pow(ds, 14.) * .16) * vec3(1., .93, .75);
      vec3 q = floor(n * 190.); float e = step(.9975, az(q)) * smoothstep(.05, .4, n.y); c += e * noche * (1. - nube) * vec3(.8, .9, 1.) * az(q + 3.);
      float l = dot(n, luna); float disco = smoothstep(.9982, .9986, l);
      float mancha = .86 + .14 * sin(n.x * 62. + 1.) * sin(n.y * 71. + n.z * 23.);
      c += noche * (disco * vec3(.95, .95, .84) * mancha + pow(max(l, 0.), 90.) * .32 * vec3(.6, .7, .8));
      gl_FragColor = vec4(c, 1.); }`,
}));
cielo.renderOrder = -1; escena.add(cielo);

// ---- Hojas y pasto que se mueven con el viento ----
const distJugador = { value: 0 }, tamPantalla = { value: new THREE.Vector2(1, 1) };
function hojaMaterial(mapa, { corte = .4, viento = .05, quitar = true } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: mapa, alphaTest: corte, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: tiempoGlobal, uDist: distJugador, uTam: tamPantalla });
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float fase = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5;
      transformed.x += sin(uT * 1.7 + fase + position.y) * ${viento.toFixed(3)} * position.y; transformed.z += cos(uT * 1.3 + fase) * ${(viento * .6).toFixed(3)} * position.y;
      #endif`);
    // La luz no se voltea en la cara de atrás, así las hojas no salen negras
    s.fragmentShader = 'uniform float uDist; uniform vec2 uTam;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    // Borra las hojas que tapan al protagonista o están pegadas a la cámara
    if (quitar) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float trama = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
        vec2 c = (gl_FragCoord.xy / uTam - vec2(.5, .45)) * vec2(uTam.x / uTam.y, 1.);
        float prof = 1. / gl_FragCoord.w;
        if (prof < 1.5 + trama || (prof < uDist && length(c) < .26 + trama * .12)) discard; }`);
  };
  return m;
}

// ---- Grupos de copias: la tarjeta de video dibuja cientos de una sola vez ----
class Copias {
  constructor(geo, mat, max, { sombra = true } = {}) {
    this.m = new THREE.InstancedMesh(geo, mat, max); this.max = max; this.m.frustumCulled = false; this.m.castShadow = sombra; this.m.receiveShadow = true;
    this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); escena.add(this.m); this.m.count = 0;
  }
  poner(o, alto, giro, tam, tono = 1, inclina = 0) {
    const i = this.m.count; if (i >= this.max) return -1;
    _e.set(inclina, giro, 0, 'YXZ'); _m.compose(_p.set(m3(o.x), alturaEn(o.x, o.y) + alto, m3(o.y)), _q.setFromEuler(_e), _s.setScalar(tam));
    this.m.setMatrixAt(i, _m); this.m.setColorAt(i, _c.setScalar(tono)); this.m.count++; return i;
  }
  vaciar() { this.m.count = 0; }
  listo() { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
}
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _p = V3(), _q = new THREE.Quaternion(), _s = V3(), _c = new THREE.Color();

const copias = {}, arbolesGeo = {}, arbolesMat = {};
function crearCopias() {
  const corteza = new THREE.MeshLambertMaterial({ map: TEX.corteza }), pino = hojaMaterial(TEX.ramaPino, { viento: .008 }), hojas = hojaMaterial(TEX.hojas, { viento: .012 });
  const banano = hojaMaterial(null, { corte: 0, viento: .02 }); banano.color.set('#5f8f3d');
  for (const tipo of ['pino', 'roble', 'manzano', 'naranjo', 'banano']) {
    arbolesGeo[tipo] = tipo === 'naranjo' ? arbolesGeo.manzano : geometriasArbol(tipo);
    arbolesMat[tipo] = [corteza, tipo === 'pino' ? pino : tipo === 'banano' ? banano : hojas];
    copias[tipo] = arbolesGeo[tipo].map((g, i) => new Copias(g, arbolesMat[tipo][i], tipo === 'pino' ? 420 : 220));
  }
  const de = (nombre, geo, mat, max, op) => { copias[nombre] = new Copias(geo, mat, max, op); };
  de('tocon', tubo([[0, -.3, 0, .33], [0, .2, 0, .23], [0, .42, 0, .21]], { lados: 10 }), corteza, 60);
  de('rama', tubo([[-.45, 0, 0, .035], [-.1, .03, .04, .04], [.2, .02, -.03, .03], [.5, .05, .03, .012]], { lados: 6, pasos: 2 }), new THREE.MeshLambertMaterial({ color: '#c79a6a' }), 260);
  de('madera', cilindro(.13, .14, .85, 10).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d8a878', map: TEX.corteza }), 120);
  de('fruta_manzana', bola(.1, 7), mate('#c22d2a', { roughness: .45 }), 200, { sombra: false }); de('fruta_naranja', bola(.1, 7), mate('#f08c1e', { roughness: .5 }), 200, { sombra: false });
  de('fruta_banano', tubo([[-.12, .12, 0, .01], [-.05, .02, 0, .035], [.05, .02, 0, .035], [.12, .12, 0, .01]], { lados: 6, pasos: 2 }), mate('#efc93a'), 260, { sombra: false });
  // Arbusto de bayas, mata de fresas y hojas de zanahoria
  const mata = (n, r, alto, m) => { const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4, h = 1 - i / n * 1.2, q = Math.sqrt(Math.max(0, 1 - h * h)), v = V3(Math.cos(a) * q, h, Math.sin(a) * q), t = V3(-Math.sin(a), .2, Math.cos(a)).normalize(); l.push({ p: V3(v.x * r, alto + v.y * alto * .8, v.z * r).addScaledVector(t, -m / 2), dir: t, frente: v, ancho: m, alto: m, n: v }); } return tarjetas(l); };
  de('baya', mata(20, .5, .45, .75), hojas, 90); de('fresa', mata(9, .22, .1, .42), hojas, 90);
  const racimo = (n, r, alto, tam, x) => THREE.mergeGeometries(Array.from({ length: n }, (_, i) => new THREE.OctahedronGeometry(tam, 1).translate(Math.cos(i * 2.4) * r * (.8 + (i % 3) * .16), alto + Math.sin(i * 1.7) * alto * x, Math.sin(i * 2.4) * r * (.8 + (i % 3) * .16))));
  de('baya_f', racimo(20, .62, .55, .05, .7), mate('#6a45c0', { roughness: .35 }), 90, { sombra: false }); de('fresa_f', racimo(7, .27, .1, .05, .5), mate('#d62f39', { roughness: .4 }), 90, { sombra: false });
  de('zanahoria', tarjetas([0, 1.05, 2.1].map(a => ({ p: V3(0, 0, 0), dir: V3(0, 1, 0), frente: V3(Math.cos(a), 0, Math.sin(a)), ancho: .5, alto: .42, n: V3(0, 1, 0) }))), hojaMaterial(TEX.pasto, { viento: .05 }), 90);
  de('zanahoria_f', tubo([[0, -.1, 0, .03], [0, .06, 0, .055], [0, .09, 0, .02]]), mate('#e8792b'), 90);
  de('roca', abollar(new THREE.IcosahedronGeometry(1, 1), .14, 4), mate('#8f8d88', { map: TEX.roca }), 160);
  de('helecho', tarjetas(Array.from({ length: 7 }, (_, i) => { const a = i * .9; return { p: V3(0, .06, 0), dir: V3(Math.cos(a) * .85, .5, Math.sin(a) * .85).normalize(), frente: V3(-Math.cos(a) * .5, .85, -Math.sin(a) * .5).normalize(), ancho: .42, alto: .85, n: V3(0, 1, 0) }; })), (() => { const m = hojaMaterial(TEX.ramaPino, { viento: .03 }); m.color.set('#b9e07a'); return m; })(), 160, { sombra: false });
  de('junco', tarjetas([0, .8, 1.6, 2.4].map(a => ({ p: V3(0, -.05, 0), dir: V3(0, 1, 0), frente: V3(Math.cos(a), 0, Math.sin(a)), ancho: .7, alto: 1.7, n: V3(0, 1, 0) }))), (() => { const m = hojaMaterial(TEX.pasto, { viento: .05 }); m.color.set('#c9c07a'); return m; })(), 120, { sombra: false });
  const pasto = hojaMaterial(TEX.pasto, { corte: .35, viento: .12, quitar: false });
  copias.pasto = new Copias(tarjetas([0, 1.05, 2.1].map(a => ({ p: V3(0, -.04, 0), dir: V3(0, 1, 0), frente: V3(Math.cos(a), 0, Math.sin(a)), ancho: .8, alto: .5, n: V3(0, 1, 0) }))), pasto, 3600, { sombra: false });
}

// ---- Lo que se construye una vez por partida ----
let fijo = null, moviles = null;
const modelos = new Map(); // relaciona cada objeto del juego con su figura 3D
function montarMundo() {
  if (fijo) { escena.remove(fijo, moviles); fijo.traverse(o => { if (o.isMesh && o.userData.propia) o.geometry.dispose(); }); }
  fijo = new THREE.Group(); moviles = new THREE.Group(); modelos.clear(); escena.add(fijo, moviles); caidas.length = 0;
  crearTerreno();
  const poner = (g, o, giro = 0, alto = 0) => { g.position.copy(en3D(o, alto)); g.rotation.y = giro; fijo.add(g); return g; };
  const quieto = (g, ...donde) => poner(compactar(g, true), ...donde); // lo que nunca se mueve se une en pocas piezas
  quieto(crearAvionModelo(), mundo.avion); quieto(crearAltarModelo(), mundo.altar); quieto(crearMinaModelo(), mundo.mina); quieto(crearMonumento(), mundo.pantano);
  montarPantano();
  for (const c of mundo.carpas) quieto(crearCarpa(c), c, c.giro);
  for (const s of mundo.sitios) if (ESTRUCTURAS[s.tipo]) quieto(crearEstructura(s), s);
  for (const c of mundo.cofres) { const f = crearCofre(); c.tapa3D = f.tapa; poner(compactar(f.g), c); }
  for (const l of mundo.lanzas) l.figura = poner(crearLanzaPerdida(), l);
  { const a = mundo.anselmo, m = crearAnselmoModelo(); compactar(m.raiz); a.figura = m; poner(m.raiz, a); }
  mundo.clavadas3D = [];
  mundo.vetas3D = mundo.vetas.map((v, i) => { const m = new THREE.Mesh(abollar(new THREE.IcosahedronGeometry(.62, 1), .2, i), mate('#1b1c1f', { roughness: .3, metalness: .2, flatShading: true })); m.castShadow = m.receiveShadow = true; return poner(m, v, v.giro, .3); });
  for (const l of mundo.lagos) {
    const agua = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), materialAgua()); agua.scale.set(m3(l.rx) * 1.1, 1, m3(l.ry) * 1.1);
    agua.position.set(m3(l.x), l.nivel - .08, m3(l.y)); agua.receiveShadow = true; fijo.add(agua);
  }
  protagonista = crearProtagonista(jugador.clase); compactar(protagonista.raiz); moviles.add(protagonista.raiz);
  bestia = crearChamucoModelo(); compactar(bestia.raiz); moviles.add(bestia.raiz);
  enMano3D = { id: null, g: null };
  ultimoCentro = null; mundo.cambio = true;
}
// Charcos verdosos y neblina baja del pantano
let neblinas = [];
function montarPantano() {
  const s = mundo.pantano, agua = new THREE.MeshStandardMaterial({ color: '#3b4a34', roughness: .06, metalness: .45, normalMap: TEX.olas, normalScale: new THREE.Vector2(.12, .12), transparent: true, opacity: .92 });
  for (const c of s.charcos) { const m = new THREE.Mesh(new THREE.CircleGeometry(m3(c.r), 28).rotateX(-Math.PI / 2), agua); m.position.copy(en3D(c, .06)); m.receiveShadow = true; fijo.add(m); }
  neblinas = Array.from({ length: 12 }, (_, i) => { const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.brillo, color: '#aebf9f', transparent: true, opacity: .16, depthWrite: false })); n.scale.set(13, 3.4, 1); n.position.copy(en3D({ x: s.x + Math.cos(i * 2.4) * (60 + i * 32), y: s.y + Math.sin(i * 2.4) * (60 + i * 32) }, 1)); n.userData.x = n.position.x; fijo.add(n); return n; });
}
let protagonista, bestia, enMano3D, matAgua;
function materialAgua() {
  return matAgua ??= new THREE.MeshStandardMaterial({ color: '#2c5a60', roughness: .07, metalness: .45, normalMap: TEX.olas, normalScale: new THREE.Vector2(.35, .35), transparent: true, opacity: .88 });
}

// Un reflejo suave del cielo para el agua y los metales (se calcula una sola vez)
function crearReflejo() {
  const e = new THREE.Scene(), u = cielo.material.uniforms; u.arriba.value.set('#7fb0d6'); u.abajo.value.set('#dfe6dc'); u.noche.value = 0;
  const c = cielo.clone(); c.scale.setScalar(.2); e.add(c); const suelo = new THREE.Mesh(new THREE.CircleGeometry(70, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4a5236' })); suelo.position.y = -3; e.add(suelo);
  const p = new THREE.PMREMGenerator(visor); escena.environment = p.fromScene(e, 0, .1, 100).texture; p.dispose();
}

function crearTerreno() {
  const N = ladoAlturas, pos = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), col = new Float32Array(N * N * 3), ind = [], c = new THREE.Color(), q = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * CELDA - MARGEN, y = j * CELDA - MARGEN;
    pos.set([m3(x), alturas[k], m3(y)], k * 3); uv.set([m3(x) / 5, m3(y) / 5], k * 2);
    c.setScalar(.82 + Math.sin(x / 190) * Math.cos(y / 230) * .12);
    for (const v of mundo.valles) c.lerp(q.set('#d9e59a'), .55 * (1 - suavizar(v.r * .6, v.r * 1.2, Math.hypot(x - v.x, y - v.y))));
    for (const s of mundo.sitios) c.lerp(q.set({ mina: '#8f8478', pantano: '#6f6d48' }[s.tipo] || '#a88a66'), ('mina refugio pantano'.includes(s.tipo) ? .9 : .5) * (1 - suavizar(s.r * .55, s.r * 1.05, Math.hypot(x - s.x, y - s.y))));
    for (const l of mundo.lagos) c.lerp(q.set('#d8c398'), .8 * (1 - suavizar(1.02, 1.3, Math.hypot((x - l.x) / l.rx, (y - l.y) / l.ry))));
    const a = mundo.avion, dx = x - a.x, dy = y - a.y; if (dx < 60) c.lerp(q.set('#6b543f'), .75 * (1 - suavizar(50, 130, Math.abs(dy + dx * .12))) * (1 - suavizar(500, 900, -dx))); // surco del accidente
    col.set([c.r, c.g, c.b], k * 3);
    if (i < N - 1 && j < N - 1) ind.push(k, k + N, k + 1, k + 1, k + N, k + N + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ind); g.computeVertexNormals();
  const piso = new THREE.MeshLambertMaterial({ map: TEX.piso, vertexColors: true });
  // La misma textura, más grande y girada, encima: así no se nota que se repite
  piso.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { vec2 p = vMapUv; vec3 otra = texture2D(map, vec2(p.x * .8 + p.y * .6, p.y * .8 - p.x * .6) * .21).rgb; float z = dot(otra, vec3(.333)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * otra * 3.6, .55) * (.8 + z * .75); }`); };
  const m = new THREE.Mesh(g, piso); m.receiveShadow = true; m.userData.propia = true; fijo.add(m);
}

// ---- Árboles, plantas y objetos sueltos que están cerca ----
let ultimoCentro = null, ultimoPasto = null;
function acomodarBosque(centro) {
  if (!ultimoCentro || distancia(centro, ultimoCentro) > 150 || mundo.cambio) {
    ultimoCentro = { ...centro }; mundo.cambio = false;
    const R = VER * PASOS, cerca = (o, r = R) => Math.abs(o.x - centro.x) < r && Math.abs(o.y - centro.y) < r && distancia(o, centro) < r;
    for (const k in copias) if (k !== 'pasto') [].concat(copias[k]).forEach(c => c.vaciar());
    for (const a of mundo.arboles) {
      a.copia = -1; if (!cerca(a, R + 260)) continue;
      a.copia = copias[a.tipo][0].poner(a, 0, a.giro, a.tam, a.tono); copias[a.tipo][1].poner(a, 0, a.giro, a.tam, a.tono);
      if (cerca(a, 1300)) for (let i = 0; i < a.frutas; i++) {
        const g = a.giro + i * 2.1, r = a.tipo === 'banano' ? 9 : 48 * a.tam;
        copias['fruta_' + a.fruta].poner({ x: a.x + Math.cos(g) * r, y: a.y + Math.sin(g) * r }, (a.tipo === 'banano' ? 2.25 : 2.35 + (i % 2) * .35) * a.tam, g, 1.25);
      }
    }
    for (const a of mundo.tocones) if (cerca(a)) copias.tocon.poner(a, 0, a.giro, a.tam);
    for (const p of mundo.plantas) if (cerca(p, 1800)) { copias[p.tipo].poner(p, 0, p.giro, 1); if (p.llena) copias[p.tipo + '_f'].poner(p, 0, p.giro, 1); }
    for (const h of mundo.matas) if (cerca(h, 1500)) copias.helecho.poner(h, 0, h.giro, h.tam);
    for (const c of mundo.pantano.charcos) if (cerca(c, 2200)) for (let i = 0; i < 11; i++) { const g = i * 2.4, r = c.r * (.86 + (i % 3) * .1); copias.junco.poner({ x: c.x + Math.cos(g) * r, y: c.y + Math.sin(g) * r }, 0, g, .7 + (i % 4) * .16); }
    for (const r of mundo.rocas) if (cerca(r)) copias.roca.poner(r, r.tam * .2, r.giro, r.tam);
    const otros = new Set();
    for (const o of mundo.suelo) if (cerca(o, 1500)) {
      if (o.id === 'rama' || o.id === 'madera') copias[o.id].poner(o, o.id === 'rama' ? .05 : .12, o.giro, 1.15);
      else { otros.add(o); if (!modelos.has(o)) { const g = objeto3D(o.id); g.scale.setScalar(EQUIPO[o.id] ? 1 : 1.35); g.position.copy(en3D(o, o.alto || .25)); moviles.add(g); modelos.set(o, { raiz: g, suelto: true }); } }
    }
    for (const [o, m] of modelos) if (m.suelto && !otros.has(o)) { moviles.remove(m.raiz); modelos.delete(o); }
    mundo.vetas.forEach((v, i) => mundo.vetas3D[i].scale.setScalar(.45 + v.carbon * .13));
    for (const k in copias) if (k !== 'pasto') [].concat(copias[k]).forEach(c => c.listo());
  }
  if (!ultimoPasto || distancia(centro, ultimoPasto) > 90) { // el pasto solo existe alrededor de la cámara
    ultimoPasto = { ...centro }; const p = copias.pasto, paso = 27, R = calidad !== 'baja' ? 830 : tactil ? 400 : 520; p.vaciar();
    const i0 = Math.floor((centro.x - R) / paso), j0 = Math.floor((centro.y - R) / paso), n = Math.ceil(R * 2 / paso);
    for (let i = i0; i < i0 + n; i++) for (let j = j0; j < j0 + n; j++) {
      const h = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5) % 1, h2 = (h * 97.3) % 1, o = { x: (i + h) * paso, y: (j + h2) * paso }; // azar que siempre da lo mismo en el mismo sitio
      if (h2 > (distancia(o, mundo.pantano) < mundo.pantano.r ? .45 : .84) || distancia(o, centro) > R || enAgua(o, 25) || mundo.sitios.some(s => s.tipo !== 'pantano' && distancia(o, s) < s.r * .85) || mundo.pantano.charcos.some(q => distancia(o, q) < q.r * .85) || (mundo.casa && distancia(o, mundo.casa) < 70 + mundo.casa.nivel * 45) || Math.hypot((o.x - mundo.avion.x) / 200, (o.y - mundo.avion.y) / 60) < 1) continue;
      p.poner(o, 0, h * 6.28, (.55 + h2 * .75) * (distancia(o, mundo.pantano) < mundo.pantano.r ? 1.3 : 1), .75 + h * .4);
    }
    p.listo();
  }
}

// ---- El árbol que se cae ----
const caidas = [];
function mostrarCaida(a) {
  const g = new THREE.Group(); arbolesGeo[a.tipo].forEach((geo, i) => { const m = new THREE.Mesh(geo, arbolesMat[a.tipo][i]); m.castShadow = true; g.add(m); });
  g.position.copy(en3D(a, .35)); g.rotation.order = 'YXZ'; g.rotation.y = giroDe(jugador.mira); g.scale.setScalar(a.tam); moviles.add(g); caidas.push({ g, t: 0 });
}

// ---- Partículas y disparos ----
const MAXP = 260, puntos = new THREE.Points(new THREE.BufferGeometry(), null);
function crearPuntos() {
  puntos.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3)); puntos.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
  puntos.material = new THREE.PointsMaterial({ size: .13, vertexColors: true, map: TEX.brillo, transparent: true, depthWrite: false }); puntos.frustumCulled = false; escena.add(puntos);
}
function moverPuntos() {
  const p = puntos.geometry.attributes.position, c = puntos.geometry.attributes.color, n = Math.min(MAXP, mundo.particulas.length);
  for (let i = 0; i < n; i++) { const q = mundo.particulas[i]; p.setXYZ(i, m3(q.x), q.h, m3(q.y)); _c.set(q.color); c.setXYZ(i, _c.r, _c.g, _c.b); }
  puntos.geometry.setDrawRange(0, n); p.needsUpdate = c.needsUpdate = true;
}
const balas3D = [];
function moverBalas3D() {
  while (balas3D.length < mundo.disparos.length) { const b = new THREE.Mesh(caja(.05, .05, .7), new THREE.MeshBasicMaterial()); escena.add(b); balas3D.push(b); }
  balas3D.forEach((b, i) => {
    const d = mundo.disparos[i]; b.visible = !!d; if (!d) return;
    b.position.set(m3(d.x), Math.max(d.alto, alturaEn(d.x, d.y) + .7), m3(d.y)); b.rotation.set(d.id === 'shuriken' ? juego.tiempo * 30 : 0, giroDe(d.ang), 0);
    b.material.color.set({ canonLaser: '#53e0ff', shuriken: '#c4ccd0', arcoFuego: '#ff8a2a', flecha: '#d8b98a', ballesta: '#d8b98a', honda: '#a9a9a9' }[d.id] || '#ffe9a6'); b.scale.set(d.id === 'arcoFuego' ? 1.8 : d.id === 'flecha' ? .7 : 1, d.id === 'arcoFuego' ? 1.8 : 1, d.id === 'shuriken' ? .4 : 1);
  });
}

const matAviso = new THREE.SpriteMaterial({ depthTest: false, transparent: true, fog: false });
// ---- Poner cada figura en su lugar ----
function figuraDe(o, crear) {
  let m = modelos.get(o); if (!m) { m = crear(); if (!m.llamas) compactar(m.raiz); modelos.set(o, m); moviles.add(m.raiz); }
  m.visto = juego.cuadro; return m;
}
function actualizarFiguras(dt, t) {
  const j = jugador, r = protagonista;
  r.raiz.visible = !j.dentro; r.raiz.position.copy(en3D(j, j.alto));
  r.raiz.rotation.y += difAngulo(giroDe(j.cuerpo), r.raiz.rotation.y) * Math.min(1, dt * 14);
  for (const id in r.armaduras) r.armaduras[id].visible = j.armadura === id;
  r.maleta.scale.setScalar(j.saco ? 1.35 : 1); r.linterna.visible = j.linterna;
  const o = objetoEnMano(), arma = armaEnMano();
  if (enMano3D.id !== (o && o.id)) { // cambió lo que lleva en la mano
    if (enMano3D.g) r.brazos[1].mano.remove(enMano3D.g);
    enMano3D = { id: o && o.id, g: o ? objeto3D(o.id) : null };
    if (o) { const g = enMano3D.g; g.rotation.x = o.id === 'honda' ? 0 : arma.tipo === 'cerca' && !o.id.startsWith('lanza') ? .35 : Math.PI / 2; g.position.y = -.03; if (OBJETOS[o.id].tipo === 'poner') g.scale.setScalar(.35); r.brazos[1].mano.add(g); }
  }
  const apunta = o && (arma.tipo === 'lejos' || o.id.startsWith('lanza'));
  animarPersona(r, { andando: j.andando, paso: j.paso, golpe: arma.tipo === 'cerca' ? Math.max(0, j.golpe / .22) : 0, t, brazoDerecho: apunta ? -1.42 : o ? -.75 : null, brazoIzquierdo: j.linterna ? -1.35 : apunta && arma.tipo === 'lejos' ? -1.25 : null });
  if (j.alto > 0) r.piernas.forEach((p, i) => { p.muslo.rotation.x = i ? -.9 : -.35; p.rodilla.rotation.x = i ? 1.2 : .8; });
  r.lanzaEspalda ??= (() => { const l = objeto3D('lanzaRondon'); l.rotation.set(-Math.PI / 2 + .5, 0, 0); l.rotation.set(-1.2, .5, 0); l.position.set(0, .2, -.26); r.torso.add(l); return l; })(); r.lanzaEspalda.visible = j.lanza;
  if (j.enBano > 0) { r.cadera.position.y = .4; r.piernas.forEach(p => { p.muslo.rotation.x = -1.7; p.rodilla.rotation.x = 1.9; }); }

  for (const c of mundo.criaturas) {
    if (distancia(c, j) > VER * PASOS) continue;
    const secta = esSecta(c), m = figuraDe(c, () => { const q = secta ? crearSectario(c.tipo) : crearAnimal(c.tipo), s = q.aviso = new THREE.Sprite(matAviso); s.scale.setScalar(.7); s.position.y = secta ? 2.2 : (ANIMALES[c.tipo].alto + .8); q.raiz.add(s); q.tam = q.raiz.scale.x; return q; });
    m.aviso.visible = c.aviso > 0;
    m.raiz.position.copy(en3D(c)); m.raiz.rotation.y += difAngulo(giroDe(c.ang), m.raiz.rotation.y) * Math.min(1, dt * 9);
    if (secta) { animarPersona(m, { andando: c.andando, paso: c.paso, t: t + c.casaX, brazoDerecho: c.preparando > 0 ? -.9 : c.descanso > .75 ? -1.6 : -1.15 }); m.brazos[1].mano.position.z = c.preparando > 0 ? -.25 : c.descanso > .75 ? .45 : 0; }
    else animarAnimal(m, { andando: c.andando, paso: c.paso, preparando: c.preparando > 0, t: t + c.casaX });
    m.raiz.scale.setScalar(m.tam * (c.dolor > 0 ? 1.07 : 1));
  }
  if (mundo.perro) { const p = mundo.perro, m = figuraDe(p, () => crearAnimal('perro')); m.raiz.position.copy(en3D(p)); m.raiz.rotation.y += difAngulo(giroDe(p.ang), m.raiz.rotation.y) * Math.min(1, dt * 10); animarAnimal(m, { andando: p.andando, paso: p.paso, t }); }
  // Lo que está más lejos que la neblina no se dibuja
  for (const f of fijo.children) if (!f.userData.propia) f.visible = Math.hypot(f.position.x - m3(j.x), f.position.z - m3(j.y)) < VER + 12;
  for (const l of mundo.lanzas) if (l.tomada) l.figura.visible = false;
  while (mundo.clavadas3D.length < j.clavadas) { // las que ya volvieron al monumento, en fila
    const i = mundo.clavadas3D.length, l = crearLanzaPerdida(false); l.position.copy(en3D({ x: mundo.base.x + (i - 3) * 30, y: mundo.base.y - 45 })); fijo.add(l); mundo.clavadas3D.push(l);
  }
  { const a = mundo.anselmo, m = a.figura; if (a.trato === 'echado') m.raiz.visible = false; m.torso.rotation.z = Math.sin(t * 1.3) * .02; if (distancia(a, j) < 400) m.raiz.rotation.y += difAngulo(giroDe(Math.atan2(j.y - a.y, j.x - a.x)), m.raiz.rotation.y) * Math.min(1, dt * 4); }
  for (const n of neblinas) n.position.x = n.userData.x + Math.sin(t * .12 + n.userData.x) * 2;
  const b = bestia, c = chamuco; b.raiz.visible = c.visible;
  if (c.visible) {
    b.raiz.position.copy(en3D(c)); b.raiz.rotation.y += difAngulo(giroDe(c.mira), b.raiz.rotation.y) * Math.min(1, dt * 9);
    const quieto = c.paralizado > 0;
    animarChamuco(b, { andando: !quieto && juego.tiempo - (c.movido || 0) < .12, corriendo: c.corriendo, paso: c.paso, garra: c.garra, t: quieto ? 1 : t });
    if (quieto) { b.raiz.position.x += Math.sin(t * 90) * .02; if (Math.random() < .3) particulas(c.x, c.y, azar(.5, 2.4), '#7be0ff', 1, 40); }
    abrirBoca(b, c.estado === 'perseguir' ? .35 : 0);
    for (const l of b.ojos) if (l.isSprite) l.material.opacity = nivelOscuridad() * .5;
  }
  for (const f of mundo.fogatas) {
    const m = figuraDe(f, () => { const q = crearFogataModelo(); return { ...q, raiz: q.g }; }), n = nivelFogata(f), vivo = n > 0; m.raiz.position.copy(en3D(f));
    m.brasas.visible = m.halo.visible = vivo; m.lenos.forEach((l, i) => { l.visible = i < 2 + n; }); const tam = .55 + n * .27;
    m.halo.scale.setScalar(2.4 + n * .9); m.halo.material.opacity = .1 + nivelOscuridad() * .22;
    m.llamas.forEach((s, i) => { s.visible = vivo && i < 2 + n; const w = Math.sin(t * (7 + i) + i * 2); s.position.set(Math.cos(i * 2.1) * .13 * tam, .05, Math.sin(i * 2.1) * .13 * tam); s.scale.set(tam * (.62 + w * .07), tam * (1.35 + w * .16 + (i % 3) * .12), 1); s.material.rotation = Math.sin(t * 3 + i) * .08; });
    if (vivo && Math.random() < dt * n * 2) particulas(f.x, f.y, .8, '#ffb14a', 1, 14);
  }
  if (mundo.casa) { const h = mundo.casa, m = figuraDe(h, () => ({ raiz: new THREE.Group(), nivel: -1 })); m.raiz.position.copy(en3D(h)); if (m.nivel !== h.nivel) { m.raiz.clear(); m.raiz.add(compactar(crearCasaModelo(h.nivel), true)); m.nivel = h.nivel; ultimoPasto = null; } }
  for (const d of mundo.defensas) {
    const m = figuraDe(d, () => { const g = new THREE.Group(), q = objeto3D(d.tipo); g.add(q); return { raiz: g, q, rayo: q.userData.rayo }; });
    m.raiz.position.copy(en3D(d)); m.raiz.rotation.y = giroDe(d.mira);
    if (m.rayo) { m.rayo.visible = d.disparo > 0; m.rayo.scale.z = d.largo || 1; }
  }
  for (const c of mundo.cofres) if (c.abierto && c.tapa3D.rotation.x > -1.9) c.tapa3D.rotation.x -= dt * 4;
  for (const [k, m] of modelos) { if (m.suelto) { m.raiz.rotation.y += dt * 1.2; m.raiz.position.y = alturaEn(k.x, k.y) + (k.alto || .3) + .06 + Math.sin(t * 2 + k.x) * .06; } else if (m.visto !== juego.cuadro) { moviles.remove(m.raiz); modelos.delete(k); } }
  for (const a of arbolesCerca(j)) if (a.temblor > -.1 && a.temblor !== 0 && a.copia >= 0) { // tiembla con cada golpe
    if (a.temblor <= 0) a.temblor = 0; const e = Math.sin(t * 60) * .03 * Math.max(0, a.temblor) / .3;
    for (const k of copias[a.tipo]) { const n = k.m.count; k.m.count = a.copia; k.poner(a, 0, a.giro, a.tam, a.tono, e); k.m.count = n; k.listo(); }
  }
  for (const q of caidas) { q.t += dt; q.g.rotation.x = Math.min(1.5, q.t * q.t * 1.15); if (q.t > 2.2) q.g.scale.multiplyScalar(1 - dt * 3); if (q.t > 3.3) moviles.remove(q.g); }
  while (caidas[0] && caidas[0].t > 3.3) caidas.shift();
}

// ---- Color del día, el atardecer y la noche ----
const mezclaColor = (a, b, k) => _c.set(a).lerp(_c2.set(b), k), _c2 = new THREE.Color(), dirLuz = V3();
function actualizarLuz(t) {
  const n = nivelOscuridad(), tarde = Math.sin(Math.PI * n) * (n < 1 ? 1 : 0); // "tarde" es 1 en pleno atardecer
  luzCielo.color.copy(mezclaColor('#cfe0ea', '#5f7ba6', n)); luzCielo.groundColor.copy(mezclaColor('#6a5f42', '#141a1c', n)); luzCielo.intensity = 1.15 - n * .5; escena.environmentIntensity = .5 - n * .46;
  sol.color.copy(mezclaColor('#ffedcf', '#8fb0e6', n)).lerp(_c2.set('#ff8b4a'), tarde * .7); sol.intensity = 3 - n * 2.1;
  dirLuz.set(-.45 + (1 - n) * .95, .75 - tarde * .4, -.6 + (1 - n) * .9).normalize();
  const centro = camaraMira; sol.target.position.set(Math.round(centro.x), centro.y, Math.round(centro.z)); sol.position.copy(sol.target.position).addScaledVector(dirLuz, 60);
  const u = cielo.material.uniforms; u.arriba.value.copy(mezclaColor('#5b8db4', '#050a14', n)); u.abajo.value.copy(mezclaColor('#c3cfc4', '#101b26', n)).lerp(_c2.set('#e58a4e'), tarde * .6); u.noche.value = n;
  escena.fog.color.copy(u.abajo.value); escena.fog.near = 16 - n * 12; escena.fog.far = VER - n * VER * .34; visor.toneMappingExposure = 1.0;
  cielo.position.copy(camara.position);
  // Las dos fogatas más cercanas alumbran de verdad
  const fuegos = mundo.fogatas.filter(f => f.fuego > 0).sort((a, b) => distancia(a, jugador) - distancia(b, jugador));
  lucesFuego.forEach((l, i) => { const f = fuegos[i], v = f ? nivelFogata(f) : 0; l.intensity = f ? (12 + v * 9 + Math.sin(t * 11 + i) * 2 + Math.sin(t * 23) * 1.4) * (.25 + n * .75) : 0; if (f) { l.distance = m3(radioFuego(f)) * 2.8; l.position.copy(en3D(f, 1 + v * .12)); } });
  const faroles = [[mundo.altar, 1.6], [{ x: mundo.mina.x + 38, y: mundo.mina.y + 250 }, 2.7]]; if (mundo.casa) faroles.push([{ x: mundo.casa.x, y: mundo.casa.y + 70 + mundo.casa.nivel * 30 }, 1.6]);
  const [lugar, alto] = faroles.sort((a, b) => distancia(a[0], jugador) - distancia(b[0], jugador))[0]; luzLugar.position.copy(en3D(lugar, alto)); luzLugar.intensity = 13 * n;
  const j = jugador; luzLinterna.intensity = j.linterna && !j.dentro ? 95 * (.25 + n * .75) : 0; const h = alturaEn(j.x, j.y) + 1.15;
  luzLinterna.position.set(m3(j.x) + Math.cos(j.mira) * .55, h, m3(j.y) + Math.sin(j.mira) * .55); luzLinterna.target.position.set(m3(j.x) + Math.cos(j.mira) * 9, h + 1.1 + Math.sin(-camaraAlto) * 4, m3(j.y) + Math.sin(j.mira) * 9);
}

// ---- La cámara va detrás del protagonista ----
const camaraMira = V3(); let camaraAlto = .24; // inclinación: positivo mira desde más arriba
function moverCamara(dt, t) {
  const j = jugador;
  if (juego.estado === 'menu') {
    const f = mundo.fogatas[0]; camaraMira.copy(en3D(f, 1.35)); camara.position.copy(camaraMira).add(V3(-1.55 + Math.sin(t * .16) * .2, .25, 6.1)); camaraMira.x -= 1.35; camaraMira.y += .75; camara.lookAt(camaraMira); return;
  }
  if (j.dentro) { const c = mundo.casa, a = t * .08 + 1.2, d = 7.5 + c.nivel * 3; camaraMira.copy(en3D(c, 1.2 + c.nivel)); camara.position.copy(camaraMira).add(V3(Math.cos(a) * d, 2.4 + c.nivel, Math.sin(a) * d)); }
  else {
    const cx = Math.cos(j.mira), cz = Math.sin(j.mira), ca = Math.cos(camaraAlto), sa = Math.sin(camaraAlto);
    camaraMira.copy(en3D(j, 1.42 + j.alto * .5)); camaraMira.x += -cz * .42; camaraMira.z += cx * .42; // un poco sobre el hombro
    // Se acerca si hay una pared en el medio
    const lejos = j.apuntando ? 1.7 : CONFIG.distanciaCamara; let d = lejos;
    for (let k = .4; k <= lejos; k += .2) { const p = { x: j.x - cx * ca * k * PASOS, y: j.y - cz * ca * k * PASOS }; if (mundo.paredes.some(w => Math.abs(p.x - w.x) < w.ancho + 6 && Math.abs(p.y - w.y) < w.fondo + 6) || mundo.columnas.some(c => c.r > 45 && distancia(c, p) < c.r - 4)) { d = Math.max(.7, k - .3); break; } }
    camaraDist += (d - camaraDist) * Math.min(1, dt * (d < camaraDist ? 18 : 4));
    const abierto = camaraAbierta() * (j.apuntando ? .68 : 1); // apuntando se cierra el lente, como un zoom
    if (Math.abs(camara.fov - abierto) > .05) { camara.fov += (abierto - camara.fov) * Math.min(1, dt * 12); camara.updateProjectionMatrix(); }
    camara.position.set(camaraMira.x - cx * ca * camaraDist, camaraMira.y + sa * camaraDist, camaraMira.z - cz * ca * camaraDist);
  }
  const suelo = alturaEn(camara.position.x * PASOS, camara.position.z * PASOS) + .35; if (camara.position.y < suelo) camara.position.y = suelo;
  if (juego.sacudida > 0 && !pocoMovimiento) { camara.position.x += azar(-.05, .05); camara.position.y += azar(-.05, .05); }
  camara.lookAt(camaraMira);
}
let camaraDist = 3.6;
const camaraAbierta = () => innerWidth < innerHeight ? 76 : 62; // con el celular parado se ve muy angosto

// ---- El susto: la cámara queda frente a su cara mientras grita ----
function dibujarSusto(t) {
  const abrir = limitar((t - .1) / .28, 0, 1), b = bestia, tiembla = t < 1.8 && !pocoMovimiento ? 1 : 0;
  b.raiz.visible = true; b.raiz.position.set(0, 500, 0); b.raiz.rotation.y = 0; animarChamuco(b, { andando: false, paso: 0, garra: 0, t: 1 }); b.cabeza.rotation.set(-.02, Math.sin(t * 43) * .05 * tiembla, .08 + Math.sin(t * 37) * .04 * tiembla); abrirBoca(b, abrir);
  for (const l of b.ojos) if (l.isSprite) l.material.opacity = .25;
  for (const x of b.brazos) x.hombro.rotation.set(-1.9, 0, x === b.brazos[1] ? .55 : -.55);
  b.raiz.updateMatrixWorld(true); b.cabeza.getWorldPosition(_p);
  camara.position.set(_p.x + .17 + Math.sin(t * 51) * .008 * tiembla, _p.y - .06, _p.z + .98 - abrir * .12); camara.lookAt(_p.x + .01, _p.y - .02, _p.z + .15);
  luzSusto.position.set(_p.x - .5, _p.y - .45, _p.z + .9); luzSusto.intensity = 2.2; escena.fog.color.set('#160406'); escena.fog.near = 1.2; escena.fog.far = 3.2; cielo.visible = false; escena.background = _fondoSusto;
  for (const l of [...lucesFuego, luzLugar, luzLinterna]) l.intensity = 0; luzCielo.intensity = .35; sol.intensity = 2.4; sol.position.set(3, 505, 9); sol.target.position.set(0, 502, 0);
  visor.render(escena, camara);
}
const _fondoSusto = new THREE.Color('#160406');

// ---- La foto de cada instante ----
// En el celular arranca en baja; "recorte" baja la nitidez si todavía va lento
let calidad = leer('calidad', tactil ? 'baja' : 'media'), nitidez = 1, recorte = 1;
function ajustarTamano() {
  const puntos = devicePixelRatio || 1;
  nitidez = tactil ? Math.min(puntos, { baja: 1.15, media: 1.5, alta: 2 }[calidad]) * recorte : { baja: .7, media: 1, alta: Math.min(puntos, 1.5) }[calidad];
  VER = calidad === 'baja' ? 56 : 76; ultimoCentro = null; // hasta dónde se dibuja el bosque
  visor.setPixelRatio(nitidez); visor.setSize(innerWidth, innerHeight, false); visor.getDrawingBufferSize(tamPantalla.value);
  camara.aspect = innerWidth / innerHeight; camara.fov = camaraAbierta(); camara.updateProjectionMatrix();
  const mapa = calidad === 'alta' ? 2048 : 1024; if (sol.shadow.mapSize.x !== mapa) { sol.shadow.mapSize.set(mapa, mapa); sol.shadow.map?.dispose(); sol.shadow.map = null; }
  sol.castShadow = calidad !== 'baja'; ultimoPasto = null;
}
function dibujar(dt) {
  const t = juego.tiempo; juego.cuadro = (juego.cuadro || 0) + 1;
  if (juego.relojAtrapado > 0) return dibujarSusto(juego.relojAtrapado);
  cielo.visible = true; escena.background = null; luzSusto.intensity = 0; tiempoGlobal.value = t;
  actualizarFiguras(dt, t); moverCamara(dt, t); actualizarLuz(t); acomodarBosque(jugador.dentro ? mundo.casa : jugador); moverPuntos(); moverBalas3D();
  distJugador.value = juego.estado === 'menu' ? 5 : camaraDist - .3;
  if (matAgua) matAgua.normalMap.offset.set(t * .012, t * .008); if (matAgua) matAgua.normalMap.repeat.set(3, 3);
  visor.render(escena, camara);
}

// Saca una foto de cada clase para la tienda
function fotoClase(id, lienzo2D) {
  const e = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, .1, 20), m = crearProtagonista(id), arma = CLASES[id].objetos.find(o => OBJETOS[o].tipo !== 'comida');
  m.linterna.visible = false; for (const a in m.armaduras) m.armaduras[a].visible = CLASES[id].armadura === a; if (arma) { const o = objeto3D(arma), defensa = OBJETOS[arma].tipo === 'poner'; if (defensa) { o.position.set(.75, 0, -.1); o.scale.setScalar(.75); o.rotation.y = .5; m.raiz.add(o); } else { o.rotation.x = OBJETOS[arma].tipo === 'cerca' ? .4 : 1.2; m.brazos[1].mano.add(o); } }
  animarPersona(m, { andando: false, paso: 0, t: 0, brazoDerecho: arma && OBJETOS[arma].tipo !== 'poner' ? -1 : null }); m.raiz.rotation.y = id === 'maleta' ? 2.5 : .45; e.add(m.raiz);
  const s = new THREE.DirectionalLight('#fff2dc', 3); s.position.set(2, 3, 4); e.add(new THREE.HemisphereLight('#dbe8ff', '#5a5040', 2), s); c.position.set(0, 1, 3.7); c.lookAt(0, .78, 0);
  visor.setPixelRatio(1); visor.setSize(260, 260, false); const antes = visor.getClearAlpha(); visor.setClearColor('#26423a', 1); visor.render(e, c); lienzo2D.getContext('2d').drawImage(visor.domElement, 0, 0, lienzo2D.width, lienzo2D.height); visor.setClearColor('#000', antes); ajustarTamano();
}
