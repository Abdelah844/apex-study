// =====================================================
// APIX STUDY · CREAR EL HORARIO
// Hay dos formas:
//   1. Con una foto o captura (foto-horario.js la lee).
//   2. Tocando: Apix pregunta "¿qué tienes el lunes a 1ª?" y tú vas pulsando asignaturas.
// Las dos acaban en la misma pantalla, donde se corrige lo que haga falta.
// =====================================================

const SIN_CLASE = "-";   // esa hora no hay clase

// Lo que se está rellenando. No se guarda en tu horario hasta que pulsas el botón final
let borrador = null;

function borradorVacio(filas) {
  const celdas = [];
  for (let f = 0; f < filas; f++) celdas.push(["", "", "", "", ""]);
  return { celdas: celdas, horas: null, cursor: { f: 0, d: 0 }, hechas: [], empezo: Date.now(), deFoto: false, escribiendo: false };
}

// ---------- 1. EMPEZAR ----------
function tarjetaCrearHorario() {
  return '<div class="card stack crear-horario">' + apixSVG("anima", "lg") +
    '<h2>Hazle una foto a tu horario</h2>' +
    '<p class="muted">Yo lo leo y lo pongo aquí. También vale una captura o un PDF.</p>' +
    '<button class="btn" data-act="foto-horario">📷 Foto o captura</button>' +
    '<button class="btn-sec full" data-act="horario-a-mano">👆 Ponerlo tocando · 1 minuto</button>' +
    '<p class="muted small">La foto no sale de tu móvil.</p></div>' +
    '<input type="file" id="hoArchivo" accept="image/*,application/pdf" hidden>';
}

// ---------- 2. LA FOTO ----------
let trabajadorFoto = null;
const OPCIONES_LECTOR = {};   // vacías: Tesseract se descarga solo la primera vez

async function leerPalabras(lienzo) {
  if (!trabajadorFoto) {
    await cargarScript(TESSERACT_URL);   // lector.js
    trabajadorFoto = await window.Tesseract.createWorker(OPCIONES_LECTOR.idioma || "spa", 1, OPCIONES_LECTOR);
    await trabajadorFoto.setParameters({ tessedit_pageseg_mode: "11" });   // 11 = palabras sueltas, como en una tabla
  }
  return (await trabajadorFoto.recognize(lienzo)).data.words;
}

// Convierte el archivo elegido en una imagen (de un PDF, la página que toque)
async function abrirImagen(archivo, pagina) {
  if (tipoArchivo(archivo.name, archivo.type) === "pdf") {
    await cargarScript(PDFJS_URL);
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    const pdf = await window.pdfjsLib.getDocument({ data: await archivo.arrayBuffer() }).promise;
    const hoja = await pdf.getPage(Math.min(pagina || 1, pdf.numPages));
    const vista = hoja.getViewport({ scale: 2000 / hoja.getViewport({ scale: 1 }).width });
    const lienzo = document.createElement("canvas");
    lienzo.width = vista.width; lienzo.height = vista.height;
    await hoja.render({ canvasContext: lienzo.getContext("2d"), viewport: vista }).promise;
    return { img: lienzo, paginas: pdf.numPages };
  }
  const img = new Image();
  img.src = URL.createObjectURL(archivo);
  await img.decode();
  return { img: img, paginas: 1 };
}

async function leerFotoHorario(archivo, pagina) {
  pantallaLeyendo();
  try {
    const abierta = await abrirImagen(archivo, pagina);
    ensenarFoto(abierta.img);
    const lista = asignaturasParaHorario().map(function (nombre) {
      const f = FICHAS.find(function (x) { return x[0] === nombre; });
      return { nombre: nombre, siglas: f ? f[4].split(" ").filter(Boolean) : [sinTildes(nombreCorto(nombre))] };
    });
    const paso = function (t) { if ($("leTexto")) $("leTexto").textContent = t; };
    let img = abierta.img, leido = null;
    for (let vuelta = 0; vuelta < 4 && !leido; vuelta++) {
      if (vuelta === 1 && abierta.paginas > 1) break;   // PDF de varias páginas: seguramente no es esta
      if (vuelta) { paso("Girando la foto…"); img = girarFoto(img); }
      if (!$("leTexto")) return;
      leido = await horarioDeFoto(img, lista, leerPalabras, paso);
    }
    if (trabajadorFoto) { trabajadorFoto.terminate(); trabajadorFoto = null; }   // libera memoria del móvil
    if (!$("leTexto")) return;   // ha cerrado mientras leía
    const cuantas = leido ? leido.celdas.reduce(function (n, f) { return n + f.filter(Boolean).length; }, 0) : 0;
    if (cuantas < 5) { fotoNoLeida(abierta.paginas, archivo); return; }
    borrador = borradorVacio(0);
    borrador.celdas = leido.celdas;
    borrador.horas = leido.tramos;   // null si en la hoja no ponía las horas: se preguntan al final
    borrador.deFoto = true;
    repartirColores(leido.celdas.reduce(function (s, f) { return s.concat(f); }, []).filter(function (n, i, t) { return n && t.indexOf(n) === i; }));
    borrador.leidas = cuantas;
    borrador.cursor = siguienteVacia(null);
    pintarRellenar();
  } catch (e) {
    if ($("leTexto")) fotoNoLeida(1, archivo, e.message);
  }
}

function pantallaLeyendo() {
  mostrarCapa('<div class="msg leyendo">' + apixSVG("estudia", "lg") + '<h1>Leyendo…</h1>' +
    '<div class="foto-leyendo" id="leFoto"><i></i></div>' +
    '<p id="leTexto" aria-live="polite">Abriendo la foto…</p>' +
    '<p class="muted small">La primera vez tarda un poco más.</p>' +
    '<button class="btn-txt" data-act="cerrar-capa">Cancelar</button></div>');
}

// Enseña la foto en pequeño mientras se lee
function ensenarFoto(img) {
  if (!$("leFoto")) return;
  const lienzo = document.createElement("canvas");
  lienzo.width = 560;
  lienzo.height = Math.min(760, Math.round(560 * img.height / img.width));
  lienzo.getContext("2d").drawImage(img, 0, 0, 560, Math.round(560 * img.height / img.width));
  $("leFoto").prepend(lienzo);
}

let archivoHorario = null;
function fotoNoLeida(paginas, archivo, error) {
  archivoHorario = archivo;
  mostrarCapa('<div class="msg">' + apixSVG("cuida", "lg") + '<h1>No lo leo bien</h1>' +
    (paginas > 1 ? '<p>Tu PDF tiene ' + paginas + ' páginas. ¿En cuál está tu clase?</p>' +
      '<label class="f" style="width:100%">Página<input type="number" id="lePagina" min="1" max="' + paginas + '" value="2" inputmode="numeric"></label>' +
      '<button class="btn" data-act="otra-pagina">Leer esa página</button>'
      : '<p>' + (error && /internet/.test(error) ? esc(error) : 'Prueba con una captura, o con la hoja entera, recta y con buena luz. A mano escrito no lo entiendo.') + '</p>' +
      '<button class="btn" data-act="foto-horario">📷 Probar con otra</button>') +
    '<button class="btn-sec full" data-act="horario-a-mano">👆 Ponerlo tocando · 1 minuto</button>' +
    '<button class="btn-txt" data-act="cerrar-capa">Ahora no</button></div>' +
    '<input type="file" id="hoArchivo2" accept="image/*,application/pdf" hidden>');
}

// ---------- 3. RELLENAR ----------
// Busca la siguiente casilla vacía: primero hacia abajo en el mismo día y luego los días siguientes
function siguienteVacia(desde) {
  const filas = borrador.celdas.length, total = filas * 5;
  const inicio = desde ? desde.d * filas + desde.f + 1 : 0;
  for (let i = 0; i < total; i++) {
    const n = (inicio + i) % total;
    const f = n % filas, d = Math.floor(n / filas);
    if (!borrador.celdas[f][d]) return { f: f, d: d };
  }
  return null;   // no queda ninguna
}

function vaciasBorrador() {
  return borrador.celdas.reduce(function (n, fila) { return n + fila.filter(function (c) { return !c; }).length; }, 0);
}

function pintarRellenar() {
  const b = borrador, c = b.cursor;
  const faltan = vaciasBorrador();
  // La pregunta de arriba
  let arriba = b.editando ? "Cambiar clases" : "¿Está bien?", abajo = "Toca una casilla para cambiarla";
  if (c) {
    arriba = DIAS[c.d];
    abajo = (c.f + 1) + "ª hora";
    if (b.horas) abajo += " · " + horaTexto(b.horas[c.f].inicio);
  }
  let rejilla = DIAS_CORTOS.slice(0, 5).map(function (l, d) { return '<span class="mini-dia' + (c && c.d === d ? ' on' : '') + '">' + l + '</span>'; }).join("");
  b.celdas.forEach(function (fila, f) {
    fila.forEach(function (a, d) {
      const aqui = c && c.f === f && c.d === d;
      const ficha = a && a !== SIN_CLASE ? fichaAsig(a) : null;
      rejilla += '<button class="mini-celda' + (ficha ? ' llena' : '') + (aqui ? ' aqui' : '') + '" data-act="ir-casilla" data-f="' + f + '" data-d="' + d + '"' +
        (ficha ? ' style="--k:' + ficha.color + '"' : '') + ' aria-label="' + DIAS[d] + ', ' + (f + 1) + 'ª: ' + (ficha ? esc(a) : a === SIN_CLASE ? 'sin clase' : 'vacía') + '">' +
        (ficha ? '<span aria-hidden="true">' + ficha.icono + '</span>' + esc(ficha.corto) : a === SIN_CLASE ? '–' : aqui ? '?' : '') + '</button>';
    });
  });
  const lista = asignaturasParaHorario();
  // Las que ha leído en la foto y no estaban en tu lista también salen para elegir
  for (const fila of b.celdas) for (const a of fila) if (a && a !== SIN_CLASE && !lista.includes(a)) lista.unshift(a);
  const largas = estado.nivel === "fp" || lista.length < 9;
  const teclas = lista.map(function (a) {
    const f = fichaAsig(a), conocida = FICHAS.some(function (x) { return x[0] === a; });
    return '<button class="tecla" data-act="poner-asig" data-a="' + esc(a) + '" style="--k:' + f.color + '" aria-label="' + esc(a) + '"><span aria-hidden="true">' + f.icono + '</span><b>' + esc(conocida ? f.corto : a) + '</b></button>';
  }).join("");

  mostrarCapa('<div class="rellenar">' +
    '<div class="rellenar-arriba"><button class="icon-btn" data-act="salir-rellenar" aria-label="Salir">✕</button>' +
    '<div class="pregunta" aria-live="polite"><p class="label">' + (c ? (b.deFoto ? (faltan === 1 ? "Falta 1 clase" : "Faltan " + faltan + " clases") : "¿Qué tienes?") : (b.deFoto ? "He leído " + b.leidas + " clases" : b.editando ? "Tu horario" : "¡Semana completa!")) + '</p>' +
    '<h1>' + arriba + '</h1><p>' + abajo + '</p></div>' +
    '<button class="icon-btn" data-act="deshacer-casilla" aria-label="Deshacer"' + (b.hechas.length ? '' : ' disabled') + '>↩</button></div>' +
    '<div class="mini">' + rejilla + '</div>' +
    (c ? '<div class="teclas' + (largas ? ' largas' : '') + '">' + teclas + '<button class="tecla otra" data-act="otra-asig" aria-label="Otra asignatura"><span aria-hidden="true">＋</span><b>Otra</b></button></div>' +
      (b.escribiendo ? '<div class="row otra-caja"><input id="reOtra" maxlength="40" placeholder="Nombre de la asignatura" aria-label="Nombre de la asignatura"><button class="btn auto" data-act="poner-otra">Poner</button></div>' : '') +
      '<div class="dos">' + (b.editando ? '<button class="btn-sec" data-act="poner-hueco">Quitar clase</button><button class="btn-sec" data-act="terminar-rellenar">Listo</button>'
        : '<button class="btn-sec" data-act="poner-hueco">Hora libre</button><button class="btn-sec" data-act="acabar-dia">Fin del ' + DIAS[c.d].toLowerCase() + ' ›</button>') + '</div>'
      : '<div class="stack fin-rellenar"><div class="chips centro">' +
        (b.celdas.length < 12 ? '<button class="chip" data-act="mas-horas">＋ ' + (b.celdas.length + 1) + 'ª hora</button>' : '') +
        (b.horas ? '<button class="chip" data-act="cambiar-horas">🕐 Cambiar horas</button>' : '') +
        (b.editando ? '<button class="chip" data-act="foto-horario">📷 Otra foto</button>' : '') + '</div>' +
        '<button class="btn" data-act="terminar-rellenar">' + (b.editando ? "Guardar" : b.horas ? "Sí, está bien" : "Siguiente") + '</button></div>') +
    '</div>');
  if ($("reOtra")) $("reOtra").focus();
}

// Pone algo en la casilla donde está el cursor y pasa a la siguiente
function ponerEnCasilla(valor) {
  const c = borrador.cursor;
  if (!c) return;
  borrador.hechas.push({ f: c.f, d: c.d, antes: borrador.celdas[c.f][c.d] });
  borrador.celdas[c.f][c.d] = valor;
  borrador.escribiendo = false;
  borrador.cursor = siguienteVacia(c);
  vibrar(12);
  pintarRellenar();
}

// ---------- 4. LAS HORAS ----------
// Lo que puede durar el recreo según la hora de entrar y de salir, con clases de 45 a 60 minutos.
// De 8:15 a 14:15 con 6 clases: clases de 55 y recreo de 30, o clases de 50 y recreo de 60
function recreosPosibles(entra, sale, clases) {
  return [55, 60, 50, 45].map(function (dura) { return { dura: dura, recreo: sale - entra - dura * clases }; })
    .filter(function (x) { return x.recreo >= 0 && x.recreo <= 75; });
}

// Reparte las horas del día. tras = después de qué clases hay recreo ([3], o [2, 4] si hay dos)
function repartirHoras(entra, sale, clases, tras, recreo) {
  const posibles = recreosPosibles(entra, sale, clases);
  // Lo más normal es un recreo de 20 a 40 minutos
  const normal = posibles.find(function (x) { return x.recreo >= 15 && x.recreo <= 40; });
  const elegido = posibles.find(function (x) { return x.recreo === recreo; }) || normal || posibles[0];
  const dura = elegido ? elegido.dura : Math.max(5, Math.floor((sale - entra) / clases / 5) * 5);
  let queda = elegido ? elegido.recreo : 0;
  const horas = [];
  let m = entra;
  for (let i = 1; i <= clases; i++) {
    horas.push({ inicio: m, fin: m + dura });
    m += dura;
    if (tras.includes(i)) {
      const este = i === tras[tras.length - 1] ? queda : Math.ceil(queda / tras.length / 5) * 5;   // si hay dos, se reparten
      m += este;
      queda -= este;
    }
  }
  return horas;
}

// Minutos → "8:15"
function horaTexto(min) { return Math.floor(min / 60) + ":" + String(min % 60).padStart(2, "0"); }
// Minutos → "08:15" (como se guarda)
function horaGuardada(min) { return String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0"); }

let horasElegidas = { entra: null, sale: null, tras: [3], recreo: null, ajustar: false, aMano: false };

function pintarHoras() {
  const h = horasElegidas, n = borrador.celdas.length;
  const chip = function (que, min) { return '<button class="chip' + (h[que] === min ? ' on' : '') + '" data-act="elegir-hora" data-q="' + que + '" data-m="' + min + '" aria-pressed="' + (h[que] === min) + '">' + horaTexto(min) + '</button>'; };
  const otra = function (que, lista) {
    const fuera = h[que] !== null && !lista.includes(h[que]);
    return '<label class="chip otra-hora' + (fuera ? ' on' : '') + '">' + (fuera ? horaTexto(h[que]) : 'Otra') + '<input type="time" data-hora="' + que + '" aria-label="Otra hora"></label>';
  };
  const entradas = [480, 490, 495, 500, 505, 510, 540];
  const centro = (h.entra || 495) + n * 55 + 30;   // lo más normal: clases de 55 y media hora de recreo
  const salidas = [-15, -10, -5, 0, 5, 10, 15].map(function (x) { return centro + x; });
  mostrarCapa('<div class="msg horas"><h1>¿A qué hora entras?</h1><div class="chips cuatro">' + entradas.map(function (m) { return chip("entra", m); }).join("") + otra("entra", entradas) + '</div>' +
    (h.entra !== null ? '<h1>¿Y sales?</h1><div class="chips cuatro">' + salidas.map(function (m) { return chip("sale", m); }).join("") + otra("sale", salidas) + '</div>' : '') +
    (h.entra !== null && h.sale !== null ? resumenHoras() : '') + '</div>');
}

// Cómo quedan las clases, para comprobarlo de un vistazo
function resumenHoras() {
  const h = horasElegidas, n = borrador.celdas.length;
  if (!h.aMano) borrador.horas = repartirHoras(h.entra, h.sale, n, h.tras.filter(function (t) { return t < n; }), h.recreo);
  const lista = borrador.horas;
  const caja = function (i, que) { return '<input type="time" data-tramo="' + i + '" data-que="' + que + '" value="' + horaGuardada(lista[i][que]) + '" aria-label="' + (que === "inicio" ? "Empieza" : "Termina") + ' la ' + (i + 1) + 'ª">'; };
  let html = '<div class="card horas-lista">' + lista.map(function (x, i) {
    const hueco = lista[i + 1] ? lista[i + 1].inicio - x.fin : 0;
    return '<div><b>' + (i + 1) + 'ª</b>' + (h.ajustar ? '<span class="horas-cajas">' + caja(i, "inicio") + caja(i, "fin") + '</span>' : '<span>' + horaTexto(x.inicio) + ' – ' + horaTexto(x.fin) + '</span>') + '</div>' +
      (hueco > 0 ? '<div class="recreo-linea">Recreo de ' + hueco + ' min</div>' : '');
  }).join("") + '</div>';
  if (h.ajustar) {
    const posibles = recreosPosibles(h.entra, h.sale, n);
    html += '<p class="label">Recreo después de la (puede haber dos)</p><div class="chips centro">' + lista.slice(0, -1).map(function (x, i) {
      return '<button class="chip' + (h.tras.includes(i + 1) ? ' on' : '') + '" data-act="recreo-tras" data-n="' + (i + 1) + '" aria-pressed="' + h.tras.includes(i + 1) + '">' + (i + 1) + 'ª</button>';
    }).join("") + '</div>' +
      (posibles.length > 1 ? '<p class="label">Cada clase dura</p><div class="chips centro">' + posibles.map(function (x) {
        return '<button class="chip' + (lista[0].fin - lista[0].inicio === x.dura ? ' on' : '') + '" data-act="recreo-dura" data-n="' + x.recreo + '">' + x.dura + ' min</button>';
      }).join("") + '</div>' : '') +
      '<p class="muted small">¿Alguna hora es distinta? Tócala: las de después se mueven solas.</p>';
  } else html += '<button class="btn-txt" data-act="ajustar-horas">No es así, cambiarlo</button>';
  return html + '<button class="btn" data-act="guardar-horario">Listo</button>';
}

// Cambia una hora suelta y mueve las siguientes lo mismo
function moverHora(i, que, min) {
  const lista = borrador.horas, mover = min - lista[i][que];
  horasElegidas.aMano = true;
  if (que === "inicio") lista[i].inicio += mover;
  lista[i].fin += mover;
  for (let k = i + 1; k < lista.length; k++) { lista[k].inicio += mover; lista[k].fin += mover; }
  pintarHoras();
}

// ---------- 5. GUARDAR ----------
// Cambia las clases por las del borrador. Las actividades (fútbol, academia…) no se tocan
function aplicarBorrador() {
  // Fuera las últimas horas si ningún día tiene clase
  while (borrador.celdas.length > 1 && borrador.celdas[borrador.celdas.length - 1].every(function (c) { return !c || c === SIN_CLASE; })) {
    borrador.celdas.pop();
    borrador.horas.pop();
  }
  // Las clases de antes de lunes a viernes. Si tienes alguna en fin de semana, no se toca
  const deDiario = function (b) { return b.tipo === "clase" && b.dia < 5; };
  const antiguas = (estado.horario || []).filter(deDiario);
  const nuevas = [], nombres = [];
  borrador.celdas.forEach(function (fila, f) {
    fila.forEach(function (a, d) {
      if (!a || a === SIN_CLASE) return;
      const inicio = horaGuardada(borrador.horas[f].inicio);
      // Si ese día y a esa hora ya tenías la misma clase, se queda con su aula
      const igual = antiguas.find(function (b) { return b.dia === d && b.inicio === inicio && b.asignatura === a; });
      const aula = igual ? igual.aula : (antiguas.find(function (b) { return b.asignatura === a && b.aula; }) || {}).aula;
      nuevas.push({ id: igual ? igual.id : nuevoId(), titulo: a, tipo: "clase", asignatura: a, dia: d, inicio: inicio, fin: horaGuardada(borrador.horas[f].fin), avisar: igual ? avisaBloque(igual) : false, aula: aula || "" });
      if (!nombres.includes(a)) nombres.push(a);
    });
  });
  for (const b of antiguas) if (avisaBloque(b)) cancelarAvisosBloque(b);
  estado.horario = (estado.horario || []).filter(function (b) { return !deDiario(b); }).concat(nuevas);
  for (const b of nuevas) programarAvisosBloque(b);
  estado.tramos = borrador.horas.map(function (h) { return { inicio: horaGuardada(h.inicio), fin: horaGuardada(h.fin) }; });
  // Las asignaturas que no conocíamos pasan a ser tuyas, y cada una con su color
  const lista = asignaturasParaHorario();
  for (const n of nombres) if (!lista.includes(n)) anadirMiAsignatura(n);
  repartirColores(nombres);
}

function guardarHorarioNuevo() {
  const primera = !(estado.horario || []).some(function (b) { return b.tipo === "clase"; });
  const segundos = Math.round((Date.now() - borrador.empezo) / 1000);
  aplicarBorrador();
  borrador = null;
  guardar(); cerrarCapa();
  diaHorario = diaParaVer();
  vistaHorario = "dia";
  vistaAgenda = "horario";
  irA("agenda");
  if (primera) confeti();
  toast(primera && segundos < 300 ? "🎉 Horario hecho en " + segundos + " segundos" : "✓ Horario guardado");
}

// ---------- 6. PASARLO A LA CLASE ----------
// El horario viaja dentro del propio enlace (después de #h=): no se guarda en ningún servidor.
// Solo lleva las clases y las horas: ni tu nombre, ni tus actividades, ni las aulas
function enlaceHorario() {
  const tramos = tramosHorario(true), nombres = [];
  let casillas = "";
  for (const t of tramos) for (let d = 0; d < 5; d++) {
    const b = estado.horario.find(function (x) { return x.tipo === "clase" && x.dia === d && x.inicio <= t.inicio && x.fin >= t.fin; });
    if (!b) { casillas += "."; continue; }
    const nombre = b.asignatura || b.titulo;
    if (!nombres.includes(nombre)) nombres.push(nombre);
    casillas += nombres.indexOf(nombre).toString(36);   // 0-9 y a-z: una letra por casilla
  }
  const datos = JSON.stringify({ t: tramos.map(function (t) { return [aMinutos(t.inicio), aMinutos(t.fin)]; }), a: nombres, c: casillas });
  const bytes = new TextEncoder().encode(datos);
  let texto = "";
  for (const b of bytes) texto += String.fromCharCode(b);
  return location.origin + location.pathname + "#h=" + btoa(texto).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Lee el horario de un enlace. Si algo no cuadra devuelve null: el enlace puede venir roto o trucado
function leerEnlaceHorario(codigo) {
  try {
    const texto = atob(codigo.replace(/-/g, "+").replace(/_/g, "/"));
    const datos = JSON.parse(new TextDecoder().decode(Uint8Array.from(texto, function (l) { return l.charCodeAt(0); })));
    const horas = datos.t.map(function (t) { return { inicio: Number(t[0]), fin: Number(t[1]) }; });
    const nombres = datos.a.map(function (n) { return String(n).trim().slice(0, 40); });
    const ordenadas = horas.every(function (h, i) { return Number.isInteger(h.inicio) && Number.isInteger(h.fin) && h.inicio < h.fin && h.fin < 1440 && (i === 0 || h.inicio >= horas[i - 1].fin); });
    if (!horas.length || horas.length > 20 || nombres.length > 36 || !nombres.every(Boolean) || !ordenadas || datos.c.length !== horas.length * 5) return null;
    const celdas = horas.map(function (h, f) {
      return [0, 1, 2, 3, 4].map(function (d) { return nombres[parseInt(datos.c[f * 5 + d], 36)] || SIN_CLASE; });
    });
    return celdas.some(function (f) { return f.some(function (a) { return a !== SIN_CLASE; }); }) ? { horas: horas, celdas: celdas } : null;
  } catch (e) { return null; }
}

async function pasarHorario() {
  const enlace = enlaceHorario(), texto = "Nuestro horario en Apix Study 📚 Ábrelo y ya lo tienes puesto:";
  try {
    if (navigator.share) { await navigator.share({ text: texto, url: enlace }); return; }
  } catch (e) {
    if (e.name === "AbortError") return;   // has cerrado la ventana de compartir
  }
  try {
    await navigator.clipboard.writeText(texto + " " + enlace);
    toast("📋 Enlace copiado. Pégalo en el grupo de clase");
  } catch (e) { toast("No he podido compartirlo en este móvil."); }
}

// Al abrir la app con el enlace de un compañero
let horarioRecibido = null;
function abrirHorarioRecibido(codigo) {
  horarioRecibido = leerEnlaceHorario(codigo);
  if (!horarioRecibido) {
    if (!estado.bienvenidaVista) abrirBienvenida();
    toast("Ese enlace de horario no está completo. Pide que te lo pasen otra vez.");
    return;
  }
  const h = horarioRecibido, cuantas = h.celdas.reduce(function (n, f) { return n + f.filter(function (a) { return a !== SIN_CLASE; }).length; }, 0);
  const yaTiene = (estado.horario || []).some(function (b) { return b.tipo === "clase"; });
  mostrarCapa('<div class="msg">' + apixSVG("celebra", "lg") + '<h1>Te han pasado un horario</h1>' +
    '<div class="mini mini-ver" aria-hidden="true">' + h.celdas.map(function (fila) {
      return fila.map(function (a) {
        const f = a === SIN_CLASE ? null : fichaAsig(a);
        return '<span class="mini-celda' + (f ? ' llena" style="--k:' + f.color + '"><span>' + f.icono + '</span>' + esc(f.corto) : '">') + '</span>';
      }).join("");
    }).join("") + '</div>' +
    '<p>' + cuantas + ' clases, de ' + horaTexto(h.horas[0].inicio) + ' a ' + horaTexto(h.horas[h.horas.length - 1].fin) + '</p>' +
    (yaTiene ? '<p class="muted small">Cambiará las clases que tienes ahora. Tus actividades se quedan.</p>' : '') +
    '<button class="btn" data-act="usar-horario">Usar este horario</button>' +
    '<button class="btn-txt" data-act="no-usar-horario">No, gracias</button></div>');
}

// Volver a abrirlo para cambiar clases
function borradorDelHorario(dia, inicio) {
  const filas = tramosHorario(true);
  borrador = borradorVacio(0);
  borrador.editando = true;
  borrador.horas = filas.map(function (t) { return { inicio: aMinutos(t.inicio), fin: aMinutos(t.fin) }; });
  borrador.celdas = filas.map(function (t) {
    return [0, 1, 2, 3, 4].map(function (d) {
      const b = estado.horario.find(function (x) { return x.tipo === "clase" && x.dia === d && x.inicio <= t.inicio && x.fin >= t.fin; });
      return b ? b.asignatura || b.titulo : SIN_CLASE;
    });
  });
  const f = filas.findIndex(function (t) { return t.inicio === inicio; });
  borrador.cursor = f >= 0 && dia < 5 ? { f: f, d: dia } : null;
}

function editarHorario(dia, inicio) {
  borradorDelHorario(dia, inicio);
  pintarRellenar();
}

// El archivo elegido y la opción "Otra" hora
document.addEventListener("change", function (ev) {
  if ((ev.target.id === "hoArchivo" || ev.target.id === "hoArchivo2") && ev.target.files.length) leerFotoHorario(ev.target.files[0], 1);
  if (ev.target.dataset.hora && ev.target.value) {
    horasElegidas[ev.target.dataset.hora] = aMinutos(ev.target.value);
    horasElegidas.aMano = false;
    pintarHoras();
  }
  if (ev.target.dataset.tramo && ev.target.value) moverHora(Number(ev.target.dataset.tramo), ev.target.dataset.que, aMinutos(ev.target.value));
});
document.addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" && ev.target.id === "reOtra") ACCIONES_CREAR["poner-otra"]();
});

// ---------- Botones ----------
const ACCIONES_CREAR = {
  "foto-horario": function () { ($("hoArchivo2") || $("hoArchivo")).click(); },
  "otra-pagina": function () { leerFotoHorario(archivoHorario, Number($("lePagina").value) || 1); },
  "horario-a-mano": function () {
    borrador = borradorVacio(6);
    pintarRellenar();
  },
  "cambiar-clases": function () { editarHorario(9, ""); },
  "salir-rellenar": function () { borrador = null; cerrarCapa(); pintar(); },
  "ir-casilla": function (b) {
    borrador.cursor = { f: Number(b.dataset.f), d: Number(b.dataset.d) };
    pintarRellenar();
  },
  "poner-asig": function (b) { ponerEnCasilla(b.dataset.a); },
  "poner-hueco": function () { ponerEnCasilla(SIN_CLASE); },
  "otra-asig": function () { borrador.escribiendo = !borrador.escribiendo; pintarRellenar(); },
  "poner-otra": function () {
    const nombre = $("reOtra").value.trim();
    if (!nombre) { $("reOtra").focus(); return; }
    anadirMiAsignatura(nombre);   // así sale ya como un botón más
    repartirColores([nombre]);
    ponerEnCasilla(nombre);
  },
  "acabar-dia": function () {
    const c = borrador.cursor;
    for (let f = c.f; f < borrador.celdas.length; f++) {
      if (borrador.celdas[f][c.d] && f !== c.f) continue;
      borrador.hechas.push({ f: f, d: c.d, antes: borrador.celdas[f][c.d] });
      borrador.celdas[f][c.d] = SIN_CLASE;
    }
    borrador.escribiendo = false;
    borrador.cursor = siguienteVacia({ f: borrador.celdas.length - 1, d: c.d });
    pintarRellenar();
  },
  "deshacer-casilla": function () {
    const u = borrador.hechas.pop();
    if (!u) return;
    borrador.celdas[u.f][u.d] = u.antes;
    borrador.cursor = { f: u.f, d: u.d };
    pintarRellenar();
  },
  "cambiar-horas": function () {
    const horas = borrador.horas;
    horasElegidas = { entra: horas[0].inicio, sale: horas[horas.length - 1].fin, tras: [], recreo: null, ajustar: true, aMano: true };
    horas.forEach(function (h, i) { if (horas[i + 1] && horas[i + 1].inicio > h.fin) horasElegidas.tras.push(i + 1); });   // dónde hay recreo
    pintarHoras();
  },
  "mas-horas": function () {
    const horas = borrador.horas;
    if (horas) {   // la nueva empieza cuando acaba la última y dura lo mismo
      const u = horas[horas.length - 1];
      horas.push({ inicio: u.fin, fin: u.fin + u.fin - u.inicio });
    }
    borrador.celdas.push(["", "", "", "", ""]);
    borrador.cursor = { f: borrador.celdas.length - 1, d: 0 };
    pintarRellenar();
  },
  "terminar-rellenar": function () {
    if (borrador.horas) { guardarHorarioNuevo(); return; }
    horasElegidas = { entra: null, sale: null, tras: [3], recreo: null, ajustar: false, aMano: false };
    pintarHoras();
  },
  "elegir-hora": function (b) {
    const h = horasElegidas;
    h[b.dataset.q] = Number(b.dataset.m);
    h.aMano = false;
    if (b.dataset.q === "entra") h.sale = null;
    pintarHoras();
  },
  "ajustar-horas": function () { horasElegidas.ajustar = true; pintarHoras(); },
  "recreo-tras": function (b) {
    const h = horasElegidas, n = Number(b.dataset.n);
    // Tocar uno marcado lo quita; si ya hay dos, sale el primero
    h.tras = h.tras.includes(n) ? h.tras.filter(function (t) { return t !== n; }) : h.tras.concat([n]).slice(-2);
    h.tras.sort();
    if (!h.tras.length) h.tras = [n];
    h.aMano = false;
    pintarHoras();
  },
  "recreo-dura": function (b) { horasElegidas.recreo = Number(b.dataset.n); horasElegidas.aMano = false; pintarHoras(); },
  "guardar-horario": function () { guardarHorarioNuevo(); },
  "usar-horario": function () {
    borrador = borradorVacio(0);
    borrador.celdas = horarioRecibido.celdas;
    borrador.horas = horarioRecibido.horas;
    horarioRecibido = null;
    guardarHorarioNuevo();
    if (!estado.bienvenidaVista) abrirBienvenida();   // es nuevo: ahora Apix se presenta
  },
  "no-usar-horario": function () {
    horarioRecibido = null;
    cerrarCapa();
    if (!estado.bienvenidaVista) abrirBienvenida();
  }
};
