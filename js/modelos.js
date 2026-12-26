// =====================================================================
// modelos.js  ·  LAS FIGURAS 3D
//
// Todo se arma con piezas: esferas, cajas, cilindros y "tubos".
// Un personaje es como un muñeco articulado: cada brazo es un grupo que
// gira en el hombro, y dentro tiene otro grupo que gira en el codo.
// Medidas en metros. Los personajes miran hacia +Z y tienen los pies en y = 0.
// =====================================================================

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const materiales = {};
// Un material dice de qué color es algo y qué tan brillante u opaco se ve
function mate(color, opciones = {}) {
  const clave = color + JSON.stringify(opciones, (k, v) => v && v.isTexture ? v.uuid : v);
  return materiales[clave] ??= new THREE.MeshStandardMaterial({ color, roughness: .85, ...opciones });
}
function pieza(geo, mat, x = 0, y = 0, z = 0, padre = null) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (padre) padre.add(m);
  return m;
}
function grupo(padre, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (padre) padre.add(g); return g; }
const caja = (a, b, c) => new THREE.BoxGeometry(a, b, c);
const bola = (r, s = 14) => new THREE.SphereGeometry(r, s, Math.ceil(s * .75));
const cilindro = (r1, r2, h, s = 10) => new THREE.CylinderGeometry(r1, r2, h, s);

// ---- La herramienta principal: un tubo que cambia de grosor ----
// "anillos" es una lista de [x, y, z, ancho, grosor]. El tubo pasa por todos
// con curvas suaves. "relieve" permite deformarlo, por ejemplo con costillas.
function tubo(anillos, { lados = 10, pasos = 4, relieve = null, repite = [1, 1] } = {}) {
  const centro = new THREE.CatmullRomCurve3(anillos.map(a => V3(a[0], a[1], a[2])), false, 'centripetal');
  const n = (anillos.length - 1) * pasos, pos = [], uv = [], ind = [], p = V3(), t = V3(), s = V3(), u = V3();
  const mezcla = (k, i) => { // interpola el grosor con suavidad
    const f = Math.min(anillos.length - 1.0001, k * (anillos.length - 1)), a = Math.floor(f), r = f - a, w = r * r * (3 - 2 * r);
    const va = anillos[a][i] ?? anillos[a][3], vb = anillos[a + 1][i] ?? anillos[a + 1][3];
    return va + (vb - va) * w;
  };
  for (let i = 0; i <= n; i++) {
    const k = i / n; centro.getPoint(k, p); centro.getTangent(k, t);
    s.set(1, 0, 0); if (Math.abs(t.x) > .9) s.set(0, 0, 1);
    s.addScaledVector(t, -s.dot(t)).normalize(); u.crossVectors(t, s);
    const a = mezcla(k, 3), b = mezcla(k, 4);
    for (let j = 0; j <= lados; j++) {
      const q = j / lados * 6.2832, c = Math.cos(q), d = Math.sin(q), r = relieve ? relieve(k, c, d) : 1;
      pos.push(p.x + (s.x * c * a + u.x * d * b) * r, p.y + (s.y * c * a + u.y * d * b) * r, p.z + (s.z * c * a + u.z * d * b) * r);
      uv.push(j / lados * repite[0], k * repite[1]);
      if (i < n && j < lados) { const v = i * (lados + 1) + j, w = v + lados + 1; ind.push(v, v + 1, w, w, v + 1, w + 1); }
    }
  }
  // Tapas en las dos puntas
  for (const [i, q] of [[0, 0], [n, 1]]) {
    const c = pos.length / 3; centro.getPoint(q, p); pos.push(p.x, p.y, p.z); uv.push(.5, q);
    for (let j = 0; j < lados; j++) { const v = i * (lados + 1) + j; q ? ind.push(v, v + 1, c) : ind.push(v + 1, v, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind); g.computeVertexNormals();
  // Suaviza la costura donde el tubo se cierra
  const N = g.attributes.normal;
  for (let i = 0; i <= n; i++) { const a = i * (lados + 1), b = a + lados, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
// Cambia la forma de una geometría sumándole ruido (para rocas)
function abollar(geo, fuerza, semilla = 0) {
  geo = THREE.mergeVertices(geo.deleteAttribute('uv').deleteAttribute('normal'));
  const p = geo.attributes.position, uv = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 + (Math.sin(x * 3.1 + semilla) * Math.cos(z * 2.7 + semilla) + Math.sin(y * 4.3 + x * 2 + semilla) * .6) * fuerza;
    p.setXYZ(i, x * r, y * r, z * r); uv.push(x + z, y + z * .5);
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  return geo;
}

// =====================  EL PROTAGONISTA  =============================
// Un personaje tipo caricatura: cabeza grande, pelo oscuro y ondulado,
// camiseta de galaxia, pantalón de pana y tenis.
const PIEL = '#dca57e', PELO_NEGRO = '#1d1512';

function crearProtagonista(clase) {
  const cyborg = clase === 'cyborg', metal = mate('#8d989f', { metalness: .8, roughness: .35 });
  const piel = mate(PIEL, { roughness: .7 }), pana = mate('#ffffff', { map: TEX.pana }), camiseta = mate('#ffffff', { map: TEX.galaxia, roughness: .75 });
  const raiz = new THREE.Group(), cadera = grupo(raiz, 0, .72, 0), torso = grupo(cadera, 0, .02, 0);
  pieza(tubo([[0, .08, 0, .15, .11], [0, 0, 0, .165, .125], [0, -.1, 0, .13, .11]], { lados: 14 }), pana, 0, 0, 0, cadera);
  // La camiseta va de abajo hacia arriba, por eso la textura queda con la nube abajo
  pieza(tubo([[0, -.05, 0, .185, .145], [0, .1, 0, .168, .13], [0, .26, 0, .185, .135], [0, .38, 0, .175, .12], [0, .45, 0, .075, .07]], { lados: 20 }), camiseta, 0, 0, 0, torso);
  pieza(new THREE.TorusGeometry(.073, .014, 6, 16), mate('#0c143a'), 0, .445, 0, torso).rotation.x = Math.PI / 2;
  pieza(tubo([[0, .42, 0, .052], [0, .53, 0, .05]]), piel, 0, 0, 0, torso);

  // Cabeza
  const cabeza = grupo(torso, 0, .52, .01);
  const craneo = pieza(bola(.2, 24), piel, 0, .17, 0, cabeza); craneo.scale.set(.94, 1.04, .95);
  for (const s of [-1, 1]) {
    const oreja = pieza(bola(.045, 10), piel, s * .188, .15, -.01, cabeza); oreja.scale.set(.5, 1, .8);
    const blanco = pieza(bola(.046, 14), mate('#ffffff', { roughness: .3 }), s * .072, .175, .158, cabeza); blanco.scale.set(.95, 1.1, .5);
    const ojo = cyborg && s > 0 ? new THREE.MeshBasicMaterial({ color: '#ff3b30' }) : mate('#2a1610', { roughness: .15 });
    const iris = pieza(bola(.027, 12), ojo, s * .069, .173, .178, cabeza); iris.scale.z = .45;
    if (!(cyborg && s > 0)) pieza(bola(.008, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), s * .069 + .008, .184, .191, cabeza);
    pieza(tubo([[s * .035, .238, .178, .006], [s * .075, .248, .17, .01], [s * .115, .236, .148, .005]]), mate(PELO_NEGRO), 0, 0, 0, cabeza);
  }
  pieza(bola(.022, 10), piel, 0, .125, .192, cabeza);
  pieza(tubo([[-.045, .078, .172, .004], [0, .066, .182, .007], [.045, .078, .172, .004]]), mate('#7d3f35'), 0, 0, 0, cabeza);
  if (cyborg) { const placa = pieza(new THREE.SphereGeometry(.206, 14, 12, Math.PI * .56, .9, .7, 1.4), metal, 0, .17, 0, cabeza); placa.scale.set(.96, 1.04, .97); placa.material.side = THREE.DoubleSide; }
  // Pelo: un casquete y muchos mechones curvos que caen hacia los lados
  const mechones = [], casco = new THREE.SphereGeometry(.212, 20, 12, 0, 6.2832, 0, 1.5); casco.rotateX(-.42); casco.translate(0, .185, -.012);
  mechones.push(casco);
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4, alto = 1 - (i / 34) * .95, r = Math.sqrt(1 - alto * alto * .8), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > .55 && alto < .45) continue; // que no le tape la cara
    const o = Math.sin(i * 5.3) * .035, largo = z > .3 ? .075 : .15;
    mechones.push(tubo([[x * .17, .2 + alto * .17, z * .17, .05, .035], [x * .225 + o, .2 + alto * .18 - .02, z * .22, .046, .03], [x * .24 - o, .2 + alto * .16 - largo, z * .235 + o, .03, .02], [x * .225 + o, .2 + alto * .15 - largo * 1.45, z * .235, .004, .004]], { lados: 7, pasos: 3 }));
  }
  const pelo = pieza(THREE.mergeGeometries(mechones), mate(PELO_NEGRO, { roughness: .5 }), 0, 0, 0, cabeza);
  pelo.material.side = THREE.DoubleSide;

  // Brazos y piernas: hombro > codo, cadera > rodilla
  const brazos = [-1, 1].map(s => {
    const hombro = grupo(torso, s * .185, .37, 0), carne = cyborg && s < 0 ? metal : piel;
    pieza(tubo([[-s * .03, .025, 0, .062], [0, 0, 0, .074], [s * .012, -.15, 0, .07, .07]]), camiseta, 0, 0, 0, hombro);
    pieza(tubo([[0, -.05, 0, .044], [0, -.23, 0, .038]]), carne, 0, 0, 0, hombro);
    const codo = grupo(hombro, 0, -.23, 0);
    pieza(tubo([[0, .02, 0, .038], [0, -.1, 0, .036], [0, -.2, 0, .028]]), carne, 0, 0, 0, codo);
    const mano = grupo(codo, 0, -.235, 0); const palma = pieza(bola(.046, 10), carne, 0, 0, 0, mano); palma.scale.set(.75, 1.15, 1);
    return { hombro, codo, mano };
  });
  const piernas = [-1, 1].map(s => {
    const muslo = grupo(cadera, s * .083, -.03, 0);
    pieza(tubo([[0, .04, 0, .085, .095], [0, -.16, 0, .078, .082], [0, -.33, 0, .066, .07]], { repite: [2, 1] }), pana, 0, 0, 0, muslo);
    const rodilla = grupo(muslo, 0, -.32, 0);
    pieza(tubo([[0, .03, 0, .066, .07], [0, -.15, 0, .066, .07], [0, -.3, 0, .07, .075]], { repite: [2, 1] }), pana, 0, 0, 0, rodilla);
    pieza(tubo([[0, -.33, -.06, .05, .045], [0, -.325, 0, .055, .055], [0, -.34, .08, .055, .042], [0, -.345, .145, .04, .03]], { lados: 12 }), mate('#e9e6df'), 0, 0, 0, rodilla);
    pieza(caja(.105, .025, .23), mate('#b9352c'), 0, -.363, .035, rodilla);
    return { muslo, rodilla };
  });

  // La maleta en la espalda (más grande para el mochilero)
  const e = clase === 'maleta' ? 1.45 : 1, tela = mate('#8a5a32'), maleta = grupo(torso, 0, .22, -.13);
  const cuerpo = pieza(tubo([[0, -.18, 0, .12, .07], [0, -.17, -.04, .145, .085], [0, .1, -.04, .14, .085], [0, .17, -.02, .09, .05]], { lados: 12 }), tela, 0, 0, 0, maleta);
  cuerpo.scale.setScalar(e); pieza(caja(.17 * e, .11 * e, .05), mate('#6e4526'), 0, -.07, -.125 * e, maleta);
  for (const s of [-1, 1]) pieza(tubo([[s * .1, .17, .02, .018, .008], [s * .11, .19, .15, .018, .008], [s * .12, .05, .285, .018, .008], [s * .13, -.13, .2, .018, .008]], { lados: 6 }), mate('#6e4526'), 0, 0, 0, maleta);

  const armaduras = {};
  for (const [id, mat] of [['armaduraHierro', metal], ['armaduraCuero', mate('#7a4a26')]]) {
    const armadura = armaduras[id] = grupo(torso);
    pieza(tubo([[0, .02, 0, .195, .155], [0, .2, .01, .2, .165], [0, .36, 0, .18, .135]], { lados: 14 }), mat, 0, 0, 0, armadura);
    for (const s of [-1, 1]) pieza(bola(.088, 12), mat, s * .2, .39, 0, armadura);
  }
  const linterna = objeto3D('linterna'); linterna.rotation.x = Math.PI / 2; linterna.position.y = -.03; brazos[0].mano.add(linterna);
  return { raiz, cadera, torso, cabeza, brazos, piernas, armaduras, maleta, linterna, altoCadera: .72 };
}

// =====================  GUARDIÁN DE LAS PIELES  ======================
function crearSectario(tipo = 'sectario') {
  const capa = { sectario: '#96694a', arquero: '#7f8a5c', bruto: '#4a3a34' }[tipo];
  const piel = mate('#5c4a3d'), cuero = mate('#a5825f', { map: TEX.pelo }), oso = mate(capa, { map: TEX.pelo }), osoClaro = mate('#c79b70', { map: TEX.pelo });
  const raiz = new THREE.Group(), cadera = grupo(raiz, 0, .92, 0), torso = grupo(cadera);
  pieza(tubo([[0, -.12, 0, .17, .13], [0, .1, 0, .17, .12], [0, .38, 0, .22, .15], [0, .54, 0, .09, .08]], { lados: 14 }), cuero, 0, 0, 0, torso);
  // Capa de piel con el borde roto
  pieza(tubo([[0, -.5, -.06, .3, .22], [0, -.1, -.04, .25, .2], [0, .35, -.02, .27, .2], [0, .56, 0, .13, .12]], { lados: 22, relieve: (k, c, d) => (d < -.45 ? .55 : 1) + (k < .3 ? Math.sin(c * 19 + d * 7) * .09 : 0) + Math.sin(c * 31) * .02 }), oso, 0, 0, 0, torso);
  const cabeza = grupo(torso, 0, .62, .02);
  pieza(bola(.13), mate('#17110d'), 0, .06, .02, cabeza); // la cara queda en sombra
  // La capucha: una cabeza de oso con dientes y orejas
  const capucha = pieza(new THREE.SphereGeometry(.21, 18, 12, 0, 6.2832, 0, 1.75), oso, 0, .08, -.01, cabeza); capucha.rotation.x = -.35; capucha.material.side = THREE.DoubleSide;
  pieza(tubo([[0, .2, .1, .12, .075], [0, .19, .22, .085, .055], [0, .17, .31, .06, .04]]), osoClaro, 0, 0, 0, cabeza);
  pieza(bola(.028, 8), mate('#14100d'), 0, .19, .34, cabeza);
  for (const s of [-1, 1]) {
    pieza(bola(.06, 10), oso, s * .15, .26, -.02, cabeza);
    pieza(bola(.016, 8), mate('#e9c46a', { emissive: '#7a5200' }), s * .085, .235, .175, cabeza);
    pieza(bola(.014, 8), new THREE.MeshBasicMaterial({ color: '#ffe2a0' }), s * .045, .07, .14, cabeza);
    for (const z of [.2, .26, .3]) { const d = pieza(new THREE.ConeGeometry(.012, .05, 5), mate('#efe6cf'), s * .055, .115, z, cabeza); d.rotation.x = Math.PI; }
  }
  const brazos = [-1, 1].map(s => {
    const hombro = grupo(torso, s * .24, .45, 0);
    pieza(tubo([[0, .05, 0, .09], [0, -.12, 0, .085], [0, -.28, 0, .055]]), oso, 0, 0, 0, hombro);
    const codo = grupo(hombro, 0, -.28, 0);
    pieza(tubo([[0, .02, 0, .048], [0, -.24, 0, .036]]), piel, 0, 0, 0, codo); pieza(tubo([[0, -.1, 0, .058], [0, -.2, 0, .055]]), osoClaro, 0, 0, 0, codo);
    const mano = grupo(codo, 0, -.28, 0); pieza(bola(.05, 10), piel, 0, 0, 0, mano);
    return { hombro, codo, mano };
  });
  const piernas = [-1, 1].map(s => {
    const muslo = grupo(cadera, s * .1, -.06, 0);
    pieza(tubo([[0, .04, 0, .1], [0, -.4, 0, .065]]), cuero, 0, 0, 0, muslo);
    const rodilla = grupo(muslo, 0, -.4, 0);
    pieza(tubo([[0, .02, 0, .065], [0, -.15, 0, .085], [0, -.4, 0, .06]]), oso, 0, 0, 0, rodilla);
    pieza(tubo([[0, -.42, -.06, .055, .04], [0, -.42, .06, .06, .045], [0, -.43, .15, .04, .03]]), cuero, 0, 0, 0, rodilla);
    return { muslo, rodilla };
  });
  const arma = objeto3D({ sectario: 'lanza', arquero: 'arcoFuego', bruto: 'mazo' }[tipo]); arma.rotation.x = tipo === 'bruto' ? .35 : Math.PI / 2; brazos[1].mano.add(arma);
  if (tipo === 'bruto') { // un escudo redondo de madera
    const e = grupo(torso, -.12, .12, .42); pieza(cilindro(.46, .46, .07, 18), mate('#b98a5e', { map: TEX.tablas }), 0, 0, 0, e).rotation.x = Math.PI / 2;
    const aro = pieza(new THREE.TorusGeometry(.46, .035, 6, 22), mate('#6d6a60', { metalness: .7, roughness: .45 }), 0, 0, .02, e); pieza(bola(.11, 10), aro.material, 0, 0, .06, e).scale.z = .6;
    raiz.scale.setScalar(1.25);
  }
  return { raiz, cadera, torso, cabeza, brazos, piernas, altoCadera: .92 };
}

// Mueve un muñeco de dos piernas. Girar en X negativo lleva la pierna adelante.
function animarPersona(m, { andando, paso, golpe = 0, brazoDerecho = null, brazoIzquierdo = null, t }) {
  const s = Math.sin(paso), c = Math.cos(paso), f = andando ? 1 : 0;
  m.piernas.forEach((p, i) => {
    const q = i ? s : -s, w = i ? c : -c;
    p.muslo.rotation.x = -q * .75 * f; p.rodilla.rotation.x = Math.max(0, w) * 1.1 * f + .05;
  });
  m.cadera.position.y = m.altoCadera - (andando ? Math.abs(s) * .045 : 0);
  m.torso.rotation.set(andando ? .1 : 0, s * .12 * f, 0);
  m.torso.scale.y = 1 + Math.sin(t * 2.2) * .008; // respira
  m.brazos.forEach((b, i) => {
    const fijo = i ? brazoDerecho : brazoIzquierdo;
    b.hombro.rotation.set(fijo ?? (i ? -s : s) * -.7 * f + .04, 0, (i ? 1 : -1) * .1);
    b.codo.rotation.x = fijo !== null ? -.15 : -.25 - .5 * f;
  });
  if (golpe > 0) { m.brazos[1].hombro.rotation.x = -2.3 + (1 - golpe) * 2; m.brazos[1].codo.rotation.x = -.3; m.torso.rotation.y = -.25 + (1 - golpe) * .5; }
}

// =====================  EL CHAMUCO  ==================================
// Mide casi 3 metros. Piel pegada al hueso, brazos larguísimos, ojos sin
// pupila y la boca cosida con hilo.
function crearChamucoModelo() {
  const pelo = mate('#e4dfd4', { map: TEX.peloChamuco, bumpMap: TEX.peloChamuco, bumpScale: 2.5, roughness: .95 });
  const piel = mate('#a58f86', { map: TEX.peloChamuco, bumpMap: TEX.peloChamuco, bumpScale: 1.5 }), una = mate('#2a2521', { roughness: .4 }), hilo = mate('#4a1216', { roughness: .7 }), hueso = mate('#d9cfb4', { roughness: .45 });
  const raiz = new THREE.Group(), cuerpo = grupo(raiz), cadera = grupo(cuerpo, 0, 1.32, 0), torso = grupo(cadera);
  // El tronco: pelvis huesuda, cintura hundida y costillas marcadas
  const costillas = (k, c, d) => {
    let r = 1;
    if (k > .36 && k < .86) r += Math.max(0, Math.sin((k + Math.abs(c) * .035) * 88)) * .085 * suavizar(.36, .46, k) * (1 - suavizar(.78, .86, k)) * (.4 + Math.abs(c) * .6);
    if (d < -.8) r += Math.max(0, Math.sin(k * 120)) * .13; // vértebras de la espalda
    return r;
  };
  pieza(tubo([[0, -.14, -.02, .1, .09], [0, .02, -.03, .17, .12], [0, .18, .0, .095, .075], [0, .34, .05, .1, .085], [0, .55, .09, .185, .17], [0, .78, .1, .2, .175], [0, .95, .12, .15, .12], [0, 1.03, .18, .075, .075]], { lados: 28, pasos: 14, relieve: costillas, repite: [2, 2] }), pelo, 0, 0, 0, torso);
  for (const s of [-1, 1]) { const h = pieza(bola(.07, 10), pelo, s * .13, .03, .02, torso); h.scale.set(.7, 1.3, 1); pieza(tubo([[s * .02, .93, .24, .02], [s * .19, .97, .15, .024]]), pelo, 0, 0, 0, torso); }
  const cuello = grupo(torso, 0, 1, .16);
  pieza(tubo([[0, -.05, -.03, .085, .09], [0, .12, .06, .062, .07], [0, .28, .1, .07, .075]], { lados: 14, relieve: (k, c) => 1 + Math.max(0, Math.sin(c * 9)) * .07 }), pelo, 0, 0, 0, cuello);
  const cabeza = grupo(cuello, 0, .31, .1);
  const partes = cabezaChamuco3D(cabeza, { pelo, piel, una, hilo, hueso });

  // Pelos sueltos en el lomo, la nuca y los codos
  const pelos = [];
  for (let i = 0; i < 90; i++) { const k = i / 90, y = .2 + k * .8, x = azar(-.09, .09), z = -.03 - Math.sin(k * 3.1) * .05 + (k > .85 ? .1 : 0); pelos.push(tubo([[x, y, z, .009], [x * 1.3, y - .03, z - .05, .006], [x * 1.4 + azar(-.02, .02), y - .1, z - .075, .001]], { lados: 4, pasos: 2 })); }
  pieza(THREE.mergeGeometries(pelos), mate('#cfc9bb'), 0, 0, 0, torso);

  const brazos = [-1, 1].map(s => {
    const hombro = grupo(torso, s * .2, .92, .12);
    pieza(tubo([[0, .05, 0, .06], [s * .015, -.02, 0, .065, .07], [0, -.25, 0, .036], [0, -.5, 0, .034]], { lados: 12 }), pelo, 0, 0, 0, hombro);
    const codo = grupo(hombro, 0, -.5, 0); pieza(bola(.043, 10), pelo, 0, 0, 0, codo);
    pieza(tubo([[0, .02, 0, .036], [0, -.14, 0, .04, .036], [0, -.5, 0, .022]], { lados: 12 }), pelo, 0, 0, 0, codo);
    const mano = grupo(codo, 0, -.52, 0); const palma = pieza(bola(.05, 10), piel, 0, -.03, 0, mano); palma.scale.set(.6, 1.2, 1);
    for (let i = 0; i < 4; i++) { // dedos largos con garras
      const z = (i - 1.5) * .032;
      pieza(tubo([[0, -.06, z, .014], [s * -.012, -.15, z * 1.5, .012], [s * -.035, -.22, z * 1.6, .01]], { lados: 6 }), piel, 0, 0, 0, mano);
      pieza(tubo([[s * -.034, -.215, z * 1.6, .011], [s * -.055, -.27, z * 1.6, .007], [s * -.09, -.315, z * 1.5, .001]], { lados: 6 }), una, 0, 0, 0, mano);
    }
    return { hombro, codo, mano };
  });
  // Patas de perro: muslo, canilla hacia atrás y un pie largo que pisa en punta
  const piernas = [-1, 1].map(s => {
    const muslo = grupo(cadera, s * .12, 0, -.01);
    pieza(tubo([[0, .06, -.02, .075, .1], [0, -.18, .0, .062, .085], [0, -.5, 0, .036, .042]], { lados: 12 }), pelo, 0, 0, 0, muslo);
    const rodilla = grupo(muslo, 0, -.5, 0); pieza(bola(.045, 10), pelo, 0, 0, .01, rodilla);
    pieza(tubo([[0, 0, 0, .04, .045], [0, -.15, -.015, .038, .05], [0, -.46, 0, .02, .024]], { lados: 12 }), pelo, 0, 0, 0, rodilla);
    const talon = grupo(rodilla, 0, -.46, 0); pieza(bola(.03, 8), pelo, 0, 0, -.01, talon);
    pieza(tubo([[0, .01, 0, .024], [0, -.36, 0, .024, .026]], { lados: 10 }), pelo, 0, 0, 0, talon);
    const pie = grupo(talon, 0, -.37, 0);
    pieza(tubo([[0, .01, -.03, .04, .03], [0, -.005, .06, .055, .032], [0, -.01, .13, .045, .025]], { lados: 10 }), pelo, 0, 0, 0, pie);
    for (const x of [-.032, 0, .032]) pieza(tubo([[x, 0, .12, .014], [x * 1.2, -.005, .17, .01], [x * 1.3, -.03, .2, .001]], { lados: 6 }), una, 0, 0, 0, pie);
    return { muslo, rodilla, talon, pie };
  });
  const cola = grupo(cadera, 0, .02, -.12);
  pieza(tubo([[0, 0, .03, .028], [0, -.12, -.14, .02], [0, -.4, -.2, .015], [0, -.62, -.12, .004]], { lados: 8 }), piel, 0, 0, 0, cola);
  return { raiz, cuerpo, cadera, torso, cuello, cabeza, brazos, piernas, cola, ...partes };
}

function cabezaChamuco3D(cabeza, { pelo, piel, una, hilo, hueso }) {
  // Cráneo angosto con el hocico largo y las mejillas chupadas
  const hundir = (k, c, d) => 1 - (k > .3 && k < .72 && Math.abs(c) > .5 && d > -.75 ? .13 * Math.sin((k - .3) / .42 * 3.14) : 0);
  pieza(tubo([[0, .0, -.15, .05, .05], [0, .035, -.09, .115, .11], [0, .045, .02, .125, .118], [0, .02, .12, .09, .083], [0, -.005, .22, .058, .05], [0, -.015, .33, .05, .042], [0, -.02, .395, .036, .034], [0, -.02, .41, .012, .014]], { lados: 26, pasos: 6, relieve: hundir }), pelo, 0, 0, 0, cabeza);
  pieza(tubo([[0, -.002, .385, .03, .02], [0, -.004, .415, .034, .026], [0, -.012, .432, .015, .014]]), mate('#17120f', { roughness: .3 }), 0, 0, 0, cabeza);
  const ojos = [];
  for (const s of [-1, 1]) {
    // Orejas rotas, largas y delgadas
    const oreja = grupo(cabeza, s * .075, .12, -.05); oreja.rotation.set(-.25, 0, -s * .3);
    pieza(tubo([[0, -.03, 0, .05, .025], [0, .1, .005, .042, .014], [0, .23, -.01, .018, .008], [0, .29, -.03, .002, .002]], { lados: 10, relieve: (k, c) => c * s > .8 && k > .45 && k < .62 ? .55 : 1 }), pelo, 0, 0, 0, oreja);
    pieza(tubo([[0, 0, .012, .03, .014], [0, .1, .013, .026, .009], [0, .2, .0, .008, .004]], { lados: 8 }), mate('#6e4c46'), 0, 0, .004, oreja);
    // Cuencas oscuras, ceja de hueso y un ojo completamente blanco
    const cuenca = pieza(bola(.046, 14), mate('#1a1311', { roughness: 1 }), s * .076, .062, .083, cabeza); cuenca.scale.set(.75, .95, 1);
    const ojo = pieza(bola(.027, 14), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), s * .093, .062, .102, cabeza); ojo.castShadow = false; ojos.push(ojo);
    const luz = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.brillo, color: '#dfe8ff', transparent: true, opacity: .5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    luz.scale.setScalar(.2); luz.position.set(s * .13, .062, .125); cabeza.add(luz); ojos.push(luz);
    pieza(tubo([[s * .03, .1, .13, .012], [s * .085, .118, .1, .022, .018], [s * .118, .085, .03, .012]]), pelo, 0, 0, 0, cabeza);
    for (let i = 0; i < 3; i++) pieza(tubo([[s * .035, .0 + i * .008, .2 + i * .03, .004], [s * .056, .018 + i * .004, .19 + i * .03, .005], [s * .048, .035, .17 + i * .03, .003]], { lados: 5 }), piel, 0, 0, 0, cabeza); // arrugas
    for (let i = 0; i < 5; i++) { const d = pieza(new THREE.ConeGeometry(i === 0 ? .011 : .0075, i === 0 ? .07 : .038, 6), hueso, s * (.026 + i * .004), -.058, .375 - i * .037, cabeza); d.rotation.x = Math.PI; }
  }
  pieza(tubo([[0, -.035, .37, .03, .008], [0, -.035, .25, .038, .01], [0, -.03, .1, .06, .012]]), mate('#2a0c0e'), 0, 0, 0, cabeza); // paladar
  // La mandíbula gira para gritar
  const quijada = grupo(cabeza, 0, -.03, .03);
  pieza(tubo([[0, -.01, -.02, .07, .045], [0, -.035, .08, .066, .032], [0, -.04, .2, .045, .022], [0, -.038, .31, .036, .02], [0, -.03, .345, .012, .01]], { lados: 16 }), pelo, 0, 0, 0, quijada);
  pieza(tubo([[0, -.012, .05, .045, .008], [0, -.012, .2, .03, .008], [0, -.012, .3, .02, .006]]), mate('#5d1c20', { roughness: .4 }), 0, 0, 0, quijada);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) pieza(new THREE.ConeGeometry(i === 0 ? .01 : .007, i === 0 ? .06 : .034, 6), hueso, s * (.024 + i * .004), .008, .305 - i * .038, quijada);
  // Los hilos: cada uno une un punto de arriba con uno de abajo. Se estiran al gritar.
  const hilos = [], palito = cilindro(.0042, .0042, 1, 5);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = .36 - i * .037, x = s * (.043 + i * .0052);
    const h = pieza(palito, hilo, 0, 0, 0, cabeza); h.userData.suelta = true;
    hilos.push({ h, arriba: V3(x + s * .002, .004, z + .008), abajo: V3(x * .97 + s * .002, -.062, z - .03 - .012), roto: i % 3 === 1 });
    pieza(bola(.006, 6), hilo, x + s * .002, .004, z + .008, cabeza);
  }
  return { quijada, hilos, ojos };
}

// abrir: 0 = boca cosida y cerrada, 1 = grito
const _a = V3(), _b = V3(), _y = V3(0, 1, 0);
function abrirBoca(m, abrir) {
  m.quijada.rotation.x = abrir * .72;
  m.quijada.updateMatrix();
  for (const { h, arriba, abajo, roto } of m.hilos) {
    _b.copy(abajo).applyMatrix4(m.quijada.matrix).sub(arriba);
    if (roto && abrir > .5) _b.set(arriba.x * .3, -.06, .01); // este se reventó y cuelga
    const largo = _b.length();
    h.position.copy(arriba).addScaledVector(_b, .5); h.scale.set(1, largo, 1);
    h.quaternion.setFromUnitVectors(_y, _a.copy(_b).divideScalar(largo));
  }
}

function animarChamuco(m, { andando, corriendo, paso, garra, t }) {
  const s = Math.sin(paso), c = Math.cos(paso);
  const pierna = (p, a, b, d, e) => { p.muslo.rotation.x = a; p.rodilla.rotation.x = b; p.talon.rotation.x = d; p.pie.rotation.x = e; };
  m.cuerpo.position.set(0, 0, 0); m.cuello.rotation.set(0, 0, 0); m.torso.rotation.set(0, 0, 0);
  if (andando && corriendo) { // en cuatro patas, a saltos, como un ciervo
    const salto = Math.max(0, c);
    m.cadera.position.y = 1.02 + salto * .32; m.torso.rotation.x = 1.32 + s * .14; m.cadera.rotation.x = 0;
    m.piernas.forEach((p, i) => { const q = Math.sin(paso + (i ? .35 : 0)); pierna(p, -.45 + q * .85, 1.05 - q * .35, -.75 - q * .3, .3); });
    m.brazos.forEach((b, i) => { const q = Math.sin(paso + 2.4 + (i ? .35 : 0)); b.hombro.rotation.set(-1.45 + q * .85, 0, 0); b.codo.rotation.x = -.35 - Math.max(0, -q) * .7; b.mano.rotation.x = .3; });
    m.cuello.rotation.x = -.75 - s * .12; m.cabeza.rotation.set(-.35, 0, 0); m.cola.rotation.x = 1.2 + s * .3;
    return;
  }
  // Parado o caminando como una persona, un poco encorvado
  const f = andando ? 1 : 0;
  m.cadera.position.y = 1.32 - .07 + Math.abs(c) * .03 * f; m.cadera.rotation.x = 0;
  m.torso.rotation.set(.17 + Math.sin(t * 1.4) * .012, s * .1 * f, Math.sin(t * .6) * .015);
  m.piernas.forEach((p, i) => { const q = i ? s : -s, w = i ? c : -c, sube = Math.max(0, w) * f; pierna(p, -.5 - q * .42 * f - sube * .2, 1.02 + sube * .5, -.72 - sube * .25, .2 + q * .2 * f); });
  m.brazos.forEach((b, i) => { b.hombro.rotation.set((i ? s : -s) * .35 * f - .12, 0, (i ? 1 : -1) * (.1 + Math.sin(t * 1.4) * .01)); b.codo.rotation.x = -.35; b.mano.rotation.x = .1; });
  // La cabeza se ladea despacio y a veces da un tirón
  const tiron = Math.sin(t * .9) > .985 ? Math.sin(t * 60) * .12 : 0;
  m.cuello.rotation.x = .1; m.cabeza.rotation.set(.02, tiron, Math.sin(t * .5) * .16 + tiron);
  m.cola.rotation.set(0, 0, Math.sin(t * 1.1) * .15);
  if (garra > 0) { const k = 1 - garra / .3; m.brazos[1].hombro.rotation.x = -2.7 + k * 2; m.brazos[1].codo.rotation.x = -.5; m.torso.rotation.x = .3 + k * .25; }
}

// =====================  ANIMALES  ====================================
// Todos usan el mismo cuerpo de 4 patas; cambian las medidas.
const ANIMALES = {
  conejo: { color: '#d8bd9e', alto: .16, largo: .2, ancho: .095, pata: .028, cabeza: .075, hocico: .05, orejas: .17 },
  cerdo:  { color: '#d79a92', alto: .4,  largo: .52, ancho: .24, pata: .06, cabeza: .17, hocico: .15, orejas: .1, liso: true },
  jabali: { color: '#6b5444', alto: .46, largo: .55, ancho: .25, pata: .05, cabeza: .19, hocico: .2, orejas: .11, colmillos: true },
  lobo:   { color: '#9aa1aa', alto: .72, largo: .62, ancho: .17, pata: .045, cabeza: .13, hocico: .2, orejas: .14, cola: .5 },
  oso:    { color: '#8a5f45', alto: .85, largo: .95, ancho: .42, pata: .13, cabeza: .24, hocico: .2, orejas: .1 },
  perro:  { color: '#d8955a', alto: .5,  largo: .42, ancho: .13, pata: .035, cabeza: .11, hocico: .13, orejas: .12, cola: .36 },
  caballo: { color: '#6f7a5e', alto: 1.25, largo: .85, ancho: .3, pata: .06, cabeza: .19, hocico: .32, orejas: .15, cola: .7 },
  mamut:  { color: '#a57450', alto: 1.9, largo: 1.6, ancho: .85, pata: .27, cabeza: .55, hocico: .1, orejas: .3, trompa: true },
};
function crearAnimal(tipo) {
  const d = ANIMALES[tipo], pelo = mate(d.color, d.liso ? { roughness: .7 } : { map: TEX.pelo, bumpMap: TEX.pelo, bumpScale: 2 }), oscuro = mate('#1c1512', { roughness: .4 });
  const raiz = new THREE.Group(), cuerpo = grupo(raiz, 0, d.alto, 0), w = d.ancho, l = d.largo;
  const joroba = tipo === 'oso' || tipo === 'mamut' ? w * .28 : 0;
  pieza(tubo([[0, 0, -l * .98, w * .35], [0, w * .12, -l * .75, w * .85, w * .9], [0, 0, -l * .1, w * .95, w], [0, joroba, l * .5, w, w * 1.12], [0, joroba * .8, l * .85, w * .72, w * .85], [0, joroba, l * 1.05, w * .4, w * .45]], { lados: 18, repite: [2, 2] }), pelo, 0, 0, 0, cuerpo);
  const cabeza = grupo(cuerpo, 0, w * (tipo === 'lobo' || tipo === 'perro' ? 1 : tipo === 'caballo' ? 1.9 : .55) + joroba, l * 1.08), r = d.cabeza;
  pieza(tubo([[0, -r * .5, -r * 1.6, w * .55, w * .62], [0, 0, -r * .5, r * .95, r], [0, .0, r * .4, r * .85, r * .85], [0, -r * .25, r * .8 + d.hocico * .5, r * .48, r * .45], [0, -r * .32, r * .8 + d.hocico, r * .36, r * .33]], { lados: 14 }), pelo, 0, 0, 0, cabeza);
  if (!d.trompa) pieza(bola(r * (d.liso ? .32 : .2), 10), d.liso ? mate('#c07f78') : oscuro, 0, -r * .2, r * .84 + d.hocico, cabeza);
  for (const s of [-1, 1]) {
    pieza(bola(r * .13, 8), tipo === 'lobo' ? mate('#e9b93a', { emissive: '#6a4a00' }) : oscuro, s * r * .6, r * .28, r * .72, cabeza);
    const o = d.orejas, oreja = pieza(tubo([[0, 0, 0, o * .28, o * .14], [0, o * .5, 0, o * (tipo === 'conejo' ? .2 : .26), o * .1], [0, o, -o * .1, .004]], { lados: 8 }), pelo, s * r * .55, r * .65, -r * .1, cabeza);
    oreja.rotation.z = -s * (tipo === 'mamut' ? 1.9 : tipo === 'conejo' ? .15 : .35);
    if (d.colmillos) pieza(tubo([[s * .08, -.1, .26, .022], [s * .14, -.06, .33, .018], [s * .14, .04, .35, .004]], { lados: 6 }), mate('#efe6cf'), 0, 0, 0, cabeza);
    if (d.trompa) pieza(tubo([[s * .3, -.3, .4, .09], [s * .5, -.75, .85, .08], [s * .42, -.75, 1.5, .06], [s * .18, -.35, 1.85, .012]], { lados: 10, pasos: 6 }), mate('#e6dcc0', { roughness: .4 }), 0, 0, 0, cabeza);
  }
  if (d.trompa) { pieza(tubo([[0, -.05, .45, .24], [0, -.55, .75, .17], [0, -1.15, .8, .12], [0, -1.6, .95, .08]], { lados: 12, pasos: 6 }), pelo, 0, 0, 0, cabeza); pieza(bola(.42, 14), pelo, 0, .42, -.1, cabeza); }
  if (d.cola) { const c = pieza(tubo([[0, 0, 0, .04], [0, -.1, -.2, .075], [0, -.32, -.42, .012]], { lados: 8 }), pelo, 0, w * .3, -l * .95, cuerpo); c.scale.setScalar(d.cola * 2); }
  else pieza(bola(w * .22, 8), tipo === 'conejo' ? mate('#f2ede2') : pelo, 0, w * .3, -l, cuerpo);
  const patas = [];
  for (const z of [-l * .68, l * .62]) for (const x of [-1, 1]) {
    const p = grupo(cuerpo, x * w * .58, 0, z), largo = d.alto;
    pieza(tubo([[0, w * .2, 0, d.pata * 1.9, d.pata * 2.2], [0, -largo * .45, z < 0 ? -.03 : 0, d.pata * 1.1], [0, -largo * .9, 0, d.pata * .85], [0, -largo * .99, d.pata * .4, d.pata * 1.05, d.pata * 1.3]], { lados: 10 }), pelo, 0, 0, 0, p);
    patas.push(p);
  }
  return { raiz, cuerpo, cabeza, patas, alto: d.alto, salta: tipo === 'conejo' };
}
function animarAnimal(m, { andando, paso, preparando, t }) {
  const f = andando ? 1 : 0;
  m.patas.forEach((p, i) => { p.rotation.x = Math.sin(paso + (m.salta ? (i < 2 ? 0 : 2.4) : (i === 0 || i === 3 ? 0 : Math.PI))) * .6 * f; });
  m.cuerpo.position.y = m.alto + (m.salta ? Math.abs(Math.sin(paso * .5)) * .14 : Math.abs(Math.sin(paso)) * m.alto * .04) * f;
  m.cuerpo.rotation.x = preparando ? -.3 : 0;
  m.cabeza.rotation.x = (andando ? 0 : Math.max(0, Math.sin(t * .5)) * .35) + Math.sin(paso) * .06 * f;
}

// =====================  OBJETOS  =====================================
// Las armas apuntan hacia +Z.
const GEO = {};
function objeto3D(id) {
  const o = new THREE.Group(), palo = mate('#ffffff', { map: TEX.corteza }), hierro = mate('#9aa2a6', { metalness: .85, roughness: .35 }), negro = mate('#33383c', { metalness: .7, roughness: .4 }), cuero = mate('#6e4526');
  const barra = (r, z1, z2, mat, y = 0) => { const m = pieza(cilindro(r, r, z2 - z1, 10), mat, 0, y, (z1 + z2) / 2, o); m.rotation.x = Math.PI / 2; return m; };
  switch (id) {
    case 'rama': pieza(GEO.rama ??= tubo([[-.45, 0, 0, .035], [-.1, .03, .04, .04], [.2, .02, -.03, .03], [.5, .05, .03, .012]], { lados: 7 }), palo, 0, .04, 0, o); break;
    case 'madera': pieza(cilindro(.12, .13, .8, 12).rotateZ(Math.PI / 2), palo, 0, .12, 0, o); break;
    case 'carbon': pieza(GEO.carbon ??= abollar(new THREE.IcosahedronGeometry(.13, 1), .2, 3), mate('#1b1c1f', { roughness: .35, flatShading: true }), 0, .1, 0, o); break;
    case 'lanza': barra(.017, -.75, 1.15, palo); { const p = pieza(new THREE.ConeGeometry(.045, .26, 4), hierro, 0, 0, 1.27, o); p.rotation.x = Math.PI / 2; p.scale.x = .4; } pieza(tubo([[0, 0, 1.02, .026], [0, 0, 1.14, .028]]), cuero, 0, 0, 0, o); break;
    case 'hacha': barra(.02, -.15, .55, palo); { const f = new THREE.Shape([[-.05, .02], [.06, .02], [.12, .24], [-.13, .24]].map(p => new THREE.Vector2(...p))); const h = pieza(new THREE.ExtrudeGeometry(f, { depth: .03, bevelSize: .008, bevelThickness: .012, bevelSegments: 1 }), hierro, .015, 0, .46, o); h.rotation.set(0, -Math.PI / 2, 0); } break;
    case 'machete': barra(.022, -.12, .1, cuero); { const f = new THREE.Shape([[-.03, 0], [.03, 0], [.055, .5], [.02, .62], [-.03, .56]].map(p => new THREE.Vector2(...p))); const h = pieza(new THREE.ExtrudeGeometry(f, { depth: .012, bevelEnabled: false }), hierro, .006, 0, .1, o); h.rotation.set(Math.PI / 2, 0, 0); } break;
    case 'lanzaRondon': { // asta con banderín tricolor
      const oro = mate('#e3b04a', { metalness: .8, roughness: .3 });
      barra(.019, -.75, 1.2, palo); const p = pieza(new THREE.ConeGeometry(.06, .36, 4), oro, 0, 0, 1.38, o); p.rotation.x = Math.PI / 2; p.scale.x = .4;
      ['#f2c81e', '#1f4fa3', '#c8262c'].forEach((c, i) => pieza(caja(.01, .07, .34), mate(c), 0, -.06 - i * .07, .95, o)); break;
    }
    case 'honda': pieza(tubo([[0, -.16, 0, .02], [0, 0, 0, .021], [-.09, .13, 0, .015]], { lados: 7 }), palo, 0, 0, 0, o); pieza(tubo([[0, 0, 0, .02], [.09, .13, 0, .015]], { lados: 7 }), palo, 0, 0, 0, o); pieza(tubo([[-.09, .12, 0, .006], [0, .1, -.16, .01, .02], [.09, .12, 0, .006]], { lados: 6 }), cuero, 0, 0, 0, o); break;
    case 'ballesta': pieza(caja(.05, .06, .7), palo, 0, .02, .15, o); pieza(tubo([[-.34, .04, .3, .01], [-.18, .04, .43, .018], [0, .04, .47, .022], [.18, .04, .43, .018], [.34, .04, .3, .01]], { lados: 6 }), hierro, 0, 0, 0, o); pieza(caja(.68, .008, .008), mate('#e8e2d0'), 0, .05, .3, o); barra(.009, .1, .6, palo, .065); break;
    case 'escopeta': for (const x of [-.02, .02]) barra(.018, .05, .72, negro, .05).position.x = x; pieza(tubo([[0, -.07, -.36, .028, .07], [0, -.03, -.18, .026, .045], [0, 0, 0, .03, .045], [0, .01, .3, .03, .03]]), cuero, 0, 0, 0, o); break;
    case 'trampa': pieza(new THREE.TorusGeometry(.32, .03, 6, 20), hierro, 0, .05, 0, o).rotation.x = Math.PI / 2; for (let i = 0; i < 12; i++) { const a = i * .5236, q = pieza(new THREE.ConeGeometry(.03, .16, 4), hierro, Math.cos(a) * .3, .12, Math.sin(a) * .3, o); q.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * -.5); } pieza(cilindro(.1, .1, .03, 10), palo, 0, .05, 0, o); break;
    case 'barricada': for (const y of [.35, .85]) pieza(cilindro(.09, .1, 2.5, 8).rotateZ(Math.PI / 2), palo, 0, y, 0, o); for (let i = 0; i < 6; i++) { const e = pieza(tubo([[0, 0, -.35, .08], [0, 1.25, .3, .07], [0, 1.6, .48, .008]], { lados: 7, pasos: 1 }), palo, -1.1 + i * .44, 0, 0, o); e.rotation.z = (i % 2 ? .08 : -.08); } break;
    case 'hachaBuena': { // doble filo y mango rojo, para distinguirla
      const f = new THREE.Shape([[-.05, 0], [.06, 0], [.15, .26], [0, .3], [-.16, .26]].map(p => new THREE.Vector2(...p))), brillo = mate('#dfe8ec', { metalness: .9, roughness: .2 });
      barra(.023, -.18, .6, mate('#a8322a'));
      for (const s of [1, -1]) { const h = pieza(new THREE.ExtrudeGeometry(f, { depth: .03, bevelSize: .008, bevelThickness: .012, bevelSegments: 1 }), brillo, .015 * s, 0, .48, o); h.rotation.set(0, -Math.PI / 2 * s, 0); if (s < 0) h.scale.y = -.6; }
      break;
    }
    case 'mazo': barra(.022, -.15, .6, palo); pieza(caja(.15, .3, .16), mate('#77797a', { map: TEX.roca }), 0, 0, .6, o); break;
    case 'shuriken': for (let i = 0; i < 4; i++) { const p = pieza(new THREE.ConeGeometry(.04, .13, 4), hierro, Math.cos(i * 1.57) * .07, 0, .1 + Math.sin(i * 1.57) * .07, o); p.scale.z = .25; p.rotation.set(Math.PI / 2, 0, 0); p.rotation.z = i * 1.57 - 1.57; } break;
    case 'revolver': barra(.017, .02, .27, negro, .05); { const c = barra(.036, .0, .09, hierro, .035); c.rotation.x = Math.PI / 2; } pieza(tubo([[0, .03, 0, .02, .025], [0, -.06, -.04, .022, .03], [0, -.12, -.05, .024, .032]]), cuero, 0, 0, 0, o); break;
    case 'rifle': barra(.016, .1, .85, negro, .04); pieza(tubo([[0, -.06, -.38, .028, .07], [0, -.03, -.2, .026, .045], [0, .0, 0, .026, .04], [0, .01, .45, .022, .028]]), cuero, 0, 0, 0, o); pieza(caja(.045, .06, .18), negro, 0, .04, .05, o); barra(.02, .0, .24, hierro, .1); break;
    case 'canonLaser': pieza(tubo([[0, 0, -.15, .06], [0, 0, 0, .085], [0, 0, .35, .07], [0, 0, .45, .085]], { lados: 14 }), mate('#76838c', { metalness: .7, roughness: .35 }), 0, .03, 0, o); for (const z of [.08, .18, .28]) pieza(new THREE.TorusGeometry(.082, .012, 6, 18), new THREE.MeshBasicMaterial({ color: '#53e0ff' }), 0, .03, z, o); break;
    case 'espadaLaser': barra(.022, -.08, .14, negro); barra(.02, .14, .95, new THREE.MeshBasicMaterial({ color: '#ffd8d2' })).castShadow = false; barra(.042, .14, .97, new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false })).castShadow = false; break;
    case 'arcoFuego': pieza(tubo([[0, -.6, -.06, .009], [0, -.35, .12, .018], [0, 0, .16, .022], [0, .35, .12, .018], [0, .6, -.06, .009]], { lados: 7 }), cuero, 0, 0, 0, o); pieza(cilindro(.004, .004, 1.2, 4), mate('#e8e2d0'), 0, 0, -.06, o); barra(.009, -.06, .62, palo); { const f = pieza(bola(.05, 8), new THREE.MeshBasicMaterial({ color: '#ff9a35' }), 0, 0, .64, o); f.scale.z = 1.7; } break;
    case 'torreta': {
      const metal = mate('#76838c', { metalness: .7, roughness: .35 }), plasma = new THREE.MeshBasicMaterial({ color: '#6fe6ff' });
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; pieza(tubo([[Math.cos(a) * .42, 0, Math.sin(a) * .42, .035], [0, .7, 0, .045]], { pasos: 1, lados: 7 }), negro, 0, 0, 0, o); }
      pieza(bola(.24, 16), metal, 0, .88, 0, o); pieza(new THREE.TorusGeometry(.25, .025, 8, 24), plasma, 0, .88, 0, o).rotation.x = Math.PI / 2; barra(.07, .15, .68, metal, .92); barra(.05, .66, .7, plasma, .92);
      const r = barra(.035, 0, 1, plasma, .92); r.geometry.rotateX(Math.PI / 2); r.rotation.x = 0; r.position.z = 0; r.geometry.translate(0, 0, .5); r.visible = false; r.castShadow = false; r.userData.suelta = true; o.userData.rayo = r; break;
    }
    case 'barrera':
      for (const x of [-1.25, 1.25]) { pieza(caja(.16, 1.7, .16), negro, x, .85, 0, o); pieza(bola(.08, 10), new THREE.MeshBasicMaterial({ color: '#6fe6ff' }), x, 1.74, 0, o); }
      { const p = pieza(caja(2.35, 1.4, .05), new THREE.MeshBasicMaterial({ color: '#46cfee', transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide }), 0, .85, 0, o); p.castShadow = false; for (const y of [.25, .65, 1.05, 1.45]) pieza(caja(2.35, .025, .06), new THREE.MeshBasicMaterial({ color: '#b8f5ff' }), 0, y, 0, o); } break;
    case 'linterna': barra(.022, -.08, .12, negro); barra(.036, .12, .18, negro); barra(.031, .178, .184, new THREE.MeshBasicMaterial({ color: '#fff3c8' })); break;
    case 'sacoBueno': pieza(tubo([[0, .02, 0, .15, .12], [0, .16, 0, .19, .15], [0, .3, 0, .15, .12], [0, .38, 0, .05, .05], [0, .44, 0, .09, .08]], { lados: 14 }), mate('#8a5a32'), 0, 0, 0, o); pieza(new THREE.TorusGeometry(.055, .014, 6, 16), mate('#e2c98a'), 0, .385, 0, o).rotation.x = Math.PI / 2; break;
    case 'armaduraCuero': case 'armaduraHierro': pieza(tubo([[0, 0, 0, .19, .14], [0, .2, .02, .2, .15], [0, .36, 0, .15, .1]], { lados: 14 }), id === 'armaduraCuero' ? cuero : hierro, 0, 0, 0, o); break;
    case 'carneCruda': case 'carneAsada': pieza(tubo([[-.12, 0, 0, .03], [-.04, .01, 0, .085, .06], [.07, 0, .01, .075, .055], [.13, 0, 0, .02]], { lados: 12 }), mate(id === 'carneAsada' ? '#7b4021' : '#c4606a', { roughness: .45 }), 0, .07, 0, o); pieza(tubo([[.1, 0, 0, .018], [.24, .01, 0, .016]]), mate('#efe6d0'), 0, .07, 0, o); break;
    case 'vendaje': pieza(cilindro(.08, .08, .13, 16), mate('#efe8d8'), 0, .08, 0, o); pieza(cilindro(.03, .03, .135, 10), mate('#b8ab92'), 0, .08, 0, o); break;
    case 'botiquin': pieza(caja(.34, .24, .14), mate('#d2382f', { roughness: .5 }), 0, .13, 0, o); pieza(caja(.16, .05, .15), mate('#fff'), 0, .13, 0, o); pieza(caja(.05, .16, .15), mate('#fff'), 0, .13, 0, o); break;
    case 'zanahoria': pieza(tubo([[-.12, .04, 0, .004], [0, .04, 0, .03], [.08, .04, 0, .034]], { lados: 9 }), mate('#e07a2c'), 0, 0, 0, o); for (const z of [-.03, 0, .03]) pieza(tubo([[.08, .04, 0, .008], [.2, .06, z, .004]], { lados: 5 }), mate('#4f8a3c'), 0, 0, 0, o); break;
    case 'banano': pieza(tubo([[-.11, .1, 0, .008], [-.05, .045, 0, .027], [.04, .035, 0, .027], [.11, .09, 0, .008]], { lados: 8 }), mate('#e8c53a', { roughness: .5 }), 0, 0, 0, o); break;
    case 'fresa': for (const [x, z] of [[-.05, 0], [.05, .02], [0, -.06]]) pieza(tubo([[x, .09, z, .012], [x, .07, z, .036], [x, .01, z, .006]], { lados: 9 }), mate('#d0303a', { roughness: .45 }), 0, 0, 0, o); break;
    case 'baya': for (let i = 0; i < 6; i++) pieza(bola(.032, 9), mate('#5b3a9a', { roughness: .4 }), Math.cos(i * 1.05) * .055, .04 + (i % 2) * .04, Math.sin(i * 1.05) * .055, o); break;
    case 'manzana': case 'naranja': pieza(bola(.075, 14), mate(id === 'manzana' ? '#b92a28' : '#ee8a1e', { roughness: .45 }), 0, .075, 0, o); pieza(cilindro(.005, .007, .05, 5), palo, 0, .16, 0, o); break;
  }
  return o;
}

// =====================  CONSTRUCCIONES  ==============================
function crearCasaModelo(nivel) {
  const g = new THREE.Group(), tronco = mate('#ffffff', { map: TEX.corteza }), tablas = mate('#ffffff', { map: TEX.tablas }), hojas = mate('#6f8a4a', { map: TEX.piso }), luz = new THREE.MeshBasicMaterial({ color: '#ffc873' });
  const viga = (a, b, r = .06, mat = tronco) => pieza(tubo([[...a, r], [...b, r * .85]], { lados: 8, pasos: 1, repite: [1, 2] }), mat, 0, 0, 0, g);
  if (nivel === 0) { // chocita de ramas en punta, con una cobija adentro
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.283; if (Math.abs(difAngulo(a, Math.PI / 2)) < .36) continue;
      viga([Math.cos(a) * 1.6, -.3, Math.sin(a) * 1.6], [Math.cos(a) * -.08, 2.75 + Math.sin(i * 9) * .15, Math.sin(a) * -.08], azar(.045, .08));
    }
    const techo = new THREE.ConeGeometry(1.36, 2.1, 18, 4, true, .42, 5.44); abollarSuave(techo, .05); const m = pieza(techo, hojas, 0, 1.45, 0, g); m.material.side = THREE.DoubleSide;
    pieza(caja(.8, .08, 1.5), mate('#a83d2c'), -.35, .06, -.35, g);
    return g;
  }
  const w = 1.9 + nivel * .75, f = 1.5 + nivel * .6, pisos = nivel, alto = 2.4;
  for (let p = 0; p < pisos; p++) {
    const k = p ? .78 : 1, y0 = p * alto;
    for (let y = p ? .1 : -.2; y < alto - .05; y += .22) for (const s of [-1, 1]) {
      viga([-w * k - .15, y0 + y, s * f * k], [w * k + .15, y0 + y, s * f * k], .125); viga([s * w * k, y0 + y + .1, -f * k - .15], [s * w * k, y0 + y + .1, f * k + .15], .125);
    }
    for (const s of [-1, 1]) { const v = pieza(caja(.75, .7, .1), luz, s * w * k * .58, y0 + 1.35, f * k + .1, g); v.castShadow = false; for (const [a, b] of [[.06, .8], [.85, .06]]) pieza(caja(a, b, .06), tablas, s * w * k * .58, y0 + 1.35, f * k + .16, g); }
  }
  const k = pisos > 1 ? .78 : 1, y = pisos * alto, a = w * k + .5, b = f * k + .5, inclina = Math.atan2(1.5, b);
  for (const s of [-1, 1]) { const t = pieza(caja(a * 2, .12, Math.hypot(1.5, b) + .1), tablas, 0, y + .72, s * b / 2, g); t.rotation.x = s * inclina; }
  for (const s of [-1, 1]) { const t = new THREE.Shape([new THREE.Vector2(-b + .4, 0), new THREE.Vector2(b - .4, 0), new THREE.Vector2(0, 1.35)]); const m = pieza(new THREE.ExtrudeGeometry(t, { depth: .1, bevelEnabled: false }), tablas, s * w * k - .05, y - .02, 0, g); m.rotation.y = Math.PI / 2; }
  if (pisos > 1) pieza(caja(w * 2 + .8, .12, f * 2 + .8), tablas, 0, alto, 0, g);
  pieza(caja(.95, 1.9, .16), mate('#5a4029', { map: TEX.tablas }), 0, .95, f + .1, g); pieza(bola(.045, 8), mate('#d9b25a', { metalness: .8, roughness: .3 }), .33, .95, f + .22, g);
  for (const s of [-1, 1]) viga([s * .75, -.2, f + 1], [s * .75, 2.2, f + 1], .07);
  pieza(caja(2, .1, 1.3), tablas, 0, 2.2, f + .55, g).rotation.x = .12; pieza(caja(2, .15, 1.2), tablas, 0, .02, f + .6, g);
  return g;
}
// Une las piezas que comparten material: el dibujo es igual, pero la tarjeta de
// video recibe muchas menos órdenes. "todo" une también los grupos internos.
function compactar(raiz, todo = false) {
  raiz.updateMatrixWorld(true);
  const unir = (nodo, mallas) => {
    const porMaterial = new Map(), inv = nodo.matrixWorld.clone().invert();
    for (const m of mallas) { if (!porMaterial.has(m.material)) porMaterial.set(m.material, []); porMaterial.get(m.material).push(m); }
    for (const [mat, lista] of porMaterial) {
      if (lista.length < 2 && !todo) continue;
      const geos = lista.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); });
      const una = new THREE.Mesh(THREE.mergeVertices(THREE.mergeGeometries(geos)), mat); una.castShadow = lista.some(m => m.castShadow); una.receiveShadow = true;
      lista.forEach(m => m.parent.remove(m)); nodo.add(una);
    }
  };
  if (todo) { const l = []; raiz.traverse(o => { if (o.isMesh && o.visible) l.push(o); }); unir(raiz, l); }
  else { const n = []; raiz.traverse(o => { if (o.isGroup) n.push(o); }); for (const o of n) unir(o, o.children.filter(m => m.isMesh && !m.userData.suelta)); }
  return raiz;
}
function abollarSuave(geo, fuerza) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const r = 1 + Math.sin(p.getY(i) * 13 + p.getX(i) * 9) * fuerza; p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); } geo.computeVertexNormals(); return geo; }

function crearCofre() {
  const g = new THREE.Group(), t = mate('#b98a5e', { map: TEX.tablas }), h = mate('#6d6a60', { metalness: .7, roughness: .45 });
  pieza(caja(.9, .42, .55), t, 0, .21, 0, g); for (const x of [-.36, .36]) pieza(caja(.08, .44, .57), h, x, .21, 0, g);
  const tapa = grupo(g, 0, .42, -.27), c = pieza(new THREE.CylinderGeometry(.275, .275, .9, 14, 1, false, 0, Math.PI), t, 0, 0, .27, tapa); c.rotation.z = Math.PI / 2;
  for (const x of [-.36, .36]) { const b = pieza(new THREE.CylinderGeometry(.285, .285, .08, 14, 1, false, 0, Math.PI), h, x, 0, .27, tapa); b.rotation.z = Math.PI / 2; }
  pieza(caja(.14, .16, .05), mate('#d9b25a', { metalness: .8, roughness: .3 }), 0, -.02, .56, tapa);
  return { g, tapa };
}

function crearCarpa({ pieles }) {
  const g = new THREE.Group(), tela = pieles ? mate('#80603f', { map: TEX.pelo }) : mate('#ffffff', { map: TEX.lona }), palo = mate('#ffffff', { map: TEX.corteza });
  if (pieles) {
    const c = abollarSuave(new THREE.ConeGeometry(1.95, 3.1, 20, 5, true, .3, 5.68), .025), m = pieza(c, tela, 0, 1.5, 0, g); m.material.side = THREE.DoubleSide;
    for (let i = 0; i < 7; i++) { const a = i * .9; pieza(tubo([[Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9, .04], [Math.cos(a) * -.35, 3.6, Math.sin(a) * -.35, .03]], { lados: 6, pasos: 1 }), palo, 0, 0, 0, g); }
  } else {
    const f = new THREE.BufferGeometry(); const w = 1.15, l = 1.5, h = 1.55;
    f.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, l, 0, h, l, 0, h, -l, -w, 0, l, 0, h, -l, -w, 0, -l, w, 0, l, 0, h, -l, 0, h, l, w, 0, l, w, 0, -l, 0, h, -l, -w, 0, -l, 0, h, -l, w, 0, -l], 3));
    f.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, .5, 1, 1, 0], 2)); f.computeVertexNormals();
    const m = pieza(f, tela, 0, 0, 0, g); m.material.side = THREE.DoubleSide;
    for (const z of [-l, l]) pieza(cilindro(.03, .03, h + .1, 6), palo, 0, h / 2, z, g);
  }
  return g;
}

function crearEstructura(s) {
  const g = new THREE.Group(), tablas = mate('#ffffff', { map: TEX.tablas }), tronco = mate('#ffffff', { map: TEX.corteza }), roca = mate('#ffffff', { map: TEX.roca });
  if (s.tipo === 'cabana') { // coincide con las paredes de mundo.js (32 pasos = 1 metro)
    const pared = (x, z, w, d, h) => { const m = pieza(caja(w, h, d), tablas, x, h / 2 - .1, z, g); return m; };
    pared(0, -2.87, 7.37, .3, 2.7); pared(-3.53, 0, .3, 5.75, 2.7); pared(3.53, 0, .3, 5.75, 1.9); pared(-2.28, 2.87, 2.8, .3, 2.7); pared(2.28, 2.87, 2.8, .3, 2.7);
    pieza(caja(7.2, .08, 5.9), tablas, 0, .0, 0, g);
    for (const x of [-3.53, 3.53]) for (const z of [-2.87, 2.87]) pieza(cilindro(.17, .19, 3, 8), tronco, x, 1.4, z, g);
    // Medio techo se cayó: por ahí entra la luz
    const t = pieza(caja(4.4, .12, 3.7), tablas, -1.9, 3.35, -1.55, g); t.rotation.x = -.42; const u = pieza(caja(2.6, .1, 3.5), tablas, 2.6, 1.15, -1.3, g); u.rotation.set(-.3, .2, -.85);
    for (const x of [-3.5, -1.2, 1.1, 3.4]) { const v = pieza(cilindro(.08, .08, 3.6, 7), tronco, x, 3.3, -1.5, g); v.rotation.x = Math.PI / 2 - .42; }
    const viga = pieza(cilindro(.1, .1, 7.6, 8), tronco, 0, 4, .05, g); viga.rotation.z = Math.PI / 2; for (const x of [-3.5, 3.5]) pieza(cilindro(.09, .09, 1.5, 7), tronco, x, 3.3, .05, g);
    pieza(caja(1.5, .08, .8), tablas, 1.8, .75, -2.1, g); for (const x of [1.15, 2.45]) pieza(caja(.08, .75, .7), tablas, x, .37, -2.1, g);
  } else if (s.tipo === 'hospital') {
    const muro = mate('#dfe3dc', { map: TEX.roca }), azul = mate('#5f8f94', { map: TEX.roca }), rojo = mate('#c7332c'), sabana = mate('#e4e1d6'), fierro = mate('#8d959a', { metalness: .6, roughness: .4 });
    const pared = (x, z, w, d, h) => { pieza(caja(w, h, d), muro, x, h / 2 - .2, z, g); pieza(caja(w + .03, .9, d + .03), azul, x, .4, z, g); };
    pared(0, -3.9, 12, .36, 3.4); pared(-5.78, 0, .36, 7.8, 3.4); pared(5.78, 0, .36, 7.8, 2.4); pared(-3.44, 3.9, 5, .36, 3.4); pared(3.44, 3.9, 5, .36, 3.4); pared(1.72, -2.03, .36, 3.75, 2.9);
    pieza(caja(11.8, .08, 7.9), mate('#b9bdb2', { map: TEX.roca }), 0, 0, 0, g);
    pieza(caja(6.4, .22, 8.2), muro, -2.9, 3.3, 0, g); const losa = pieza(caja(4.5, .2, 5), muro, 3.6, 2.2, -1, g); losa.rotation.z = -.42; // un pedazo del techo se cayó
    pieza(caja(1.9, .26, .5), muro, 0, 3.05, 3.9, g); for (const [a, b] of [[1.3, .4], [.4, 1.3]]) pieza(caja(a, b, .1), rojo, -3.4, 2.35, 4.14, g);
    for (const [x, w] of [[-2.7, 4.9], [3.9, 3]]) { for (const y of [ALTO_ESTANTE, 1.7]) pieza(caja(w, .05, .5), tablas, x, y, -3.3, g); for (const a of [-1, 1]) pieza(caja(.06, 1.75, .5), fierro, x + a * w / 2, .87, -3.3, g); } // estantes
    for (const [x, z] of [[-4.4, .3], [-4.4, 2.35], [4.1, 1.25]]) { pieza(caja(1.9, .16, .85), sabana, x, .62, z, g); pieza(caja(.4, .14, .6), mate('#ffffff'), x - .65, .75, z, g); pieza(caja(.06, .55, .85), fierro, x - .97, .8, z, g); for (const a of [-.85, .85]) for (const b of [-.35, .35]) pieza(cilindro(.025, .025, .6, 6), fierro, x + a, .3, z + b, g); }
  } else if (s.tipo === 'torre') {
    for (const a of [-1, 1]) for (const b of [-1, 1]) pieza(tubo([[a * 1.85, -.4, b * 1.85, .15], [a * 1.5, 6.2, b * 1.5, .12]], { lados: 8, pasos: 1, repite: [1, 4] }), tronco, 0, 0, 0, g);
    for (const y of [1.8, 3.6]) for (const a of [-1, 1]) { const q = 1.85 - y * .05; pieza(tubo([[-q, y - .9, a * q, .06], [q, y + .7, a * q, .06]], { pasos: 1, lados: 6 }), tronco, 0, 0, 0, g); pieza(tubo([[a * q, y + .7, -q, .06], [a * q, y - .9, q, .06]], { pasos: 1, lados: 6 }), tronco, 0, 0, 0, g); }
    pieza(caja(4, .15, 4), tablas, 0, 5, 0, g);
    for (const a of [-1, 1]) { pieza(caja(4, .7, .08), tablas, 0, 5.5, a * 1.95, g); pieza(caja(.08, .7, 4), tablas, a * 1.95, 5.5, 0, g); }
    const t = pieza(new THREE.ConeGeometry(3.1, 1.5, 4), tablas, 0, 7, 0, g); t.rotation.y = Math.PI / 4;
    for (const x of [-.3, .3]) pieza(cilindro(.04, .04, 5.2, 6), tronco, x, 2.5, 2.05, g).rotation.x = -.06; for (let y = .3; y < 5; y += .4) { const e = pieza(cilindro(.03, .03, .6, 6), tronco, 0, y, 2.2 - y * .06, g); e.rotation.z = Math.PI / 2; }
  } else if (s.tipo === 'ruina') {
    pieza(cilindro(5, 5.3, .3, 28), roca, 0, -.08, 0, g);
    s.pilares.forEach((p, i) => { const x = (p.x - s.x) / PASOS, z = (p.y - s.y) / PASOS; pieza(cilindro(.42, .47, p.alto, 12), roca, x, p.alto / 2, z, g); pieza(caja(1.1, .25, 1.1), roca, x, .15, z, g).rotation.y = i; if (p.alto > 2.8) pieza(caja(1.1, .28, 1.1), roca, x, p.alto + .1, z, g); });
    const caido = pieza(cilindro(.4, .44, 2.6, 12), roca, 2, .42, 1.6, g); caido.rotation.set(Math.PI / 2, 0, .9);
    for (let i = 0; i < 9; i++) pieza(abollar(new THREE.IcosahedronGeometry(azar(.15, .4), 1), .12, i), roca, Math.cos(i * 2.1) * azar(2, 5.5), .1, Math.sin(i * 2.1) * azar(2, 5.5), g);
  } else {
    for (let i = 0; i < 9; i++) pieza(abollar(new THREE.IcosahedronGeometry(.16, 1), .12, i), roca, Math.cos(i * .7) * .55, .06, 1.6 + Math.sin(i * .7) * .55, g);
    pieza(cilindro(.17, .18, 1.6, 10), tronco, -1.7, .17, 2, g).rotation.set(Math.PI / 2, 0, .3); pieza(caja(.5, .5, .5), tablas, 2.3, .25, 1.2, g).rotation.y = .5;
  }
  return g;
}

function crearMinaModelo() {
  const g = new THREE.Group(), roca = mate('#8d8a86', { map: TEX.roca }), tronco = mate('#ffffff', { map: TEX.corteza });
  const formas = [1, 2, 3].map(i => abollar(new THREE.IcosahedronGeometry(1, 3), .13, i * 5));
  mundo.penascos.forEach((p, i) => { const m = pieza(formas[i % 3], roca, (p.x - mundo.mina.x) / PASOS, .5, (p.y - mundo.mina.y) / PASOS, g); m.scale.set(p.tam * .82, p.tam * 1.35, p.tam * .82); m.rotation.y = p.giro; const n = pieza(formas[(i + 1) % 3], roca, m.position.x * 1.32, .2, m.position.z * 1.32, g); n.scale.setScalar(p.tam * .8); n.rotation.y = i; });
  // La entrada: marco de troncos y un farol
  for (const x of [-1.9, 1.9]) pieza(cilindro(.17, .2, 3.6, 9), tronco, x, 1.6, 7.6, g); const v = pieza(cilindro(.19, .19, 4.7, 9), tronco, 0, 3.4, 7.6, g); v.rotation.z = Math.PI / 2;
  pieza(caja(.22, .32, .22), new THREE.MeshBasicMaterial({ color: '#ffc46a' }), 1.2, 2.95, 7.6, g);
  // Rieles y un carrito con carbón
  for (const x of [-.45, .45]) pieza(caja(.07, .08, 9), mate('#6f5b4b', { metalness: .6, roughness: .6 }), x, .06, 3.6, g); for (let z = -.7; z < 8; z += .7) pieza(caja(1.4, .06, .2), tronco, 0, .03, z, g);
  pieza(caja(1.05, .7, 1.4), mate('#5c5148', { metalness: .6, roughness: .6 }), 0, .72, 0, g); for (const x of [-.45, .45]) for (const z of [-.45, .45]) { const r = pieza(cilindro(.2, .2, .08, 14), mate('#2e2a27', { metalness: .7 }), x, .27, z, g); r.rotation.z = Math.PI / 2; }
  mundo.columnas.push({ x: mundo.mina.x, y: mundo.mina.y, r: 26 });
  const carbon = mate('#1b1c1f', { roughness: .35, flatShading: true }); for (let i = 0; i < 9; i++) pieza(abollar(new THREE.IcosahedronGeometry(.24, 1), .2, i), carbon, azar(-.3, .3), 1.08, azar(-.5, .5), g);
  return g;
}

function crearAvionModelo() {
  const g = new THREE.Group(), blanco = mate('#d9dad4', { roughness: .45, metalness: .25 }), rojo = mate('#a83a2a', { roughness: .5 }), vidrio = mate('#1d2a30', { roughness: .1, metalness: .6 }), quemado = mate('#2a2725');
  const cuerpo = grupo(g, 0, .75, 0); cuerpo.rotation.z = -.06;
  const tuboX = (a, mat, op) => { const m = pieza(tubo(a.map(([x, y, z, r, q]) => [z, y, x, r, q]), op), mat, 0, 0, 0, cuerpo); m.rotation.y = Math.PI / 2; return m; };
  tuboX([[-5.6, .5, 0, .12], [-3.8, .3, 0, .6], [-1.2, 0, 0, .98], [.35, 0, 0, 1.02]], blanco, { lados: 24 }); tuboX([[.7, -.06, 0, 1.02], [2.6, -.1, 0, 1], [4, -.22, 0, .72], [4.7, -.38, 0, .12]], blanco, { lados: 24 });
  tuboX([[-.05, 0, 0, .97], [.95, -.05, 0, .97]], quemado, { lados: 16 }); // la grieta
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const v = pieza(bola(.15, 10), vidrio, -3 + i * 1.05, .3, s * (.78 + Math.min(i, 3) * .055), cuerpo); v.scale.set(1, 1.25, .4); } pieza(caja(8, .16, .05), rojo, -.7, -.12, s * .985, cuerpo).rotation.y = 0; }
  const p = pieza(bola(.72, 18), vidrio, 3.35, .22, 0, cuerpo); p.scale.set(1, .75, .98);
  pieza(caja(1.5, .13, 5.2), blanco, .4, .2, -2.9, cuerpo).rotation.x = .16; const ala = pieza(caja(1.5, .13, 3.4), blanco, 1.2, -.62, 2.7, cuerpo); ala.rotation.set(.2, .5, .1);
  const cola = pieza(caja(1.2, 1.9, .12), rojo, -5, 1.3, 0, cuerpo); cola.rotation.z = .35; pieza(caja(.9, .1, 3), rojo, -5.1, .65, 0, cuerpo);
  return g;
}

// Pantano de Vargas: el Monumento a los Lanceros, hundido y roto. Las alas de
// concreto salen torcidas del barro y los jinetes de bronce quedaron regados.
function crearMonumento() {
  const g = new THREE.Group(); g.scale.setScalar(ESCALA_MONUMENTO);
  const concreto = mate('#8f8d82', { map: TEX.roca }), bronce = mate('#a3b38c', { metalness: .3, roughness: .5, map: TEX.roca }), oxido = mate('#7a4a30');
  // Con la mitad de neblina, para que se reconozca desde el avión
  for (const m of [concreto, bronce]) m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor )', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor * .45 )')); };
  const ala = (pts) => pieza(tubo(pts, { lados: 8, pasos: 5, repite: [1, 4] }), concreto, 0, 0, 0, g);
  // El ala principal sube como una rampa partida, y por ella saltan los lanceros
  ala([[-9, -1.2, -.6, .7, 1.9], [-6, 1.6, -1.8, .65, 1.75], [-2.6, 4.9, -3, .55, 1.5], [.6, 7.9, -4, .45, 1.2], [2.2, 9.3, -4.4, .3, .8]]);
  ala([[-6.8, -1, -4.6, .5, 1.3], [-4.4, 1.5, -4.9, .45, 1.1], [-2.4, 3.4, -5, .35, .8]]);
  ala([[-2.5, -1, 1.4, .5, 1.3], [.2, .9, .2, .45, 1.1], [1.6, 1.7, -.6, .4, .9]]);
  ala([[7, -1, 2.6, .5, 1.3], [5.2, 1.4, -.6, .48, 1.2], [4, 3.4, -3, .4, 1], [3.5, 4.3, -4.1, .35, .8]]);
  pieza(abollar(new THREE.IcosahedronGeometry(1.3, 2), .16, 2), concreto, 1.4, -.1, -4.2, g); pieza(abollar(new THREE.IcosahedronGeometry(.9, 2), .16, 8), concreto, -4.6, 0, 1.2, g);
  for (const [x, y, z] of [[2.2, 9.3, -4.4], [-2.4, 3.4, -5], [1.6, 1.7, -.6], [3.5, 4.3, -4.1]]) for (let i = 0; i < 4; i++) pieza(tubo([[x, y, z + (i - 1.5) * .2, .025], [x + .5, y + .4 + i * .08, z + (i - 1.5) * .3, .025], [x + .7 + i * .1, y + .3, z + (i - 1.5) * .35, .015]], { lados: 5 }), oxido, 0, 0, 0, g); // varillas dobladas
  const jinete = (x, y, z, rx, ry, rz) => {
    const c = crearAnimal('caballo'), h = grupo(c.cuerpo, 0, .3, 0); c.patas.forEach((p, i) => { p.rotation.x = i < 2 ? .7 : -.9; }); c.cabeza.rotation.x = -.3;
    pieza(tubo([[0, 0, 0, .15, .13], [0, .35, .06, .2, .14], [0, .62, .1, .08]]), bronce, 0, 0, 0, h); pieza(bola(.13, 10), bronce, 0, .78, .12, h); pieza(cilindro(.24, .26, .05, 12), bronce, 0, .87, .12, h);
    pieza(tubo([[.2, .5, .08, .06], [.34, .55, .4, .05], [.3, .6, .7, .045]]), bronce, 0, 0, 0, h); for (const s of [-1, 1]) pieza(tubo([[s * .12, 0, 0, .09], [s * .36, -.25, .15, .07], [s * .34, -.65, .02, .05]]), bronce, 0, 0, 0, h);
    const l = pieza(cilindro(.022, .022, 3.2, 6), bronce, .3, .6, 1, h); l.rotation.x = Math.PI / 2 - .12;
    c.raiz.traverse(o => { if (o.isMesh) o.material = bronce; }); c.raiz.position.set(x, y, z); c.raiz.rotation.set(rx, ry, rz); g.add(c.raiz);
  };
  for (const [x, y, z, r] of [[-6.4, 2.1, -1.4, -.5], [-3.9, 4.6, -2.3, -.6], [-1.3, 7, -3.1, -.65], [1.4, 9.4, -3.9, -.75]]) jinete(x, y, z, r, 1.85, .05); jinete(5, 1.6, -1.2, -.75, 3.5, .1);
  jinete(-.9, -.75, 1.1, -.35, .8, .3); jinete(5.9, -.5, 1.9, .2, -.6, 1.2); jinete(-5.6, -.9, -5, -.7, 2.6, -.4);
  return g;
}

// Una lanza perdida: clavada en el piso, con la nota amarrada
function crearLanzaPerdida(conLuz = true) {
  const g = new THREE.Group(), l = objeto3D('lanzaRondon'); l.rotation.x = -Math.PI / 2 - .1; l.position.y = .7; g.add(l);
  pieza(caja(.16, .2, .015), mate('#f2e6c4'), .05, 1.05, .05, g).rotation.z = .2;
  if (!conLuz) return g;
  // La columna de luz se ve desde lejos
  const luz = pieza(cilindro(.12, .3, 9, 10), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 0, 4.5, 0, g); luz.castShadow = false;
  return g;
}

// Don Anselmo: ruana, sombrero y bigote blanco
function crearAnselmoModelo() {
  const raiz = new THREE.Group(), piel = mate('#c08a64', { roughness: .7 }), ruana = mate('#8d8479', { map: TEX.pelo }), franja = mate('#5a3f35'), blanco = mate('#eeeae0'), paja = mate('#d9c48f'), tela = mate('#3b3f4a');
  for (const s of [-1, 1]) { pieza(tubo([[s * .1, .08, 0, .075], [s * .1, .5, 0, .085], [s * .09, .8, 0, .1]]), tela, 0, 0, 0, raiz); pieza(tubo([[s * .1, .05, -.06, .055, .045], [s * .1, .04, .1, .055, .04], [s * .1, .03, .17, .03, .025]]), franja, 0, 0, 0, raiz); }
  const torso = grupo(raiz, 0, .8, 0);
  pieza(tubo([[0, -.28, 0, .36, .27], [0, -.05, 0, .34, .24], [0, .3, 0, .27, .18], [0, .5, 0, .12, .1]], { lados: 20 }), ruana, 0, 0, 0, torso); pieza(tubo([[0, -.24, 0, .367, .277], [0, -.17, 0, .36, .27]], { lados: 20 }), franja, 0, 0, 0, torso);
  const cabeza = grupo(torso, 0, .62, .02); pieza(tubo([[0, -.12, 0, .07], [0, -.04, .01, .115, .12], [0, .08, 0, .13, .135], [0, .2, -.01, .09, .1]], { lados: 16 }), piel, 0, 0, 0, cabeza);
  pieza(bola(.028, 8), piel, 0, .035, .145, cabeza); for (const s of [-1, 1]) { pieza(bola(.015, 8), mate('#1c1512', { roughness: .3 }), s * .05, .075, .125, cabeza); pieza(tubo([[0, 0, .135, .02], [s * .05, -.012, .125, .018], [s * .09, -.05, .09, .004]], { lados: 6 }), blanco, 0, 0, 0, cabeza); pieza(caja(.05, .012, .02), blanco, s * .05, .108, .125, cabeza); }
  pieza(cilindro(.27, .28, .02, 24), paja, 0, .15, 0, cabeza); pieza(cilindro(.11, .14, .15, 18), paja, 0, .22, 0, cabeza); pieza(cilindro(.142, .145, .035, 18), franja, 0, .17, 0, cabeza);
  const baston = pieza(cilindro(.018, .02, 1.15, 7), franja, .4, .58, .15, raiz), mano = pieza(bola(.045, 8), piel, .39, 1.0, .15, raiz); pieza(tubo([[.24, 1.12, .05, .06], [.39, 1, .15, .045]]), ruana, 0, 0, 0, raiz);
  return { raiz, torso, cabeza };
}

function crearAltarModelo() {
  const g = new THREE.Group(), roca = mate('#9a968e', { map: TEX.roca });
  pieza(cilindro(1.35, 1.6, .5, 8), roca, 0, .2, 0, g); pieza(cilindro(.95, 1.15, .45, 8), roca, 0, .65, 0, g);
  const e = crearChamucoModelo(); animarChamuco(e, { andando: false, paso: 0, garra: 0, t: 0 }); abrirBoca(e, 0);
  e.raiz.traverse(o => { if (o.isMesh) o.material = roca; if (o.isSprite) o.visible = false; }); e.raiz.position.y = .87; e.raiz.scale.setScalar(.8); g.add(e.raiz);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + .5, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25; pieza(cilindro(.05, .055, .22, 8), mate('#e9dfc4'), x, .55, z, g); pieza(bola(.035, 8), new THREE.MeshBasicMaterial({ color: '#ffc35a' }), x, .71, z, g).scale.y = 1.8; }
  return g;
}

function crearFogataModelo() {
  const g = new THREE.Group(), roca = mate('#807d78', { map: TEX.roca }), tronco = mate('#8a7a6c', { map: TEX.corteza });
  for (let i = 0; i < 10; i++) pieza(abollar(new THREE.IcosahedronGeometry(.15, 1), .14, i), roca, Math.cos(i * .628) * .52, .06, Math.sin(i * .628) * .52, g);
  const lenos = []; for (let i = 0; i < 7; i++) { const a = i * .9; lenos.push(pieza(tubo([[Math.cos(a) * .48, .02, Math.sin(a) * .48, .055], [Math.cos(a) * -.05, .42, Math.sin(a) * -.05, .045]], { lados: 7, pasos: 1 }), tronco, 0, 0, 0, g)); }
  const brasas = pieza(bola(.3, 12), new THREE.MeshBasicMaterial({ color: '#ff6a1e' }), 0, 0, 0, g); brasas.scale.y = .35; brasas.castShadow = false;
  const llamas = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.llama, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.center.set(.5, .04); g.add(s); llamas.push(s); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.brillo, color: '#ff8a3a', transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.y = .7; g.add(halo);
  return { g, lenos, brasas, llamas, halo };
}

// =====================  VEGETACIÓN  ==================================
// Las hojas son cuadritos con textura transparente. Cada árbol tiene dos
// partes (tronco y hojas) y la tarjeta de video dibuja cientos de copias juntas.
function tarjetas(lista) { // cada una: { p, dir, arriba, ancho, alto, n } -> un cuadrito
  const pos = [], nor = [], uv = [], ind = [], lado = V3();
  for (const { p, dir, frente, ancho, alto, n } of lista) {
    lado.crossVectors(dir, frente).normalize().multiplyScalar(ancho / 2); const k = pos.length / 3;
    for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(p.x + lado.x * a + dir.x * alto * b, p.y + lado.y * a + dir.y * alto * b, p.z + lado.z * a + dir.z * alto * b); nor.push(n.x, n.y, n.z); uv.push((a + 1) / 2, b); }
    ind.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind);
  return g;
}
function geometriasArbol(tipo) {
  if (tipo === 'pino') {
    const hojas = [];
    for (let i = 0; i < 74; i++) {
      const k = i / 74, a = i * 2.4, r = 2.25 * (1 - k) + .35, y = 1.7 + k * 7.2;
      const dir = V3(Math.cos(a), -.28 + k * .75, Math.sin(a)).normalize(), frente = V3(-Math.sin(a) * .25, 1, Math.cos(a) * .25).normalize();
      hojas.push({ p: V3(Math.cos(a) * .05, y, Math.sin(a) * .05), dir, frente, ancho: r * .95, alto: r * 1.15, n: V3(Math.cos(a) * .7, .75, Math.sin(a) * .7).normalize() });
    }
    return [tubo([[0, -.4, 0, .27], [0, .3, 0, .2], [.05, 4, 0, .13], [0, 8.8, 0, .03]], { lados: 7, pasos: 2, repite: [1, 5] }), tarjetas(hojas)];
  }
  if (tipo === 'banano') {
    const hojas = [];
    for (let i = 0; i < 9; i++) {
      const a = i * .72, c = Math.cos(a), s = Math.sin(a), e = .85 + (i % 3) * .12;
      const h = tubo([[0, 0, 0, .05, .02], [0, .55 * e, .6 * e, .3, .012], [0, .62 * e, 1.5 * e, .36, .012], [0, .05, 2.4 * e, .06, .008]], { lados: 6, pasos: 5 }); h.rotateY(a); h.translate(0, 2.75, 0); hojas.push(h);
    }
    return [tubo([[0, -.3, 0, .2], [.06, 1.4, 0, .15], [0, 2.85, 0, .09]], { lados: 10, repite: [1, 2] }), THREE.mergeGeometries(hojas)];
  }
  // Roble y frutales: bolas de hojas sobre un tronco con ramas
  const grande = tipo === 'roble' ? 1.25 : 1, hojas = [], nudos = [[0, 3.6, 0, 1.25], [1.05, 3.1, .3, 1], [-.95, 3.2, .45, 1], [.1, 3, -1.05, 1], [-.3, 4.4, .1, .95], [.6, 4.1, -.5, .85]];
  for (const [x, y, z, r] of nudos) for (let i = 0; i < 17; i++) {
    const h = 1 - i / 17 * 1.75, a = i * 2.4 + x * 5, q = Math.sqrt(1 - h * h), n = V3(Math.cos(a) * q, h, Math.sin(a) * q), t = V3(-Math.sin(a), azar(-.5, .5), Math.cos(a)).normalize(), m = 1.35 * r;
    hojas.push({ p: V3(x, y, z).addScaledVector(n, r * .72).addScaledVector(t, -m / 2), dir: t, frente: n, ancho: m, alto: m, n: V3(x * .4, .5, z * .4).add(n).normalize() });
  }
  const ramas = [[[0, -.35, 0, .32], [.03, .4, 0, .2], [-.03, 2, 0, .16], [0, 3.4, 0, .07]], ...nudos.slice(1, 4).map(([x, y, z]) => [[0, 1.7, 0, .1], [x * .5, 2.4, z * .5, .07], [x, y, z, .03]])].map(r => tubo(r, { lados: 7, pasos: 2, repite: [1, 3] }));
  const g = [THREE.mergeGeometries(ramas), tarjetas(hojas)]; g.forEach(q => q.scale(grande, grande, grande));
  return g;
}
