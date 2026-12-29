// =====================================================
// APIX STUDY · PANTALLAS
// Dibuja cada pestaña: Inicio, Estudiar, Agenda y Progreso. La de Horario está en horario.js.
// =====================================================

// ---------- 4. PANTALLAS ----------
function pintar() {
  // Marca la pestaña activa en la barra de abajo
  document.querySelectorAll("nav.tabs button").forEach(function (b) {
    b.classList.toggle("on", b.dataset.tab === tab);
  });
  try { pintarPestana(tab); }
  catch (e) { pintarRescate(e); }   // rescate.js: mejor una explicación que la pantalla en blanco
}

function pintarPestana(cual) {
  if (cual === "inicio") pintarInicio();
  if (cual === "estudiar") pintarEstudiar();
  if (cual === "horario") pintarHorario();   // horario.js
  if (cual === "agenda") pintarAgenda();
  if (cual === "progreso") pintarProgreso();
}

function irA(nueva) { tab = nueva; window.scrollTo(0, 0); pintar(); }

function cabecera(titulo, sub) {
  return '<div class="head"><div><p class="label">' + sub + '</p><h1>' + titulo + '</h1></div>' +
    '<button class="icon-btn" data-act="ajustes" aria-label="Ajustes"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></div>';
}

// Tarjeta de Apix con su bocadillo
function tarjetaApix(humor, titulo, mensaje, botones) {
  return '<div class="apix-card tono-' + humor + '"><div class="apix-con-medalla">' + apixSVG(humor) +
    '<span class="medalla" role="img" aria-label="Tu rango">' + miRango().icono + '</span></div>' +
    '<div class="bocadillo"><p class="label">' + titulo + '</p><p>' + esc(mensaje) + '</p>' +
    (botones ? '<div class="acciones">' + botones + '</div>' : '') + '</div></div>';
}

// La caja de la izquierda va del color de la asignatura, como en el horario
function colorCaja(asignatura) { return asignatura ? ' style="background:' + colorAsig(asignatura) + ';color:#17131F"' : ''; }

// Una fila de examen
function filaExamen(e, conBoton) {
  const d = new Date(e.fecha + "T12:00:00");
  const pasado = e.fecha < hoy();
  const nota = notaDeExamen(e.id);

  // Etiqueta: cuenta atrás, o la nota si ya pasó
  let pill = '<span class="pill exam">' + cuentaAtras(e.fecha) + '</span>';
  if (pasado) pill = nota ? '<span class="pill" style="color:' + colorNota(nota.nota) + '">Nota ' + formatoNota(nota.nota) + '</span>' : '<span class="pill pend">Pasado</span>';

  let boton = "";
  if (pasado && !nota) boton = '<button class="btn auto" data-act="nota-de-examen" data-id="' + e.id + '">Poner nota</button>';
  if (conBoton && !pasado) boton = '<button class="btn-sec" data-act="plan-de-examen" data-id="' + e.id + '">Planificar estudio</button>';

  const fila = '<span class="dia-caja"' + colorCaja(e.asignatura) + '><b>' + d.getDate() + '</b><span>' + d.toLocaleDateString("es-ES", { month: "short" }) + '</span></span>' +
    '<span class="grow"><span class="name">' + esc(asigEnFila(e.asignatura)) + '</span>' +
    '<span class="sub">' + esc(e.tema || "Examen") + (e.hora ? ' · ' + e.hora : '') + '</span></span>' + pill;
  return '<div class="item">' + parteTocable("editar-examen", e.id, fila) +
    (boton ? '<div class="acciones">' + boton + '</div>' : '') + '</div>';
}

// La parte de la fila que se toca para cambiar o borrar (los botones de borrar están dentro del formulario)
function parteTocable(accion, id, fila) {
  return '<button class="tocar" data-act="' + accion + '" data-id="' + id + '">' + fila + '</button>';
}

// Una fila de plan: se toca para cambiarlo y a la derecha tiene un botón redondo.
// sinDia = ya va debajo del nombre del día, así que en la caja se ve lo que dura
function filaPlan(p, conBoton, sinDia) {
  const st = estadoPlan(p);
  const estudio = esPlanEstudio(p);
  let cuando = p.fecha === hoy() ? "hoy" : new Date(p.fecha + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short" });
  if (sinDia) cuando = estudio ? p.min + " min" : "";
  let detalle = estudio ? (p.asignatura ? esc(asigEnFila(p.asignatura)) : 'Estudio') + (sinDia ? '' : ' · ' + esc(p.min) + ' min') : 'Otra cosa';
  if (st.clase === "mal") detalle = '<b class="tarde">' + st.texto + '</b> · ' + detalle;

  const fila = '<span class="dia-caja hora"' + colorCaja(p.asignatura) + '><b>' + horaCorta(p.hora) + '</b>' + (cuando ? '<span>' + cuando + '</span>' : '') + '</span>' +
    '<span class="grow"><span class="name">' + esc(p.objetivo) + '</span><span class="sub">' + detalle + '</span></span>';
  return '<div class="item">' + parteTocable("ver-plan", p.id, fila) +
    (p.hecho ? '<span class="pill ok">Cumplido</span>' : conBoton ? botonRedondo(p) : '') + '</div>';
}

// ▶ para ponerte a estudiar ya (aunque el plan sea para más tarde) o ✓ para marcarlo como hecho
function botonRedondo(p) {
  if (esPlanEstudio(p)) return '<button class="redondo" data-act="empezar-plan" data-id="' + p.id + '" aria-label="Estudiar: ' + esc(p.objetivo) + '"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button>';
  return '<button class="redondo suave" data-act="plan-hecho" data-id="' + p.id + '" aria-label="Marcar como hecho: ' + esc(p.objetivo) + '">✓</button>';
}

// Un solo sitio para añadir lo que aún no tienes (en vez de una tarjeta vacía por cada cosa)
function tarjetaApuntar(hayPlanes, hayExamenes) {
  let chips = "";
  if (!hayExamenes) chips += '<button class="chip" data-act="nuevo-examen">📅 Examen</button>';
  if (!deberesPendientes().length) chips += '<button class="chip" data-act="nuevo-deber">✏️ Deberes</button>';
  if (!hayPlanes) chips += '<button class="chip" data-act="nuevo-plan">🤝 Plan de estudio</button>';
  if (!(estado.horario || []).length) chips += '<button class="chip" data-act="ir-horario">🕐 Horario</button>';
  if (!chips) return "";
  return '<div class="card stack tight"><h2>Apunta algo</h2><p class="muted small">Apix te lo recordará a su hora.</p><div class="chips">' + chips + '</div></div>';
}

// ===== Pestaña INICIO =====
function pintarInicio() {
  const apix = estadoMascota();
  let botonApix = "";
  if (apix.plan) botonApix = botonPlan(estado.planes.find(function (p) { return p.id === apix.plan; }), "Empezar ahora");
  if (apix.boton) botonApix = apix.boton;
  botonApix += '<button class="btn-txt" data-act="que-estudio">🤔 ¿Qué estudio hoy?</button>';   // planificador.js

  // Semana actual (de lunes a domingo)
  const lunes = sumarDias(hoy(), -((new Date().getDay() + 6) % 7));
  let semana = "";
  const letras = ["L", "M", "X", "J", "V", "S", "D"];
  const salvados = diasSalvados();   // días que salvó el protector 🛡️
  for (let i = 0; i < 7; i++) {
    const dia = sumarDias(lunes, i);
    const estudiado = minutosDelDia(dia) > 0;
    const salvado = salvados.includes(dia);
    const congelado = diaCongelado(dia);   // vacaciones.js
    const clase = (estudiado ? "on " : "") + (congelado ? "congelado " : "") + (salvado ? "salvado " : "") + (dia === hoy() ? "today" : "");
    semana += '<div>' + letras[i] + '<i class="' + clase + '">' + (estudiado ? "✓" : congelado ? "❄️" : salvado ? "🛡️" : "") + '</i></div>';
  }

  const examenes = proximosExamenes().slice(0, 3);
  const planes = proximosPlanes().slice(0, 3);

  $("app").innerHTML = '<div class="stack">' +
    cabecera(estado.nombre ? "Hola, " + esc(estado.nombre) : "Apix Study", fechaLarga(hoy())) +
    tarjetaMudanza() +   // mudanza.js: solo en la dirección vieja
    // Si has quitado a Apix de Inicio (Ajustes), se quedan solo sus botones
    (estado.apixEnInicio === false ? '<div class="acciones">' + botonApix + '</div>' : tarjetaApix(apix.humor, "Apix", apix.mensaje, botonApix)) +
    '<div class="card hero stack tight">' +
      '<div class="grid3">' +
        '<div><p class="label">Racha</p><p class="big-num num">🔥 ' + rachaActual() + '</p><p class="muted small">' + (rachaActual() === 1 ? 'día' : 'días') + '</p></div>' +
        '<div><p class="label">Hoy</p><p class="big-num num">' + minutosDelDia(hoy()) + '</p><p class="muted small">' + (minutosDelDia(hoy()) === 1 ? 'minuto' : 'minutos') + '</p></div>' +
        '<div><p class="label">Exámenes</p><p class="big-num num">' + proximosExamenes().length + '</p><p class="muted small">por hacer</p></div>' +
      '</div>' +
      tarjetaCuentaAtras() +   // curso.js
      '<div class="dos" style="margin-top:10px"><button class="btn" data-act="ir" data-tab="estudiar">Estudiar</button>' +
      '<button class="btn-sec" data-act="estudio-rapido">▶ 25 min ya</button></div>' +
    '</div>' +
    tarjetaRepasoExpres() +      // planificador.js
    tarjetaOfrecerVacaciones() +   // vacaciones.js
    tarjetaOfrecerPau() +        // pau.js
    tarjetaAvisoEvaluacion() +   // curso.js
    tarjetaRecusInicio() +     // recuperaciones.js
    tarjetaHorarioHoy() +
    tarjetaDeberesInicio() +
    (planes.length ? '<div class="card"><div class="row between"><h2>Planes</h2><button class="btn-txt" data-act="nuevo-plan">+ Nuevo</button></div>' +
      '<div class="list">' + planes.map(function (p) { return filaPlan(p, true); }).join("") + '</div></div>' : '') +
    (examenes.length ? '<div class="card"><div class="row between"><h2>Próximos exámenes</h2><button class="btn-txt" data-act="nuevo-examen">+ Nuevo</button></div>' +
      '<div class="list">' + examenes.map(function (e) { return filaExamen(e, false); }).join("") + '</div></div>' : '') +
    tarjetaApuntar(planes.length, examenes.length) +
    tarjetaConsejo() +           // planificador.js
    // Tu progreso: rango, semana y protector (abajo, para que arriba quede solo lo de hoy)
    '<div class="card stack tight"><h2>Tu progreso</h2>' +
      bloqueRango() +   // rangos.js
      '<div class="week" style="margin-top:8px">' + semana + '</div>' +
      lineaProtector() +   // vacaciones.js
    '</div>' +
    '</div>';
}

// ===== Pestaña ESTUDIAR =====
function pintarEstudiar() {
  const paraHoy = tarjetasParaHoy(null).length;
  const pestana = function (v, icono, texto) {
    return '<button class="' + (vistaEstudiar === v ? "on" : "") + '" data-act="vista-estudiar" data-v="' + v + '">' + (pauActiva() ? '' : icono + ' ') + texto + '</button>';   // con 4 no caben los iconos
  };
  const seg = '<div class="seg">' + pestana("sesion", "⏱️", "Sesión") + pestana("tarjetas", "🃏", "Tarjetas" + (paraHoy && !pauActiva() ? " (" + paraHoy + ")" : "")) +
    pestana("profe", "🧑‍🏫", "Profe") + (pauActiva() ? pestana("pau", "", "PAU") : '') + '</div>';
  if (vistaEstudiar === "pau" && pauActiva()) {
    $("app").innerHTML = '<div class="stack">' + cabecera("Estudiar", "Modo PAU") + seg + vistaPauHTML() + '</div>';   // pau.js
    return;
  }
  if (vistaEstudiar === "profe") {
    $("app").innerHTML = '<div class="stack">' + cabecera("Estudiar", "Apix Profe") + seg + vistaProfeHTML() + '</div>';   // profe.js
    return;
  }
  if (vistaEstudiar === "tarjetas") {
    $("app").innerHTML = '<div class="stack">' + cabecera("Estudiar", "Tarjetas de repaso") + seg + vistaTarjetasHTML() + '</div>';
    return;
  }
  const tiempos = [15, 25, 45, 60, 90];
  const chips = tiempos.map(function (m) {
    return '<button class="chip ' + (m === minutosElegidos ? "on" : "") + '" data-act="tiempo" data-min="' + m + '">' + m + ' min</button>';
  }).join("");
  const planesHoy = planesDelDia(hoy()).filter(function (p) { return !p.hecho; });

  $("app").innerHTML = '<div class="stack">' +
    cabecera("Estudiar", "Sesión de concentración") + seg +
    tarjetaApix("estudia", "Apix", "Dime qué vas a aprender y cuánto tiempo. Yo vigilo que no te escapes al móvil.", "") +
    '<div class="card stack">' +
      '<label class="f">¿Qué quieres aprender?<input id="objetivo" placeholder="Ej: ecuaciones, gramática..." maxlength="80"></label>' +
      '<label class="f">Asignatura (opcional)' + selectorAsig("asignatura", "") + '</label>' +
      '<div><p class="label" style="margin-bottom:8px">Tiempo</p><div class="chips">' + chips + '</div></div>' +
      '<p class="err" id="errEstudiar"></p>' +
      '<button class="btn" data-act="empezar">Empezar a estudiar</button>' +
    '</div>' +
    (planesHoy.length ? '<div class="card"><h2>Tus planes de hoy</h2><div class="list">' + planesHoy.map(function (p) { return filaPlan(p, true); }).join("") + '</div></div>' : '') +
    '<div class="card stack tight"><h3>📵 Modo concentración</h3>' +
      '<p class="muted">Apix Study no puede bloquear otras apps, pero tu móvil sí. Antes de empezar:</p>' +
      '<p class="small">1. Abre <b>Ajustes</b> → <b>Bienestar digital y controles parentales</b>.<br>2. Pulsa <b>Modo concentración</b>.<br>3. Marca Instagram, TikTok… y pulsa <b>Activar ahora</b>.</p>' +
      '<p class="muted small">Además, si sales de Apix Study mientras estudias, Apix se enfada y lo apunta.</p>' +
    '</div></div>';
}

// ===== Pestaña AGENDA =====
// Se ve debajo de cada lista
const pistaTocar = '<p class="pista">Toca uno para cambiarlo o borrarlo</p>';

// ---------- Lo anterior ----------
let anterioresAbiertos = false;   // empieza cerrado, para que la Agenda enseñe lo que viene

function botonEliminarTodo(que) {
  return '<button class="btn-txt peligro" data-act="eliminar-anteriores" data-que="' + que + '">Eliminar todo</button>';
}

// Tarjeta plegada: "Anteriores (12)" y a la derecha «Eliminar todo»
function tarjetaAnteriores(titulo, que, filas) {
  if (!filas.length) return "";
  return '<div class="card anteriores"><div class="row between">' +
    '<button class="plegar" data-act="abrir-anteriores" aria-expanded="' + anterioresAbiertos + '"><b>' + titulo + '</b> <span class="muted">' + filas.length + '</span><span class="flecha" aria-hidden="true">⌄</span></button>' +
    botonEliminarTodo(que) + '</div>' +
    (anterioresAbiertos ? '<div class="list">' + filas.join("") + '</div>' : '') + '</div>';
}

// Una sola línea: ✓ o ✕, qué era y el día
function filaAnterior(accion, id, hecho, texto, fecha) {
  return '<button class="fila-anterior" data-act="' + accion + '" data-id="' + id + '">' +
    '<span class="' + (hecho ? 'si' : 'no') + '" role="img" aria-label="' + (hecho ? 'Hecho' : 'Sin hacer') + '">' + (hecho ? '✓' : '✕') + '</span>' +
    '<span class="name grow">' + esc(texto) + '</span><span class="muted small">' + new Date(fecha + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short" }) + '</span></button>';
}

function pintarAgenda() {
  let contenido = "";
  if (vistaAgenda === "examenes") {
    const futuros = proximosExamenes();
    const pasados = examenesPasados();
    contenido = '<div class="card"><div class="list">' +
      (futuros.length ? futuros.map(function (e) { return filaExamen(e, true); }).join("") : '<p class="vacio">No tienes exámenes apuntados.</p>') +
      '</div></div>' +
      (futuros.length ? pistaTocar : '') +
      '<button class="btn" data-act="nuevo-examen">+ Añadir examen</button>' +
      tarjetaRecusAgenda() +   // recuperaciones.js
      (pasados.length ? '<div class="card"><div class="row between"><h2>Ya pasados</h2>' + botonEliminarTodo("examenes") + '</div><div class="list">' + pasados.map(function (e) { return filaExamen(e, false); }).join("") + '</div></div>' : '');
  } else if (vistaAgenda === "deberes") {
    contenido = vistaDeberesHTML();
  } else {
    const futuros = estado.planes.filter(function (p) { return p.fecha >= hoy(); }).sort(function (a, b) { return (a.fecha + a.hora) < (b.fecha + b.hora) ? -1 : 1; });
    contenido = (futuros.length ? agruparPorDia(futuros).map(function (g) {
        return '<div class="card dia-planes"><h2>' + g.titulo + '</h2><div class="list">' + g.lista.map(function (p) { return filaPlan(p, true, true); }).join("") + '</div></div>';
      }).join("") + pistaTocar : '<div class="card"><p class="vacio">No tienes planes. Apunta cuándo vas a estudiar o cualquier cosa que tengas que hacer.</p></div>') +
      '<button class="btn" data-act="nuevo-plan">+ Nuevo plan</button>' +
      tarjetaAnteriores("Anteriores", "planes", planesAnteriores().map(function (p) { return filaAnterior("ver-plan", p.id, p.hecho, p.objetivo, p.fecha); }));
  }

  $("app").innerHTML = '<div class="stack">' +
    cabecera("Agenda", "Organiza tu semana") +
    '<div class="seg seg-agenda">' +
      '<button class="' + (vistaAgenda === "examenes" ? "on" : "") + '" data-act="vista-agenda" data-v="examenes">Exámenes</button>' +
      '<button class="' + (vistaAgenda === "deberes" ? "on" : "") + '" data-act="vista-agenda" data-v="deberes">Deberes</button>' +
      '<button class="' + (vistaAgenda === "planes" ? "on" : "") + '" data-act="vista-agenda" data-v="planes">Planes</button>' +
    '</div>' + contenido + '</div>';
}

// ===== Vista MES (dentro de Horario) =====
function vistaCalendarioHTML() {
  const anio = mesVista.getFullYear();
  const mes = mesVista.getMonth();
  const titulo = mesVista.toLocaleDateString("es-ES", { month: "long", year: "numeric" });

  // Empezamos en el lunes de la semana del día 1
  const primero = fechaISO(mesVista);
  const hueco = (mesVista.getDay() + 6) % 7;
  let dia = sumarDias(primero, -hueco);
  let hayLibres = false;

  let celdas = ["L", "M", "X", "J", "V", "S", "D"].map(function (l) { return '<span class="dsem">' + l + '</span>'; }).join("");
  for (let i = 0; i < 42; i++) {
    const d = new Date(dia + "T12:00:00");
    let clases = "";
    if (d.getMonth() !== mes) clases += " fuera";
    if (dia === hoy()) clases += " hoy";
    if (dia === diaSel) clases += " sel";
    if (sinClase(dia)) { clases += " libre"; hayLibres = true; }   // vacaciones, fiestas y puentes (horario.js)
    let puntos = "";
    if (estado.examenes.some(function (e) { return e.fecha === dia; })) puntos += '<i class="marca-e"></i>';
    if (planesDelDia(dia).length) puntos += '<i class="marca-p"></i>';
    if (estado.deberes.some(function (x) { return x.fecha === dia && !x.hecho; })) puntos += '<i class="marca-d"></i>';
    if (minutosDelDia(dia) > 0) puntos += '<i class="marca-s"></i>';
    celdas += '<button class="' + clases + '" data-act="dia" data-dia="' + dia + '">' + d.getDate() + '<span class="puntos">' + puntos + '</span></button>';
    dia = sumarDias(dia, 1);
    // Si ya hemos pasado el mes y la semana está completa, paramos
    if (i % 7 === 6 && new Date(dia + "T12:00:00").getMonth() !== mes && i >= 27) break;
  }

  // Lo que hay el día seleccionado
  let detalle = "";
  if (diaSel) {
    const ex = estado.examenes.filter(function (e) { return e.fecha === diaSel; });
    const pl = planesDelDia(diaSel);
    const min = minutosDelDia(diaSel);
    const de = estado.deberes.filter(function (x) { return x.fecha === diaSel; });
    let lista = ex.map(function (e) { return filaExamen(e, true); }).join("") +
      de.map(filaDeber).join("") +
      pl.map(function (p) { return filaPlan(p, true); }).join("");
    if (!lista) lista = '<p class="vacio">Nada apuntado este día.</p>';
    detalle = '<div class="card stack tight"><h2>' + fechaLarga(diaSel) + '</h2>' +
      clasesDelDiaHTML(diaSel) +   // horario.js
      (min ? '<p class="muted">✓ Estudiaste ' + min + ' min</p>' : '') +
      '<div class="list">' + lista + '</div>' +
      '<div class="tres"><button class="btn-sec" data-act="nuevo-examen" data-fecha="' + diaSel + '">+ Examen</button>' +
      '<button class="btn-sec" data-act="nuevo-deber" data-fecha="' + diaSel + '">+ Deberes</button>' +
      '<button class="btn-sec" data-act="nuevo-plan" data-fecha="' + diaSel + '">+ Plan</button></div></div>';
  }

  return '<div class="card stack">' +
      '<div class="row between"><button class="icon-btn" data-act="mes" data-n="-1" aria-label="Mes anterior">‹</button>' +
      '<h2>' + titulo + '</h2><button class="icon-btn" data-act="mes" data-n="1" aria-label="Mes siguiente">›</button></div>' +
      '<div class="cal">' + celdas + '</div>' +
      '<div class="leyenda"><span><i class="marca-e"></i>Examen</span><span><i class="marca-d"></i>Entrega</span><span><i class="marca-p"></i>Plan</span><span><i class="marca-s"></i>Estudiaste</span>' +
        (hayLibres ? '<span><i class="marca-l"></i>Sin clase</span>' : '') + '</div>' +
    '</div>' + detalle;
}

// ===== Pestaña PROGRESO =====
function pintarProgreso() {
  const seg = '<div class="seg">' +
    '<button class="' + (vistaProgreso === "estudio" ? "on" : "") + '" data-act="vista-progreso" data-v="estudio">Estudio</button>' +
    '<button class="' + (vistaProgreso === "boletin" ? "on" : "") + '" data-act="vista-progreso" data-v="boletin">Boletín</button>' +
    '<button class="' + (vistaProgreso === "notas" ? "on" : "") + '" data-act="vista-progreso" data-v="notas">Exámenes</button></div>';
  if (vistaProgreso === "boletin") {
    $("app").innerHTML = '<div class="stack">' + cabecera("Progreso", "Tus notas de cada evaluación") + seg + tarjetaBoletin() + tarjetaObjetivo() + '</div>';   // boletin.js
    return;
  }
  if (vistaProgreso === "notas") {
    $("app").innerHTML = '<div class="stack">' + cabecera("Progreso", "Exámenes y trabajos") + seg + vistaNotasHTML() + '</div>';
    return;
  }
  // Minutos de los últimos 7 días
  const dias = [];
  for (let i = 6; i >= 0; i--) dias.push(sumarDias(hoy(), -i));
  const minutos = dias.map(minutosDelDia);
  const maximo = Math.max(30, Math.max.apply(null, minutos));
  const barras = dias.map(function (d, i) {
    const alto = Math.round((minutos[i] / maximo) * 100);
    const letra = new Date(d + "T12:00:00").toLocaleDateString("es-ES", { weekday: "narrow" });
    return '<div><span class="num">' + (minutos[i] || "") + '</span><i class="' + (minutos[i] ? "" : "cero") + '" style="height:' + alto + '%"></i>' + letra + '</div>';
  }).join("");

  // Total de horas
  let total = 0;
  for (const s of estado.sesiones) total += s.min;

  const cumplidos = estado.planes.filter(function (p) { return p.hecho; }).length;
  const vencidos = estado.planes.filter(function (p) { return estadoPlan(p).clase !== "pend"; }).length;
  const ultimas = estado.sesiones.slice(-8).reverse();

  $("app").innerHTML = '<div class="stack">' +
    cabecera("Progreso", "Tu constancia") + seg +
    '<div class="card">' + bloqueRango() + '</div>' +
    '<div class="grid3">' +
      '<div class="card"><p class="label">Racha</p><p class="big-num num">' + rachaActual() + '</p><p class="muted small">mejor: ' + esc(estado.mejorRacha) + ' · 🛡️ ' + (protectorDisponible() ? "1" : "0") + '</p></div>' +
      '<div class="card"><p class="label">Total</p><p class="big-num num">' + (total / 60).toFixed(1).replace(".", ",") + '</p><p class="muted small">horas</p></div>' +
      '<div class="card"><p class="label">Palabra</p><p class="big-num num">' + cumplidos + '/' + vencidos + '</p><p class="muted small">' + (vencidos === 1 ? 'plan cumplido' : 'planes cumplidos') + '</p></div>' +
    '</div>' +
    '<div class="card stack"><h2>Últimos 7 días</h2><div class="grafica">' + barras + '</div></div>' +
    tarjetaPorAsignatura() +   // planificador.js
    tarjetaDiario() +          // planificador.js
    tarjetaResumenes() +       // curso.js
    '<div class="card"><h2>Últimas sesiones</h2><div class="list">' +
      (ultimas.length ? ultimas.map(function (s) {
        return '<div class="item"><div class="grow"><span class="name">' + esc(s.objetivo) + '</span><p class="muted small">' + fechaCorta(s.fecha) + ' · ' + esc(s.hora) + (s.asignatura ? ' · ' + esc(s.asignatura) : '') + '</p></div>' +
          '<span class="pill ' + (s.distracciones ? "pend" : "ok") + '">' + esc(s.min) + ' min' + (s.distracciones ? ' · ' + plural(s.distracciones, 'salida', 'salidas') : '') + '</span></div>';
      }).join("") : '<p class="vacio">Aún no hay sesiones.</p>') +
    '</div></div></div>';
}

