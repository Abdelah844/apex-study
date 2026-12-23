// =====================================================
// APIX STUDY · FICHA DE CADA ASIGNATURA
// Nombre corto, icono y color, para reconocerlas de un vistazo en el horario.
// Las siglas son las abreviaturas que ponen los institutos en sus hojas:
// sirven para entender la foto del horario (foto-horario.js).
// =====================================================

const COLORES_ASIG = ["#9B7EFF", "#FF9147", "#4DB8FF", "#3CE0A0", "#FFC94D", "#FF85BA", "#A6E34B",
  "#FF7D7D", "#4ADEDE", "#D58BFF", "#DDBA96", "#93B4DE", "#CFD25E", "#C3BCD3"];

// [nombre, nombre corto, icono, color, siglas]
const FICHAS = [
  ["Matemáticas", "Mates", "📐", 0, "mat mates"],
  ["Lengua Castellana y Literatura", "Lengua", "📖", 1, "lcl len leng lengua"],
  ["Inglés", "Inglés", "💬", 2, "ing"],
  ["Geografía e Historia", "GeH", "🌍", 4, "geh gh sociales"],
  ["Biología y Geología", "ByG", "🌱", 6, "byg bg"],
  ["Física y Química", "FyQ", "🧪", 3, "fyq fq"],
  ["Educación Física", "E. Física", "🏀", 7, "ef efi"],
  ["Tecnología y Digitalización", "Tecno", "⚙️", 11, "tyd tec tecnologia"],
  ["Música", "Música", "🎵", 5, "mus"],
  ["Educación Plástica, Visual y Audiovisual", "Plástica", "🎨", 9, "epva plastica"],
  ["Religión", "Reli", "🕊️", 10, "rel reli"],
  ["Valores Cívicos y Éticos", "Valores", "🤝", 12, "vce valores"],
  ["Tutoría", "Tutoría", "👥", 13, "tut"],
  ["Francés", "Francés", "🥐", 8, "fra fr"],
  ["Latín", "Latín", "🏛️", 12, "lat"],
  ["Economía y Emprendimiento", "Economía", "💶", 6, "eco economia"],
  ["Filosofía", "Filo", "💭", 9, "fil filosofia"],
  ["Digitalización", "Digital", "💻", 11, "dig"],
  // Bachillerato
  ["Matemáticas Aplicadas a las CCSS", "MACS", "📊", 0, "macs"],
  ["Matemáticas II", "Mates II", "📐", 0, ""],
  ["Matemáticas I", "Mates I", "📐", 0, ""],
  ["Física", "Física", "🧲", 8, "fis"],
  ["Química", "Química", "🧪", 3, "qui"],
  ["Biología", "Biología", "🧬", 6, "bio"],
  ["Geología y Ciencias Ambientales", "Geología", "🪨", 10, "gca"],
  ["Dibujo Técnico", "Dibujo T.", "📏", 11, "dt"],
  ["Dibujo Artístico", "Dibujo A.", "✏️", 9, "da"],
  ["Tecnología e Ingeniería", "Tecno", "⚙️", 11, "tei"],
  ["Historia de España", "Hª España", "🏰", 4, "hes he"],
  ["Historia de la Filosofía", "Hª Filo", "💭", 9, "hf"],
  ["Historia del Mundo Contemporáneo", "HMC", "🌍", 4, "hmc"],
  ["Historia del Arte", "Arte", "🖼️", 5, "hart"],
  ["Geografía", "Geo", "🗺️", 12, "geo"],
  ["Griego", "Griego", "🏺", 10, "gri"],
  ["Economía", "Economía", "💶", 6, ""],
  ["Empresa y Diseño de Modelos de Negocio", "Empresa", "💼", 13, "edmn"],
  ["Literatura Universal", "Lit. Univ.", "📚", 1, "lu"]
];

// Para las que no están en la lista (por ejemplo, los módulos de FP): el icono sale de una palabra del nombre
const ICONO_POR_PALABRA = [["insti", "🏫"], ["colegio", "🏫"], ["clase", "🏫"], ["seguridad", "🔒"], ["web", "🌐"], ["program", "👨‍💻"], ["datos", "🗄️"], ["sistema", "🖥️"], ["red", "📡"], ["montaje", "🔧"],
  ["mantenimiento", "🔧"], ["empres", "💼"], ["emple", "💼"], ["itinerario", "💼"], ["sostenib", "♻️"], ["proyecto", "🚀"], ["ofim", "📝"], ["marketing", "📣"],
  ["comerc", "🛒"], ["contab", "🧾"], ["cocina", "🍳"], ["sanit", "🩺"], ["enferm", "🩺"], ["electr", "⚡"], ["motor", "🔩"], ["infantil", "🧸"], ["deport", "🏃"], ["dibujo", "✏️"], ["robot", "🤖"], ["teatro", "🎭"]];

// Nombre corto para la semana: "Sistemas Operativos en Red" → "SOR"
function nombreCorto(nombre) {
  if (nombre.length <= 9) return nombre;
  const palabras = nombre.split(/[\s,.]+/).filter(function (p) { return p && !/^(de|del|la|las|el|los|y|e|en|a|con|para|por)$/i.test(p); });
  if (palabras.length === 1) return nombre.slice(0, 7) + ".";
  return palabras.map(function (p) { return p === "II" ? "2" : p === "I" ? "1" : p[0].toUpperCase(); }).join("").slice(0, 6);
}

// Todo lo que hace falta para dibujar una asignatura: { corto, icono, color }
function fichaAsig(nombre) {
  const f = FICHAS.find(function (x) { return x[0] === nombre; });
  if (f) return { corto: f[1], icono: f[2], color: COLORES_ASIG[f[3]] };
  const minus = (nombre || "").toLowerCase();
  const icono = ICONO_POR_PALABRA.find(function (x) { return minus.includes(x[0]); });
  // El color se reparte al guardar el horario para que no se repita; si aún no tiene, sale de sus letras
  let color = (estado.colores || {})[nombre];
  if (color === undefined) {
    color = 0;
    for (const letra of minus) color += letra.charCodeAt(0);
  }
  return { corto: nombreCorto(nombre || "?"), icono: icono ? icono[1] : "📘", color: COLORES_ASIG[color % COLORES_ASIG.length] };
}

// En las filas, los nombres largos van cortos: "Lengua Castellana y Literatura" → "Lengua"
function asigEnFila(nombre) { return nombre.length > 20 ? fichaAsig(nombre).corto : nombre; }

// El mismo color en toda la app (exámenes, boletín, deberes…)
function colorAsig(nombre) { return fichaAsig(nombre).color; }

// Da a cada asignatura nueva el primer color que no tenga otra
function repartirColores(nombres) {
  estado.colores = estado.colores || {};
  const usados = nombres.filter(function (n) { return FICHAS.some(function (f) { return f[0] === n; }) || estado.colores[n] !== undefined; }).map(colorAsig);
  for (const n of nombres) {
    if (FICHAS.some(function (f) { return f[0] === n; }) || estado.colores[n] !== undefined) continue;
    let libre = COLORES_ASIG.findIndex(function (c) { return !usados.includes(c); });
    if (libre < 0) libre = Object.keys(estado.colores).length % COLORES_ASIG.length;
    estado.colores[n] = libre;
    usados.push(COLORES_ASIG[libre]);
  }
}

// Las asignaturas que se ofrecen para rellenar el horario, según lo que estudias. Primero las tuyas
function asignaturasParaHorario() {
  const mias = (estado.misAsignaturas || []).filter(function (a) { return !esPalabraTodas(a); });
  let lista = mias.slice();
  const eso = FICHAS.slice(0, 18).map(function (f) { return f[0]; });
  const nivel = estado.nivel || "todos";
  if (nivel === "eso" || nivel === "todos") lista = lista.concat(eso);
  if (nivel === "bachillerato" || nivel === "todos") lista = lista.concat(ASIGNATURAS["Bachillerato"]);
  if (nivel === "fp") lista = lista.concat(["Inglés", "Tutoría"]);
  return lista.filter(function (a, i) { return lista.indexOf(a) === i; });
}
