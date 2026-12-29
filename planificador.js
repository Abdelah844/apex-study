// =====================================================
// APIX STUDY · PLANIFICADOR DE APIX
// 1. Plan automático: al apuntar un examen, Apix reparte sesiones de repaso
//    en los días de antes (10, 7, 4, 2 y 1 día antes).
// 2. ¿Qué estudio hoy?: Apix mira exámenes, deberes, planes y tarjetas
//    y te dice por dónde empezar.
// 3. Resumen del domingo: aviso a las 20:00 con tu semana.
// 4. Estadísticas por asignatura (para la pestaña Progreso).
// =====================================================

// ---------- APIX TE CONOCE ----------
// Mira lo que has hecho y avisa de lo que se te está quedando atrás.
// Devuelve { asignatura, mensaje, boton } o null si todo va bien.
function apixTeConoce(fechaHoy) {
  // 1. Una asignatura en la que has fallado 3 tarjetas o más esta semana
  const fallos = {};
  for (const t of estado.tarjetas || []) {
    if (t.ultimoFallo && diasEntre(t.ultimoFallo, fechaHoy) < 7 && t.caja <= 2) fallos[t.asignatura] = (fallos[t.asignatura] || 0) + 1;
  }
  const peor = Object.keys(fallos).sort(function (a, b) { return fallos[b] - fallos[a]; })[0];
  if (peor && fallos[peor] >= 3) {
    return {
      asignatura: peor, mensaje: "Se te está atragantando " + peor + ": esta semana has fallado " + fallos[peor] + " tarjetas. Vamos a por ellas.",
      boton: '<button class="btn auto" data-act="repasar" data-asig="' + esc(peor) + '">Repasar ' + esc(peor) + '</button>'
    };
  }

  // 2. Una asignatura importante que llevas 5 días o más sin tocar
  let olvidada = null;
  for (const a of asignaturasEnRiesgo(fechaHoy)) {
    const dias = diasSinEstudiar(a.nombre, fechaHoy);
    if (dias === null || dias < 5) continue;   // null = nunca la has estudiado en la app: no sabemos cuánto llevas
    if (!olvidada || a.puntos + dias > olvidada.puntos + olvidada.dias) olvidada = { nombre: a.nombre, motivo: a.motivo, puntos: a.puntos, dias: dias };
  }
  if (!olvidada) return null;
  return {
    asignatura: olvidada.nombre, mensaje: "Llevas " + olvidada.dias + " días sin tocar " + olvidada.nombre + " y " + olvidada.motivo + ". Hoy toca un rato.",
    boton: '<button class="btn auto" data-act="estudiar-asig" data-asig="' + esc(olvidada.nombre) + '">▶ 25 min de ' + esc(olvidada.nombre) + '</button>'
  };
}

// Días desde la última vez que estudiaste esa asignatura (null = nunca)
function diasSinEstudiar(asignatura, fechaHoy) {
  let ultima = "";
  for (const s of estado.sesiones) if (s.asignatura === asignatura && s.fecha > ultima) ultima = s.fecha;
  return ultima ? diasEntre(ultima, fechaHoy) : null;
}

// Asignaturas que no puedes dejar: con examen cerca, por recuperar o suspensas en el boletín
function asignaturasEnRiesgo(fechaHoy) {
  const lista = [];
  for (const e of proximosExamenes()) {
    const dias = diasEntre(fechaHoy, e.fecha);
    if (dias <= 14) lista.push({ nombre: e.asignatura, puntos: 30, motivo: "tienes examen en " + dias + (dias === 1 ? " día" : " días") });
  }
  for (const r of recusPendientes()) lista.push({ nombre: r.asignatura, puntos: 20, motivo: "la tienes que recuperar" });
  const curso = cursoActual();
  for (const a of asignaturasBoletin(curso)) {
    const fila = filaBoletin(a, curso);
    const final = fila ? finalBoletin(fila).nota : null;
    if (final !== null && final < 5) lista.push({ nombre: a, puntos: 10, motivo: "la llevas suspensa" });
  }
  return lista;
}

// ---------- HORAS SIN CHOQUES ----------
// Busca una hora libre ese día. Empieza por la que quieres; si está ocupada, prueba más tarde
// (hasta las 22:00) y luego antes (desde las 16:00). Si no hay hueco, deja la que querías.
function horaLibre(fecha, hora, min, planes) {
  const querida = aMinutos(hora);   // horario.js: "18:00" → 1080
  const ahora = fecha === hoy() ? aMinutos(horaActual()) : -1;
  const intentos = [];
  for (let m = querida; m <= 22 * 60; m += 15) intentos.push(m);
  for (let m = 16 * 60; m < querida; m += 15) intentos.push(m);
  // Lo que ya tienes: otros planes y tu horario (menos tus ratos de estudio, que son para esto)
  const ocupado = planes.filter(function (p) { return p.fecha === fecha; }).map(function (p) { return [aMinutos(p.hora), aMinutos(p.hora) + (p.min || 15)]; });
  for (const b of bloquesDeFecha(fecha)) if (b.tipo !== "estudio" && b.tipo !== "deberes") ocupado.push([aMinutos(b.inicio), aMinutos(b.fin)]);
  for (const m of intentos) {
    if (m <= ahora) continue;
    const choca = ocupado.some(function (o) { return m < o[1] && o[0] < m + min; });
    if (!choca) return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  }
  return hora;
}

// ---------- 1. PLAN AUTOMÁTICO PARA UN EXAMEN ----------
const DIAS_ANTES = [10, 7, 4, 2, 1];   // días antes del examen en los que se estudia

// Devuelve las sesiones que Apix propone (no guarda nada).
// hora = a qué hora estudiar, horaAhora = hora actual (para no proponer horas pasadas)
function propuestaPlanExamen(examen, fechaHoy, hora, horaAhora) {
  const tema = examen.tema || examen.asignatura;
  const quedan = diasEntre(fechaHoy, examen.fecha);
  const sesiones = [];
  for (const antes of DIAS_ANTES) {
    const fecha = sumarDias(examen.fecha, -antes);
    if (antes > quedan) continue;                              // ese día ya pasó
    if (fecha === fechaHoy && hora <= horaAhora) continue;     // hoy, pero la hora ya pasó
    // Si ya hay un plan de este examen ese día, no lo repetimos
    const yaHay = estado.planes.some(function (p) { return p.examenId === examen.id && p.fecha === fecha; });
    if (!yaHay) sesiones.push({ fecha: fecha, antes: antes });
  }
  // El texto de cada sesión: la primera para empezar, la última repaso final
  sesiones.forEach(function (s, i) {
    if (s.antes === 1) s.objetivo = "Repaso final de " + tema;
    else if (i === 0) s.objetivo = "Estudiar " + tema;
    else s.objetivo = "Repasar " + tema;
  });
  return sesiones;
}

// Lo que el usuario ha elegido en la ventana del plan
let planExamen = { id: null, hora: "18:00", min: 45 };

function abrirPlanExamen(examenId) {
  const ex = estado.examenes.find(function (e) { return e.id === examenId; });
  if (!ex) return;
  if (planExamen.id !== examenId) planExamen = { id: examenId, hora: configAvisos().tarde, min: 45 };
  const sesiones = propuestaPlanExamen(ex, hoy(), planExamen.hora, horaActual());
  const titulo = esc(ex.asignatura) + (ex.tema ? " · " + esc(ex.tema) : "");

  ponerHoras(sesiones);

  // Sin días libres: el examen es hoy (o ya tiene todas sus sesiones)
  if (!sesiones.length) {
    mostrarCapa('<div class="msg">' + apixSVG("anima", "lg") + '<h1>¡A repasar!</h1>' +
      '<p>' + (ex.fecha === hoy() ? "El examen de <b>" + titulo + "</b> es hoy. Haz un último repaso ahora." :
        "Ya tienes planes para todos los días antes de <b>" + titulo + "</b>.") + '</p>' +
      '<button class="btn" data-act="estudiar-ya" data-obj="' + esc("Repasar " + (ex.tema || ex.asignatura)) + '" data-asig="' + esc(ex.asignatura) + '" data-min="25">▶ Repasar ahora</button>' +
      '<button class="btn-sec full" data-act="plan-a-mano" data-id="' + ex.id + '">Hacer un plan a mano</button>' +
      '<button class="btn-txt" data-act="cerrar-capa">Cerrar</button></div>');
    return;
  }

  const lista = sesiones.map(function (s) {
    return '<div class="item"><div class="grow"><span class="name">' + esc(s.objetivo) + '</span>' +
      '<p class="muted small">' + fechaCorta(s.fecha) + ' · ' + s.hora + ' · ' + planExamen.min + ' min</p></div>' +
      '<span class="pill">' + (s.antes === 1 ? "1 día antes" : s.antes + " días antes") + '</span></div>';
  }).join("");
  const tiempos = [25, 45, 60].map(function (m) {
    return '<button class="chip ' + (m === planExamen.min ? "on" : "") + '" data-act="plan-examen-min" data-min="' + m + '">' + m + ' min</button>';
  }).join("");

  mostrarCapa('<div class="msg">' + apixSVG("estudia") +
    '<p class="label">Examen de ' + titulo + '</p><h1>¿Te preparo un plan?</h1>' +
    '<p class="muted">Estudiar poco a poco se recuerda mucho mejor que todo el último día.</p>' +
    '<div class="card list" style="width:100%;text-align:left">' + lista + '</div>' +
    '<div class="stack tight" style="width:100%;text-align:left"><label class="f">Hora de estudiar<input id="peHora" type="time" data-cambio="plan-examen-hora" value="' + planExamen.hora + '"></label>' +
    '<div><p class="label" style="margin-bottom:8px">Duración de cada sesión</p><div class="chips">' + tiempos + '</div></div></div>' +
    '<button class="btn" data-act="crear-plan-examen">✅ Sí, crear ' + sesiones.length + (sesiones.length === 1 ? ' sesión' : ' sesiones') + '</button>' +
    '<button class="btn-sec full" data-act="plan-a-mano" data-id="' + ex.id + '">Prefiero hacerlo a mano</button>' +
    '<button class="btn-txt" data-act="cerrar-capa">Ahora no</button></div>');
}

// Pone a cada sesión una hora que no choque con tus otros planes
function ponerHoras(sesiones) {
  const pendientes = estado.planes.filter(function (p) { return !p.hecho; });
  for (const s of sesiones) s.hora = horaLibre(s.fecha, planExamen.hora, planExamen.min, pendientes);
}

function crearPlanExamen() {
  const ex = estado.examenes.find(function (e) { return e.id === planExamen.id; });
  if (!ex) return;
  const sesiones = propuestaPlanExamen(ex, hoy(), planExamen.hora, horaActual());
  ponerHoras(sesiones);
  for (const s of sesiones) {
    const plan = {
      id: nuevoId(), hecho: false, avisado: false, examenId: ex.id,
      objetivo: s.objetivo, asignatura: ex.asignatura,
      fecha: s.fecha, hora: s.hora, min: planExamen.min, antes: 10
    };
    estado.planes.push(plan);
    programarAvisoPlan(plan);
  }
  guardar();
  cerrarCapa();
  pintar();
  confeti();
  if (permisoAvisos() === "default") {
    mostrarCapa('<div class="msg">' + apixSVG("anima", "lg") + '<h1>¡Plan hecho!</h1>' +
      '<p>' + plural(sesiones.length, 'sesión', 'sesiones') + ' antes del examen. Activa los avisos para que te recuerde cada una.</p>' +
      '<button class="btn" data-act="activar-avisos">Activar avisos</button><button class="btn-txt" data-act="cerrar-capa">Ahora no</button></div>');
  } else {
    toast("🗓️ Plan creado: " + plural(sesiones.length, "sesión", "sesiones") + ". Apix te avisará.");
  }
}

// ---------- 2. ¿QUÉ ESTUDIO HOY? ----------
// Junta todo lo pendiente, le da puntos según lo urgente que es
// y devuelve las 3 cosas más importantes.
function queEstudioHoy(fechaHoy) {
  const cosas = [];

  // Planes de hoy sin cumplir: lo prometiste
  for (const p of planesDelDia(fechaHoy)) {
    if (p.hecho || !esPlanEstudio(p)) continue;
    cosas.push({ tipo: "plan", puntos: 95, id: p.id, titulo: p.objetivo, asignatura: p.asignatura || "", texto: "Lo prometiste para las " + p.hora });
  }

  // Deberes: cuanto antes se entreguen, más puntos
  for (const d of deberesPendientes()) {
    const dias = diasEntre(fechaHoy, d.fecha);
    let puntos = 0;
    let texto = "";
    if (dias < 0) { puntos = 100; texto = "¡Entrega atrasada!"; }
    else if (dias === 0) { puntos = 92; texto = "Se entrega hoy"; }
    else if (dias === 1) { puntos = 84; texto = "Se entrega mañana"; }
    else if (dias === 2) { puntos = 60; texto = "Se entrega en 2 días"; }
    if (puntos) cosas.push({ tipo: "deber", puntos: puntos, titulo: d.titulo, asignatura: d.asignatura || "", texto: texto });
  }

  // Exámenes de los próximos 7 días (si hoy ya tienes un plan para él, no lo repetimos)
  for (const e of proximosExamenes()) {
    const dias = diasEntre(fechaHoy, e.fecha);
    if (dias > 7) continue;
    const recu = recuDelExamen(e.id);
    if (recu && temasPendientes(recu).length) continue;   // sale abajo, con el tema que toca
    const conPlanHoy = planesDelDia(fechaHoy).some(function (p) { return p.examenId === e.id && !p.hecho; });
    if (conPlanHoy) continue;
    cosas.push({
      tipo: "examen", puntos: 90 - dias * 4, titulo: e.tema || e.asignatura, asignatura: e.asignatura,
      texto: "Examen de " + e.asignatura + " " + (dias === 0 ? "hoy" : dias === 1 ? "mañana" : "en " + dias + " días")
    });
  }

  // Recuperaciones: el siguiente tema sin repasar
  for (const r of recusPendientes()) {
    const tema = temasPendientes(r)[0];
    if (!tema) continue;
    const conPlanHoy = planesDelDia(fechaHoy).some(function (p) { return p.recuId === r.id; });
    if (conPlanHoy) continue;
    const e = examenDeRecu(r);
    const dias = e ? diasEntre(fechaHoy, e.fecha) : null;
    if (dias !== null && dias < 0) continue;
    let puntos = 50;
    if (dias !== null && dias <= 7) puntos = 90 - dias * 4;
    let texto = "Recuperación de " + r.asignatura;
    if (dias !== null) texto += " " + (dias === 0 ? "hoy" : dias === 1 ? "mañana" : "en " + dias + " días");
    cosas.push({ tipo: "recu", puntos: puntos, id: r.id, titulo: tema.texto, asignatura: r.asignatura, texto: texto });
  }

  // PAU: el siguiente tema, si esta semana aún te quedan
  if (pauActiva() && diasEntre(fechaHoy, fechaPau()) >= 0) {
    const plan = planPau(fechaHoy);
    const s = siguientesPau(1)[0];
    if (plan && plan.quedan && s) cosas.push({ tipo: "pau", puntos: 56, titulo: s.tema.texto, asignatura: s.asig.nombre, texto: "PAU de " + s.asig.nombre + ": esta semana te " + (plan.quedan === 1 ? "queda 1 tema" : "quedan " + plan.quedan + " temas") });
  }

  // Lo que se te está quedando atrás (si no ha salido ya arriba)
  const aviso = vacacionesDe(fechaHoy) ? null : apixTeConoce(fechaHoy);
  if (aviso && !cosas.some(function (c) { return c.asignatura === aviso.asignatura; })) {
    cosas.push({ tipo: "conoce", puntos: 65, titulo: aviso.asignatura, texto: aviso.mensaje, boton: aviso.boton });
  }

  // Tarjetas que tocan repasar hoy
  const tarjetas = tarjetasParaHoy(null).length;
  if (tarjetas) {
    cosas.push({ tipo: "tarjetas", puntos: 55 + Math.min(tarjetas, 20), titulo: "Repasar tarjetas",
      texto: tarjetas + (tarjetas === 1 ? " tarjeta toca" : " tarjetas tocan") + " hoy" });
  }

  cosas.sort(function (a, b) { return b.puntos - a.puntos; });
  return cosas.slice(0, 3);
}

const ICONOS_COSA = { plan: "🤝", deber: "✏️", examen: "📅", tarjetas: "🃏", recu: "🔁", conoce: "👀", pau: "🎓" };

// El botón para empezar con una de esas cosas. clase: "auto" (pequeño) o "" (a todo lo ancho)
function botonCosa(c, clase) {
  const abre = '<button class="btn ' + clase + '" data-act="';
  if (c.tipo === "plan") return abre + 'empezar-plan" data-id="' + c.id + '">▶ Empezar</button>';
  if (c.tipo === "deber") return abre + 'estudiar-ya" data-obj="' + esc("Hacer: " + c.titulo) + '" data-asig="' + esc(c.asignatura) + '" data-min="25">▶ Empezar</button>';
  if (c.tipo === "examen") return abre + 'estudiar-ya" data-obj="' + esc("Repasar " + c.titulo) + '" data-asig="' + esc(c.asignatura) + '" data-min="45">▶ Empezar</button>';
  if (c.tipo === "conoce") return abre + 'estudiar-asig" data-asig="' + esc(c.titulo) + '">▶ Empezar</button>';
  if (c.tipo === "pau") return abre + 'estudiar-pau">▶ Empezar</button>';
  if (c.tipo === "recu") return abre + 'estudiar-recu" data-id="' + c.id + '">▶ Empezar</button>';
  return abre + 'repasar-ya">▶ Empezar</button>';
}

// Inicio: Apix elige por dónde empezar. Un solo botón, y "Elegir otra cosa" por si no te convence
function tarjetaEmpieza(primera) {
  const racha = '<div class="row between racha-linea"><span>🔥 <b>' + plural(rachaActual(), "día", "días") + '</b> de racha</span><span><b>' + minutosDelDia(hoy()) + ' min</b> hoy</span></div>';
  if (!primera) return '<div class="card hero stack tight">' + racha + '<h2>' + (estado.sesiones.length ? 'Lo llevas al día' : 'Tu primera sesión') + '</h2><button class="btn" data-act="ir" data-tab="estudiar">Estudiar algo</button></div>';
  return '<div class="card hero stack tight">' + racha +
    '<p class="label" style="margin-top:6px">Empieza por aquí</p><h2>' + esc(primera.titulo) + '</h2><p class="muted">' + esc(primera.texto) + '</p>' +
    botonCosa(primera, "") + '<button class="btn-txt" data-act="que-estudio">Elegir otra cosa</button></div>';
}

// De todos los avisos de Inicio sale solo uno: el primero de la lista que toque (van de más a menos urgente)
function avisoMasUrgente(primera) {
  const e = examenParaRepasoExpres(hoy());
  const yaEsLoPrimero = e && primera && primera.asignatura === e.asignatura;
  const repaso = yaEsLoPrimero ? "" : tarjetaRepasoExpres();   // si ya es lo primero, no se repite
  // Los que tienen fecha van antes. Las recuperaciones están siempre (también en Agenda), por eso van detrás
  return repaso || tarjetaOfrecerVacaciones() || tarjetaAvisoEvaluacion() || tarjetaCopia() || tarjetaOfrecerPau() || tarjetaRecusInicio() || tarjetaConsejo();
}

function abrirQueEstudio() {
  const cosas = queEstudioHoy(hoy());
  if (!cosas.length) {
    mostrarCapa('<div class="msg">' + apixSVG("campeon", "lg") + '<h1>¡Lo llevas al día!</h1>' +
      '<p>No tienes nada urgente. Puedes adelantar algo o descansar, que también hace falta.</p>' +
      '<button class="btn" data-act="ir-estudiar">Estudiar algo igualmente</button>' +
      '<button class="btn-txt" data-act="cerrar-capa">Cerrar</button></div>');
    return;
  }
  const lista = cosas.map(function (c, i) {
    const boton = botonCosa(c, "auto");
    return '<div class="item"><div class="dia-caja"><b>' + (i + 1) + '</b></div>' +
      '<div class="grow"><span class="name">' + ICONOS_COSA[c.tipo] + ' ' + esc(c.titulo) + '</span><p class="muted small">' + esc(c.texto) + '</p></div>' +
      '<div class="acciones">' + boton + '</div></div>';
  }).join("");
  mostrarCapa('<div class="msg">' + apixSVG("estudia") +
    '<p class="label">Apix ha mirado tu agenda</p><h1>Empieza por aquí</h1>' +
    '<div class="card list" style="width:100%;text-align:left">' + lista + '</div>' +
    '<button class="btn-sec full" data-act="estudio-rapido">▶ 25 min de lo que sea</button>' +
    '<button class="btn-txt" data-act="cerrar-capa">Cerrar</button></div>');
}

// ---------- 3. RESUMEN DEL DOMINGO ----------
// Escribe los minutos como "3 h 20 min"
function textoMinutos(m) {
  const h = Math.floor(m / 60);
  const resto = m % 60;
  if (!h) return resto + " min";
  return h + " h" + (resto ? " " + resto + " min" : "");
}

// El domingo de la semana de esa fecha (si ya es domingo, ese mismo día)
function domingoDeLaSemana(fecha) {
  const diaSemana = new Date(fecha + "T12:00:00").getDay();   // 0 = domingo
  return sumarDias(fecha, (7 - diaSemana) % 7);
}

// Texto del resumen: lo que estudiaste esa semana y lo que viene la siguiente
function textoResumenSemana(domingo) {
  let minutos = 0;
  let dias = 0;
  for (let i = 6; i >= 0; i--) {
    const m = minutosDelDia(sumarDias(domingo, -i));
    minutos += m;
    if (m > 0) dias++;
  }
  const desde = sumarDias(domingo, 1);
  const hasta = sumarDias(domingo, 7);
  const examenes = estado.examenes.filter(function (e) { return e.fecha >= desde && e.fecha <= hasta; });
  const entregas = deberesPendientes().filter(function (d) { return d.fecha >= desde && d.fecha <= hasta; });

  let cuerpo = minutos
    ? "Esta semana has estudiado " + textoMinutos(minutos) + " en " + dias + (dias === 1 ? " día" : " días") + ". "
    : "Esta semana no has estudiado. ¡La que viene la empezamos con fuerza! ";
  if (examenes.length || entregas.length) {
    const partes = [];
    if (examenes.length) {
      const nombres = examenes.map(function (e) { return e.asignatura; }).slice(0, 3).join(", ");
      partes.push(examenes.length + (examenes.length === 1 ? " examen" : " exámenes") + " (" + nombres + ")");
    }
    if (entregas.length) partes.push(entregas.length + (entregas.length === 1 ? " entrega" : " entregas"));
    cuerpo += "La semana que viene: " + partes.join(" y ") + ".";
  } else {
    cuerpo += "La semana que viene no tienes exámenes ni entregas apuntados.";
  }
  return { titulo: "Apix 📊 Tu semana", cuerpo: cuerpo.slice(0, 290) };
}

// Programa (o actualiza) el aviso del domingo a las 20:00 con los datos de ahora
function programarResumenSemana() {
  if (permisoAvisos() !== "granted") return;
  let domingo = domingoDeLaSemana(hoy());
  if (domingo === hoy() && horaActual() >= "20:00") domingo = sumarDias(domingo, 7);
  const clave = "resumen-" + domingo;
  if (!configAvisos().resumen) { cancelarAvisoNube(clave); return; }
  const r = textoResumenSemana(domingo);
  avisoNube(clave, new Date(domingo + "T20:00:00"), r.titulo, r.cuerpo);
}

// ---------- 4. ESTADÍSTICAS POR ASIGNATURA ----------
let periodoAsig = 7;   // 7 días, 30 días o 0 (= siempre)

// Minutos de cada asignatura desde una fecha (null = desde siempre)
function minutosPorAsignatura(desde) {
  const porAsig = {};
  for (const s of estado.sesiones) {
    if (desde && s.fecha < desde) continue;
    const a = s.asignatura || "Sin asignatura";
    porAsig[a] = (porAsig[a] || 0) + s.min;
  }
  return porAsig;
}

// Asignaturas con examen en los próximos 14 días que no has tocado en los últimos 7
function asignaturasOlvidadas(fechaHoy) {
  const estudiadas = minutosPorAsignatura(sumarDias(fechaHoy, -6));
  const lista = [];
  for (const e of proximosExamenes()) {
    const dias = diasEntre(fechaHoy, e.fecha);
    if (dias > 14 || estudiadas[e.asignatura]) continue;
    if (lista.some(function (x) { return x.asignatura === e.asignatura; })) continue;
    lista.push({ asignatura: e.asignatura, dias: dias, tema: e.tema || e.asignatura });
  }
  return lista;
}

// Tarjeta "Por asignatura" de la pestaña Progreso
function tarjetaPorAsignatura() {
  const desde = periodoAsig ? sumarDias(hoy(), -(periodoAsig - 1)) : null;
  const porAsig = minutosPorAsignatura(desde);
  const asigs = Object.keys(porAsig).sort(function (a, b) { return porAsig[b] - porAsig[a]; });
  let total = 0;
  for (const a of asigs) total += porAsig[a];
  const maximo = asigs.length ? porAsig[asigs[0]] : 1;

  const periodos = [[7, "7 días"], [30, "30 días"], [0, "Siempre"]].map(function (p) {
    return '<button class="' + (periodoAsig === p[0] ? "on" : "") + '" data-act="periodo-asig" data-p="' + p[0] + '">' + p[1] + '</button>';
  }).join("");

  const barras = asigs.map(function (a) {
    const porcentaje = Math.round(porAsig[a] / total * 100);
    return '<div class="stack tight" style="gap:4px"><div class="row between"><span class="name"><span class="punto-asig" style="background:' + colorAsig(a) + '"></span> ' + esc(a) + '</span>' +
      '<span class="muted num">' + textoMinutos(porAsig[a]) + ' · ' + porcentaje + ' %</span></div>' +
      '<div class="bar"><i style="width:' + Math.round(porAsig[a] / maximo * 100) + '%;background:' + colorAsig(a) + '"></i></div></div>';
  }).join("");

  const olvidadas = asignaturasOlvidadas(hoy()).map(function (o) {
    return '<div class="item"><div class="grow"><span class="name">⚠️ ' + esc(o.asignatura) + '</span>' +
      '<p class="muted small">Examen ' + (o.dias === 0 ? "hoy" : o.dias === 1 ? "mañana" : "en " + o.dias + " días") + ' y esta semana no la has tocado</p></div>' +
      '<div class="acciones"><button class="btn auto" data-act="estudiar-ya" data-obj="' + esc("Repasar " + o.tema) + '" data-asig="' + esc(o.asignatura) + '" data-min="25">▶ Estudiar</button></div></div>';
  }).join("");

  return '<div class="card stack"><h2>Por asignatura</h2><div class="seg">' + periodos + '</div>' +
    (barras || '<p class="vacio">' + (periodoAsig ? "En estos días no has estudiado." : "Cuando estudies, aquí verás en qué inviertes el tiempo.") + '</p>') +
    (olvidadas ? '<p class="label" style="margin-top:6px">Apix te avisa</p><div class="list">' + olvidadas + '</div>' : '') +
    '</div>';
}

// ---------- 5. REPASO DE ÚLTIMA HORA ----------
// Si tienes un examen hoy o mañana, Apix te ofrece repasar todas las tarjetas de esa asignatura
function examenParaRepasoExpres(fechaHoy) {
  return proximosExamenes().find(function (e) { return diasEntre(fechaHoy, e.fecha) <= 1; }) || null;
}

function tarjetaRepasoExpres() {
  const e = examenParaRepasoExpres(hoy());
  if (!e) return "";
  const cuando = e.fecha === hoy() ? "hoy" : "mañana";
  const tarjetas = (estado.tarjetas || []).filter(function (t) { return t.asignatura === e.asignatura; }).length;
  // Si es una recuperación, lo primero son los temas que te faltan
  const recu = recuDelExamen(e.id);
  const faltan = recu ? temasPendientes(recu) : [];
  if (faltan.length) {
    const nombres = faltan.slice(0, 3).map(function (t) { return t.texto; }).join(", ");
    return '<div class="card stack tight expres"><p class="label">Repaso de última hora</p>' +
      '<p>La recuperación de <b>' + esc(e.asignatura) + '</b> es ' + cuando + '. Te ' + (faltan.length === 1 ? "falta" : "faltan") + ': <b>' + esc(nombres) + '</b>' + (faltan.length > 3 ? ' y ' + (faltan.length - 3) + ' más' : '') + '.</p>' +
      '<div class="acciones"><button class="btn auto" data-act="estudiar-recu" data-id="' + recu.id + '">▶ Estudiar ' + esc(faltan[0].texto) + '</button></div></div>';
  }
  let boton = "";
  if (tarjetas) boton = '<button class="btn auto" data-act="repaso-expres" data-asig="' + esc(e.asignatura) + '">⚡ Repasar ' + tarjetas + (tarjetas === 1 ? ' tarjeta' : ' tarjetas') + '</button>';
  else boton = '<button class="btn auto" data-act="crear-tarjetas" data-asig="' + esc(e.asignatura) + '">🃏 Crear tarjetas</button>';
  return '<div class="card stack tight expres"><p class="label">Repaso de última hora</p>' +
    '<p>Tienes examen de <b>' + esc(e.asignatura) + '</b> ' + cuando + '. Un repaso rápido ahora marca la diferencia.</p>' +
    '<div class="acciones">' + boton + '</div></div>';
}

// ---------- 6. CONSEJOS DE APIX ----------
// Cada 2 días, Apix enseña una función que aún no has usado (hasta que pulses "Vale" o "Probar")
const CONSEJOS = [
  { id: "tocar", texto: "Sube tus apuntes y crea tarjetas tocando la palabra que quieres que te pregunte.", boton: "Probar", act: "tarjetas-apuntes-ir",
    usado: function () { return (estado.tarjetas || []).length > 0; } },
  { id: "lista", texto: "Puedes crear muchas tarjetas de golpe pegando una lista: pregunta, guion y respuesta.", boton: "Probar", act: "pegar-tarjetas",
    usado: function () { return (estado.tarjetas || []).length >= 10; } },
  { id: "horario", texto: "Pon tu horario de clase en un minuto y te digo qué te toca cada día.", boton: "Probar", act: "ir-horario",
    usado: function () { return (estado.horario || []).length > 0; } },
  { id: "compartir", texto: "Pasa tus tarjetas a un compañero con el botón 📤 de cada asignatura.", boton: "Ver tarjetas", act: "ir-tarjetas",
    usado: function () { return !!estado.compartido || !(estado.tarjetas || []).length; } },
  { id: "silencio", texto: "En Ajustes puedes poner horas de silencio para que no te avise de noche ni en clase.", boton: "Ajustes", act: "ajustes", parte: "avisos",
    usado: function () { return false; } }
];

function consejoDeHoy(fechaHoy) {
  const c = estado.consejos || (estado.consejos = { vistos: [], ultimo: null, actual: null });
  const buscar = function (id) { return CONSEJOS.find(function (x) { return x.id === id; }); };
  if (c.actual && !c.vistos.includes(c.actual)) {
    const actual = buscar(c.actual);
    if (actual && !actual.usado()) return actual;
    c.actual = null;   // ya lo has usado por tu cuenta: no hace falta enseñarlo
  }
  if (c.ultimo && diasEntre(c.ultimo, fechaHoy) < 2) return null;
  const siguiente = CONSEJOS.find(function (x) { return !c.vistos.includes(x.id) && !x.usado(); });
  if (!siguiente) return null;
  c.actual = siguiente.id;
  c.ultimo = fechaHoy;
  guardar();
  return siguiente;
}

function tarjetaConsejo() {
  if (!estado.sesiones.length) return "";   // el primer día ya hay bastante que ver
  const c = consejoDeHoy(hoy());
  if (!c) return "";
  return '<div class="card stack tight consejo"><p>💡 <b>¿Sabías que…?</b> ' + esc(c.texto) + '</p>' +
    '<div class="acciones"><button class="btn auto" data-act="consejo-probar">' + c.boton + '</button>' +
    '<button class="btn-txt" data-act="consejo-vale">Vale</button></div></div>';
}

function cerrarConsejo(fechaHoy) {
  const c = estado.consejos;
  const id = c.actual;
  if (id && !c.vistos.includes(id)) c.vistos.push(id);
  c.actual = null;
  c.ultimo = fechaHoy || hoy();
  guardar();
  return CONSEJOS.find(function (x) { return x.id === id; });
}

// ---------- 7. DIARIO DE ESTUDIO ----------
function tarjetaDiario() {
  const entradas = estado.sesiones.filter(function (s) { return s.aprendido; }).slice(-5).reverse();
  if (!entradas.length) return "";
  return '<div class="card"><h2>📓 Lo que has aprendido</h2><div class="list">' + entradas.map(function (s) {
    return '<div class="item"><div class="grow"><span class="name">' + esc(s.aprendido) + '</span>' +
      '<p class="muted small">' + fechaCorta(s.fecha) + (s.asignatura ? ' · ' + esc(s.asignatura) : '') + '</p></div></div>';
  }).join("") + '</div></div>';
}

// ---------- Botones ----------
const ACCIONES_PLANIFICADOR = {
  "estudiar-asig": function (b) { cerrarCapa(); empezarSesion("Repasar " + b.dataset.asig, b.dataset.asig, 25, null); },
  "repaso-expres": function (b) { empezarRepaso(b.dataset.asig, true); },
  "consejo-vale": function () { cerrarConsejo(); pintar(); },
  "consejo-probar": function () {
    const c = cerrarConsejo();
    pintar();
    if (c && ACCIONES[c.act]) ACCIONES[c.act]({ dataset: { parte: c.parte } });
  },
  "plan-examen-min": function (b) {
    planExamen.min = Number(b.dataset.min);
    abrirPlanExamen(planExamen.id);
  },
  "crear-plan-examen": function () { crearPlanExamen(); },
  "plan-a-mano": function (b) {
    const ex = estado.examenes.find(function (e) { return e.id === b.dataset.id; });
    cerrarCapa();
    hojaPlan(hoy(), ex);
  },
  "que-estudio": function () { abrirQueEstudio(); },
  "estudiar-ya": function (b) {
    cerrarCapa();
    empezarSesion(b.dataset.obj, b.dataset.asig, Number(b.dataset.min) || 25, null);
  },
  "repasar-ya": function () { cerrarCapa(); empezarRepaso(""); },
  "ir-estudiar": function () { cerrarCapa(); irA("estudiar"); },
  "periodo-asig": function (b) { periodoAsig = Number(b.dataset.p); pintarProgreso(); },
  "info-protector": function () {
    mostrarCapa('<div class="msg">' + apixSVG("anima", "lg") + '<p class="label">Racha</p><h1>Protector 🛡️</h1>' +
      '<p>Todos tenemos un mal día. <b>Una vez por semana</b> (de lunes a domingo), si un día no estudias, no pierdes la racha.</p>' +
      '<p class="muted">Solo salva días sueltos: si fallas dos días seguidos, la racha se pierde. El día salvado no suma, pero tampoco resta.</p>' +
      '<p><b>' + (protectorDisponible() ? "Esta semana aún te queda." : "Esta semana ya lo has usado.") + '</b></p>' +
      '<button class="btn" data-act="cerrar-capa">Entendido</button></div>');
  }
};

// Cambiar la hora en la ventana del plan
document.addEventListener("change", function (ev) {
  if (ev.target.dataset.cambio === "plan-examen-hora" && ev.target.value) {
    planExamen.hora = ev.target.value;
    abrirPlanExamen(planExamen.id);
  }
});
