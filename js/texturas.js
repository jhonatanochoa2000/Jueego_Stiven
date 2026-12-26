// =====================================================================
// texturas.js  ·  LAS "PIELES" DE LOS OBJETOS 3D
// Una textura es una imagen que envuelve un objeto 3D. Aquí las pintamos
// con código en un <canvas>, así que ninguna viene de internet.
// =====================================================================

function textura(ancho, alto, pintar, repetir = 1) {
  const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
  pintar(c.getContext('2d'), ancho, alto);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repetir, repetir);
  t.anisotropy = 4;
  return t;
}
// Pinta una mancha y la repite en los bordes para que no se note la unión
function sinUnion(g, w, h, x, y, dibujar) {
  for (const a of [0, -w, w]) for (const b of [0, -h, h]) { g.save(); g.translate(x + a, y + b); dibujar(); g.restore(); }
}
function manchas(g, w, h, cuantas, min, max, colores) {
  for (let i = 0; i < cuantas; i++) {
    const r = azar(min, max), e = azar(.4, 1), giro = azar(0, 3), color = elegir(colores);
    sinUnion(g, w, h, azar(0, w), azar(0, h), () => { g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, r, r * e, giro, 0, 6.283); g.fill(); });
  }
}

const TEX = {};
function crearTexturas() {
  // Piso del bosque: tierra, musgo, hojas secas y pasto corto
  TEX.piso = textura(512, 512, (g, w, h) => {
    g.fillStyle = '#6d6f4a'; g.fillRect(0, 0, w, h);
    manchas(g, w, h, 90, 20, 70, ['rgba(74,92,48,.25)', 'rgba(96,82,56,.22)', 'rgba(58,72,40,.25)', 'rgba(120,116,74,.16)']);
    manchas(g, w, h, 900, 1, 3.4, ['#5a4c33', '#7d6a45', '#8c7a50', '#4c5530', '#a08a58']);
    for (let i = 0; i < 2600; i++) {
      const c = elegir(['#4f6a34', '#64803f', '#3f552b', '#7c8f4c', '#8b8a50']), dx = azar(-5, 5), l = azar(4, 11);
      sinUnion(g, w, h, azar(0, w), azar(0, h), () => { g.strokeStyle = c; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(dx, -l); g.stroke(); });
    }
  });
  TEX.corteza = textura(256, 512, (g, w, h) => {
    g.fillStyle = '#6a5442'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const c = elegir(['#3b2d22', '#4b3a2c', '#8a7259', '#2c211a', '#7a644e']), l = azar(20, 90), a = azar(1, 5), d = azar(-6, 6);
      sinUnion(g, w, h, azar(0, w), azar(0, h), () => { g.strokeStyle = c; g.lineWidth = a; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(d, l / 2, -d * .4, l); g.stroke(); });
    }
    manchas(g, w, h, 26, 5, 18, ['rgba(98,118,70,.3)']); // musgo
  });
  TEX.roca = textura(256, 256, (g, w, h) => {
    g.fillStyle = '#8b8a86'; g.fillRect(0, 0, w, h);
    manchas(g, w, h, 160, 5, 34, ['rgba(60,60,62,.16)', 'rgba(170,168,160,.18)', 'rgba(94,104,78,.14)']);
    manchas(g, w, h, 900, .6, 2, ['#5e5d5b', '#a9a7a0', '#6d6c69']);
    for (let i = 0; i < 16; i++) { const a = azar(-30, 30), b = azar(-30, 30); sinUnion(g, w, h, azar(0, w), azar(0, h), () => { g.strokeStyle = 'rgba(40,40,42,.55)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(a, b); g.lineTo(a * 1.7, b + 12); g.stroke(); }); }
  });
  TEX.tablas = textura(256, 256, (g, w, h) => {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#7b6248', '#6d553d', '#846a4e', '#735a42'][i]; g.fillRect(0, i * 64, w, 64);
      for (let k = 0; k < 40; k++) { g.strokeStyle = elegir(['rgba(40,28,18,.35)', 'rgba(160,132,98,.25)']); g.lineWidth = azar(.6, 2); const y = i * 64 + azar(3, 61); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + azar(-4, 4), 170, y + azar(-4, 4), w, y); g.stroke(); }
      g.fillStyle = '#241a12'; g.fillRect(0, i * 64, w, 3);
      for (const x of [14, 242]) { g.beginPath(); g.arc(x, i * 64 + 32, 2.6, 0, 7); g.fill(); }
    }
  });
  const pelaje = (base, tonos) => textura(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    manchas(g, w, h, 30, 14, 44, tonos.manchas);
    for (let i = 0; i < 4200; i++) { const c = elegir(tonos.pelos), d = azar(-3, 3), l = azar(6, 16); sinUnion(g, w, h, azar(0, w), azar(0, h), () => { g.strokeStyle = c; g.lineWidth = .9; g.beginPath(); g.moveTo(0, 0); g.lineTo(d, l); g.stroke(); }); }
  });
  // El pelo del chamuco: blanco sucio, con calvas y mugre
  TEX.peloChamuco = pelaje('#d6d1c6', { manchas: ['rgba(120,106,92,.16)', 'rgba(170,140,130,.14)', 'rgba(255,255,250,.2)', 'rgba(80,72,62,.12)'], pelos: ['#f4f1e8', '#c2bcae', '#a59f91', '#e6e2d6', '#8f887b'] });
  TEX.pelo = pelaje('#b4b0aa', { manchas: ['rgba(60,56,52,.14)', 'rgba(240,236,228,.12)'], pelos: ['#e2ded6', '#8d8982', '#c5c1ba', '#76726c'] });
  // La camiseta de galaxia del protagonista: azul noche arriba, nube clara abajo
  TEX.galaxia = textura(512, 256, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, '#101a4a'); d.addColorStop(.45, '#17337f'); d.addColorStop(.72, '#1c6cc4'); d.addColorStop(.86, '#5fb4e4'); d.addColorStop(.94, '#dfe0ee'); d.addColorStop(1, '#4a8fd0');
    g.fillStyle = d; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) sinUnion(g, w, h * 9, azar(0, w), azar(h * .76, h), () => { g.fillStyle = 'rgba(255,240,248,.13)'; g.beginPath(); g.ellipse(0, 0, azar(14, 40), azar(3, 9), 0, 0, 7); g.fill(); });
    for (let i = 0; i < 230; i++) { g.fillStyle = elegir(['#fff', '#9fd0ff', '#c9e2ff']); g.globalAlpha = azar(.4, 1); g.beginPath(); g.arc(azar(0, w), azar(0, h * .75), azar(.5, 2.1), 0, 7); g.fill(); }
    g.globalAlpha = .55; g.strokeStyle = '#bfe0ff'; g.lineWidth = 1;
    for (let i = 0; i < 9; i++) { let x = azar(0, w), y = azar(20, h * .6); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += azar(-34, 34); y += azar(-22, 22); g.lineTo(x, y); } g.stroke(); }
  });
  TEX.pana = textura(64, 64, (g, w, h) => { // pantalón de pana: rayitas verticales
    g.fillStyle = '#3b383d'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = '#2b292d'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 4, 0, 2, h); }
  }, 2);
  TEX.lona = textura(128, 128, (g, w, h) => { g.fillStyle = '#77785a'; g.fillRect(0, 0, w, h); manchas(g, w, h, 60, 4, 24, ['rgba(40,40,28,.15)', 'rgba(190,186,150,.12)']); });

  // ---- Texturas con partes transparentes: hojas y pasto ----
  TEX.ramaPino = textura(256, 256, (g, w, h) => {
    g.translate(w / 2, h); g.lineCap = 'round';
    g.strokeStyle = '#4a3b2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h * .9); g.stroke();
    for (let y = 10; y < h * .92; y += 9) for (const s of [-1, 1]) {
      const l = (1 - y / h) * 105 + 18;
      g.strokeStyle = '#3a4a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -y); g.lineTo(s * l, -y - l * .42); g.stroke();
      for (let k = .1; k <= 1; k += .06) for (const b of [-1, 1]) { g.strokeStyle = elegir(['#2f4d30', '#3d6138', '#264029', '#4b7040']); g.lineWidth = 2.6; const x = s * l * k, yy = -y - l * .42 * k; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * 8 + azar(-3, 3), yy + b * 11 - 5); g.stroke(); }
    }
  });
  TEX.hojas = textura(256, 256, (g, w, h) => {
    for (let i = 0; i < 260; i++) {
      const a = azar(0, 6.28), d = Math.sqrt(Math.random()) * 104;
      g.save(); g.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d); g.rotate(azar(0, 6.28));
      g.fillStyle = elegir(['#4a6f33', '#5b843c', '#3a5a2a', '#6f974a', '#456630']); g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(8, 0, 0, 13); g.quadraticCurveTo(-8, 0, 0, -13); g.fill();
      g.strokeStyle = 'rgba(20,34,14,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -11); g.lineTo(0, 11); g.stroke(); g.restore();
    }
  });
  TEX.pasto = textura(128, 128, (g, w, h) => {
    for (let i = 0; i < 46; i++) {
      const x = azar(18, w - 18), l = azar(40, 116), d = azar(-26, 26);
      g.fillStyle = elegir(['#5d7a3a', '#6f8c45', '#4b6530', '#839a52', '#97a05c']);
      g.beginPath(); g.moveTo(x - 3, h); g.quadraticCurveTo(x + d * .2, h - l * .6, x + d, h - l); g.quadraticCurveTo(x + d * .4 + 3, h - l * .5, x + 3.5, h); g.fill();
    }
  });
  TEX.llama = textura(128, 256, (g, w, h) => {
    g.translate(w / 2, h);
    for (const [a, l, c] of [[46, 236, 'rgba(255,80,10,.35)'], [36, 196, 'rgba(255,130,20,.55)'], [24, 140, 'rgba(255,200,80,.8)'], [13, 84, 'rgba(255,246,200,.95)']]) {
      g.filter = 'blur(5px)'; g.fillStyle = c; g.beginPath(); g.moveTo(0, -4); g.bezierCurveTo(-a * 1.5, -20, -a * .9, -l * .55, 0, -l); g.bezierCurveTo(a * .8, -l * .6, a * 1.5, -24, 0, -4); g.fill();
    }
  });
  TEX.brillo = textura(64, 64, (g, w) => { const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.25, 'rgba(255,255,255,.45)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, w, w); });
  // Relieve del agua: colores que le dicen a la luz hacia dónde "mira" cada ola
  TEX.aviso = textura(64, 64, g => { g.font = '900 50px Londrina Solid, Impact, sans-serif'; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = '#1a1712'; g.strokeText('!', 32, 50); g.fillStyle = '#ffcf3a'; g.fillText('!', 32, 50); });
  TEX.olas = textura(256, 256, (g, w, h) => {
    const im = g.createImageData(w, h), k = 6.283 / w, alto = (x, y) => Math.sin((x * 3 + y * 2) * k) + Math.sin((x * 5 - y * 4) * k) * .6;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; im.data[i] = 128 + (alto(x + 1, y) - alto(x - 1, y)) * 110; im.data[i + 1] = 128 + (alto(x, y + 1) - alto(x, y - 1)) * 110; im.data[i + 2] = 255; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  });
  TEX.olas.colorSpace = THREE.NoColorSpace;
}
