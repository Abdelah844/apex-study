// =====================================================
// APIX STUDY · FICHA DE CADA ASIGNATURA
// Nombre corto, icono y color, para reconocerlas de un vistazo en el horario.
// =====================================================

const COLORES_ASIG = ["#9B7EFF", "#FF9147", "#4DB8FF", "#3CE0A0", "#FFC94D", "#FF85BA", "#A6E34B",
  "#FF7D7D", "#4ADEDE", "#D58BFF", "#DDBA96", "#93B4DE", "#CFD25E", "#C3BCD3"];

// [nombre, nombre corto, icono, color]
const FICHAS = [
  ["Matemáticas", "Mates", "📐", 0],
  ["Lengua Castellana y Literatura", "Lengua", "📖", 1],
  ["Inglés", "Inglés", "💬", 2],
  ["Geografía e Historia", "GeH", "🌍", 4],
  ["Biología y Geología", "ByG", "🌱", 6],
  ["Física y Química", "FyQ", "🧪", 3],
  ["Educación Física", "E. Física", "🏀", 7],
  ["Tecnología y Digitalización", "Tecno", "⚙️", 11],
  ["Música", "Música", "🎵", 5],
  ["Educación Plástica, Visual y Audiovisual", "Plástica", "🎨", 9],
  ["Religión", "Reli", "🕊️", 10],
  ["Valores Cívicos y Éticos", "Valores", "🤝", 12],
  ["Tutoría", "Tutoría", "👥", 13],
  ["Francés", "Francés", "🥐", 8],
  ["Latín", "Latín", "🏛️", 12],
  ["Economía y Emprendimiento", "Economía", "💶", 6],
  ["Filosofía", "Filo", "💭", 9],
  ["Digitalización", "Digital", "💻", 11],
  // Bachillerato
  ["Matemáticas Aplicadas a las CCSS", "MACS", "📊", 0],
  ["Matemáticas II", "Mates II", "📐", 0],
  ["Matemáticas I", "Mates I", "📐", 0],
  ["Física", "Física", "🧲", 8],
  ["Química", "Química", "🧪", 3],
  ["Biología", "Biología", "🧬", 6],
  ["Geología y Ciencias Ambientales", "Geología", "🪨", 10],
  ["Dibujo Técnico", "Dibujo T.", "📏", 11],
  ["Dibujo Artístico", "Dibujo A.", "✏️", 9],
  ["Tecnología e Ingeniería", "Tecno", "⚙️", 11],
  ["Historia de España", "Hª España", "🏰", 4],
  ["Historia de la Filosofía", "Hª Filo", "💭", 9],
  ["Historia del Mundo Contemporáneo", "HMC", "🌍", 4],
  ["Historia del Arte", "Arte", "🖼️", 5],
  ["Geografía", "Geo", "🗺️", 12],
  ["Griego", "Griego", "🏺", 10],
  ["Economía", "Economía", "💶", 6],
  ["Empresa y Diseño de Modelos de Negocio", "Empresa", "💼", 13],
  ["Literatura Universal", "Lit. Univ.", "📚", 1]
];

// Para las que no están en la lista (por ejemplo, los módulos de FP): el icono sale de una palabra del nombre.
// Con espacios a los lados, tiene que ser la palabra entera
const ICONO_POR_PALABRA = [["python", "🐍"], ["optat", "🎯"], ["ffe", "🏢"], ["digital", "💻"], ["inglés", "💬"], ["ingles", "💬"], [" ipe ", "💼"], [" fol ", "💼"], [" som ", "🖥️"], [" sor ", "🖥️"],
  ["insti", "🏫"], ["colegio", "🏫"], ["clase", "🏫"], ["seguridad", "🔒"], ["web", "🌐"], ["program", "👨‍💻"], ["datos", "🗄️"], ["sistema", "🖥️"], ["red", "📡"], ["montaje", "🔧"],
  ["mantenimiento", "🔧"], ["empres", "💼"], ["emple", "💼"], ["itinerario", "💼"], ["sostenib", "♻️"], ["proyecto", "🚀"], ["ofim", "📝"], ["marketing", "📣"],
  ["comerc", "🛒"], ["contab", "🧾"], ["cocina", "🍳"], ["sanit", "🩺"], ["enferm", "🩺"], ["electr", "⚡"], ["motor", "🔩"], ["infantil", "🧸"], ["deport", "🏃"], ["dibujo", "✏️"], ["robot", "🤖"], ["teatro", "🎭"]];

// Las palabras que importan de un nombre (sin "de", "la", "en"…)
function palabrasDe(nombre) {
  return nombre.split(/[\s,.]+/).filter(function (p) { return p && !/^(de|del|la|las|el|los|y|e|en|a|con|para|por)$/i.test(p); });
}

// "Sistemas Operativos en Red" → "SOR"
function siglasDe(nombre) {
  return palabrasDe(nombre).map(function (p) { return p === "II" ? "2" : p === "I" ? "1" : p[0].toUpperCase(); }).join("").slice(0, 6);
}

// Las que todo el mundo llama de otra forma
const CORTO_CONOCIDO = [["itinerario", "IPE"], ["orientación laboral", "FOL"], ["centros de trabajo", "FCT"], ["digitaliz", "Digital"], ["matem", "Mates"], ["inglés", "Inglés"], ["francés", "Francés"]];
// Primeras palabras que no dicen de qué va: "Aplicaciones web" → "Web"
const PALABRA_VACIA = /^(módulo|ámbito|aplicaciones|lenguajes|implantación|planificación|administración|gestión|operaciones|técnicas?)$/i;

// Lo que se entiende de un vistazo: "Sistemas Operativos en Red" → "Sistemas"
function nombreFacil(nombre) {
  const palabras = palabrasDe(nombre);
  if (nombre.length <= 9 || !palabras.length) return nombre;
  if (palabras.length > 1 && PALABRA_VACIA.test(palabras[0])) palabras.shift();
  const conocido = CORTO_CONOCIDO.find(function (x) { return nombre.toLowerCase().includes(x[0]); });
  let corto = conocido ? conocido[1] : palabras[0][0].toUpperCase() + palabras[0].slice(1);
  if (corto.length > 9) corto = corto.slice(0, 7) + ".";
  // El número, si cabe: "IPE 2"
  const numero = { I: " 1", II: " 2" }[palabras[palabras.length - 1]] || "";
  return (corto + numero).length <= 9 ? corto + numero : corto;
}

// Nombre corto para las casillas. Si dos tuyas se quedan igual ("Sistemas"), salen con sus siglas
function nombreCorto(nombre) {
  const facil = nombreFacil(nombre);
  const repetido = (estado.misAsignaturas || []).some(function (a) { return a !== nombre && nombreFacil(a) === facil; });
  return repetido && palabrasDe(nombre).length > 1 ? siglasDe(nombre) : facil;
}

// Todo lo que hace falta para dibujar una asignatura: { corto, icono, color }
function fichaAsig(nombre) {
  const f = FICHAS.find(function (x) { return x[0] === nombre; });
  if (f) return { corto: f[1], icono: f[2], color: COLORES_ASIG[f[3]] };
  const minus = (nombre || "").toLowerCase();
  const icono = ICONO_POR_PALABRA.find(function (x) { return (" " + minus + " ").includes(x[0]); });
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

// "Instituto" era un bloque de los horarios antiguos, no una asignatura
const NO_ES_ASIGNATURA = /^(instituto|insti|colegio|cole|escuela|clases?)$/i;

// Las asignaturas que se ofrecen para rellenar el horario, según lo que estudias. Primero las tuyas
function asignaturasParaHorario() {
  const mias = (estado.misAsignaturas || []).filter(function (a) {
    const esActividad = (estado.horario || []).some(function (b) { return b.titulo === a && ["deporte", "musica", "descanso", "otro"].includes(b.tipo); }) ||
      actividadesAntiguas().some(function (b) { return b.titulo === a; });   // crear-horario.js
    return !esPalabraTodas(a) && !NO_ES_ASIGNATURA.test(a) && !esActividad;
  });
  const nivel = estado.nivel || "todos";
  let otras = nivel === "fp" ? ["Inglés", "Tutoría"] : [];
  if (nivel === "eso" || nivel === "todos") otras = otras.concat(FICHAS.slice(0, 18).map(function (f) { return f[0]; }));
  if (nivel === "bachillerato" || nivel === "todos") otras = otras.concat(ASIGNATURAS["Bachillerato"]);
  // Sin dos piezas iguales: si ya tienes "Mates", no sale también "Matemáticas"
  const cortos = [];
  return mias.concat(otras).filter(function (a) {
    const corto = fichaAsig(a).corto.toLowerCase();
    if (cortos.includes(corto)) return false;
    cortos.push(corto);
    return true;
  });
}
