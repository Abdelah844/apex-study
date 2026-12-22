// =====================================================
// APIX STUDY · RECUPERACIONES
// Para recuperar las evaluaciones suspensas.
// Cada recuperación: { id, asignatura, evaluacion, notaAnterior, temas, examenId, recuperada, notaFinal }
//   temas: [{ texto, hecho }]
//   examenId: su examen, que se guarda con los demás exámenes (estado.examenes).
//             Así tiene avisos, calendario y cuenta atrás sin hacer nada más.
// La nota de la recuperación se guarda aparte: no cambia la media de tus exámenes.
// En el boletín sí cuenta para la final aproximada (ver boletin.js).
// =====================================================

// ---------- 1. CÁLCULOS ----------
function buscarRecu(id) {
  return (estado.recuperaciones || []).find(function (r) { return r.id === id; });
}

function examenDeRecu(r) {
  return estado.examenes.find(function (e) { return e.id === r.examenId; }) || null;
}

// La recuperación a la que pertenece un examen (o undefined si es un examen normal)
function recuDelExamen(examenId) {
  return (estado.recuperaciones || []).find(function (r) { return r.examenId === examenId; });
}

function temasPendientes(r) {
  return r.temas.filter(function (t) { return !t.hecho; });
}

// Las que faltan por recuperar. Primero las que tienen el examen más cerca; al final, las que no tienen fecha
function recusPendientes() {
  function fecha(r) {
    const e = examenDeRecu(r);
    return e ? e.fecha : "9999";
  }
  return (estado.recuperaciones || [])
    .filter(function (r) { return !r.recuperada; })
    .sort(function (a, b) { return fecha(a) < fecha(b) ? -1 : 1; });
}

// Curso de la recuperación (las primeras que se crearon no lo guardaban: son del actual)
function cursoDeRecu(r) { return r.curso || fechasCurso(hoy()).curso; }

function hayRecu(asignatura, evaluacion) {
  const curso = fechasCurso(hoy()).curso;
  return (estado.recuperaciones || []).some(function (r) { return r.asignatura === asignatura && r.evaluacion === evaluacion && cursoDeRecu(r) === curso; });
}

// Lo normal es recuperar la evaluación anterior (en verano, la última)
function evaluacionARecuperar(fechaHoy) {
  const actual = evaluacionActual(fechaHoy);
  if (!actual) return cuantasEvaluaciones();
  return Math.max(1, actual.numero - 1);
}

// Convierte el texto (un tema por línea) en la lista de temas.
// Los temas que ya estaban conservan su ✓
function leerTemas(texto, antiguos) {
  const temas = [];
  for (const linea of texto.split("\n")) {
    const nombre = linea.trim().slice(0, 60);
    if (!nombre) continue;
    if (temas.some(function (t) { return t.texto === nombre; })) continue;   // repetido
    const antes = antiguos.find(function (t) { return t.texto === nombre; });
    temas.push({ texto: nombre, hecho: antes ? antes.hecho : false });
  }
  return temas.slice(0, 30);
}

// Fiestas en las que no proponemos estudiar (si quedan más días)
const FIESTAS = ["12-25", "01-01", "01-06"];

// Días en los que se puede estudiar antes del examen.
// semana: días de la semana elegidos (0 = domingo, 1 = lunes...)
function diasParaEstudiar(primerDia, fechaExamen, semana) {
  const dias = [];
  for (let d = primerDia; d < fechaExamen; d = sumarDias(d, 1)) {
    if (semana.includes(new Date(d + "T12:00:00").getDay())) dias.push(d);
  }
  const sinFiestas = dias.filter(function (d) { return !FIESTAS.includes(d.slice(5)); });
  return sinFiestas.length ? sinFiestas : dias;
}

// Reparte los temas entre esos días. El último es para el repaso final.
// ocupados: días que ya tienen otro plan de estudio (los evita si hay bastantes libres).
// Devuelve [{ fecha, temas: ["Polinomios"], final: false }]
function repartirTemas(temas, todos, ocupados) {
  let dias = todos.slice();
  if (!dias.length) return [];
  let diaFinal = null;
  if (dias.length > 1) diaFinal = dias.pop();

  const libres = dias.filter(function (d) { return !ocupados.includes(d); });
  if (libres.length >= temas.length) dias = libres;

  const sesiones = [];
  temas.forEach(function (tema, i) {
    const fecha = dias[Math.floor(i * dias.length / temas.length)];
    const ultima = sesiones[sesiones.length - 1];
    if (ultima && ultima.fecha === fecha) ultima.temas.push(tema);   // hay más temas que días
    else sesiones.push({ fecha: fecha, temas: [tema], final: false });
  });
  if (diaFinal) sesiones.push({ fecha: diaFinal, temas: [], final: true });
  return sesiones;
}

// Marca como repasados los temas que acabas de estudiar. Devuelve cuántos ha marcado
function marcarTemas(recuId, textos) {
  const r = buscarRecu(recuId);
  if (!r) return 0;
  let marcados = 0;
  for (const t of r.temas) {
    if (textos.includes(t.texto) && !t.hecho) { t.hecho = true; marcados++; }
  }
  return marcados;
}

// Planes de esta recuperación que aún no has hecho
function planesDeRecu(id) {
  return estado.planes.filter(function (p) { return p.recuId === id && !p.hecho && p.fecha >= hoy(); });
}

function quitarPlanesDeRecu(id) {
  const quitar = planesDeRecu(id);
  for (const p of quitar) cancelarAvisosPlan(p.id);
  estado.planes = estado.planes.filter(function (p) { return !quitar.includes(p); });
}

// ---------- 2. LISTA (Inicio y Agenda → Exámenes) ----------
function textoTemas(r) {
  if (!r.temas.length) return "Sin temas apuntados";
  const hechos = r.temas.length - temasPendientes(r).length;
  return hechos + " de " + r.temas.length + (r.temas.length === 1 ? " tema repasado" : " temas repasados");
}

function barraTemas(r) {
  if (!r.temas.length) return "";
  const hechos = r.temas.length - temasPendientes(r).length;
  return '<span class="bar"><i style="width:' + Math.round(hechos / r.temas.length * 100) + '%"></i></span>';
}

function filaRecu(r) {
  const ex = examenDeRecu(r);
  let pill = '<span class="pill pend">Sin fecha</span>';
  if (ex && ex.fecha < hoy()) pill = '<span class="pill exam">Pon la nota</span>';
  else if (ex) pill = '<span class="pill exam">' + cuentaAtras(ex.fecha) + '</span>';
  if (r.recuperada) pill = '<span class="pill ok">✓ ' + formatoNota(r.notaFinal) + '</span>';

  let detalle = r.evaluacion + "ª evaluación";
  if (r.notaAnterior !== null) detalle += " · sacaste un " + formatoNota(r.notaAnterior);
  return '<div class="item"><button class="grow recu-fila" data-act="ver-recu" data-id="' + r.id + '">' +
    '<span class="row between"><span class="name"><span class="punto-asig" style="background:' + colorAsig(r.asignatura) + '"></span> ' + esc(r.asignatura) + '</span>' + pill + '</span>' +
    '<span class="muted small">' + detalle + '</span>' +
    (r.recuperada ? '' : barraTemas(r) + '<span class="muted small">' + textoTemas(r) + '</span>') +
    '</button></div>';
}

// En Inicio solo sale si tienes algo que recuperar
function tarjetaRecusInicio() {
  const pendientes = recusPendientes();
  if (!pendientes.length) return "";
  let boton = '<button class="btn-txt" data-act="nueva-recu">+ Nueva</button>';
  if (pendientes.length > 2) boton = '<button class="btn-txt" data-act="ir-examenes">Ver las ' + pendientes.length + '</button>';
  return '<div class="card"><div class="row between"><h2>Recuperaciones</h2>' + boton + '</div>' +
    '<div class="list">' + pendientes.slice(0, 2).map(filaRecu).join("") + '</div></div>';
}

// En Agenda → Exámenes sale siempre: es donde se añaden
function tarjetaRecusAgenda() {
  const pendientes = recusPendientes();
  const hechas = (estado.recuperaciones || []).filter(function (r) { return r.recuperada; });
  return '<div class="card"><div class="row between"><h2>Recuperaciones</h2><button class="btn-txt" data-act="nueva-recu">+ Nueva</button></div>' +
    '<div class="list">' + (pendientes.length ? pendientes.map(filaRecu).join("") :
      '<p class="vacio">¿Has suspendido alguna evaluación? Apúntala y Apix te ayuda a recuperarla.</p>') + '</div>' +
    (hechas.length ? '<p class="label" style="margin-top:12px">Recuperadas 🎉</p><div class="list">' + hechas.map(filaRecu).join("") + '</div>' : '') +
    '</div>';
}

// ---------- 3. FORMULARIO ----------
// datos = { asignatura, evaluacion, nota } para rellenarlo solo (cuando vienes de Boletín o Exámenes)
function hojaRecu(id, datos) {
  const r = id ? buscarRecu(id) : null;
  const ex = r ? examenDeRecu(r) : null;
  const d = datos || {};
  const asig = r ? r.asignatura : (d.asignatura || "");
  const ev = r ? r.evaluacion : (d.evaluacion || evaluacionARecuperar(hoy()));
  let nota = "";
  if (r && r.notaAnterior !== null) nota = formatoNota(r.notaAnterior);
  if (!r && d.nota !== undefined) nota = formatoNota(d.nota);
  const temas = r ? r.temas.map(function (t) { return t.texto; }).join("\n") : "";

  abrirHoja('<div class="row between"><h2>' + (r ? "Editar recuperación" : "Nueva recuperación") + '</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<label class="f">Asignatura' + selectorAsig("reAsig", asig) + '</label>' +
    '<div class="dos"><label class="f">Evaluación' + selectorEvaluacion("reEval", ev, false) + '</label>' +
    '<label class="f">Nota que sacaste<input id="reNota" inputmode="decimal" placeholder="Opcional" maxlength="5" value="' + nota + '"></label></div>' +
    '<div class="dos"><label class="f">Fecha del examen<input id="reFecha" type="date" value="' + (ex ? ex.fecha : '') + '"></label>' +
    '<label class="f">Hora (opcional)<input id="reHora" type="time" value="' + (ex ? ex.hora : '') + '"></label></div>' +
    '<p class="muted small">¿Aún no sabes la fecha? Déjala vacía y ponla después.</p>' +
    '<label class="f">Qué entra (un tema por línea)<textarea id="reTemas" rows="5" maxlength="2000" placeholder="Números reales&#10;Potencias y raíces&#10;Polinomios">' + esc(temas) + '</textarea></label>' +
    '<p class="err" id="reErr"></p>' +
    '<button class="btn" data-act="guardar-recu" data-id="' + (r ? r.id : '') + '">' + (r ? "Guardar cambios" : "Guardar recuperación") + '</button>' +
    (r ? '<button class="btn-sec btn-danger full" data-act="borrar-recu" data-id="' + r.id + '">Borrar recuperación</button>' : ''));
}

function guardarRecu(id) {
  const asignatura = leerAsig("reAsig");
  const evaluacion = Number($("reEval").value);
  const nota = leerNumero("reNota");
  const fecha = $("reFecha").value;
  if (!asignatura) { $("reErr").textContent = "Elige la asignatura."; return; }
  if (nota !== null && (isNaN(nota) || nota < 0 || nota > 10)) { $("reErr").textContent = "La nota tiene que ser entre 0 y 10."; return; }

  let r = id ? buscarRecu(id) : null;
  const exAntes = r ? examenDeRecu(r) : null;
  const fechaAntes = exAntes ? exAntes.fecha : "";
  if (fecha && fecha !== fechaAntes && fecha < hoy()) { $("reErr").textContent = "Esa fecha ya ha pasado."; return; }

  if (!r) {
    r = { id: nuevoId(), curso: fechasCurso(hoy()).curso, temas: [], examenId: null, recuperada: false, notaFinal: null };
    estado.recuperaciones = (estado.recuperaciones || []).concat([r]);
  }
  r.asignatura = asignatura;
  r.evaluacion = evaluacion;
  r.notaAnterior = nota;
  r.temas = leerTemas($("reTemas").value, r.temas);
  ponerExamenRecu(r, fecha, $("reHora").value);
  guardar(); pintar();
  verRecu(r.id);

  // Si ya tenías los temas repartidos y cambia la fecha, hay que repartirlos otra vez
  if (id && fecha && fecha !== fechaAntes && planesDeRecu(r.id).length) abrirPlanRecu(r.id);
  else toast(id ? "✓ Recuperación cambiada" : "🔁 Recuperación apuntada");
}

// Crea, cambia o quita el examen de la recuperación
function ponerExamenRecu(r, fecha, hora) {
  let ex = examenDeRecu(r);
  if (!fecha) {
    if (ex) {
      cancelarAvisosExamenNube(ex.id);
      estado.examenes = estado.examenes.filter(function (e) { return e !== ex; });
      quitarPlanesDeRecu(r.id);
    }
    r.examenId = null;
    return;
  }
  if (!ex) {
    ex = { id: nuevoId(), recuId: r.id };
    estado.examenes.push(ex);
    r.examenId = ex.id;
  }
  ex.asignatura = r.asignatura;
  ex.tema = "Recuperación " + r.evaluacion + "ª evaluación";
  ex.fecha = fecha;
  ex.hora = hora;
  programarAvisosExamenNube(ex);
}

function borrarRecu(id) {
  if (!confirm("¿Borrar esta recuperación, su examen y sus planes?")) return;
  ponerExamenRecu(buscarRecu(id), "", "");
  quitarPlanesDeRecu(id);
  estado.recuperaciones = estado.recuperaciones.filter(function (r) { return r.id !== id; });
  guardar(); cerrarHoja(); pintar();
}

// ---------- 4. FICHA DE UNA RECUPERACIÓN ----------
function verRecu(id) {
  const r = buscarRecu(id);
  if (!r) return;
  const ex = examenDeRecu(r);
  const cabeza = '<div class="row between"><div><p class="label">Recuperación · ' + r.evaluacion + 'ª evaluación</p><h2>' + esc(r.asignatura) + '</h2></div>' +
    '<button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>';

  if (r.recuperada) {
    abrirHoja(cabeza + '<div class="card stack tight"><p>🎉 <b>Recuperada con un ' + formatoNota(r.notaFinal) + '</b></p>' +
      (r.notaAnterior !== null ? '<p class="muted small">Antes tenías un ' + formatoNota(r.notaAnterior) + '.</p>' : '') + '</div>' +
      '<button class="btn-sec full" data-act="nota-recu" data-id="' + r.id + '">Cambiar la nota</button>' +
      '<button class="btn-sec btn-danger full" data-act="borrar-recu" data-id="' + r.id + '">Borrar</button>');
    return;
  }

  // Fecha
  let fecha = '<p><b>Sin fecha todavía</b></p><p class="muted small">Ponla en «Editar» y Apix te avisará y te repartirá los temas.</p>';
  if (ex) {
    fecha = '<p><b>📅 ' + fechaLarga(ex.fecha) + (ex.hora ? ' · ' + ex.hora : '') + '</b></p>' +
      '<p class="muted small">' + cuentaAtras(ex.fecha) + ' · necesitas al menos un 5</p>';
  }

  // Temas, para marcar los repasados
  const temas = r.temas.map(function (t, i) {
    return '<div class="item"><button class="check' + (t.hecho ? ' on' : '') + '" data-act="tema-recu" data-id="' + r.id + '" data-i="' + i + '" aria-pressed="' + t.hecho + '" aria-label="Repasado: ' + esc(t.texto) + '">✓</button>' +
      '<span class="grow' + (t.hecho ? ' muted' : '') + '">' + esc(t.texto) + '</span></div>';
  }).join("");

  const siguiente = temasPendientes(r)[0];
  let botones = "";
  if (ex && ex.fecha <= hoy()) botones += '<button class="btn" data-act="nota-recu" data-id="' + r.id + '">Ya lo he hecho: poner nota</button>';
  botones += '<button class="' + (ex && ex.fecha <= hoy() ? "btn-sec full" : "btn") + '" data-act="estudiar-recu" data-id="' + r.id + '">▶ Estudiar: ' + (siguiente ? esc(siguiente.texto) : "repaso general") + '</button>';
  if (ex && ex.fecha > hoy() && siguiente) {
    botones += '<button class="btn-sec full" data-act="plan-recu" data-id="' + r.id + '">🗓️ ' + (planesDeRecu(r.id).length ? "Volver a repartir los temas" : "Repartir los temas hasta el examen") + '</button>';
  }

  abrirHoja(cabeza + '<div class="card">' + fecha + '</div>' +
    '<div class="card stack tight"><h3>Qué entra</h3><p class="muted small">' + textoTemas(r) + '</p>' + barraTemas(r) +
    '<div class="list">' + (temas || '<p class="vacio">Añade los temas en «Editar» para ir marcándolos.</p>') + '</div></div>' +
    botones +
    '<button class="btn-txt" data-act="editar-recu" data-id="' + r.id + '">Editar</button>');
}

// Estudia el primer tema sin repasar. Al acabar la sesión, se marca solo
function estudiarRecu(id) {
  const r = buscarRecu(id);
  if (!r) return;
  const tema = temasPendientes(r)[0];
  // Si hoy tenías un plan para ese tema, lo damos por cumplido al terminar
  const plan = planesDeRecu(id).find(function (p) { return tema && p.fecha === hoy() && p.temas.includes(tema.texto); });
  cerrarHoja(); cerrarCapa();
  if (plan) {
    plan.avisado = true;
    cancelarAvisosPlan(plan.id);
    empezarSesion(plan.objetivo, plan.asignatura, plan.min, plan.id);
    return;
  }
  empezarSesion(tema ? "Repasar " + tema.texto : "Repaso general de " + r.asignatura, r.asignatura, 25, null);
  estado.sesionActual.recuId = id;
  estado.sesionActual.temas = tema ? [tema.texto] : [];
  guardar();
}

// Al terminar una sesión (sesion.js): marca sus temas y devuelve el texto para la pantalla final
function temasDeLaSesion(s) {
  let origen = s;
  if (s.planId) origen = estado.planes.find(function (p) { return p.id === s.planId; }) || s;
  if (!origen.recuId) return "";
  const marcados = marcarTemas(origen.recuId, origen.temas || []);
  if (!marcados) return "";
  const r = buscarRecu(origen.recuId);
  return "✓ Recuperación de " + r.asignatura + ": " + textoTemas(r) + ".";
}

// ---------- 5. REPARTIR LOS TEMAS ----------
let planRecu = { id: null, hora: "18:00", min: 45 };

// Días de la semana en los que estudias (al principio, todos)
function semanaEstudio() { return estado.diasEstudio || [1, 2, 3, 4, 5, 6, 0]; }

function sesionesRecu(r) {
  const ex = examenDeRecu(r);
  // Si la hora de hoy ya ha pasado, empezamos mañana
  const primerDia = planRecu.hora > horaActual() ? hoy() : sumarDias(hoy(), 1);
  const temas = temasPendientes(r).map(function (t) { return t.texto; });
  // Los demás planes que ya tienes (los de esta recuperación no, porque se cambian)
  const otros = estado.planes.filter(function (p) { return !p.hecho && p.recuId !== r.id; });
  const ocupados = otros.filter(esPlanEstudio).map(function (p) { return p.fecha; });
  return repartirTemas(temas, diasParaEstudiar(primerDia, ex.fecha, semanaEstudio()), ocupados).map(function (s) {
    s.objetivo = s.final ? "Repaso final de " + r.asignatura : ("Repasar " + s.temas.join(" y ")).slice(0, 80);
    s.min = planRecu.min;
    if (s.temas.length > 1) s.min = Math.min(90, planRecu.min * s.temas.length);   // varios temas el mismo día
    s.hora = horaLibre(s.fecha, planRecu.hora, s.min, otros);   // planificador.js
    return s;
  });
}

// Botones L M X J V S D para elegir qué días estudias
function chipsSemana() {
  const elegidos = semanaEstudio();
  const nombres = [["L", 1, "lunes"], ["M", 2, "martes"], ["X", 3, "miércoles"], ["J", 4, "jueves"], ["V", 5, "viernes"], ["S", 6, "sábado"], ["D", 0, "domingo"]];
  return '<div><p class="label" style="margin-bottom:8px">Días que estudias</p><div class="semana-chips">' + nombres.map(function (n) {
    const puesto = elegidos.includes(n[1]);
    return '<button class="chip ' + (puesto ? "on" : "") + '" data-act="dia-estudio" data-d="' + n[1] + '" aria-label="' + n[2] + '" aria-pressed="' + puesto + '">' + n[0] + '</button>';
  }).join("") + '</div></div>';
}

function abrirPlanRecu(id) {
  const r = buscarRecu(id);
  if (!r || !examenDeRecu(r)) return;
  if (planRecu.id !== id) planRecu = { id: id, hora: configAvisos().tarde, min: 45 };
  cerrarHoja();
  const sesiones = sesionesRecu(r);
  if (!sesiones.length && !diasParaEstudiar(hoy(), examenDeRecu(r).fecha, semanaEstudio()).length && diasEntre(hoy(), examenDeRecu(r).fecha) > 0) {
    // Quedan días, pero ninguno de los que has elegido
    mostrarCapa('<div class="msg">' + apixSVG("anima", "lg") + '<h1>Elige otro día</h1><p>Antes del examen no queda ninguno de los días que has marcado.</p>' +
      '<div style="width:100%;text-align:left">' + chipsSemana() + '</div>' +
      '<button class="btn-txt" data-act="cerrar-capa">Cerrar</button></div>');
    return;
  }
  if (!sesiones.length) {
    mostrarCapa('<div class="msg">' + apixSVG("anima", "lg") + '<h1>¡Es ya!</h1><p>No quedan días para repartir los temas. Lo mejor es ponerse ahora.</p>' +
      '<button class="btn" data-act="estudiar-recu" data-id="' + id + '">▶ Estudiar ahora</button>' +
      '<button class="btn-txt" data-act="cerrar-capa">Cerrar</button></div>');
    return;
  }
  const lista = sesiones.map(function (s) {
    return '<div class="item"><div class="grow"><span class="name">' + esc(s.objetivo) + '</span>' +
      '<p class="muted small">' + fechaCorta(s.fecha) + ' · ' + s.hora + ' · ' + s.min + ' min</p></div></div>';
  }).join("");
  const cambiaHora = sesiones.some(function (s) { return s.hora !== planRecu.hora; });
  const tiempos = [25, 45, 60].map(function (m) {
    return '<button class="chip ' + (m === planRecu.min ? "on" : "") + '" data-act="plan-recu-min" data-min="' + m + '">' + m + ' min</button>';
  }).join("");
  mostrarCapa('<div class="msg">' + apixSVG("estudia") +
    '<p class="label">Recuperación de ' + esc(r.asignatura) + '</p><h1>Un poco cada día</h1>' +
    '<p class="muted">' + (planesDeRecu(id).length ? "Este reparto cambia el que tenías." : "Te reparto los temas para que no se junten al final.") + '</p>' +
    '<div class="card list" style="width:100%;text-align:left">' + lista + '</div>' +
    (cambiaHora ? '<p class="muted small">Alguna hora cambia porque ya tenías otro plan.</p>' : '') +
    '<div class="stack tight" style="width:100%;text-align:left">' + chipsSemana() + '<label class="f">Hora de estudiar<input type="time" data-cambio="plan-recu-hora" value="' + planRecu.hora + '"></label>' +
    '<div><p class="label" style="margin-bottom:8px">Duración por tema</p><div class="chips">' + tiempos + '</div></div></div>' +
    '<button class="btn" data-act="crear-plan-recu">✅ Sí, crear ' + sesiones.length + (sesiones.length === 1 ? ' sesión' : ' sesiones') + '</button>' +
    '<button class="btn-txt" data-act="cerrar-capa">Ahora no</button></div>');
}

function crearPlanRecu() {
  const r = buscarRecu(planRecu.id);
  if (!r) return;
  const sesiones = sesionesRecu(r);
  quitarPlanesDeRecu(r.id);   // el reparto nuevo sustituye al anterior
  for (const s of sesiones) {
    const plan = {
      id: nuevoId(), hecho: false, avisado: false, examenId: r.examenId, recuId: r.id, temas: s.temas,
      objetivo: s.objetivo, asignatura: r.asignatura, fecha: s.fecha, hora: s.hora, min: s.min, antes: 10
    };
    estado.planes.push(plan);
    programarAvisoPlan(plan);
  }
  guardar(); cerrarCapa(); pintar(); confeti();
  toast("🗓️ " + sesiones.length + (sesiones.length === 1 ? " sesión creada" : " sesiones creadas") + ". Las tienes en Agenda → Planes");
}

document.addEventListener("change", function (ev) {
  if (ev.target.dataset.cambio !== "plan-recu-hora" || !ev.target.value) return;
  planRecu.hora = ev.target.value;
  abrirPlanRecu(planRecu.id);
});

// ---------- 6. LA NOTA DE LA RECUPERACIÓN ----------
function hojaNotaRecu(id) {
  const r = buscarRecu(id);
  abrirHoja('<div class="row between"><h2>¿Qué has sacado?</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<p class="muted">Recuperación de ' + esc(r.asignatura) + ' · ' + r.evaluacion + 'ª evaluación</p>' +
    '<label class="f">Nota (0 a 10)<input id="rnNota" inputmode="decimal" placeholder="Ej: 6,5" maxlength="5"></label>' +
    '<p class="muted small">No cambia la media de tus exámenes. En tu boletín cuenta la más alta de las dos.</p>' +
    '<p class="err" id="rnErr"></p>' +
    '<button class="btn" data-act="guardar-nota-recu" data-id="' + id + '">Guardar nota</button>');
}

function guardarNotaRecu(id) {
  const nota = leerNumero("rnNota");
  if (nota === null || isNaN(nota) || nota < 0 || nota > 10) { $("rnErr").textContent = "Escribe una nota entre 0 y 10."; return; }
  const r = buscarRecu(id);
  ponerNotaRecu(r, nota);
  guardar(); cerrarHoja(); pintar();
  if (r.recuperada) {
    confeti();
    mostrarCapa('<div class="msg">' + apixSVG("campeon", "xl") + '<p class="label">' + r.evaluacion + 'ª evaluación</p><h1>¡Recuperada!</h1>' +
      '<p>Un <b>' + formatoNota(nota) + '</b> en ' + esc(r.asignatura) + '. Te lo has currado.</p>' +
      '<button class="btn" data-act="cerrar-capa">¡Bien!</button></div>');
  } else {
    mostrarCapa('<div class="msg">' + apixSVG("cuida", "lg") + '<h1>Esta vez no ha salido</h1>' +
      '<p>La dejo como pendiente. Si hay otra oportunidad, ponle la fecha y lo preparamos.</p>' +
      '<button class="btn" data-act="editar-recu" data-id="' + id + '">Poner otra fecha</button>' +
      '<button class="btn-txt" data-act="cerrar-capa">Ahora no</button></div>');
  }
}

// Guarda la nota. Con un 5 o más, recuperada. Si no, sigue pendiente y sin fecha
function ponerNotaRecu(r, nota) {
  const ex = examenDeRecu(r);
  if (ex) ex.notaRecu = nota;   // para que en la agenda salga su nota
  r.recuperada = nota >= 5;
  r.notaFinal = nota;
  quitarPlanesDeRecu(r.id);
  if (!r.recuperada) {
    r.examenId = null;          // el examen hecho se queda en la agenda, como pasado
    for (const t of r.temas) t.hecho = false;   // toca volver a repasarlos
  }
}

// ---------- 7. PREGUNTA AL APUNTAR UN SUSPENSO ----------
// Solo una vez por asignatura y evaluación
function preguntarRecu(asignatura, evaluacion, nota) {
  const clave = fechasCurso(hoy()).curso + "|" + asignatura + "|" + evaluacion;
  const preguntadas = estado.recusPreguntadas || [];
  if (nota >= 5 || hayRecu(asignatura, evaluacion) || preguntadas.includes(clave)) return;
  estado.recusPreguntadas = preguntadas.concat([clave]);
  guardar();
  mostrarCapa('<div class="msg">' + apixSVG("cuida", "lg") + '<h1>¿Tienes que recuperarla?</h1>' +
    '<p>Si has suspendido ' + (evaluacion ? 'la ' + evaluacion + 'ª evaluación de ' : '') + esc(asignatura) + ', te ayudo a preparar la recuperación.</p>' +
    '<button class="btn" data-act="nueva-recu" data-asig="' + esc(asignatura) + '" data-ev="' + evaluacion + '" data-nota="' + nota + '">Sí, apuntarla</button>' +
    '<button class="btn-txt" data-act="cerrar-capa">No, era solo un examen</button></div>');
}

// ---------- Botones ----------
const ACCIONES_RECUPERACIONES = {
  "ir-examenes": function () { vistaAgenda = "examenes"; irA("agenda"); },
  "nueva-recu": function (b) {
    cerrarCapa();
    const datos = { asignatura: b.dataset.asig, evaluacion: Number(b.dataset.ev) };
    if (b.dataset.nota) datos.nota = Number(b.dataset.nota);
    hojaRecu(null, datos);
  },
  "editar-recu": function (b) { cerrarCapa(); hojaRecu(b.dataset.id); },
  "guardar-recu": function (b) { guardarRecu(b.dataset.id); },
  "borrar-recu": function (b) { borrarRecu(b.dataset.id); },
  "ver-recu": function (b) { verRecu(b.dataset.id); },
  "tema-recu": function (b) {
    const tema = buscarRecu(b.dataset.id).temas[Number(b.dataset.i)];
    tema.hecho = !tema.hecho;
    guardar(); pintar();
    // Repinta la ficha sin animación y en el mismo sitio, para que no parpadee
    const bajado = document.querySelector("#hoja .sheet").scrollTop;
    verRecu(b.dataset.id);
    const ficha = document.querySelector("#hoja .sheet");
    ficha.style.animation = "none";
    ficha.scrollTop = bajado;
  },
  "estudiar-recu": function (b) { estudiarRecu(b.dataset.id); },
  "plan-recu": function (b) { abrirPlanRecu(b.dataset.id); },
  "dia-estudio": function (b) {
    const dia = Number(b.dataset.d);
    let dias = semanaEstudio();
    if (dias.includes(dia)) dias = dias.filter(function (d) { return d !== dia; });
    else dias = dias.concat([dia]);
    if (!dias.length) { toast("Deja al menos un día"); return; }
    estado.diasEstudio = dias;
    guardar();
    abrirPlanRecu(planRecu.id);
  },
  "plan-recu-min": function (b) { planRecu.min = Number(b.dataset.min); abrirPlanRecu(planRecu.id); },
  "crear-plan-recu": function () { crearPlanRecu(); },
  "nota-recu": function (b) { hojaNotaRecu(b.dataset.id); },
  "guardar-nota-recu": function (b) { guardarNotaRecu(b.dataset.id); }
};
