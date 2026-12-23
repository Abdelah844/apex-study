// =====================================================
// APIX STUDY · CREAR EL HORARIO
// Arriba está la semana con sus horas y abajo tus asignaturas, como piezas.
// Tocas una pieza y va al hueco que parpadea, que pasa solo al siguiente.
// La misma pantalla sirve para cambiarlo después.
// =====================================================

const SIN_CLASE = "-";   // esa hora la tienes libre

// Lo que se está haciendo. No se guarda en tu horario hasta que pulsas "Listo":
//   celdas: una fila por hora, con sus 5 días · horas: [{ inicio, fin }] en minutos
//   normales: las filas de todos los días. Las de después son opcionales (una 7ª hora suelta)
//   cursor: el hueco que parpadea { f, d } · antes: copias para poder deshacer
let borrador = null;

// ---------- 1. EL BORRADOR ----------
// Sin celdas: semana vacía, empezando por el lunes. Con celdas: un horario que ya está hecho
function borradorNuevo(horas, celdas) {
  borrador = {
    horas: horas,
    celdas: celdas || horas.map(function () { return ["", "", "", "", ""]; }),
    normales: horas.length,
    cursor: celdas ? null : { f: 0, d: 0 },
    antes: [],
    empezo: Date.now()
  };
  if (celdas) {
    // Si a última hora solo hay clase uno o dos días, esa fila va aparte
    const cuantas = function (f) { return celdas[f].filter(function (a) { return a && a !== SIN_CLASE; }).length; };
    let n = celdas.length;
    while (n > 1 && cuantas(n - 1) < 3) n--;
    if (n > 0 && cuantas(n - 1) >= 3) borrador.normales = n;
    for (let f = borrador.normales; f < celdas.length; f++) celdas[f] = celdas[f].map(function (a) { return a === SIN_CLASE ? "" : a; });
  }
  ajustarFilas();
}

// Debajo de las horas normales siempre hay una fila vacía, por si un día sales más tarde
function ajustarFilas() {
  const b = borrador;
  const vacia = function (f) { return f >= b.normales && !b.celdas[f].some(Boolean); };
  while (vacia(b.celdas.length - 1) && vacia(b.celdas.length - 2)) { b.celdas.pop(); b.horas.pop(); }
  const u = b.horas[b.horas.length - 1], acaba = u.fin + u.fin - u.inicio;
  if (vacia(b.celdas.length - 1) || b.celdas.length >= 12 || acaba >= 1440) return;
  b.celdas.push(["", "", "", "", ""]);
  b.horas.push({ inicio: u.fin, fin: acaba });
}

// El siguiente hueco: hacia abajo en el mismo día y luego los días siguientes. null = semana completa
function siguienteVacia(desde) {
  const filas = borrador.normales, total = filas * 5;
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
  recordar();
  const aparte = c.f >= b.normales, corregir = b.celdas[c.f][c.d] || aparte;
  b.celdas[c.f][c.d] = aparte && valor === SIN_CLASE ? "" : valor;
  ajustarFilas();
  b.cursor = siguienteVacia(corregir ? null : c);   // al corregir, vuelve a donde ibas
}

// Guarda cómo está todo antes de cambiar algo, para poder volver atrás
function recordar() {
  const b = borrador;
  b.antes.push(JSON.stringify({ celdas: b.celdas, horas: b.horas, cursor: b.cursor }));
}

function deshacer() {
  if (!borrador.antes.length) return false;
  Object.assign(borrador, JSON.parse(borrador.antes.pop()));
  return true;
}

// ---------- 2. LAS HORAS ----------
// Minutos → "8:15"
function horaTexto(min) { return Math.floor(min / 60) + ":" + String(min % 60).padStart(2, "0"); }
// Minutos → "08:15" (como se guarda)
function horaGuardada(min) { return String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0"); }

// Cómo puede ser un día de clase, de lo más normal a lo más raro: [clases, minutos de cada una, recreo más largo]
const DIAS_NORMALES = [[6, 55, 45], [6, 60, 35], [7, 55, 45], [6, 50, 40], [5, 55, 45], [5, 60, 35], [5, 50, 45], [4, 55, 45], [4, 60, 35], [4, 50, 40], [8, 55, 60], [8, 50, 60]];

// Con la hora de entrar y la de salir se saca todo lo demás.
// De 8:15 a 14:15 caben 6 clases de 55 minutos y un recreo de 30
function adivinarHoras(entra, sale) {
  const total = sale - entra;
  const dia = DIAS_NORMALES.find(function (x) {
    const recreo = total - x[0] * x[1];
    return recreo >= 15 && recreo <= x[2];
  });
  const clases = dia ? dia[0] : Math.max(1, Math.round(total / 60));
  const dura = dia ? dia[1] : Math.floor(total / clases / 5) * 5;
  const recreo = dia ? total - clases * dura : 0;
  const tras = clases < 5 ? 2 : 3;   // el recreo va después de la 3ª
  const horas = [];
  for (let i = 0; i < clases; i++) {
    const inicio = entra + i * dura + (i >= tras ? recreo : 0);
    horas.push({ inicio: inicio, fin: inicio + dura });
  }
  return horas;
}

// Mueve unas cuantas filas los mismos minutos
function moverFilas(filas, minutos) {
  for (const x of filas) { x.inicio += minutos; x.fin += minutos; }
}

// Cambia a qué hora empieza una fila. Las de debajo se mueven solas. Dice si ha podido
function cambiarHora(f, min) {
  const h = borrador.horas, antes = h[f - 1];
  if (antes && min <= antes.inicio) return false;
  recordar();
  const seguida = antes && antes.fin === h[f].inicio && f < borrador.normales;   // sin recreo en medio
  const iguales = h.every(function (x) { return x.fin - x.inicio === h[0].fin - h[0].inicio; });
  if (seguida && f === 1 && iguales) {
    // La segunda hora dice cuánto dura una clase: vale para todas
    const huecos = h.map(function (x, i) { return i ? x.inicio - h[i - 1].fin : 0; });
    h.forEach(function (x, i) {
      if (i) x.inicio = h[i - 1].fin + huecos[i];
      x.fin = x.inicio + min - h[0].inicio;
    });
  } else {
    if (seguida) antes.fin = min;
    moverFilas(h.slice(f), min - h[f].inicio);
  }
  if (h[h.length - 1].fin < 1440) return true;
  deshacer();   // se pasaba de medianoche
  return false;
}

// Los minutos de recreo que hay después de una fila
function recreoTras(f) { return borrador.horas[f + 1].inicio - borrador.horas[f].fin; }

function cambiarRecreo(f, minutos) {
  recordar();
  moverFilas(borrador.horas.slice(f + 1), minutos - recreoTras(f));
}

// Sube (-1) o baja (1) el recreo una fila. Dice si ha podido
function moverRecreo(f, sentido) {
  const nueva = f + sentido;
  if (nueva < 0 || nueva > borrador.normales - 2 || recreoTras(nueva) > 0) return false;   // ni fuera del día ni encima de otro recreo
  recordar();
  // Solo cambia de lado una clase
  moverFilas([borrador.horas[sentido > 0 ? f + 1 : f]], -sentido * recreoTras(f));
  return true;
}

// ---------- 3. LA PANTALLA ----------
function tarjetaCrearHorario() {
  return '<div class="card stack crear-horario">' + apixSVG("anima", "lg") +
    '<h2>Pon tu horario</h2>' +
    '<p class="muted">Toca lo que tienes a cada hora. En un minuto está.</p>' +
    '<button class="btn" data-act="horario-a-mano">Empezar</button></div>';
}

// Cómo está la pantalla:
//   piezas: las asignaturas de abajo · escribiendo: si está abierta la caja de "Otra"
//   hora: qué hora se cambia (null = estás poniendo asignaturas): { que: "entra" } y { que: "sale" }
//         son las dos preguntas del principio; luego { que: "hora", f } y { que: "recreo", f }
let creador = null;

function abrirCreador(editando, hora) {
  // Al cambiar un horario, delante van las asignaturas que ya tienes puestas
  const puestas = [];
  for (const fila of borrador.celdas) for (const a of fila) if (a && a !== SIN_CLASE && !puestas.includes(a)) puestas.push(a);
  const piezas = puestas.concat(asignaturasParaHorario().filter(function (a) { return !puestas.includes(a); }));
  repartirColores(piezas);
  creador = { piezas: piezas, editando: editando, hora: hora || null, escribiendo: false, pintado: {} };
  mostrarCapa('<div class="creador" id="creTodo">' +
    '<div class="creador-arriba" id="creArriba"><span id="creApix"></span><div class="grow" id="creTexto" aria-live="polite" aria-atomic="true"></div>' +
    '<button class="icon-btn" data-act="salir-rellenar" aria-label="Salir">✕</button></div>' +
    '<div class="creador-arriba" id="creNueva" hidden><input class="grow" id="reOtra" maxlength="40" placeholder="Nombre de la asignatura" aria-label="Nombre de la asignatura" autocomplete="off">' +
    '<button class="btn auto" data-act="poner-otra">Poner</button><button class="icon-btn" data-act="salir-rellenar" aria-label="Cancelar">✕</button></div>' +
    '<div class="creador-tabla" id="creTabla"></div><div class="creador-piezas"><div id="crePiezas"></div></div><div class="creador-pie" id="crePie"></div></div>');
  pintarCreador();
}

// De cero: primero las dos preguntas de las horas
function empezarHorario() {
  borradorNuevo(adivinarHoras(495, 855));
  abrirCreador(false, { que: "entra" });
}

function editarHorario(dia, inicio) {
  // Con menos de 3 horas no es un horario de clases: es un bloque suelto, como "Instituto"
  if (tramosHorario(true).length < 3) { empezarHorario(); return; }
  borradorDelHorario(dia, inicio);
  abrirCreador(true);
}

// Solo cambia lo que es distinto: así las piezas no vuelven arriba si habías bajado
function pintarParte(id, html) {
  if (creador.pintado[id] === html) return;
  creador.pintado[id] = html;
  $(id).innerHTML = html;
}

function pintarCreador() {
  const texto = textoCreador(), tabla = $("creTabla");
  // Para que quepa todo: con más piezas o más horas, las filas son más bajas
  $("creTodo").style.setProperty("--filas", Math.min(4, Math.max(3, Math.ceil(creador.piezas.length / 5))));
  $("creTodo").style.setProperty("--horas", borrador.normales);
  const dentro = tabla.contains(document.activeElement);
  $("creArriba").hidden = creador.escribiendo;
  $("creNueva").hidden = !creador.escribiendo;
  pintarParte("creApix", apixSVG(borrador.cursor || creador.hora ? "anima" : "celebra"));
  pintarParte("creTexto", '<h1>' + texto[0] + '</h1><p>' + texto[1] + '</p>');
  pintarParte("creTabla", tablaCreador());
  pintarParte("crePiezas", creador.hora ? piezasDeHoras() : piezasCreador());
  pintarParte("crePie", pieCreador());
  // Para quien usa teclado o lector de pantalla: no perder el sitio al redibujar
  const aqui = tabla.querySelector(".aqui");
  if (dentro && aqui) aqui.focus();
}

// En FP, al principio, aún no has escrito tus módulos: solo están Inglés y Tutoría
function pocasPiezas() { return creador.piezas.length < 3; }

// Lo que dice Apix arriba: [grande, pequeño]
function textoCreador() {
  const b = borrador, c = b.cursor, h = creador.hora;
  if (h && h.que === "sale") return ["Salida", "¿A qué hora sueles salir?"];
  if (h && h.que === "recreo") return ["Recreo", "¿Cuánto dura?"];
  if (h && h.f > 0) return [(h.f + 1) + "ª hora", "¿A qué hora empieza?"];
  if (h) return ["Entrada", "¿A qué hora sueles entrar?"];
  if (c) {
    const hueco = pocasPiezas() ? "Toca «＋ Otra» y escríbela" : "Toca la que tienes";
    return [DIAS[c.d] + ", " + horaTexto(b.horas[c.f].inicio), b.celdas[c.f][c.d] ? "Toca otra para cambiarla" : hueco];
  }
  if (creador.editando) return ["Tu horario", b.antes.length ? "¿Algo más? Si no, pulsa Listo" : "Toca lo que quieras cambiar"];
  return ["¡Ya está!", "Si algo está mal, tócalo"];
}

// ---------- La semana ----------
function tablaCreador() {
  const b = borrador, h = creador.hora, c = h ? null : b.cursor;
  const preguntando = h && (h.que === "entra" || h.que === "sale");   // aún no sabemos tus horas
  let html = '<span></span>' + DIAS_CORTOS.slice(0, 5).map(function (l, d) { return '<span class="creador-dia' + (c && c.d === d ? ' on' : '') + '">' + l + '</span>'; }).join("");
  b.celdas.forEach(function (fila, f) {
    html += horaCreador(f);
    for (let d = 0; d < 5; d++) html += casillaCreador(f, d, preguntando);
    if (f + 1 < b.normales && recreoTras(f) > 0) {
      html += '<button class="creador-recreo' + (h && h.que === "recreo" && h.f === f ? ' aqui' : '') + '" data-act="cambiar-recreo" data-f="' + f + '"' + (preguntando ? ' disabled' : '') + '>Recreo' + (preguntando ? '' : ' · <u>' + recreoTras(f) + ' min</u>') + '</button>';
    }
  });
  return html;
}

function horaCreador(f) {
  const h = creador.hora, hora = horaTexto(borrador.horas[f].inicio), ultima = borrador.celdas.length - 1;
  // En color, las que más se cambian: la de entrar y la de una 7ª hora suelta
  const suelta = f >= borrador.normales && borrador.celdas[f].some(Boolean);
  let texto = f === 0 || suelta ? '<u>' + hora + '</u>' : hora;
  let clase = h && h.que === "hora" && h.f === f ? " aqui" : "";
  // En las dos preguntas del principio parpadea la hora que toca: entrar arriba y salir abajo
  if (h && (h.que === "entra" || h.que === "sale")) {
    const toca = h.que === "entra" ? f === 0 : f === ultima;
    if (toca) clase = " aqui pregunta";
    if (toca || f > 0) texto = toca ? "?" : "";
  }
  return '<button class="creador-hora' + clase + '" data-act="cambiar-hora" data-f="' + f + '"' + (texto ? '' : ' disabled') + ' aria-label="Cambiar la hora de la ' + (f + 1) + 'ª: ' + hora + '">' + texto + '</button>';
}

// ¿Esta clase sigue en la hora de abajo? Entonces las dos se ven como un solo bloque
function sigueAbajo(f, d) {
  const b = borrador, c = creador.hora ? null : b.cursor;
  if (f < 0 || f + 1 >= b.celdas.length) return false;
  const a = b.celdas[f][d];
  if (!a || a === SIN_CLASE || b.celdas[f + 1][d] !== a || recreoTras(f) > 0) return false;
  return !(c && c.d === d && (c.f === f || c.f === f + 1));   // la que estás cambiando va suelta
}

function casillaCreador(f, d, quieta) {
  const b = borrador, c = creador.hora ? null : b.cursor, a = b.celdas[f][d];
  const aqui = c && c.f === f && c.d === d, aparte = f >= b.normales;
  const ficha = a && a !== SIN_CLASE ? fichaAsig(a) : null;
  let largo = 1;   // cuántas horas seguidas, para poner el nombre en el centro
  while (sigueAbajo(f + largo - 1, d)) largo++;
  let dentro = aqui ? "?" : aparte ? "+" : "";
  if (a === SIN_CLASE) dentro = "Libre";
  if (ficha) dentro = '<span aria-hidden="true">' + ficha.icono + '</span><b>' + esc(ficha.corto) + '</b>';
  return '<button class="casilla' + (ficha ? ' llena' : '') + (a === SIN_CLASE ? ' libre' : '') + (aparte ? ' aparte' : '') + (aqui ? ' aqui' : '') +
    (sigueAbajo(f, d) ? ' une-abajo' : '') + (sigueAbajo(f - 1, d) ? ' une-arriba' : '') + '" data-act="ir-casilla" data-f="' + f + '" data-d="' + d + '"' +
    (ficha ? ' style="--k:' + ficha.color + ';--largo:' + largo + '"' : '') + (quieta ? ' disabled' : '') +
    ' aria-label="' + DIAS[d] + ', ' + horaTexto(b.horas[f].inicio) + ': ' + (ficha ? esc(a) : a === SIN_CLASE ? 'libre' : 'vacía') + '">' + dentro + '</button>';
}

// ---------- Las piezas ----------
function piezaGris(accion, icono, texto, mas) {
  return '<button class="pieza gris" data-act="' + accion + '"' + (mas || '') + '><span aria-hidden="true">' + icono + '</span>' + texto + '</button>';
}

function piezasCreador() {
  const b = borrador;
  if (b.cursor) {
    return creador.piezas.map(function (a) {
      const f = fichaAsig(a);
      return '<button class="pieza" data-act="poner-asig" data-a="' + esc(a) + '" style="--k:' + f.color + '" aria-label="' + esc(a) + '"><span aria-hidden="true">' + f.icono + '</span>' + esc(f.corto) + '</button>';
    }).join("");
  }
  // Ya no hay nada que poner: cuántas clases hay
  const cuantas = b.celdas.reduce(function (n, fila) { return n + fila.filter(function (a) { return a && a !== SIN_CLASE; }).length; }, 0);
  return '<div class="creador-resumen"><p><b>' + cuantas + ' clases a la semana</b></p><p>¿Un día sales más tarde? Toca un «+»</p>' +
    (creador.editando ? '<button class="btn-txt" data-act="horario-a-mano">Empezar de cero</button>' : '') + '</div>';
}

function pieCreador() {
  const b = borrador, h = creador.hora;
  if (h) return h.que === "entra" || h.que === "sale" ? "" : '<button class="pieza gris ancha" data-act="volver-clases">Volver</button>';
  const quedan = siguienteVacia(null) !== null;
  return (b.cursor ? piezaGris("poner-hueco", "☕", "Libre") + piezaGris("otra-asig", "＋", "Otra", pocasPiezas() ? ' style="--gris:var(--accent);--letra:var(--on-accent)"' : '') : '') +
    piezaGris("deshacer-casilla", "↩", "Deshacer", b.antes.length ? '' : ' disabled') +
    '<button class="pieza listo' + (quedan ? '' : ' ya') + (b.cursor ? '' : ' mas') + '" data-act="terminar-rellenar">Listo</button>';
}

// Las horas a las que se suele entrar, por la mañana y por la tarde
const ENTRADAS = [480, 485, 490, 495, 500, 505, 510, 525, 540, 900, 915, 930, 945, 960];

// Los botones para elegir una hora o lo que dura el recreo
function piezasDeHoras() {
  const h = creador.hora, sabidas = tramosHorario(true);
  let elegida = null;
  const boton = function (m, texto) {
    return '<button class="pieza gris' + (m === elegida ? ' on' : '') + '" data-act="elegir-hora" data-m="' + m + '" aria-pressed="' + (m === elegida) + '">' + texto + '</button>';
  };
  if (h.que === "recreo") {
    elegida = recreoTras(h.f);
    return [10, 15, 20, 25, 30, 35, 45].map(function (m) { return boton(m, m + " min"); }).join("") +
      piezaGris("mover-recreo", "↑", "Subir", ' data-s="-1"') + piezaGris("mover-recreo", "↓", "Bajar", ' data-s="1"') + piezaGris("quitar-recreo", "✕", "Quitar");
  }
  let lista = ENTRADAS, desde = 420, hasta = 1140;   // para "Otra": de 7:00 a 19:00
  if (h.que === "hora") elegida = borrador.horas[h.f].inicio;
  else if (sabidas.length) elegida = aMinutos(h.que === "entra" ? sabidas[0].inicio : sabidas[sabidas.length - 1].fin);
  if (h.que === "sale" || h.f > 0) {
    const centro = h.que === "hora" ? elegida : h.entra + jornada(h.entra);   // alrededor de la hora que toca
    lista = [];
    for (let m = centro - (h.que === "sale" ? 30 : 15); m <= centro + (h.que === "sale" ? 35 : 20); m += 5) lista.push(m);
    desde = h.que === "sale" ? h.entra + 60 : borrador.horas[h.f - 1].inicio + 10;
    hasta = Math.min(desde + 600, 1435);
  }
  let otras = "";
  for (let m = desde; m <= hasta; m += 5) otras += '<option value="' + m + '">' + horaTexto(m) + '</option>';
  const cabeRecreo = h.que === "hora" && h.f > 0 && h.f < borrador.normales && recreoTras(h.f - 1) === 0;
  return lista.map(function (m) { return boton(m, horaTexto(m)); }).join("") +
    '<label class="pieza gris otra-hora">Otra<select data-otra-hora aria-label="Otra hora"><option value="">Otra</option>' + otras + '</select></label>' +
    (cabeRecreo ? piezaGris("poner-recreo", "🥪", "Recreo", ' aria-label="Poner un recreo antes"') : '');
}

// Lo que se suele estar en clase: 6 horas, o 4 si es de noche
function jornada(entra) { return entra >= 1020 ? 240 : 360; }

// Reparte el día entre la hora de entrar y la de salir (sin poner a cero el tiempo que llevas)
function ponerDia(entra, sale) {
  const empezo = borrador.empezo;
  borradorNuevo(adivinarHoras(entra, sale));
  borrador.empezo = empezo;
}

function elegirHora(min) {
  const h = creador.hora;
  let bien = true;
  if (h.que === "entra") {
    ponerDia(min, min + jornada(min));
    creador.hora = { que: "sale", entra: min };
  } else {
    if (h.que === "sale") ponerDia(h.entra, min);
    else if (h.que === "recreo") cambiarRecreo(h.f, min);
    else bien = cambiarHora(h.f, min);
    creador.hora = null;
  }
  if (!bien) toast("Esa hora no puede ser");
  pintarCreador();
}

// La pieza vuela hasta su casilla
function volarPieza(pieza, desde, c) {
  const casilla = $("creTabla").querySelector('.casilla[data-f="' + c.f + '"][data-d="' + c.d + '"]');
  if (!pieza.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const hasta = casilla.getBoundingClientRect(), copia = pieza.cloneNode(true);
  copia.removeAttribute("data-act");
  copia.setAttribute("aria-hidden", "true");
  copia.classList.add("vuela");
  for (const lado of ["left", "top", "width", "height"]) copia.style[lado] = desde[lado] + "px";
  document.body.appendChild(copia);
  copia.animate([{ transform: "none" }, { transform: "translate(" + (hasta.left - desde.left) + "px," + (hasta.top - desde.top) + "px) scale(" + hasta.width / desde.width + "," + hasta.height / desde.height + ")" }],
    { duration: 200, easing: "cubic-bezier(.3,.7,.3,1)" }).onfinish = function () { copia.remove(); };
}

// ---------- 4. GUARDAR ----------
// Cambia las clases por las del borrador. Las actividades (fútbol, academia…) no se tocan
function aplicarBorrador() {
  // Si quedan huecos, al volver a abrirlo se sigue por ahí
  estado.horarioAMedias = siguienteVacia(null) !== null;
  // Fuera las últimas horas si ningún día tiene clase (a medias, las normales se quedan)
  const minimo = estado.horarioAMedias ? borrador.normales : 1;
  while (borrador.celdas.length > minimo && borrador.celdas[borrador.celdas.length - 1].every(function (c) { return !c || c === SIN_CLASE; })) {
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
    '<p>' + cuantas + ' clases, de ' + horaTexto(h.horas[0].inicio) + ' a ' + horaTexto(h.horas[h.horas.length - 1].fin) + '</p>' +
    (yaTiene ? '<p class="muted small">Cambiará las clases que tienes ahora. Tus actividades se quedan.</p>' : '') +
    '<button class="btn" data-act="usar-horario">Usar este horario</button>' +
    '<button class="btn-txt" data-act="no-usar-horario">No, gracias</button></div>');
}

// Volver a abrirlo para cambiar clases
function borradorDelHorario(dia, inicio) {
  const filas = tramosHorario(true);
  borradorNuevo(filas.map(function (t) { return { inicio: aMinutos(t.inicio), fin: aMinutos(t.fin) }; }), filas.map(function (t) {
    return [0, 1, 2, 3, 4].map(function (d) {
      const b = estado.horario.find(function (x) { return x.tipo === "clase" && x.dia === d && x.inicio <= t.inicio && x.fin >= t.fin; });
      return b ? b.asignatura || b.titulo : estado.horarioAMedias ? "" : SIN_CLASE;
    });
  }));
  const f = filas.findIndex(function (t) { return t.inicio === inicio; });
  borrador.cursor = f >= 0 && dia < 5 ? { f: f, d: dia } : siguienteVacia(null);
}

// "Otra" hora: la lista del móvil
document.addEventListener("change", function (ev) {
  if (ev.target.dataset.otraHora !== undefined && ev.target.value) elegirHora(Number(ev.target.value));
});
document.addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" && ev.target.id === "reOtra") ACCIONES_CREAR["poner-otra"]();
});

// ---------- Botones ----------
const ACCIONES_CREAR = {
  "horario-a-mano": function () { empezarHorario(); },
  "cambiar-clases": function () { editarHorario(9, ""); },
  "salir-rellenar": function () {
    if (creador.escribiendo) { creador.escribiendo = false; pintarCreador(); return; }
    if (borrador.antes.length && !confirm("¿Salir sin guardar el horario?")) return;
    borrador = null;
    cerrarCapa(); pintar();
  },
  "ir-casilla": function (b) {
    borrador.cursor = { f: Number(b.dataset.f), d: Number(b.dataset.d) };
    creador.hora = null;
    creador.escribiendo = false;
    pintarCreador();
  },
  "poner-asig": function (b) {
    const c = borrador.cursor, desde = b.getBoundingClientRect();
    ponerEnHueco(b.dataset.a);
    vibrar(8);
    pintarCreador();
    volarPieza(b, desde, c);
  },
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
  "cambiar-hora": function (b) {
    const f = Number(b.dataset.f), nadaPuesto = !creador.editando && !borrador.antes.length;
    // Si te has equivocado al empezar, tocar la primera hora repite las dos preguntas
    creador.hora = f === 0 && nadaPuesto ? { que: "entra" } : { que: "hora", f: f };
    pintarCreador();
  },
  "cambiar-recreo": function (b) { creador.hora = { que: "recreo", f: Number(b.dataset.f) }; pintarCreador(); },
  "elegir-hora": function (b) { elegirHora(Number(b.dataset.m)); },
  "mover-recreo": function (b) {
    const sentido = Number(b.dataset.s);
    if (moverRecreo(creador.hora.f, sentido)) creador.hora.f += sentido;
    pintarCreador();
  },
  "quitar-recreo": function () { elegirHora(0); },
  "poner-recreo": function () {
    const f = creador.hora.f - 1;
    cambiarRecreo(f, 20);
    creador.hora = { que: "recreo", f: f };   // y ahora eliges cuánto dura
    pintarCreador();
  },
  "volver-clases": function () { creador.hora = null; pintarCreador(); },
  "terminar-rellenar": function () {
    const hay = borrador.celdas.some(function (fila) { return fila.some(function (a) { return a && a !== SIN_CLASE; }); });
    if (!hay) { toast("Pon al menos una clase"); return; }
    guardarHorarioNuevo();
  },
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
