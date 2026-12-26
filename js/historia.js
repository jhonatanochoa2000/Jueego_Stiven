// =====================================================================
// historia.js  ·  LA TRAMA
// Aquí están los textos: don Anselmo, las notas y los dos finales.
// Lucero, don Anselmo y las notas son INVENTADOS para el juego. Lo que pasó
// de verdad en el Pantano de Vargas está en la pantalla "Historia" (index.html).
// =====================================================================

// Cada lanza perdida trae una nota amarrada. Salen siempre en este orden.
const NOTAS = [
  '«Somos catorce lanceros y un perro blanco. Se llama Lucero, y corre más que los caballos.»',
  '«Antes de la carga amarramos a Lucero junto al pantano. Le dijimos: espérenos aquí, ya volvemos.»',
  'Esta nota es nueva, la tinta está fresca: «Yo lo vi. El viejo de la ruana rompió el monumento con una barra. Buscaba oro enterrado. Cuando se rajó la piedra, algo blanco salió caminando.»',
  '«Los de las pieles le cosieron la boca con hilo rojo, para que no aullara llamando a sus dueños. Le pusieron el chamuco y le tienen miedo.»',
  '«No persigue por hambre. Sigue el olor de las lanzas. Cree que quien las carga es uno de los suyos que volvió.»',
  '«La luz le duele. Le recuerda la fogata donde se quedó esperando.»',
  'En esta lanza hay algo grabado con cuchillo: «Si lo ve, llámelo por su nombre. Lucero. Dígale que ya puede descansar.»',
];
const NOTA_DEL_ENGANO = 3; // con la tercera nota descubres a don Anselmo

function leerNota() {
  const n = ++mundo.notas;
  conversar({
    quien: `Nota ${n} de ${NOTAS.length}`, texto: NOTAS[n - 1],
    opciones: [{ titulo: n === NOTA_DEL_ENGANO ? 'Tengo que hablar con don Anselmo' : 'Guardar la nota', hacer: () => avisar('Lleva la lanza al monumento. Mientras la cargas, te ven desde más lejos.') }],
  });
}

// ---- Don Anselmo: ayuda... pero no lo cuenta todo ----
function crearAnselmo() {
  const m = mundo.pantano;
  mundo.anselmo = { x: m.x - 230, y: m.y + 370, trato: 'nuevo', regaloDia: 1 }; // trato: nuevo, conocido, perdonado o echado
}

function hablarConAnselmo() {
  const a = mundo.anselmo, j = jugador, quien = 'Don Anselmo', despedir = titulo => ({ titulo, hacer() {} });
  if (a.trato === 'nuevo') {
    a.trato = 'conocido'; soltar('vendaje', j.x + 20, j.y + 20);
    return conversar({
      quien, texto: '¡Virgen santa, sumercé está vivo! Yo cuido este pantano. El monumento se rajó solito, y de adentro se soltó el chamuco. Tráigame las lanzas que se robaron los de las pieles y lo volvemos a encerrar. Tome este vendaje. Ah, y si encuentra papeles... no los lea. Son bobadas.',
      opciones: [
        { titulo: '¿Qué dicen los papeles?', hacer: () => conversar({ quien, texto: 'Nada, nada, sumercé. Cosas de viejos. Mejor afánese, que ya casi oscurece.', opciones: [despedir('Mmm... bueno')] }) },
        despedir('Voy por las lanzas'),
      ],
    });
  }
  if (a.trato === 'conocido' && mundo.notas >= NOTA_DEL_ENGANO) return conversar({
    quien, texto: 'Ay, sumercé... ya leyó. Sí, fui yo. Decían que ahí había una guaca llena de oro, y le di con la barra. No sabía que él dormía adentro. ¿Qué va a hacer conmigo?',
    opciones: [
      { titulo: 'Perdonarlo', texto: 'Se queda y te ayuda: un vendaje y carbón cada mañana.', hacer: () => { a.trato = 'perdonado'; a.regaloDia = juego.dia; avisar('Dios le pague, sumercé. No le vuelvo a fallar.'); sonar('alivio'); } },
      { titulo: 'Echarlo', texto: 'Te quedas con su escopeta, pero irá a contarles a los guardianes: cada asalto trae uno más.', hacer: () => { a.trato = 'echado'; soltar('escopeta', a.x, a.y + 20); particulas(a.x, a.y, 1, '#cfd3cc', 20, 120); avisar('Don Anselmo se fue sin mirar atrás. Dejó la escopeta.'); } },
    ],
  });
  if (a.trato === 'perdonado' && juego.dia > a.regaloDia) {
    a.regaloDia = juego.dia; soltar('vendaje', j.x + 20, j.y + 20); j.carbon += 2; sonar('recoger');
    return conversar({ quien, texto: 'Le guardé un vendaje y dos carbones. Póngale barricadas a esa puerta, que esta noche vienen.', opciones: [despedir('Gracias, don Anselmo')] });
  }
  const consejo = a.trato !== 'perdonado' ? 'A los de las pieles llégueles por la espalda, calladito. Un tiro se oye hasta Paipa.'
    : mundo.notas >= NOTAS.length ? 'Ese animalito no es malo, sumercé. Lleva doscientos años esperando. La última noche párese junto al monumento y llámelo por su nombre.'
      : 'Lo he visto mirando las lanzas. Yo creo que está buscando a alguien. Consígalas todas, a ver qué más dicen los papeles.';
  conversar({ quien, texto: consejo, opciones: [despedir('Entendido')] });
}

// ---- El otro final: llamarlo por su nombre ----
// Hay que tener todas las lanzas en el monumento y esperar a la última noche.
const sePuedeLlamar = () => jugador.clavadas >= NOTAS.length && juego.dia >= CONFIG.nochesParaGanar && esDeNoche();
function llamarALucero() {
  chamuco.visible = false; particulas(mundo.base.x, mundo.base.y - 60, 1.5, '#fff6da', 60, 260); sonar('ladrido');
  premiarFinal(LANZAS.diamantesAlLiberar, 'liberar', 'Lucero descansa',
    'Lo llamaste por su nombre. Se detuvo, el hilo rojo se le soltó y, después de doscientos años, volvió a ladrar. Se echó junto a las lanzas y se quedó dormido.');
}
