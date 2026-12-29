// =====================================================
// APIX STUDY · CREAR EL HORARIO
// Todo en una pantalla: arriba la semana y abajo lo que estás poniendo, con su hora y su clase.
// Si la hora no es esa, la cambias; tocas la clase, se pone en la semana y pasa sola a la siguiente.
// La misma pantalla sirve para cambiarlo después.
// =====================================================

const SIN_CLASE = "-";   // esa hora la tienes libre

// Lo que se está haciendo. No se guarda en tu horario hasta que pulsas "Listo":
//   horas: [{ inicio, fin, puesto, aparte }] en minutos. puesto = la has elegido tú, así que no se cambia sola.
//          aparte = no es de todos los días (una 7ª hora suelta), así que no se pregunta
//          recreo = los minutos que hay entre la hora de antes y esta
//   celdas: una fila por hora, con sus 5 días
//   cursor: el hueco que parpadea { f, d } · antes: copias para deshacer · cambiado: si has tocado algo
let borrador = null;

// ---------- 1. EL BORRADOR ----------
// Sin celdas: semana vacía, empezando por el lunes. Con celdas: un horario que ya está hecho
function borradorNuevo(horas, celdas) {
  horas.forEach(function (h, i) {
    h.aparte = i > 5;
    h.recreo = i ? h.inicio - horas[i - 1].fin : 0;
  });
  borrador = {
    horas: horas,
    celdas: celdas || horas.map(function () { return ["", "", "", "", ""]; }),
    cursor: celdas ? null : { f: 0, d: 0 },
    antes: [],
    cambiado: false,
    empezo: Date.now()
  };
  filaDeMas();
}

// ¿Esa hora tiene alguna clase?
function horaConClases(f) { return borrador.celdas[f].some(function (a) { return a && a !== SIN_CLASE; }); }

// Debajo siempre hay una fila vacía, por si un día sales más tarde
function filaDeMas() {
  const b = borrador, ultima = b.horas.length - 1;
  if (b.horas[ultima].aparte && !horaConClases(ultima)) return;
  const tarde = b.horas.reduce(function (a, h) { return h.fin > a.fin ? h : a; });
  const acaba = tarde.fin + tarde.fin - tarde.inicio;
  if (acaba >= 1440 || b.horas.length > 11) return;
  b.horas.push({ inicio: tarde.fin, fin: acaba, aparte: true, recreo: 0 });
  b.celdas.push(["", "", "", "", ""]);
}

// El siguiente hueco: hacia abajo en el mismo día y luego los días siguientes. null = semana completa
function siguienteVacia(desde) {
  const huecos = [];
  for (let d = 0; d < 5; d++) borrador.horas.forEach(function (h, f) { if (!h.aparte && !borrador.celdas[f][d]) huecos.push({ f: f, d: d }); });
  const despues = desde && huecos.find(function (h) { return h.d > desde.d || (h.d === desde.d && h.f > desde.f); });
  return despues || huecos[0] || null;
}

// Pone una asignatura (o hora libre) en el hueco y pasa al siguiente
function ponerEnHueco(valor) {
  const b = borrador, c = b.cursor;
  if (!c) return;
  b.antes.push(JSON.stringify({ celdas: b.celdas, cursor: c }));
  b.cambiado = true;
  const aparte = b.horas[c.f].aparte, corregir = b.celdas[c.f][c.d] || aparte;
  b.celdas[c.f][c.d] = aparte && valor === SIN_CLASE ? "" : valor;
  filaDeMas();
  b.cursor = siguienteVacia(corregir ? null : c);   // al corregir, vuelve a donde ibas
}

function deshacer() {
  if (!borrador.antes.length) return false;
  Object.assign(borrador, JSON.parse(borrador.antes.pop()));
  borrador.horas.length = borrador.celdas.length;   // si había salido una fila de más, fuera
  return true;
}

// ---------- 2. LAS HORAS ----------
// Minutos → "8:15"
function horaTexto(min) { return Math.floor(min / 60) + ":" + String(min % 60).padStart(2, "0"); }
// Minutos → "08:15" (como se guarda)
function horaGuardada(min) { return String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0"); }

// Un día normal, para no empezar con la hoja en blanco
const HORAS_NORMALES = [[495, 550], [550, 605], [605, 660], [690, 745], [745, 800], [800, 855]];

// En los horarios de antes, "Instituto" era un solo bloque de toda la mañana
function bloqueLargo() {
  return (estado.horario || []).find(function (b) { return b.tipo === "clase" && aMinutos(b.fin) - aMinutos(b.inicio) > 200; });
}

// ¿Lo que hay guardado no es un horario clase por clase?
function esHorarioAntiguo() { return tramosHorario(true).length < 3 || !!bloqueLargo(); }

// Lo que en esos horarios está como clase pero es de por la tarde ("Batido"): son actividades
function actividadesAntiguas() {
  const largo = bloqueLargo();
  if (!largo) return [];
  return estado.horario.filter(function (b) { return b.tipo === "clase" && b.inicio >= largo.fin; });
}

// Las horas con las que se empieza: las que ya tenías o las de un día normal
function horasDeSalida() {
  const tramos = tramosHorario(true);
  if (!esHorarioAntiguo()) return tramos.map(function (t) { return { inicio: aMinutos(t.inicio), fin: aMinutos(t.fin), puesto: "fin" }; });
  const mover = tramos.length ? aMinutos(tramos[0].inicio) - 495 : 0;   // el bloque "Instituto" de antes solo dice cuándo entras
  return HORAS_NORMALES.map(function (x) { return { inicio: x[0] + mover, fin: x[1] + mover }; });
}

// Cambia una hora. que = "inicio" o "fin". Las de debajo que no has elegido tú se ponen a continuación
function cambiarHora(i, que, min) {
  const h = borrador.horas, x = h[i], dura = x.fin - x.inicio;
  if (x[que] === min) return;
  borrador.cambiado = true;
  x[que] = min;
  if (que === "inicio" && i > 0) x.recreo = min - h[i - 1].fin;
  if (x.puesto !== "fin") {
    if (que === "inicio") x.fin = min + dura;   // aún no has elegido cuándo acaba: se mueve entera
    x.puesto = que;
  }
  if (x.fin <= x.inicio) return;
  for (let k = i + 1; k < h.length && !h[k].puesto; k++) {
    const larga = i === 0 ? x.fin - x.inicio : h[k].fin - h[k].inicio;   // la primera dice cuánto dura una clase
    h[k].inicio = h[k - 1].fin + h[k].recreo;
    h[k].fin = h[k].inicio + larga;
  }
}

// Antes de guardar: fuera las filas de más sin usar, de la más temprana a la más tarde y sin que se pisen
function cuadrarHoras() {
  const b = borrador, horas = b.horas, celdas = b.celdas;
  const orden = horas.map(function (h, f) { return f; })
    .filter(function (f) { return !horas[f].aparte || horaConClases(f); })
    .sort(function (a, c) { return horas[a].inicio - horas[c].inicio; });
  b.horas = orden.map(function (f) { return horas[f]; });
  b.celdas = orden.map(function (f) { return celdas[f]; });
  b.antes = [];   // las filas pueden ser otras: ya no se puede deshacer lo anterior
  b.horas.forEach(function (h, f) {
    const sigue = b.horas[f + 1];
    if (sigue && sigue.inicio > h.inicio && sigue.inicio < h.fin) h.fin = sigue.inicio;   // acaba cuando empieza la otra
  });
}

// La primera fila con una hora imposible, o null si están todas bien
function falloEnHoras() {
  const h = borrador.horas;
  const mal = h.findIndex(function (x, f) { return x.fin <= x.inicio || x.fin >= 1440 || (f > 0 && x.inicio < h[f - 1].fin); });
  return mal < 0 ? null : mal;
}

// ---------- 3. LA PANTALLA ----------
function tarjetaCrearHorario() {
  return '<div class="card stack crear-horario">' + apixSVG("anima", "lg") +
    '<h2>Pon tu horario</h2>' +
    '<p class="muted">Pones la hora y la clase, y pasa sola a la siguiente.</p>' +
    '<button class="btn" data-act="horario-a-mano">Empezar</button></div>';
}

// Las asignaturas de abajo, si cambias un horario ya hecho y si estás escribiendo una nueva
let creador = null;

function empezarHorario() {
  borradorNuevo(horasDeSalida());
  abrirCreador(false);
}

function editarHorario(dia, inicio) {
  if (esHorarioAntiguo()) { empezarHorario(); return; }
  borradorDelHorario(dia, inicio);
  abrirCreador(true);
}

function abrirCreador(editando) {
  // Al cambiar un horario, delante van las asignaturas que ya tienes puestas
  const puestas = [];
  for (const fila of borrador.celdas) for (const a of fila) if (a && a !== SIN_CLASE && !puestas.includes(a)) puestas.push(a);
  const piezas = puestas.concat(asignaturasParaHorario().filter(function (a) { return !puestas.includes(a); }));
  repartirColores(piezas);
  creador = { piezas: piezas, editando: editando, escribiendo: false, pintado: {} };
  const reloj = function (id, que) { return '<input type="time" id="' + id + '" data-que="' + que + '" aria-label="' + (que === "inicio" ? "Empieza" : "Acaba") + '">'; };
  mostrarCapa('<div class="creador" id="creTodo">' +
    '<div class="creador-tabla" id="creTabla"></div>' +
    '<div class="creador-nueva" id="creNueva" hidden><input class="grow" id="reOtra" maxlength="200" placeholder="Física, Latín…" aria-label="Nombre de la asignatura" autocomplete="off">' +
    '<button class="btn auto" data-act="poner-otra">Añadir</button><button class="btn-sec" data-act="salir-rellenar">Hecho</button></div>' +
    '<div class="creador-panel"><div class="creador-cuando" id="creCuando"><b id="creDia" aria-live="polite"></b>' + reloj("creInicio", "inicio") + '<span>a</span>' + reloj("creFin", "fin") + '</div>' +
    '<div class="creador-piezas" id="crePiezas"></div></div>' +
    '<div class="creador-pie" id="crePie"></div></div>');
  pintarCreador();
}

// Solo cambia lo que es distinto: así las asignaturas no vuelven arriba si habías bajado
function pintarParte(id, html) {
  if (creador.pintado[id] === html) return;
  creador.pintado[id] = html;
  $(id).innerHTML = html;
}

function pintarCreador() {
  const b = borrador, c = b.cursor, tabla = $("creTabla");
  // Para que quepa todo: con más asignaturas o más horas, las filas son más bajas
  $("creTodo").style.setProperty("--filas", Math.min(4, Math.max(3, Math.ceil(creador.piezas.length / 4))));
  $("creTodo").style.setProperty("--horas", b.horas.filter(function (h) { return !h.aparte; }).length);
  const dentro = tabla.contains(document.activeElement);
  pintarParte("creTabla", tablaCreador());
  $("creNueva").hidden = !creador.escribiendo;
  tabla.hidden = creador.escribiendo;   // al escribir, la caja va arriba para que no la tape el teclado
  $("creCuando").hidden = !c;
  if (c) {
    $("creDia").textContent = DIAS[c.d];
    // Los relojes no se vuelven a pintar: si no, se cerrarían mientras eliges la hora
    for (const caja of [$("creInicio"), $("creFin")]) {
      const hora = horaGuardada(b.horas[c.f][caja.dataset.que]);
      if (caja.value !== hora) caja.value = hora;
    }
  }
  pintarParte("crePiezas", piezasCreador());
  pintarParte("crePie", pieCreador());
  // Para quien usa teclado o lector de pantalla: no perder el sitio al redibujar
  const aqui = tabla.querySelector(".aqui");
  if (dentro && aqui) aqui.focus();
}

// Al elegir la hora en el reloj del móvil
document.addEventListener("change", function (ev) {
  if (ev.target.id !== "creInicio" && ev.target.id !== "creFin") return;
  if (ev.target.value) cambiarHora(borrador.cursor.f, ev.target.dataset.que, aMinutos(ev.target.value));
  pintarCreador();
});

function tablaCreador() {
  const b = borrador, c = b.cursor;
  let html = '<h1>Tu horario de clase</h1><button class="creador-salir" data-act="salir-rellenar" aria-label="Salir">✕</button>' +
    ["Lun", "Mar", "Mié", "Jue", "Vie"].map(function (dia, d) { return '<span class="creador-dia' + (c && c.d === d ? ' on' : '') + '">' + dia + '</span>'; }).join("");
  b.horas.forEach(function (x, f) {
    const recreo = f > 0 && x.inicio > b.horas[f - 1].fin ? " tras-recreo" : "";
    html += '<span class="creador-hora' + recreo + (c && c.f === f ? ' on' : '') + '">' + horaTexto(x.inicio) + '<small>' + horaTexto(x.fin) + '</small></span>';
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
  const aqui = c && c.f === f && c.d === d, aparte = b.horas[f].aparte;
  const ficha = a && a !== SIN_CLASE ? fichaAsig(a) : null;
  let largo = 1;   // cuántas horas seguidas, para poner el nombre en el centro
  while (sigueAbajo(f + largo - 1, d)) largo++;
  let dentro = aqui ? "?" : aparte ? "+" : "";
  if (a === SIN_CLASE) dentro = "Libre";
  if (ficha) dentro = '<b>' + esc(ficha.corto) + '</b>';
  return '<button class="casilla' + recreo + (ficha ? ' llena' : '') + (a === SIN_CLASE ? ' libre' : '') + (aparte ? ' aparte' : '') + (aqui ? ' aqui' : '') +
    (sigueAbajo(f, d) ? ' une-abajo' : '') + (sigueAbajo(f - 1, d) ? ' une-arriba' : '') + '" data-act="ir-casilla" data-f="' + f + '" data-d="' + d + '"' +
    (ficha ? ' style="--k:' + ficha.color + ';--largo:' + largo + '"' : '') +
    ' aria-label="' + DIAS[d] + ', ' + horaTexto(b.horas[f].inicio) + ': ' + (ficha ? esc(a) : a === SIN_CLASE ? 'libre' : 'vacía') + '">' + dentro + '</button>';
}

// En FP, al principio, aún no has escrito tus módulos: solo están Inglés y Tutoría
function pocasPiezas() { return creador.piezas.length < 3; }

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
  return '<div class="creador-resumen"><h2>' + (creador.editando ? 'Tu horario' : '¡Ya está!') + '</h2><p>' + plural(cuantas, 'clase', 'clases') + '</p><p><b>Toca un + para añadir</b></p><p>Toca una clase para cambiarla</p>' +
    (creador.editando ? '<button class="btn-txt" data-act="horario-a-mano">Empezar de cero</button>' : '') + '</div>';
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
  for (const b of actividadesAntiguas()) { b.tipo = "otro"; b.asignatura = ""; }   // para que no se borren con las clases
  cuadrarHoras();
  // Fuera las últimas horas si ningún día tiene clase (a medias no, que aún las puedes rellenar)
  while (!estado.horarioAMedias && borrador.celdas.length > 1 && !horaConClases(borrador.celdas.length - 1)) {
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
    '<p>' + plural(cuantas, 'clase', 'clases') + ', de ' + horaTexto(h.horas[0].inicio) + ' a ' + horaTexto(h.horas[h.horas.length - 1].fin) + '</p>' +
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
      return b ? (b.asignatura && !esPalabraTodas(b.asignatura) ? b.asignatura : b.titulo) : estado.horarioAMedias || f > 5 ? "" : SIN_CLASE;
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
    if (creador.escribiendo) { creador.escribiendo = false; pintarCreador(); return; }
    if (borrador.cambiado && !confirm("¿Salir sin guardar el horario?")) return;
    borrador = null;
    cerrarCapa(); pintar();
  },

  "ir-casilla": function (b) {
    borrador.cursor = { f: Number(b.dataset.f), d: Number(b.dataset.d) };
    creador.escribiendo = false;
    pintarCreador();
  },
  "poner-asig": function (b) { creador.escribiendo = false; ponerEnHueco(b.dataset.a); vibrar(8); pintarCreador(); },
  "poner-hueco": function () { ponerEnHueco(SIN_CLASE); vibrar(8); pintarCreador(); },
  "otra-asig": function () {
    creador.escribiendo = true;
    pintarCreador();
    $("reOtra").value = "";
    $("reOtra").focus();
  },
  // Añade una o varias (separadas por comas) y la caja sigue abierta para escribir más
  "poner-otra": function () {
    for (const trozo of $("reOtra").value.split(",")) {
      const nombre = trozo.trim();
      // Si ya la tenías (aunque la escribas en minúsculas), es la misma
      const repetida = creador.piezas.some(function (a) { return a.toLowerCase() === nombre.toLowerCase(); });
      if (!nombre || repetida || esPalabraTodas(nombre)) continue;
      creador.piezas.push(nombre);
      anadirMiAsignatura(nombre);
    }
    repartirColores(creador.piezas);
    pintarCreador();
    $("reOtra").value = "";
    $("reOtra").focus();
  },
  "deshacer-casilla": function () { deshacer(); pintarCreador(); },
  "terminar-rellenar": function () {
    const hay = borrador.celdas.some(function (fila) { return fila.some(function (a) { return a && a !== SIN_CLASE; }); });
    if (!hay) { toast("Pon al menos una clase"); return; }
    cuadrarHoras();
    const mal = falloEnHoras();
    if (mal !== null) {   // te lleva a esa hora para que la cambies
      borrador.cursor = { f: mal, d: 0 };
      filaDeMas();
      pintarCreador();
      toast("Esa hora no cuadra con las demás. Cámbiala");
      return;
    }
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
