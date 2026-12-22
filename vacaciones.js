// =====================================================
// APIX STUDY · VACACIONES
// Mientras estás de vacaciones, la racha se congela:
//   - Si no estudias, no se pierde (pero ese día no suma).
//   - Si estudias, suma como siempre.
// estado.vacaciones = [{ id, desde, hasta }]
// =====================================================

const MAX_DIAS_VACACIONES = 100;   // más o menos, un verano
const DIAS_ATRAS = 2;              // por si te acuerdas tarde (más atrás sería revivir una racha perdida)

// ---------- 1. CÁLCULOS ----------
function vacacionesDe(dia) {
  return (estado.vacaciones || []).find(function (v) { return dia >= v.desde && dia <= v.hasta; }) || null;
}

// Un día congelado: de vacaciones y sin estudiar
function diaCongelado(dia) {
  return minutosDelDia(dia) === 0 && vacacionesDe(dia) !== null;
}

// Domingo de Pascua de un año (fórmula de Gauss), para saber cuándo es Semana Santa
function domingoPascua(anio) {
  const a = anio % 19, b = anio % 4, c = anio % 7;
  const d = (19 * a + 24) % 30;
  const e = (2 * b + 4 * c + 6 * d + 5) % 7;
  let dias = 22 + d + e;                       // días desde el 1 de marzo
  if (dias === 57) dias = 50;                  // las dos excepciones de la fórmula
  if (dias === 56 && d === 28 && a > 10) dias = 49;
  return sumarDias(anio + "-03-01", dias - 1);
}

// Vacaciones que Apix ofrece solo. Las fechas son las normales; cada uno puede cambiarlas
function vacacionesPropuestas(fechaHoy) {
  const f = fechasCurso(fechaHoy);
  const pascua = domingoPascua(f.curso + 1);
  return [
    { clave: f.curso + "-navidad", nombre: "Navidad", desde: f.curso + "-12-23", hasta: (f.curso + 1) + "-01-07" },
    { clave: f.curso + "-santa", nombre: "Semana Santa", desde: sumarDias(pascua, -9), hasta: sumarDias(pascua, 1) },
    { clave: f.curso + "-verano", nombre: "Verano", desde: sumarDias(cuantasEvaluaciones() === 3 ? f.fin3 : (f.curso + 1) + "-06-18", 5), hasta: (f.curso + 1) + "-09-07" }
  ];
}

// La que toca ofrecer hoy: desde 5 días antes, si no la has puesto ni has dicho que no
function vacacionesParaOfrecer(fechaHoy) {
  const vistas = estado.vacacionesVistas || [];
  return vacacionesPropuestas(fechaHoy).find(function (v) {
    const cerca = fechaHoy >= sumarDias(v.desde, -5) && fechaHoy < v.hasta;
    const puesta = (estado.vacaciones || []).some(function (x) { return x.desde <= v.hasta && x.hasta >= v.desde; });
    return cerca && !puesta && !vistas.includes(v.clave);
  }) || null;
}

// Comprueba las fechas. Devuelve el error o "" si están bien
function errorVacaciones(desde, hasta, id) {
  if (!desde || !hasta) return "Pon las dos fechas.";
  if (hasta < desde) return "La vuelta tiene que ser después del primer día.";
  if (hasta < hoy()) return "Esas vacaciones ya han pasado.";
  if (diasEntre(desde, hasta) + 1 > MAX_DIAS_VACACIONES) return "Como mucho pueden ser " + MAX_DIAS_VACACIONES + " días.";
  const antes = (estado.vacaciones || []).find(function (v) { return v.id === id; });
  if (desde < sumarDias(hoy(), -DIAS_ATRAS) && !(antes && antes.desde === desde)) return "Pueden empezar, como mucho, hace " + DIAS_ATRAS + " días.";
  const choca = (estado.vacaciones || []).some(function (v) { return v.id !== id && v.desde <= hasta && v.hasta >= desde; });
  return choca ? "Ya tienes otras vacaciones en esas fechas." : "";
}

function guardarVacaciones(desde, hasta, id) {
  const resto = (estado.vacaciones || []).filter(function (v) { return v.id !== id; });
  estado.vacaciones = resto.concat([{ id: id || nuevoId(), desde: desde, hasta: hasta }]);
  guardar();
  programarAvisoRacha();   // curso.js: esos días no hay aviso de racha en peligro
}

// ---------- 2. PANTALLAS ----------
// En Inicio, cuando se acercan unas vacaciones
function tarjetaOfrecerVacaciones() {
  const v = vacacionesParaOfrecer(hoy());
  if (!v || !estado.sesiones.length) return "";
  return '<div class="card stack tight consejo"><p>❄️ <b>¿Vacaciones de ' + v.nombre + '?</b> Congelo tu racha del ' + fechaCorta(v.desde) + ' al ' + fechaCorta(v.hasta) + '. Si no estudias, no la pierdes.</p>' +
    '<div class="acciones"><button class="btn auto" data-act="activar-vacaciones">Congelar racha</button>' +
    '<button class="btn-sec" data-act="ver-vacaciones">Otras fechas</button>' +
    '<button class="btn-txt" data-act="no-vacaciones">No</button></div></div>';
}

// Línea de "Tu progreso": el protector o, si estás de vacaciones, hasta cuándo
function lineaProtector() {
  const v = vacacionesDe(hoy());
  if (v) return '<button class="btn-txt protector" data-act="ver-vacaciones">❄️ Racha congelada hasta el ' + fechaCorta(v.hasta) + '</button>';
  return '<button class="btn-txt protector" data-act="info-protector">' + (protectorDisponible() ? "🛡️ Protector de racha: te queda 1 esta semana" : "🛡️ Protector de racha: ya usado esta semana") + '</button>';
}

function hojaVacaciones(id) {
  const v = (estado.vacaciones || []).find(function (x) { return x.id === id; });
  const oferta = vacacionesParaOfrecer(hoy());
  let desde = v ? v.desde : hoy();
  let hasta = v ? v.hasta : sumarDias(hoy(), 7);
  if (!v && oferta) { desde = oferta.desde < hoy() ? hoy() : oferta.desde; hasta = oferta.hasta; }
  const puestas = (estado.vacaciones || []).filter(function (x) { return x.hasta >= hoy() && x.id !== id; }).map(function (x) {
    return '<div class="item"><div class="grow"><span class="name">❄️ ' + fechaCorta(x.desde) + ' – ' + fechaCorta(x.hasta) + '</span></div>' +
      '<button class="btn-sec" data-act="editar-vacaciones" data-id="' + x.id + '">Editar</button></div>';
  }).join("");
  abrirHoja('<div class="row between"><h2>Vacaciones</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<p class="muted">Tu racha se congela: si no estudias, no se pierde; si estudias, suma como siempre.</p>' +
    (puestas ? '<div class="card list">' + puestas + '</div><p class="label">Añadir otras</p>' : '') +
    '<div class="dos"><label class="f">Primer día<input type="date" id="vaDesde" value="' + desde + '"></label>' +
    '<label class="f">Último día<input type="date" id="vaHasta" value="' + hasta + '"></label></div>' +
    '<p class="err" id="vaErr"></p>' +
    '<button class="btn" data-act="guardar-vacaciones" data-id="' + (v ? v.id : '') + '">' + (v ? "Guardar cambios" : "Congelar racha") + '</button>' +
    (v ? '<button class="btn-sec btn-danger full" data-act="quitar-vacaciones" data-id="' + v.id + '">' + (v.desde < hoy() ? "Terminar hoy las vacaciones" : "Quitar") + '</button>' : ''));
}

// ---------- Botones ----------
const ACCIONES_VACACIONES = {
  "ver-vacaciones": function () {
    const v = vacacionesDe(hoy());
    hojaVacaciones(v ? v.id : null);
  },
  "editar-vacaciones": function (b) { hojaVacaciones(b.dataset.id); },
  "activar-vacaciones": function () {
    const v = vacacionesParaOfrecer(hoy());
    if (!v) return;
    const primero = sumarDias(hoy(), -DIAS_ATRAS);
    guardarVacaciones(v.desde < primero ? primero : v.desde, v.hasta);
    pintar();
    toast("❄️ Racha congelada. ¡Disfruta!");
  },
  "no-vacaciones": function () {
    estado.vacacionesVistas = (estado.vacacionesVistas || []).concat([vacacionesParaOfrecer(hoy()).clave]);
    guardar(); pintar();
    toast("Vale. Si cambias de idea, está en Ajustes");
  },
  "guardar-vacaciones": function (b) {
    const desde = $("vaDesde").value;
    const hasta = $("vaHasta").value;
    const error = errorVacaciones(desde, hasta, b.dataset.id);
    if (error) { $("vaErr").textContent = error; return; }
    guardarVacaciones(desde, hasta, b.dataset.id);
    cerrarHoja(); pintar();
    toast("❄️ Vacaciones guardadas");
  },
  "quitar-vacaciones": function (b) {
    const v = estado.vacaciones.find(function (x) { return x.id === b.dataset.id; });
    // Si ya habían empezado, los días pasados se quedan congelados (si no, perderías la racha)
    if (v.desde < hoy()) v.hasta = sumarDias(hoy(), -1);
    else estado.vacaciones = estado.vacaciones.filter(function (x) { return x !== v; });
    guardar(); programarAvisoRacha(); cerrarHoja(); pintar();
  }
};
