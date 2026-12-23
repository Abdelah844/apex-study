// =====================================================
// APIX STUDY · CREAR EL HORARIO
// 1. Eliges tus horas: a qué hora empieza y acaba cada clase.
// 2. Eliges tus clases: tocas una asignatura y va al hueco que parpadea, que pasa solo al siguiente.
// Las mismas dos pantallas sirven para cambiarlo después.
// =====================================================

const SIN_CLASE = "-";   // esa hora la tienes libre

// Lo que se está haciendo. No se guarda en tu horario hasta que pulsas "Listo":
//   horas: [{ inicio, fin, puesto }] en minutos. puesto = la has elegido tú, así que no se cambia sola
//   celdas: una fila por hora, con sus 5 días
//   cursor: el hueco que parpadea { f, d } · antes: copias para deshacer · cambiado: si has tocado algo
let borrador = null;

// ---------- 1. EL BORRADOR ----------
// Sin celdas: semana vacía, empezando por el lunes. Con celdas: un horario que ya está hecho
function borradorNuevo(horas, celdas) {
  borrador = {
    horas: horas,
    celdas: celdas || horas.map(function () { return ["", "", "", "", ""]; }),
    cursor: celdas ? null : { f: 0, d: 0 },
    antes: [],
    cambiado: false,
    empezo: Date.now()
  };
}

// De la 7ª hora en adelante no se pregunta cada día: la pones solo si la tienes
function filasNormales() { return Math.min(6, borrador.horas.length); }

// El siguiente hueco: hacia abajo en el mismo día y luego los días siguientes. null = semana completa
function siguienteVacia(desde) {
  const filas = filasNormales(), total = filas * 5;
  const inicio = desde ? desde.d * filas + desde.f + 1 : 0;
  for (let i = 0; i < total; i++) {
    const n = (inicio + i) % total;
    const f = n % filas, d = Math.floor(n / filas);
    if (!borrador.celdas[f][d]) return { f: f, d: d };
  }
  return null;
}

// Pone una asignatura (o hora libre) en el hueco y pasa al siguiente
function ponerEnHueco(valor) {
  const b = borrador, c = b.cursor;
  if (!c) return;
  b.antes.push(JSON.stringify({ celdas: b.celdas, cursor: c }));
  b.cambiado = true;
  const opcional = c.f >= filasNormales(), corregir = b.celdas[c.f][c.d] || opcional;
  b.celdas[c.f][c.d] = opcional && valor === SIN_CLASE ? "" : valor;
  b.cursor = siguienteVacia(corregir ? null : c);   // al corregir, vuelve a donde ibas
}

function deshacer() {
  if (!borrador.antes.length) return false;
  Object.assign(borrador, JSON.parse(borrador.antes.pop()));
  return true;
}

// ---------- 2. TUS HORAS ----------
// Minutos → "8:15"
function horaTexto(min) { return Math.floor(min / 60) + ":" + String(min % 60).padStart(2, "0"); }
// Minutos → "08:15" (como se guarda)
function horaGuardada(min) { return String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0"); }

// Un día normal, para no empezar con la hoja en blanco
const HORAS_NORMALES = [[495, 550], [550, 605], [605, 660], [690, 745], [745, 800], [800, 855]];

// Las horas con las que se empieza: las que ya tenías o las de un día normal
function horasDeSalida() {
  const tramos = tramosHorario(true);
  if (tramos.length > 2) return tramos.map(function (t) { return { inicio: aMinutos(t.inicio), fin: aMinutos(t.fin), puesto: "fin" }; });
  const mover = tramos.length ? aMinutos(tramos[0].inicio) - 495 : 0;   // el bloque "Instituto" de antes solo dice cuándo entras
  return HORAS_NORMALES.map(function (x) { return { inicio: x[0] + mover, fin: x[1] + mover }; });
}

// Cambia una hora. que = "inicio" o "fin". Las de debajo que no has elegido tú se ponen a continuación
function cambiarHora(i, que, min) {
  const h = borrador.horas, x = h[i], dura = x.fin - x.inicio;
  if (x[que] === min) return;
  const recreos = h.map(function (y, k) { return k ? y.inicio - h[k - 1].fin : 0; });
  borrador.cambiado = true;
  x[que] = min;
  if (x.puesto !== "fin") {
    if (que === "inicio") x.fin = min + dura;   // aún no has elegido cuándo acaba: se mueve entera
    x.puesto = que;
  }
  if (x.fin <= x.inicio) return;
  for (let k = i + 1; k < h.length && !h[k].puesto; k++) {
    const larga = i === 0 ? x.fin - x.inicio : h[k].fin - h[k].inicio;   // la primera dice cuánto dura una clase
    h[k].inicio = h[k - 1].fin + recreos[k];
    h[k].fin = h[k].inicio + larga;
  }
}

function anadirHora() {
  const u = borrador.horas[borrador.horas.length - 1];
  borrador.horas.push({ inicio: u.fin, fin: u.fin + u.fin - u.inicio });
  borrador.celdas.push(["", "", "", "", ""]);
  borrador.cambiado = true;
}

// Las pone de la más temprana a la más tarde, cada una con sus clases
function ordenarHoras() {
  const b = borrador;
  const orden = b.horas.map(function (x, i) { return i; }).sort(function (a, c) { return b.horas[a].inicio - b.horas[c].inicio; });
  const horas = b.horas, celdas = b.celdas;
  b.horas = orden.map(function (i) { return horas[i]; });
  b.celdas = orden.map(function (i) { return celdas[i]; });
  b.antes = [];   // las filas pueden ser otras: ya no se puede deshacer lo anterior
}

// Qué está mal en las horas, o "" si están bien
function falloEnHoras() {
  const h = borrador.horas;
  for (let i = 0; i < h.length; i++) {
    if (h[i].fin <= h[i].inicio) return "La " + (i + 1) + "ª tiene que acabar después de empezar";
    if (h[i].fin >= 1440) return "La " + (i + 1) + "ª acaba demasiado tarde";
    if (i && h[i].inicio < h[i - 1].fin) return "La " + (i + 1) + "ª empieza antes de que acabe la " + i + "ª";
  }
  return "";
}

function tarjetaCrearHorario() {
  return '<div class="card stack crear-horario">' + apixSVG("anima", "lg") +
    '<h2>Pon tu horario</h2>' +
    '<p class="muted">Lo más rápido: ChatGPT o Gemini lo lee de una foto y tú solo lo pegas.</p>' +
    '<button class="btn" data-act="pegar-pantalla">Pegar horario</button>' +
    '<button class="btn-sec full" data-act="horario-a-mano">Ponerlo a mano</button></div>';
}

function cabeceraCreador(texto) {
  return '<div class="creador-arriba" id="creArriba"><div class="grow" id="creTexto" aria-live="polite" aria-atomic="true">' + texto + '</div>' +
    '<button class="icon-btn" data-act="salir-rellenar" aria-label="Salir">✕</button></div>';
}

function pintarHoras() {
  const caja = function (i, que) {
    return '<input type="time" data-i="' + i + '" data-que="' + que + '" value="' + horaGuardada(borrador.horas[i][que]) + '" aria-label="' + (que === "inicio" ? "Empieza" : "Acaba") + ' la ' + (i + 1) + 'ª">';
  };
  mostrarCapa('<div class="creador">' + cabeceraCreador('<h1>Tus horas</h1><p>Toca una hora para cambiarla</p>') +
    '<div class="creador-horas" id="creHoras">' + borrador.horas.map(function (x, i) {
      return '<div class="hora-fila"><b>' + (i + 1) + 'ª</b>' + caja(i, "inicio") + '<span>a</span>' + caja(i, "fin") +
        '<button class="icon-btn" data-act="quitar-hora" data-i="' + i + '" aria-label="Quitar la ' + (i + 1) + 'ª">✕</button></div>';
    }).join("") + '<button class="btn-sec full" data-act="mas-hora">＋ Añadir hora</button></div>' +
    '<button class="btn" data-act="horas-listas">Siguiente</button></div>');
}

// Al elegir una hora en el reloj del móvil. No se vuelve a pintar todo, porque se cerraría el reloj
document.addEventListener("change", function (ev) {
  const caja = ev.target;
  if (!caja.closest || !caja.closest("#creHoras")) return;
  const i = Number(caja.dataset.i), que = caja.dataset.que;
  if (caja.value) cambiarHora(i, que, aMinutos(caja.value));
  else caja.value = horaGuardada(borrador.horas[i][que]);   // si la borras, vuelve la que había
  for (const otra of document.querySelectorAll("#creHoras input")) {
    if (otra !== caja) otra.value = horaGuardada(borrador.horas[otra.dataset.i][otra.dataset.que]);
  }
});

// ---------- 3. TUS CLASES ----------
// Cómo está la pantalla: las asignaturas de abajo, si cambias un horario ya hecho y si escribes una nueva
let creador = null;

function empezarHorario() {
  borradorNuevo(horasDeSalida());
  creador = { editando: false };
  pintarHoras();
}

function editarHorario(dia, inicio) {
  // Con menos de 3 horas no es un horario de clases: es un bloque suelto, como "Instituto"
  if (tramosHorario(true).length < 3) { empezarHorario(); return; }
  borradorDelHorario(dia, inicio);
  creador = { editando: true };
  abrirClases();
}

function abrirClases() {
  if (!creador.piezas) {
    // Al cambiar un horario, delante van las asignaturas que ya tienes puestas
    const puestas = [];
    for (const fila of borrador.celdas) for (const a of fila) if (a && a !== SIN_CLASE && !puestas.includes(a)) puestas.push(a);
    creador.piezas = puestas.concat(asignaturasParaHorario().filter(function (a) { return !puestas.includes(a); }));
  }
  creador.escribiendo = false;
  creador.pintado = {};
  repartirColores(creador.piezas);
  mostrarCapa('<div class="creador" id="creTodo">' + cabeceraCreador("") +
    '<div class="creador-arriba" id="creNueva" hidden><input class="grow" id="reOtra" maxlength="40" placeholder="Nombre de la asignatura" aria-label="Nombre de la asignatura" autocomplete="off">' +
    '<button class="btn auto" data-act="poner-otra">Poner</button><button class="icon-btn" data-act="salir-rellenar" aria-label="Cancelar">✕</button></div>' +
    '<div class="creador-tabla" id="creTabla"></div><div class="creador-piezas"><div id="crePiezas"></div></div><div class="creador-pie" id="crePie"></div></div>');
  pintarCreador();
}

// Solo cambia lo que es distinto: así las asignaturas no vuelven arriba si habías bajado
function pintarParte(id, html) {
  if (creador.pintado[id] === html) return;
  creador.pintado[id] = html;
  $(id).innerHTML = html;
}

function pintarCreador() {
  const texto = textoCreador(), tabla = $("creTabla");
  // Para que quepa todo: con más asignaturas o más horas, las filas son más bajas
  $("creTodo").style.setProperty("--filas", Math.min(4, Math.max(3, Math.ceil(creador.piezas.length / 4))));
  $("creTodo").style.setProperty("--horas", borrador.horas.length);
  const dentro = tabla.contains(document.activeElement);
  $("creArriba").hidden = creador.escribiendo;
  $("creNueva").hidden = !creador.escribiendo;
  pintarParte("creTexto", '<h1>' + texto[0] + '</h1><p>' + texto[1] + '</p>');
  pintarParte("creTabla", tablaCreador());
  pintarParte("crePiezas", piezasCreador());
  pintarParte("crePie", pieCreador());
  // Para quien usa teclado o lector de pantalla: no perder el sitio al redibujar
  const aqui = tabla.querySelector(".aqui");
  if (dentro && aqui) aqui.focus();
}

// En FP, al principio, aún no has escrito tus módulos: solo están Inglés y Tutoría
function pocasPiezas() { return creador.piezas.length < 3; }

// Lo que pone arriba: [grande, pequeño]
function textoCreador() {
  const b = borrador, c = b.cursor;
  if (c) {
    const hueco = pocasPiezas() ? "Toca «＋ Otra» y escríbela" : "Toca la que tienes";
    return [DIAS[c.d] + ", " + horaTexto(b.horas[c.f].inicio), b.celdas[c.f][c.d] ? "Toca otra para cambiarla" : hueco];
  }
  if (creador.editando) return ["Tu horario", b.cambiado ? "¿Algo más? Si no, pulsa Listo" : "Toca lo que quieras cambiar"];
  return ["¡Ya está!", "Si algo está mal, tócalo"];
}

function tablaCreador() {
  const b = borrador;
  let html = '<span></span>' + DIAS_CORTOS.slice(0, 5).map(function (l, d) { return '<span class="creador-dia' + (b.cursor && b.cursor.d === d ? ' on' : '') + '">' + l + '</span>'; }).join("");
  b.horas.forEach(function (x, f) {
    const recreo = f > 0 && x.inicio > b.horas[f - 1].fin ? " tras-recreo" : "";
    html += '<button class="creador-hora' + recreo + '" data-act="cambiar-horas" aria-label="Cambiar las horas. La ' + (f + 1) + 'ª es de ' + horaTexto(x.inicio) + ' a ' + horaTexto(x.fin) + '">' + horaTexto(x.inicio) + '<small>' + horaTexto(x.fin) + '</small></button>';
    for (let d = 0; d < 5; d++) html += casillaCreador(f, d, recreo);
  });
  return html;
}

// ¿Esta clase sigue en la hora de abajo? Entonces las dos se ven como un solo bloque
function sigueAbajo(f, d) {
  const b = borrador, c = b.cursor;
  if (f < 0 || f + 1 >= b.celdas.length) return false;
  const a = b.celdas[f][d];
  if (!a || a === SIN_CLASE || b.celdas[f + 1][d] !== a || b.horas[f + 1].inicio !== b.horas[f].fin) return false;
  return !(c && c.d === d && (c.f === f || c.f === f + 1));   // la que estás cambiando va suelta
}

function casillaCreador(f, d, recreo) {
  const b = borrador, c = b.cursor, a = b.celdas[f][d];
  const aqui = c && c.f === f && c.d === d, opcional = f >= filasNormales();
  const ficha = a && a !== SIN_CLASE ? fichaAsig(a) : null;
  let largo = 1;   // cuántas horas seguidas, para poner el nombre en el centro
  while (sigueAbajo(f + largo - 1, d)) largo++;
  let dentro = aqui ? "?" : opcional ? "+" : "";
  if (a === SIN_CLASE) dentro = "Libre";
  if (ficha) dentro = '<b>' + esc(ficha.corto) + '</b>';
  return '<button class="casilla' + recreo + (ficha ? ' llena' : '') + (a === SIN_CLASE ? ' libre' : '') + (opcional ? ' opcional' : '') + (aqui ? ' aqui' : '') +
    (sigueAbajo(f, d) ? ' une-abajo' : '') + (sigueAbajo(f - 1, d) ? ' une-arriba' : '') + '" data-act="ir-casilla" data-f="' + f + '" data-d="' + d + '"' +
    (ficha ? ' style="--k:' + ficha.color + ';--largo:' + largo + '"' : '') +
    ' aria-label="' + DIAS[d] + ', ' + horaTexto(b.horas[f].inicio) + ': ' + (ficha ? esc(a) : a === SIN_CLASE ? 'libre' : 'vacía') + '">' + dentro + '</button>';
}

function piezasCreador() {
  const b = borrador;
  if (b.cursor) {
    return creador.piezas.map(function (a) {
      const f = fichaAsig(a);
      return '<button class="pieza" data-act="poner-asig" data-a="' + esc(a) + '" style="--k:' + f.color + '" aria-label="' + esc(a) + '">' + esc(f.corto) + '</button>';
    }).join("");
  }
  // Ya no hay nada que poner
  const cuantas = b.celdas.reduce(function (n, fila) { return n + fila.filter(function (a) { return a && a !== SIN_CLASE; }).length; }, 0);
  return '<div class="creador-resumen"><p>' + cuantas + ' clases a la semana</p>' +
    '<button class="btn-txt" data-act="cambiar-horas">Cambiar horas</button>' +
    (creador.editando ? '<button class="btn-txt" data-act="pegar-pantalla">Empezar de cero</button>' : '') + '</div>';
}

function pieCreador() {
  const b = borrador, quedan = siguienteVacia(null) !== null;
  return (b.cursor ? '<button class="pieza gris" data-act="poner-hueco">Libre</button><button class="pieza ' + (pocasPiezas() ? 'ya' : 'gris') + '" data-act="otra-asig">＋ Otra</button>' : '') +
    '<button class="pieza gris" data-act="deshacer-casilla"' + (b.antes.length ? '' : ' disabled') + '>Deshacer</button>' +
    '<button class="pieza listo ' + (quedan ? 'gris' : 'ya') + '" data-act="terminar-rellenar">Listo</button>';
}

// ---------- 4. GUARDAR ----------
// Cambia las clases por las del borrador. Las actividades (fútbol, academia…) no se tocan
function aplicarBorrador() {
  // Si quedan huecos, al volver a abrirlo se sigue por ahí
  estado.horarioAMedias = siguienteVacia(null) !== null;
  // Fuera las últimas horas si ningún día tiene clase (a medias no, que aún las puedes rellenar)
  while (!estado.horarioAMedias && borrador.celdas.length > 1 && borrador.celdas[borrador.celdas.length - 1].every(function (c) { return !c || c === SIN_CLASE; })) {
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
  irA("horario");
  if (primera) confeti();
  toast(primera && segundos < 300 ? "🎉 Horario hecho en " + segundos + " segundos" : "✓ Horario guardado");
}

// ---------- 5. PASARLO A LA CLASE ----------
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
    const nombres = datos.a.map(function (n) { return String(n).trim().slice(0, 60); });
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
  borradorNuevo(horasDeSalida(), filas.map(function (t, f) {
    return [0, 1, 2, 3, 4].map(function (d) {
      const b = estado.horario.find(function (x) { return x.tipo === "clase" && x.dia === d && x.inicio <= t.inicio && x.fin >= t.fin; });
      return b ? b.asignatura || b.titulo : estado.horarioAMedias || f > 5 ? "" : SIN_CLASE;
    });
  }));
  const f = filas.findIndex(function (t) { return t.inicio === inicio; });
  borrador.cursor = f >= 0 && dia < 5 ? { f: f, d: dia } : siguienteVacia(null);
}

document.addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" && ev.target.id === "reOtra") ACCIONES_CREAR["poner-otra"]();
});

// ---------- Botones ----------
const ACCIONES_CREAR = {
  "horario-a-mano": function () { empezarHorario(); },
  "cambiar-clases": function () { editarHorario(9, ""); },
  "salir-rellenar": function () {
    if (creador && creador.escribiendo) { creador.escribiendo = false; pintarCreador(); return; }
    if (borrador && borrador.cambiado && !confirm("¿Salir sin guardar el horario?")) return;
    borrador = null;
    cerrarCapa(); pintar();
  },

  // Tus horas
  "cambiar-horas": function () { pintarHoras(); },
  "mas-hora": function () { anadirHora(); pintarHoras(); $("creHoras").scrollTop = 9999; },
  "quitar-hora": function (b) {
    const i = Number(b.dataset.i);
    if (borrador.horas.length === 1) return;
    const conClases = borrador.celdas[i].some(function (a) { return a && a !== SIN_CLASE; });
    if (conClases && !confirm("¿Quitar la " + (i + 1) + "ª hora y sus clases?")) return;
    borrador.horas.splice(i, 1);
    borrador.celdas.splice(i, 1);
    borrador.cambiado = true;
    pintarHoras();
  },
  "horas-listas": function () {
    ordenarHoras();
    const fallo = falloEnHoras();
    if (fallo) { pintarHoras(); toast(fallo); return; }
    borrador.cursor = siguienteVacia(null);
    abrirClases();
  },

  // Tus clases
  "ir-casilla": function (b) {
    borrador.cursor = { f: Number(b.dataset.f), d: Number(b.dataset.d) };
    creador.escribiendo = false;
    pintarCreador();
  },
  "poner-asig": function (b) { ponerEnHueco(b.dataset.a); vibrar(8); pintarCreador(); },
  "poner-hueco": function () { ponerEnHueco(SIN_CLASE); vibrar(8); pintarCreador(); },
  "otra-asig": function () {
    creador.escribiendo = true;
    pintarCreador();
    $("reOtra").value = "";
    $("reOtra").focus();
  },
  "poner-otra": function () {
    const nombre = $("reOtra").value.trim();
    if (!nombre) { $("reOtra").focus(); return; }
    // Si ya la tenías (aunque la escribas en minúsculas), es la misma
    let pieza = creador.piezas.find(function (a) { return a.toLowerCase() === nombre.toLowerCase(); });
    if (!pieza) {
      pieza = nombre;
      creador.piezas.push(nombre);
      anadirMiAsignatura(nombre);
      repartirColores(creador.piezas);
    }
    creador.escribiendo = false;
    ponerEnHueco(pieza);
    pintarCreador();
  },
  "deshacer-casilla": function () { deshacer(); pintarCreador(); },
  "terminar-rellenar": function () {
    const hay = borrador.celdas.some(function (fila) { return fila.some(function (a) { return a && a !== SIN_CLASE; }); });
    if (!hay) { toast("Pon al menos una clase"); return; }
    guardarHorarioNuevo();
  },

  // El horario que te pasa un compañero
  "usar-horario": function () {
    borradorNuevo(horarioRecibido.horas, horarioRecibido.celdas);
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
