// =====================================================
// APIX STUDY · HORARIO SEMANAL
// Cada bloque del horario es algo que se repite todas las semanas:
//   { id, titulo, tipo, asignatura, dia, inicio, fin }
//   dia: 0 = lunes ... 6 = domingo · inicio y fin: "16:00"
// Se guarda en estado.horario (junto con el resto de datos).
// =====================================================

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const DIAS_CORTOS = ["L", "M", "X", "J", "V", "S", "D"];

// Tipos de bloque: cada uno con su icono y color
const TIPOS = {
  clase:    { nombre: "Clase",    icono: "🏫", color: "#4DB8FF" },
  estudio:  { nombre: "Estudio",  icono: "📚", color: "#9B7EFF" },
  deberes:  { nombre: "Deberes",  icono: "✏️", color: "#FF8A3D" },
  deporte:  { nombre: "Deporte",  icono: "⚽", color: "#3CE0A0" },
  academia: { nombre: "Academia", icono: "🎓", color: "#4DB8FF" },
  musica:   { nombre: "Música",   icono: "🎸", color: "#FF85BA" },
  descanso: { nombre: "Descanso", icono: "😴", color: "#FFC94D" },
  otro:     { nombre: "Otro",     icono: "📌", color: "#C77DFF" }
};

let vistaHorario = "dia";           // "dia", "semana" o "mes"
let diaHorario = null;              // día que se está viendo (0-6). null = el que toque (ver diaParaVer)

// Día de la semana de hoy (0 = lunes)
function diaDeHoy() { return (new Date().getDay() + 6) % 7; }

// Pasa "16:30" a minutos (990) para poder comparar y restar horas
function aMinutos(hora) {
  const partes = hora.split(":");
  return Number(partes[0]) * 60 + Number(partes[1]);
}

function minutosAhora() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

// Bloques de un día, ordenados por hora
function bloquesDelDia(dia) {
  return (estado.horario || [])
    .filter(function (b) { return b.dia === dia; })
    .sort(function (a, b) { return a.inicio < b.inicio ? -1 : 1; });
}

// Día de la semana de una fecha: "2027-01-13" → 2 (miércoles)
function diaDeFecha(fecha) { return (new Date(fecha + "T12:00:00").getDay() + 6) % 7; }

// ¿Ese día no hay clase? Por vacaciones (vacaciones.js) o porque lo has marcado tú (una fiesta, un puente…)
function sinClase(fecha) { return vacacionesDe(fecha) !== null || (estado.diasSinClase || []).includes(fecha); }

// Lo que tienes de verdad un día concreto
function bloquesDeFecha(fecha) {
  return bloquesDelDia(diaDeFecha(fecha)).filter(function (b) { return b.tipo !== "clase" || !sinClase(fecha); });
}

// ¿Este bloque está pasando ahora mismo?
function esAhora(b) {
  if (b.tipo === "clase" && sinClase(hoy())) return false;
  const ahora = minutosAhora();
  return b.dia === diaDeHoy() && ahora >= aMinutos(b.inicio) && ahora < aMinutos(b.fin);
}

// Duración en texto: "1 h 30 min"
function duracionTexto(b) {
  const min = aMinutos(b.fin) - aMinutos(b.inicio);
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return h + " h " + m + " min";
  if (h) return h + " h";
  return m + " min";
}

// "08:15" → "8:15"
function horaCorta(hora) { return hora.replace(/^0/, ""); }

// ---------- Qué día y qué semana enseñar ----------
// Hoy si aún te queda algo; si no, el siguiente día que tenga algo
function diaParaVer() {
  for (let i = 0; i < 7; i++) {
    const quedan = bloquesDeFecha(sumarDias(hoy(), i)).filter(function (b) { return i > 0 || aMinutos(b.fin) > minutosAhora(); });
    if (quedan.length) return (diaDeHoy() + i) % 7;
  }
  // En vacaciones no hay nada esta semana: enseñamos el primer día con clases, para poder mirar el horario
  const conAlgo = [0, 1, 2, 3, 4, 5, 6].filter(function (d) { return bloquesDelDia(d).length; });
  return conAlgo.length ? conAlgo[0] : diaDeHoy();
}

// Fecha de cada día. Si esta semana ya se han acabado las clases, son las fechas de la que viene
function fechaDelDia(d) {
  const lunes = lunesDe(hoy());
  return sumarDias(diaParaVer() < diaDeHoy() ? sumarDias(lunes, 7) : lunes, d);
}

function nombreDelDia(d) {
  const dias = diasEntre(hoy(), fechaDelDia(d));
  if (vacacionesDe(fechaDelDia(d))) return DIAS[d];
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Mañana";
  return DIAS[d];
}

// De lunes a viernes, y el fin de semana solo si tienes algo
function diasDelHorario() {
  return [0, 1, 2, 3, 4, 5, 6].filter(function (d) { return d < 5 || bloquesDelDia(d).length; });
}

// Las horas de clase, sin repetir y en orden. Salen de cortar el día cada vez que empieza o acaba una clase:
// así también funcionan los horarios antiguos, donde una clase podía durar 2 horas y otra 1
// deDiario = solo las de lunes a viernes (una clase el sábado no debe partir en trozos las demás)
function tramosHorario(deDiario) {
  const todas = (estado.tramos || []).concat((estado.horario || []).filter(function (b) { return b.tipo === "clase" && (!deDiario || b.dia < 5); }));
  const cortes = [];
  for (const t of todas) for (const hora of [t.inicio, t.fin]) if (!cortes.includes(hora)) cortes.push(hora);
  cortes.sort();
  const tramos = [];
  for (let i = 0; i + 1 < cortes.length; i++) {
    const a = cortes[i], b = cortes[i + 1];
    if (todas.some(function (t) { return t.inicio <= a && t.fin >= b; })) tramos.push({ inicio: a, fin: b });   // si no, es el recreo
  }
  return tramos;
}

// Icono y color de un bloque: los de la asignatura o los del tipo de actividad
function fichaBloque(b) {
  if (b.tipo === "clase") {
    const f = fichaAsig(b.asignatura || b.titulo);
    return { icono: f.icono, color: f.color, corto: f.corto };
  }
  const t = TIPOS[b.tipo] || TIPOS.otro;
  return { icono: t.icono, color: t.color, corto: b.titulo };
}

// Dos o tres horas seguidas de lo mismo son un solo bloque (muy normal en FP)
function juntarSeguidas(bloques) {
  const juntas = [];
  for (const b of bloques) {
    const u = juntas[juntas.length - 1];
    if (u && b.tipo === "clase" && u.tipo === "clase" && u.titulo === b.titulo && u.fin === b.inicio) u.fin = b.fin;
    else juntas.push(Object.assign({}, b));
  }
  return juntas;
}

// ¿Hay examen o deberes de esa asignatura ese día?
function marcaClase(b, fecha) {
  if (b.tipo !== "clase" || sinClase(fecha)) return "";
  const asig = b.asignatura || b.titulo;
  if (estado.examenes.some(function (e) { return e.fecha === fecha && e.asignatura === asig; })) return "Examen";
  if ((estado.deberes || []).some(function (d) { return d.fecha === fecha && d.asignatura === asig && !d.hecho; })) return "Deberes";
  return "";
}

// ---------- Un bloque en grande (vista del día y pantalla de Inicio) ----------
function bloqueGrande(b, fecha) {
  const f = fichaBloque(b), marca = marcaClase(b, fecha);
  const ahora = fecha === hoy() && esAhora(b);
  const pasada = !sinClase(fecha) && (fecha < hoy() || (fecha === hoy() && aMinutos(b.fin) <= minutosAhora()));
  const total = aMinutos(b.fin) - aMinutos(b.inicio);
  const quedan = aMinutos(b.fin) - minutosAhora();
  let debajo = b.aula ? esc(b.aula) : "";
  if (ahora) debajo = "Quedan " + (quedan >= 60 ? Math.floor(quedan / 60) + " h " + (quedan % 60 ? quedan % 60 + " min" : "") : quedan + " min") + (debajo ? " · " + debajo : "");
  return '<button class="clase' + (ahora ? ' ahora' : '') + (pasada ? ' pasada' : '') + '" style="--k:' + f.color + '" data-act="ver-bloque" data-id="' + b.id + '">' +
    '<span class="clase-hora"><b>' + horaCorta(b.inicio) + '</b>' + horaCorta(b.fin) + '</span>' +
    '<span class="clase-caja"><span class="clase-icono" aria-hidden="true">' + f.icono + '</span>' +
    '<span class="grow"><b>' + esc(b.titulo) + '</b>' + (debajo ? '<small>' + debajo + '</small>' : '') +
    (ahora ? '<span class="clase-barra"><i style="width:' + Math.round((total - quedan) / total * 100) + '%"></i></span>' : '') + '</span>' +
    (marca ? '<span class="clase-marca">' + marca + '</span>' : '') + '</span></button>';
}

// ===== Pestaña HORARIO =====
function pintarHorario() {
  $("app").innerHTML = '<div class="stack">' + vistaHorarioHTML() + '</div>';
}

function vistaHorarioHTML() {
  if (vistaHorario === "mes") return cabeceraHorario("Exámenes, entregas y planes", "Tu mes") + vistaCalendarioHTML();   // pantallas.js
  if (!(estado.horario || []).length) {
    return cabeceraHorario("Tus clases", "Horario") + tarjetaCrearHorario() + '<button class="btn-txt" data-act="nuevo-bloque">Solo quiero apuntar actividades</button>';
  }
  if (diaHorario === null) diaHorario = diaParaVer();
  const hayClases = estado.horario.some(function (b) { return b.tipo === "clase"; });
  return (vistaHorario === "semana" ? semanaHTML() : diaHTML()) +
    '<div class="tres">' +
    (hayClases ? '<button class="btn-sec" data-act="cambiar-clases">🏫 Clases</button>' : '<button class="btn-sec" data-act="horario-a-mano">🏫 Clases</button>') +
    '<button class="btn-sec" data-act="nuevo-bloque">＋ Actividad</button>' +
    '<button class="btn-sec" data-act="pasar-horario"' + (hayClases ? '' : ' disabled') + '>📤 Compartir</button></div>' +
    (vistaHorario === "dia" ? botonSinClase() : '');
}

// Título grande y los tres botones, como en las demás pestañas
function cabeceraHorario(arriba, titulo) {
  return cabecera(titulo, arriba) + '<div class="seg">' +
    '<button class="' + (vistaHorario === "dia" ? "on" : "") + '" data-act="vista-horario" data-v="dia">Día</button>' +
    '<button class="' + (vistaHorario === "semana" ? "on" : "") + '" data-act="vista-horario" data-v="semana">Semana</button>' +
    '<button class="' + (vistaHorario === "mes" ? "on" : "") + '" data-act="vista-horario" data-v="mes">Mes</button></div>';
}

// En el mes, al tocar un día: a qué hora entras y sales, o por qué no hay clase
function clasesDelDiaHTML(fecha) {
  const clases = bloquesDelDia(diaDeFecha(fecha)).filter(function (b) { return b.tipo === "clase"; });
  const vacaciones = vacacionesDe(fecha);
  if (vacaciones) return '<p class="muted">❄️ Vacaciones hasta el ' + fechaCorta(vacaciones.hasta) + '</p>';
  if (!clases.length) return "";
  if (sinClase(fecha)) return '<div class="row between"><p class="muted">🎉 Sin clase</p><button class="btn-txt" data-act="dia-sin-clase" data-fecha="' + fecha + '">Deshacer</button></div>';
  const texto = '🏫 De ' + horaCorta(clases[0].inicio) + ' a ' + horaCorta(clases[clases.length - 1].fin);
  if (fecha < hoy()) return '<p class="muted">' + texto + '</p>';
  return '<div class="row between"><p class="muted">' + texto + '</p><button class="btn-txt" data-act="dia-sin-clase" data-fecha="' + fecha + '">Marcar fiesta</button></div>';
}

// Para festivos y puentes. No sale en vacaciones ni en días que ya han pasado
function botonSinClase() {
  const fecha = fechaDelDia(diaHorario);
  const tieneClase = bloquesDeFecha(fecha).some(function (b) { return b.tipo === "clase"; });
  if (!tieneClase || fecha < hoy()) return "";
  return '<button class="btn-txt sin-clase" data-act="dia-sin-clase" data-fecha="' + fecha + '">¿Es fiesta? Marcar sin clase</button>';
}

// ---------- El día ----------
function diaHTML() {
  const fecha = fechaDelDia(diaHorario);
  const vacaciones = vacacionesDe(fecha), festivo = !vacaciones && sinClase(fecha);
  // En vacaciones se ve el horario normal con un aviso; en un festivo, solo las actividades
  const delDia = festivo ? bloquesDeFecha(fecha) : bloquesDelDia(diaHorario);
  const bloques = juntarSeguidas(delDia);
  const dias = diasDelHorario();
  if (!dias.includes(diaHorario)) dias.push(diaHorario);
  const chips = dias.map(function (d) {
    const elegido = d === diaHorario;
    return '<button class="dia-num' + (elegido ? ' on' : '') + (fechaDelDia(d) === hoy() ? ' hoy' : '') + '" data-act="dia-horario" data-d="' + d + '" aria-pressed="' + elegido + '" aria-label="' + DIAS[d] + '">' +
      DIAS_CORTOS[d] + '<b>' + Number(fechaDelDia(d).slice(8)) + '</b></button>';
  }).join("");

  let lista = "";
  bloques.forEach(function (b, i) {
    const antes = bloques[i - 1];
    const hueco = antes ? aMinutos(b.inicio) - aMinutos(antes.fin) : 0;
    if (antes && antes.tipo === "clase" && b.tipo === "clase" && hueco > 0) lista += '<p class="pausa">' + (hueco <= 45 ? "Recreo" : "Hora libre") + ' · ' + hueco + ' min</p>';
    lista += bloqueGrande(b, fecha);
    const quedanClases = bloques.slice(i + 1).some(function (x) { return x.tipo === "clase"; });
    if (b.tipo === "clase" && !quedanClases) lista += '<p class="pausa">Sales a las ' + horaCorta(b.fin) + '</p>';
  });
  if (!bloques.length && !festivo) lista = '<p class="vacio">Nada este día. ¡A descansar!</p>';
  let aviso = "";
  if (vacaciones) aviso = '<p class="aviso-dia">❄️ Vacaciones hasta el ' + fechaCorta(vacaciones.hasta) + '</p>';
  if (festivo) aviso = '<div class="aviso-dia row between"><span>🎉 Este día no hay clase</span><button class="btn-txt" data-act="dia-sin-clase" data-fecha="' + fecha + '">Deshacer</button></div>';

  return cabeceraHorario(fechaLarga(fecha), nombreDelDia(diaHorario)) +
    '<div class="dias-num" style="grid-template-columns:repeat(' + dias.length + ',minmax(0,1fr))">' + chips + '</div>' +
    aviso + '<div class="clases" id="listaDia">' + lista + '</div>';
}

// ---------- La semana ----------
// Las filas de la tabla, de lunes a viernes. Cada fila es una hora: cuándo empieza y cuándo acaba.
// Las clases van seguidas y las actividades en sus propias filas, así nada se pisa aunque coincida
function filasSemana() {
  const dias = [0, 1, 2, 3, 4];
  const esClase = function (b) { return b.tipo === "clase"; };
  const todos = dias.map(bloquesDelDia).flat();
  const clases = [];
  for (const b of todos.filter(esClase)) {
    if (!clases.some(function (f) { return f.inicio === b.inicio && f.fin === b.fin; })) clases.push({ inicio: b.inicio, fin: b.fin, clase: true, celdas: [] });
  }
  // Una clase de dos horas no tiene fila propia si ya están las dos horas sueltas
  const filas = clases.filter(function (f) {
    const empieza = clases.some(function (x) { return x.inicio === f.inicio && x.fin < f.fin; });
    const acaba = clases.some(function (x) { return x.fin === f.fin && x.inicio > f.inicio; });
    return !(empieza && acaba);
  }).sort(porHora);
  const actividades = [];
  const ponerAparte = function (b, dia) {
    let fila = actividades.find(function (f) {
      return f.inicio === b.inicio && f.fin === b.fin && !f.celdas.some(function (c) { return c.dia === dia; });
    });
    if (!fila) { fila = { inicio: b.inicio, fin: b.fin, clase: false, celdas: [] }; actividades.push(fila); }
    fila.celdas.push({ bloque: b, dia: dia, alto: 1 });
  };
  for (const dia of dias) {
    let libre = 0;   // la primera fila que queda libre ese día
    for (const b of juntarSeguidas(bloquesDelDia(dia).filter(esClase))) {
      const exacta = filas.findIndex(function (f) { return f.inicio === b.inicio && f.fin === b.fin; });
      const primera = exacta >= 0 ? exacta : filas.findIndex(function (f) { return f.inicio === b.inicio; });
      const ultima = exacta >= 0 ? exacta : filas.map(function (f) { return f.fin; }).lastIndexOf(b.fin);
      if (primera < libre || ultima < primera) { ponerAparte(b, dia); continue; }
      filas[primera].celdas.push({ bloque: b, dia: dia, alto: ultima - primera + 1 });
      libre = ultima + 1;
    }
    for (const b of bloquesDelDia(dia)) if (!esClase(b)) ponerAparte(b, dia);
  }
  actividades.sort(porHora);
  // Lo que acaba antes de entrar a clase va arriba; lo demás, debajo
  const antes = actividades.filter(function (f) { return filas.length && f.fin <= filas[0].inicio; });
  const despues = actividades.filter(function (f) { return !antes.includes(f); });
  return antes.concat(filas, despues);
}

function porHora(a, b) { return (a.inicio + a.fin) < (b.inicio + b.fin) ? -1 : 1; }

function semanaHTML() {
  const filas = filasSemana();
  let html = '<span></span>';
  for (let d = 0; d < 5; d++) {
    html += '<button class="semana-dia' + (fechaDelDia(d) === hoy() ? ' hoy' : '') + '" data-act="ir-dia" data-d="' + d + '" aria-label="Ver el ' + DIAS[d].toLowerCase() + '">' + DIAS[d].slice(0, 3) + '</button>';
  }
  let linea = 2;   // la línea 1 son los días
  filas.forEach(function (f, i) {
    // Una raya separa las clases de las actividades
    if (i > 0 && filas[i - 1].clase !== f.clase) { html += '<hr class="semana-raya" style="grid-row:' + linea + '">'; linea++; }
    html += '<p class="semana-hora" style="grid-row:' + linea + '"><b>' + horaCorta(f.inicio) + '</b><span>' + horaCorta(f.fin) + '</span></p>';
    for (const c of f.celdas) html += celdaSemana(c, linea);
    linea++;
  });
  return cabeceraHorario("Horario", "Tu semana") + (filas.length ? '<div class="semana">' + html + '</div>' : '') + finDeSemanaHTML();
}

function celdaSemana(c, linea) {
  const b = c.bloque, f = fichaBloque(b), marca = marcaClase(b, fechaDelDia(c.dia));
  const recreo = b.tipo === "clase" && aMinutos(b.fin) - aMinutos(b.inicio) < 45;   // en gris
  return '<button class="semana-celda' + (recreo ? ' corta' : '') + (fechaDelDia(c.dia) === hoy() && esAhora(b) ? ' ahora' : '') + '" data-act="ver-bloque" data-id="' + b.id + '"' +
    ' aria-label="' + DIAS[c.dia] + ', de ' + horaCorta(b.inicio) + ' a ' + horaCorta(b.fin) + ', ' + esc(b.titulo) + (marca ? ', ' + marca.toLowerCase() : '') + '"' +
    ' style="--k:' + f.color + ';grid-column:' + (c.dia + 2) + ';grid-row:' + linea + ' / span ' + c.alto + '">' +
    '<span>' + esc(b.tipo === "clase" ? f.corto : nombreCorto(b.titulo)) + '</span>' + (marca ? '<i>' + (marca === "Examen" ? "!" : "") + '</i>' : '') + '</button>';
}

// El sábado y el domingo van aparte, para que los nombres de la tabla no salgan cortados
function finDeSemanaHTML() {
  return [5, 6].filter(function (d) { return bloquesDelDia(d).length; }).map(function (d) {
    return '<div class="card finde"><h2>' + DIAS[d] + '</h2>' +
      bloquesDelDia(d).map(function (b) {
        return '<button class="finde-cosa" style="--k:' + fichaBloque(b).color + '" data-act="ver-bloque" data-id="' + b.id + '"><b>' + esc(b.titulo) + '</b><span>' + horaCorta(b.inicio) + ' – ' + horaCorta(b.fin) + '</span></button>';
      }).join("") + '</div>';
  }).join("");
}

// ---------- Tarjeta para Inicio: qué toca ahora o qué tienes mañana ----------
function tarjetaHorarioHoy() {
  if (!(estado.horario || []).length) return "";   // se añade desde la tarjeta "Apunta algo" (pantallas.js)
  const d = diaParaVer(), fecha = fechaDelDia(d), esHoy = fecha === hoy();
  const quedan = juntarSeguidas(bloquesDeFecha(fecha)).filter(function (b) { return !esHoy || aMinutos(b.fin) > minutosAhora(); });
  if (!quedan.length) return "";
  const cabeza = '<div class="card stack tight"><div class="row between"><h2>' + nombreDelDia(d) + '</h2><button class="btn-txt" data-act="ir-horario">Ver horario</button></div>';
  if (esHoy) return cabeza + '<div class="clases">' + quedan.slice(0, 2).map(function (b) { return bloqueGrande(b, fecha); }).join("") + '</div></div>';
  // Otro día: solo los iconos, para preparar la mochila
  return cabeza + '<p class="muted">Entras a las ' + horaCorta(quedan[0].inicio) + '</p><div class="chips">' + quedan.map(function (b) {
    const f = fichaBloque(b);
    return '<span class="mochila" style="--k:' + f.color + '">' + f.icono + ' ' + esc(f.corto) + '</span>';
  }).join("") + '</div></div>';
}

// ---------- Al tocar una clase ----------
function hojaClase(b) {
  const asig = b.asignatura || b.titulo, f = fichaBloque(b);
  abrirHoja('<div class="row between"><div><p class="label">' + DIAS[b.dia] + ', ' + horaCorta(b.inicio) + '</p><h2>' + f.icono + ' ' + esc(b.titulo) + '</h2></div><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<div class="dos"><button class="btn-sec" data-act="deberes-de" data-a="' + esc(asig) + '">✏️ Tengo deberes</button>' +
    '<button class="btn-sec" data-act="examen-de" data-a="' + esc(asig) + '">📅 Hay examen</button></div>' +
    '<label class="f">Aula o profe (opcional)<input id="clAula" data-id="' + b.id + '" maxlength="30" placeholder="Ej: Aula 12" value="' + esc(b.aula || "") + '"></label>' +
    '<button class="btn-sec full" data-act="cambiar-esta" data-id="' + b.id + '">Cambiar esta clase</button>');
}

// Deja elegida una asignatura en el desplegable. Si no está en la lista, la añade
function elegirAsig(id, nombre) {
  const caja = $(id);
  if (!Array.from(caja.options).some(function (o) { return o.value === nombre; })) caja.add(new Option(nombre, nombre));
  caja.value = nombre;
}

// El aula se guarda sola al escribirla, en todas las clases de esa asignatura
document.addEventListener("change", function (ev) {
  if (ev.target.id !== "clAula") return;
  const b = estado.horario.find(function (x) { return x.id === ev.target.dataset.id; });
  const nueva = ev.target.value.trim(), vieja = b.aula || "";
  for (const x of estado.horario) if (x.tipo === "clase" && x.titulo === b.titulo && (x.aula || "") === vieja) x.aula = nueva;
  guardar(); pintar();
});

// El próximo día que tienes esa asignatura (sin contar hoy ni los días sin clase). null = no está en tu horario
function proximaClase(asignatura) {
  for (let i = 1; i <= 100; i++) {
    const fecha = sumarDias(hoy(), i);
    if (bloquesDeFecha(fecha).some(function (b) { return b.tipo === "clase" && (b.asignatura || b.titulo) === asignatura; })) return fecha;
  }
  return null;
}

// ---------- Formulario de actividades (fútbol, academia, ratos de estudio…) ----------
let tipoElegido = "deporte";
let avisarElegido = false;
let duraElegida = 60;
const DURACIONES = [[30, "30 min"], [45, "45 min"], [60, "1 h"], [90, "1 h 30"], [120, "2 h"]];

// Por defecto avisamos en los bloques de Estudio y Deberes (en las clases sería un rollo)
function avisaBloque(b) {
  if (b.avisar !== undefined) return b.avisar;
  return b.tipo === "estudio" || b.tipo === "deberes";
}

function hojaBloque(id, tipo) {
  const b = (estado.horario || []).find(function (x) { return x.id === id; });
  tipoElegido = b ? b.tipo : tipo || "deporte";
  avisarElegido = b ? avisaBloque(b) : tipoElegido === "estudio";
  duraElegida = b ? aMinutos(b.fin) - aMinutos(b.inicio) : 60;
  const tipos = ["deporte", "academia", "musica", "estudio", "otro"];
  if (!tipos.includes(tipoElegido)) tipos.push(tipoElegido);

  abrirHoja('<div class="row between"><h2>' + (b ? "Editar" : "Nueva actividad") + '</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<div class="tipos">' + tipos.map(function (t) {
      return '<button class="tipo' + (t === tipoElegido ? ' on' : '') + '" data-act="tipo-bloque" data-tipo="' + t + '" aria-pressed="' + (t === tipoElegido) + '"><span aria-hidden="true">' + TIPOS[t].icono + '</span>' + TIPOS[t].nombre + '</button>';
    }).join("") + '</div>' +
    '<label class="f">Nombre<input id="blTitulo" value="' + (b ? esc(b.titulo) : '') + '" placeholder="Ej: Fútbol" maxlength="50"></label>' +
    '<div><p class="label" style="margin-bottom:8px">Días</p><div class="dias-chips">' + DIAS_CORTOS.map(function (l, d) {
      return '<button class="dia-chip' + (b && b.dia === d ? ' on' : '') + '" data-act="marcar-dia" data-d="' + d + '" aria-label="' + DIAS[d] + '">' + l + '</button>';
    }).join("") + '</div></div>' +
    '<div class="dos"><label class="f">Empieza<input id="blInicio" type="time" value="' + (b ? b.inicio : "17:00") + '"></label>' +
    '<label class="f">Acaba<input id="blFin" type="time" value="' + (b ? b.fin : "18:00") + '"></label></div>' +
    '<div><p class="label" style="margin-bottom:8px">Dura</p><div class="chips">' + DURACIONES.map(function (d) {
      return '<button class="chip' + (d[0] === duraElegida ? ' on' : '') + '" data-act="dura-bloque" data-min="' + d[0] + '">' + d[1] + '</button>';
    }).join("") + '</div></div>' +
    '<button class="interruptor' + (avisarElegido ? ' on' : '') + '" data-act="avisar-bloque" id="blAvisar">Avisarme al empezar<i></i></button>' +
    '<p class="err" id="blErr"></p>' +
    '<button class="btn" data-act="guardar-bloque" data-id="' + (b ? b.id : "") + '">' + (b ? "Guardar" : "Añadir") + '</button>' +
    (b ? '' : '<button class="btn-sec full" data-act="guardar-y-otra">Añadir y poner otra</button>') +
    (b ? '<button class="btn-sec btn-danger full" data-act="borrar-bloque" data-id="' + b.id + '">Borrar</button>' : ''));
}

// "Acaba" y "Dura" dicen lo mismo: al cambiar una hora o la duración, se pone de acuerdo lo demás
function ajustarFin(que) {
  const inicio = $("blInicio").value, fin = $("blFin").value;
  if (!inicio) return;
  if (que === "fin" || duraElegida <= 0) {
    if (fin) duraElegida = aMinutos(fin) - aMinutos(inicio);
  } else $("blFin").value = horaGuardada(Math.min(1439, aMinutos(inicio) + duraElegida));
  document.querySelectorAll('[data-act="dura-bloque"]').forEach(function (c) { c.classList.toggle("on", Number(c.dataset.min) === duraElegida); });
}

document.addEventListener("change", function (ev) {
  if (ev.target.id === "blInicio") ajustarFin("inicio");
  if (ev.target.id === "blFin") ajustarFin("fin");
});

// seguir = no cerrar, para poner otra a continuación
function guardarBloque(id, seguir) {
  const titulo = $("blTitulo").value.trim() || TIPOS[tipoElegido].nombre;   // sin nombre: "Deporte", "Academia"…
  const inicio = $("blInicio").value, fin = $("blFin").value;
  const dias = [];
  document.querySelectorAll('[data-act="marcar-dia"].on').forEach(function (c) { dias.push(Number(c.dataset.d)); });
  if (!dias.length) { $("blErr").textContent = "Marca al menos un día."; return; }
  if (!inicio) { $("blErr").textContent = "Pon a qué hora empieza."; return; }
  if (!fin) { $("blErr").textContent = "Pon a qué hora acaba."; return; }
  if (fin <= inicio) { $("blErr").textContent = "Tiene que acabar después de empezar."; return; }

  estado.horario = estado.horario || [];
  const cambiados = [];
  if (id) {
    // Editar: quitamos los avisos que tenía y cambiamos el bloque con el primer día marcado...
    const b = estado.horario.find(function (x) { return x.id === id; });
    cancelarAvisosBloque(b);
    Object.assign(b, { titulo: titulo, tipo: tipoElegido, dia: dias[0], inicio: inicio, fin: fin, avisar: avisarElegido });
    cambiados.push(b);
    dias.shift();
  }
  // ...y creamos uno nuevo por cada día que quede
  for (const d of dias) {
    const nuevo = { id: nuevoId(), titulo: titulo, tipo: tipoElegido, asignatura: "", dia: d, inicio: inicio, fin: fin, avisar: avisarElegido };
    estado.horario.push(nuevo);
    cambiados.push(nuevo);
  }
  for (const b of cambiados) programarAvisosBloque(b);
  diaHorario = cambiados[0].dia;
  guardar();
  if (seguir) {   // mismos días, y empieza cuando acaba la que acabas de poner
    $("blTitulo").value = "";
    $("blErr").textContent = "";
    $("blInicio").value = fin;
    ajustarFin("inicio");
    $("blTitulo").focus();
  } else cerrarHoja();
  // Si choca con otra cosa del horario, avisamos (pero se guarda igual)
  const choque = buscarChoque(titulo, inicio, fin);
  if (choque) toast("⚠️ Ojo: coincide con «" + choque.titulo + "» (" + DIAS[choque.dia] + ")");
  else toast(id ? "✓ Cambios guardados" : TIPOS[tipoElegido].icono + " Añadido a tu horario");
  pintar();
}

// Busca otro bloque que se pise en horas con el que acabas de guardar
function buscarChoque(titulo, inicio, fin) {
  const misBloques = estado.horario.filter(function (b) { return b.titulo === titulo && b.inicio === inicio && b.fin === fin; });
  for (const mio of misBloques) {
    for (const otro of bloquesDelDia(mio.dia)) {
      if (otro.id === mio.id) continue;
      // Se pisan si uno empieza antes de que el otro termine, y al revés
      if (aMinutos(otro.inicio) < aMinutos(fin) && aMinutos(inicio) < aMinutos(otro.fin)) return otro;
    }
  }
  return null;
}

// ---------- Botones del horario ----------
const ACCIONES_HORARIO = {
  "ir-horario": function () { diaHorario = null; vistaHorario = "dia"; irA("horario"); },
  "vista-horario": function (b) { vistaHorario = b.dataset.v; pintarHorario(); },
  "dia-horario": function (b) { diaHorario = Number(b.dataset.d); pintarHorario(); },
  "ir-dia": function (b) { diaHorario = Number(b.dataset.d); vistaHorario = "dia"; pintarHorario(); },
  "nuevo-bloque": function (b) { hojaBloque(null, b.dataset.tipo); },
  "ver-bloque": function (boton) {
    const b = estado.horario.find(function (x) { return x.id === boton.dataset.id; });
    if (b.tipo === "clase") hojaClase(b);
    else if (esAhora(b) && b.tipo === "estudio") avisoBloque(b);   // toca estudiar ahora mismo
    else hojaBloque(b.id);
  },
  "deberes-de": function (b) {
    hojaDeber(proximaClase(b.dataset.a), null);
    elegirAsig("deAsig", b.dataset.a);
  },
  "examen-de": function (b) {
    hojaExamen(proximaClase(b.dataset.a), null);
    elegirAsig("exAsig", b.dataset.a);
  },
  "dia-sin-clase": function (b) {
    const lista = estado.diasSinClase || [], fecha = b.dataset.fecha;
    // Se quitan los que ya han pasado, para que la lista no crezca sin parar
    estado.diasSinClase = (lista.includes(fecha) ? lista.filter(function (f) { return f !== fecha; }) : lista.concat([fecha])).filter(function (f) { return f >= hoy(); });
    guardar(); pintar();
  },
  "pasar-horario": function () { pasarHorario(); },
  "cambiar-esta": function (boton) {
    const b = estado.horario.find(function (x) { return x.id === boton.dataset.id; });
    cerrarHoja();
    if (b.dia > 4) { hojaBloque(b.id); return; }   // el horario de clase solo llega al viernes
    editarHorario(b.dia, b.inicio);   // crear-horario.js
  },
  "tipo-bloque": function (b) {
    tipoElegido = b.dataset.tipo;
    document.querySelectorAll('[data-act="tipo-bloque"]').forEach(function (c) { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); });
    avisarElegido = tipoElegido === "estudio";   // el aviso que le toca por defecto
    $("blAvisar").classList.toggle("on", avisarElegido);
  },
  "guardar-y-otra": function () { guardarBloque("", true); },
  "dura-bloque": function (b) {
    duraElegida = Number(b.dataset.min);
    ajustarFin("dura");
  },
  "avisar-bloque": function (b) { avisarElegido = !avisarElegido; b.classList.toggle("on", avisarElegido); },
  "marcar-dia": function (b) { b.classList.toggle("on"); },
  "guardar-bloque": function (b) { guardarBloque(b.dataset.id); },
  "borrar-bloque": function (b) {
    const viejo = estado.horario.find(function (x) { return x.id === b.dataset.id; });
    if (viejo) cancelarAvisosBloque(viejo);
    estado.horario = estado.horario.filter(function (x) { return x.id !== b.dataset.id; });
    guardar(); cerrarHoja(); pintar();
    toast("Borrado");
  },
  // Empezar a estudiar desde un bloque de estudio: dura lo que le queda al bloque
  "empezar-bloque": function (b) {
    const bloque = estado.horario.find(function (x) { return x.id === b.dataset.id; });
    // Lo que le queda al bloque, pero como mucho 50 min (luego toca descanso, como en Pomodoro)
    const quedan = Math.min(50, Math.max(5, aMinutos(bloque.fin) - minutosAhora()));
    cerrarCapa();
    empezarSesion(bloque.titulo, bloque.asignatura, quedan, null);
  }
};

// Pasar de día deslizando el dedo sobre la lista
let dedoX = null, dedoY = null;
document.addEventListener("touchstart", function (ev) {
  const dentro = ev.target.closest && ev.target.closest("#listaDia");
  dedoX = dentro ? ev.touches[0].clientX : null;
  dedoY = dentro ? ev.touches[0].clientY : null;
}, { passive: true });
document.addEventListener("touchend", function (ev) {
  if (dedoX === null) return;
  const x = ev.changedTouches[0].clientX - dedoX, y = ev.changedTouches[0].clientY - dedoY;
  dedoX = null;
  if (Math.abs(x) < 60 || Math.abs(y) > 50) return;   // no ha sido un deslizamiento claro
  const dias = diasDelHorario();
  const siguiente = dias[dias.indexOf(diaHorario) + (x < 0 ? 1 : -1)];
  if (siguiente === undefined) return;
  diaHorario = siguiente;
  pintarHorario();
}, { passive: true });

// =====================================================
// AVISOS DEL HORARIO
// El servidor solo sabe mandar avisos de una fecha concreta, así que
// programamos las próximas 2 semanas de cada bloque. Cada vez que abres
// la app se vuelven a programar, así nunca se acaban.
// =====================================================

// Las veces que va a empezar este bloque en los próximos 14 días
function proximasVecesBloque(b) {
  const veces = [];
  for (let i = 0; i < 14; i++) {
    const fecha = sumarDias(hoy(), i);
    const dia = (new Date(fecha + "T12:00:00").getDay() + 6) % 7;
    if (dia !== b.dia) continue;
    veces.push({
      clave: "hor-" + b.id + "-" + fecha.replace(/-/g, ""),
      cuando: new Date(fecha + "T" + b.inicio + ":00")
    });
  }
  return veces;
}

function textoAvisoBloque(b) {
  const t = TIPOS[b.tipo] || TIPOS.otro;
  return "Son las " + b.inicio + ": toca «" + b.titulo + "» " + t.icono + " (hasta las " + b.fin + ").";
}

function programarAvisosBloque(b) {
  if (!avisaBloque(b)) return;
  for (const v of proximasVecesBloque(b)) if (b.tipo !== "clase" || !sinClase(fechaISO(v.cuando))) avisoNube(v.clave, v.cuando, "Apix 🗓️", textoAvisoBloque(b));
}

function cancelarAvisosBloque(b) {
  for (const v of proximasVecesBloque(b)) cancelarAvisoNube(v.clave);
}

// Reprograma todo el horario (como mucho una vez cada 6 horas, para no saturar)
function programarHorarioNube() {
  const ahora = Date.now();
  if (estado.syncHorario && ahora - estado.syncHorario < 6 * 3600000) return;
  estado.syncHorario = ahora;
  guardar();
  for (const b of estado.horario || []) programarAvisosBloque(b);
}

// Con la app abierta: si empieza un bloque con aviso, Apix sale en grande
function comprobarHorario() {
  for (const b of bloquesDeFecha(hoy())) {
    if (!avisaBloque(b)) continue;
    const vez = proximasVecesBloque(b)[0];
    if (!vez || fechaISO(vez.cuando) !== hoy()) continue;
    if (yaToca(vez.clave, vez.cuando)) {
      mostrarAviso("Apix 🗓️", textoAvisoBloque(b), vez.clave);
      avisoBloque(b);
      return true;
    }
  }
  return false;
}

function avisoBloque(b) {
  const t = TIPOS[b.tipo] || TIPOS.otro;
  const estudio = b.tipo === "estudio" || b.tipo === "deberes";
  mostrarCapa('<div class="msg">' + apixSVG("anima", "xl") + '<p class="label">Apix · ' + esc(b.inicio) + '</p>' +
    '<h1>' + t.icono + ' ' + esc(b.titulo) + '</h1><p>Toca hasta las ' + esc(b.fin) + '. ' + (estudio ? FRASE_PALABRA : '¡Vamos!') + '</p>' +
    (estudio ? '<button class="btn" data-act="empezar-bloque" data-id="' + b.id + '">Empezar ahora</button>' : '') +
    '<button class="btn-sec full" data-act="cerrar-capa">Vale</button></div>');
}
