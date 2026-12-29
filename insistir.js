// =====================================================
// APIX STUDY · APIX, ENCIMA DE TI
// Si llega la hora de un plan de estudio y no empiezas, Apix insiste.
// Cuánto insiste se elige en Ajustes. Para cuando empiezas o dices "Hoy no puedo".
//
// p.empezado = ya te has puesto · p.hoyNo = has dicho que hoy no puedes
// estado.insistencias = avisos guardados en la nube: { "idDelPlan-ins1": "fecha y hora", ... }
// =====================================================

// Minutos después de la hora del plan en los que Apix vuelve a avisar
const NIVELES_INSISTIR = {
  no: { nombre: "Nada", texto: "Solo te aviso a la hora", humor: "descanso", minutos: [] },
  suave: { nombre: "Suave", texto: "Te lo recuerdo una vez", humor: "contento", minutos: [10] },
  normal: { nombre: "Normal", texto: "Insisto 3 veces", humor: "anima", minutos: [10, 25, 45] },
  pesado: { nombre: "Pesado", texto: "Cada 15 minutos, durante 2 horas", humor: "enfadado", minutos: [10, 25, 40, 55, 70, 85, 100, 115] }
};
const PLANES_CON_INSISTENCIA = 5;   // la nube guarda como mucho 200 avisos por móvil

const FRASES_INSISTIR = [
  "¿Qué pasa? Me lo prometiste.",
  "Sigo aquí. Solo cuesta empezar.",
  "Venga, aunque sean 5 minutos.",
  "¿Seguro que lo que haces ahora es más importante?",
  "No me voy a cansar yo antes que tú.",
  "Cuanto antes empieces, antes acabas.",
  "Todavía estás a tiempo.",
  "Último aviso. Mañana te va a costar más."
];

function nivelInsistir() {
  const n = configAvisos().insistir;
  return NIVELES_INSISTIR[n] ? n : "no";
}

function hayQueInsistir(p) {
  return esPlanEstudio(p) && !p.hecho && !p.empezado && !p.hoyNo;
}

// Los avisos de un plan. En las horas de silencio (y en clase, si lo has elegido) no se insiste
function insistenciasDePlan(p) {
  const c = configAvisos();
  const lista = NIVELES_INSISTIR[nivelInsistir()].minutos.map(function (min, i) {
    return { clave: p.id + "-ins" + (i + 1), cuando: new Date(fechaHoraPlan(p).getTime() + min * 60000),
      titulo: "Llevas " + min + " minutos tarde", texto: "«" + p.objetivo + "». " + FRASES_INSISTIR[i] };
  });
  return lista.filter(function (a) { return fueraDeSilencio(a.cuando, c, estado.horario).getTime() === a.cuando.getTime(); });
}

// Todos los que tendrían que estar guardados ahora mismo en la nube
function insistenciasPendientes(ahora) {
  const planes = estado.planes.filter(function (p) { return hayQueInsistir(p) && fechaHoraPlan(p).getTime() + 2 * 3600000 > ahora; })
    .sort(function (a, b) { return fechaHoraPlan(a) - fechaHoraPlan(b); }).slice(0, PLANES_CON_INSISTENCIA);
  return planes.map(insistenciasDePlan).flat().filter(function (a) { return a.cuando.getTime() > ahora; });
}

// Deja la nube igual que tus planes: guarda los que faltan y quita los que sobran.
// Va en cola (uno detrás de otro) para que un aviso no se guarde después de haberlo quitado
let colaInsistir = Promise.resolve();
function sincronizarInsistencias(todos) {
  colaInsistir = colaInsistir.then(function () { return hacerSincronizacion(todos); }).catch(function () { /* sin internet: se prueba otra vez al abrir */ });
  return colaInsistir;
}

async function hacerSincronizacion(todos) {
  if (permisoAvisos() !== "granted") return;
  if (!estado.insistencias) estado.insistencias = {};
  const tocan = insistenciasPendientes(Date.now());
  // Primero quitamos, que es lo que más prisa corre (acabas de empezar a estudiar)
  for (const clave of Object.keys(estado.insistencias)) {
    if (tocan.some(function (a) { return a.clave === clave; })) continue;
    const futuro = new Date(estado.insistencias[clave]).getTime() > Date.now();
    if (!futuro || await cancelarAvisoNube(clave)) delete estado.insistencias[clave];
  }
  for (const a of tocan) {
    const hora = a.cuando.toISOString();
    if (!todos && estado.insistencias[a.clave] === hora) continue;
    if (await avisoNube(a.clave, a.cuando, a.titulo, a.texto)) estado.insistencias[a.clave] = hora;
  }
  guardar();
}

// Con la app abierta: si toca insistir, sale la pantalla. Devuelve true si la enseña
function comprobarInsistencias() {
  for (const p of estado.planes) {
    if (!hayQueInsistir(p)) continue;
    let toca = false;
    for (const a of insistenciasDePlan(p)) if (yaToca(a.clave, a.cuando)) toca = true;
    if (toca) { pantallaTarde(p); vibrar([200, 100, 200]); return true; }
  }
  return false;
}

// ---------- La pantalla "Te estoy esperando" ----------
function pantallaTarde(p) {
  const tarde = Math.floor((Date.now() - fechaHoraPlan(p).getTime()) / 60000);
  let texto = "Es la hora.";
  if (tarde >= 5) texto = "Llevas " + plural(tarde, "minuto", "minutos") + " tarde.";
  if (tarde >= 60) texto = "Llevas más de una hora tarde.";
  mostrarCapa('<div class="msg">' + apixSVG(tarde >= 5 ? "enfadado" : "anima", "xl") + '<p class="label">' + esc(p.objetivo) + ' · ' + horaCorta(p.hora) + '</p>' +
    '<h1>Te estoy esperando</h1><p>' + texto + ' ¿Qué hacemos?</p>' +
    '<button class="btn" data-act="empezar-plan" data-id="' + p.id + '">Empezar ahora</button>' +
    (p.min > 5 ? '<button class="btn-sec full" data-act="solo-cinco" data-id="' + p.id + '">Solo 5 minutos</button>' : '') +
    '<button class="btn-sec full" data-act="posponer" data-min="30" data-id="' + p.id + '">En media hora</button>' +
    '<button class="btn-txt" data-act="hoy-no" data-id="' + p.id + '">Hoy no puedo</button></div>');
}

// Al empezar cualquier sesión, Apix deja de insistir con lo que ya tocaba
function dejarDeInsistir(planId) {
  for (const p of planesDelDia(hoy())) if (p.id === planId || fechaHoraPlan(p).getTime() <= Date.now()) p.empezado = true;
  sincronizarInsistencias();
}

// Después de "Solo 5 minutos": seguir con el plan entero o dejarlo
function botonesSoloCinco(planId) {
  return '<button class="btn" data-act="empezar-plan" data-id="' + planId + '">Ya que estoy, sigo</button><button class="btn-sec full" data-act="terminar-por-hoy">Por hoy vale</button>';
}

// ---------- Ajustes → Apix, encima de ti ----------
function parteInsistir() {
  const puesto = nivelInsistir();
  return '<p>Si llega la hora de un plan y no empiezas, ¿cuánto te insisto?</p>' + Object.keys(NIVELES_INSISTIR).map(function (n) {
      const x = NIVELES_INSISTIR[n];
      return '<button class="nivel-insistir' + (n === puesto ? ' on' : '') + '" data-act="nivel-insistir" data-n="' + n + '" aria-pressed="' + (n === puesto) + '">' + apixSVG(x.humor) +
        '<span class="grow"><b>' + x.nombre + '</b><span class="muted small">' + x.texto + '</span></span>' + (n === puesto ? '<b aria-hidden="true">✓</b>' : '') + '</button>';
    }).join("") +
    (permisoAvisos() === "granted" ? '' : '<div class="card stack tight"><p class="small">Para que te avise con la app cerrada, activa los avisos.</p><button class="btn" data-act="activar-avisos">Activar avisos</button></div>') +
    '<p class="muted small">Paro cuando empiezas o me dices «Hoy no puedo». En tus horas de silencio no insisto.</p>';
}

const ACCIONES_INSISTIR = {
  "nivel-insistir": function (b) { guardarConfigAvisos({ insistir: b.dataset.n }); hojaAjustes(); },
  "solo-cinco": function (b) {
    const p = estado.planes.find(function (x) { return x.id === b.dataset.id; });
    if (!p) return;
    cerrarCapa();
    empezarSesion(p.objetivo, p.asignatura, 5, p.id);
    estado.sesionActual.corta = true;   // sesion.js: el plan no cuenta como cumplido con 5 minutos
    guardar();
  },
  "hoy-no": function (b) {
    const p = estado.planes.find(function (x) { return x.id === b.dataset.id; });
    if (!p) return;
    p.hoyNo = true;
    guardar(); cerrarCapa(); pintar();
    sincronizarInsistencias();
    toast("Vale, hoy te dejo en paz. Mañana seguimos.");
  }
};
