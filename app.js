// =====================================================
// APIX STUDY · BOTONES Y ARRANQUE
// Este archivo se carga el último: une los botones de todos los archivos
// y arranca la app. Orden de carga: mira las etiquetas <script> de index.html.
// =====================================================

// Pulsar Intro en la caja de nueva asignatura (Ajustes) = botón Añadir
document.addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" && ev.target.id === "nuevaAsig") ACCIONES["anadir-mi-asig"]();
});

// Al cambiar el desplegable, enseña u oculta la caja "Otra"
document.addEventListener("change", function (ev) {
  if (ev.target.dataset.cambio === "asig-otra") {
    const caja = $(ev.target.id + "Otra");
    caja.hidden = ev.target.value !== "otra";
    if (!caja.hidden) caja.focus();
  }
});

// ---------- 8. BOTONES ----------
// Cada botón tiene data-act="nombre". Aquí está lo que hace cada uno.
const ACCIONES = {
  "ir": function (b) { irA(b.dataset.tab); },
  "ajustes": function (b) { hojaAjustes(b.dataset.parte || ""); },
  "cerrar-hoja": function () { cerrarHoja(); },
  "tema": function (b) { ponerTema(b.dataset.tema); hojaAjustes(); },
  "exportar": function () { exportarDatos(); },
  "copia-ahora": function () { cerrarCapa(); exportarDatos(); },
  "copia-no-recordar": function () {
    estado.copia = Object.assign({}, estado.copia, { noRecordar: true });
    guardar(); cerrarCapa();
    toast("Vale. Puedes volver a activarlo en Ajustes → Tus datos");
  },
  "recomendar-app": function () { recomendarApp(); },
  "apix-inicio": function (b) {
    estado.apixEnInicio = estado.apixEnInicio === false;
    guardar(); pintar();
    b.classList.toggle("on", estado.apixEnInicio);
    b.setAttribute("aria-checked", estado.apixEnInicio);
  },
  "copia-recordar": function (b) {
    const no = !(estado.copia || {}).noRecordar;
    estado.copia = Object.assign({}, estado.copia, { noRecordar: no });
    guardar();
    b.classList.toggle("on", !no);
    b.setAttribute("aria-checked", !no);
  },
  "no-he-salido": function () { noHeSalido(); },
  "pausar": function () { pausar(); },
  "seguir-estudiando": function () { seguirEstudiando(false); },
  "estudio-rapido": function () { estudioRapido(); },
  "guardar-aprendido": function () { guardarAprendido(); },
  "ver-sonidos": function () { $("focoSonidos").hidden = !$("focoSonidos").hidden; },
  "cambiar-aviso": function (b) {
    const clave = b.dataset.clave;
    const cambio = {};
    cambio[clave] = !configAvisos()[clave];
    guardarConfigAvisos(cambio);
    b.classList.toggle("on", cambio[clave]);
    b.setAttribute("aria-checked", cambio[clave]);
  },
  "importar": function () { $("archivoCopia").click(); },
  "nivel": function (b) { estado.nivel = b.dataset.n; guardar(); hojaAjustes(); },
  "anadir-mi-asig": function () {
    const nombre = $("nuevaAsig").value.trim();
    if (!nombre) { $("asigErr").textContent = "Escribe el nombre de la asignatura."; return; }
    if (esPalabraTodas(nombre)) { $("asigErr").textContent = "Escribe una asignatura concreta."; return; }
    if (!anadirMiAsignatura(nombre)) { $("asigErr").textContent = "Esa ya la tienes."; return; }
    guardar(); hojaAjustes();
    toast("📘 " + nombre + " añadida");
    setTimeout(function () { if ($("nuevaAsig")) $("nuevaAsig").focus(); }, 50);   // para añadir otra seguida
  },
  "borrar-mi-asig": function (b) {
    const nombre = b.dataset.asig;
    if (!confirm("¿Quitar «" + nombre + "» de tu lista? (Lo que ya hayas apuntado con ella se queda)")) return;
    estado.misAsignaturas = estado.misAsignaturas.filter(function (a) { return a !== nombre; });
    guardar(); hojaAjustes();
  },
  "cerrar-capa": function () { cerrarCapa(); pintar(); },

  // Estudiar
  "tiempo": function (b) { minutosElegidos = Number(b.dataset.min); document.querySelectorAll('[data-act="tiempo"]').forEach(function (c) { c.classList.toggle("on", c === b); }); },
  "empezar": function () {
    const objetivo = $("objetivo").value.trim();
    if (!objetivo) { $("errEstudiar").textContent = "Primero dime qué quieres aprender 😉"; return; }
    empezarSesion(objetivo, leerAsig("asignatura"), minutosElegidos, null);
  },
  "empezar-plan": function (b) {
    const p = estado.planes.find(function (x) { return x.id === b.dataset.id; });
    if (!p) return;
    p.avisado = true;
    cerrarCapa();
    cancelarAvisosPlan(p.id);   // ya ha empezado: no hace falta avisar
    empezarSesion(p.objetivo, p.asignatura, p.min, p.id);
  },
  "posponer": function (b) {
    const p = estado.planes.find(function (x) { return x.id === b.dataset.id; });
    const nueva = new Date(Date.now() + Number(b.dataset.min || 10) * 60000);
    p.fecha = fechaISO(nueva);
    p.hora = String(nueva.getHours()).padStart(2, "0") + ":" + String(nueva.getMinutes()).padStart(2, "0");
    p.avisado = false; p.empezado = false; p.hoyNo = false;
    guardar(); cerrarCapa(); pintar();
    programarAvisoPlan(p);   // cambia la hora del aviso en la nube
    toast("⏳ Vale, a las " + p.hora + ". Ni un minuto más.");
  },
  "empezar-descanso": function (b) { empezarDescanso(Number(b.dataset.min), b.dataset.objetivo, b.dataset.asig, Number(b.dataset.estudio)); },
  "saltar-descanso": function () { terminarDescanso(false); },
  "otra-sesion": function (b) { cerrarCapa(); empezarSesion(b.dataset.objetivo, b.dataset.asig, Number(b.dataset.min), null); },
  "terminar-por-hoy": function () {
    rondasSeguidas = 0;
    cerrarCapa(); pintar();
    toast("💜 Buen trabajo hoy. ¡Hasta mañana!");
  },
  "rendirse": function () {
    if (!confirm("¿Seguro que quieres dejarlo? No contará para tu racha.")) return;
    clearInterval(relojFoco);
    if (estado.sesionActual.pausa) cancelarAvisoNube("pausa");
    estado.sesionActual = null;
    guardar();
    cerrarFoco();
    mostrarCapa('<div class="msg">' + apixSVG("cuida", "lg") + '<h1>No pasa nada</h1><p>Descansa un poco y lo intentamos otra vez. Yo te espero.</p>' +
      '<button class="btn" data-act="cerrar-capa">Vale</button></div>');
  },

  // Agenda y mes
  "vista-agenda": function (b) { vistaAgenda = b.dataset.v; anterioresAbiertos = false; pintarAgenda(); },
  "abrir-anteriores": function () { anterioresAbiertos = !anterioresAbiertos; pintarAgenda(); },
  "eliminar-anteriores": function (b) {
    const preguntas = {
      planes: "¿Eliminar todos los planes anteriores (" + planesAnteriores().length + ")? Los de hoy en adelante se quedan y no pierdes puntos.",
      deberes: "¿Eliminar todos los deberes ya hechos (" + deberesHechos().length + ")? Los pendientes se quedan.",
      examenes: "¿Eliminar todos los exámenes pasados (" + examenesPasados().length + ")? Las notas que hayas puesto se quedan."
    };
    if (!confirm(preguntas[b.dataset.que])) return;
    eliminarAnteriores(b.dataset.que);
    guardar(); pintar();
    toast("✓ Eliminado");
  },
  "nuevo-examen": function (b) { hojaExamen(b.dataset.fecha, null); },
  "guardar-examen": function (b) { guardarExamen(b.dataset.id); },
  "editar-examen": function (b) {
    const recu = recuDelExamen(b.dataset.id);
    if (recu) hojaRecu(recu.id);   // es una recuperación: tiene su propio formulario
    else hojaExamen(null, b.dataset.id);
  },
  "ver-plan": function (b) { verPlan(b.dataset.id); },
  "antes-plan": function (b) {
    antesElegido = Number(b.dataset.a);
    document.querySelectorAll('[data-act="antes-plan"]').forEach(function (c) { c.classList.toggle("on", c === b); });
  },
  "borrar-examen": function (b) {
    if (!confirm("¿Borrar este examen?")) return;
    const recu = recuDelExamen(b.dataset.id);
    if (recu) quitarPlanesDeRecu(recu.id);   // la recuperación se queda, pero sin fecha
    if (recu) recu.examenId = null;
    estado.examenes = estado.examenes.filter(function (e) { return e.id !== b.dataset.id; });
    cancelarAvisosExamenNube(b.dataset.id);
    guardar(); cerrarHoja(); pintar();
  },
  "nuevo-plan": function (b) { hojaPlan(b.dataset.fecha, null); },
  "plan-de-examen": function (b) {
    cerrarCapa();
    const recu = recuDelExamen(b.dataset.id);
    if (recu && temasPendientes(recu).length) { abrirPlanRecu(recu.id); return; }   // reparte sus temas
    abrirPlanExamen(b.dataset.id);   // Apix propone un plan de varias sesiones (planificador.js)
  },
  "tiempo-plan": function (b) {
    document.querySelectorAll('[data-act="tiempo-plan"]').forEach(function (c) { c.classList.toggle("on", c === b); });
    $("plGuardar").dataset.min = b.dataset.min;
  },
  "guardar-plan": function (b) { guardarPlan(Number(b.dataset.min), b.dataset.id); },
  "tipo-plan": function (b) { cambiarTipoPlan(b.dataset.t); },
  "plan-a-otro": function (b) {
    const p = estado.planes.find(function (x) { return x.id === b.dataset.id; });
    if (!p) return;
    p.tipo = "otro";      // deja de contar como estudio
    p.asignatura = "";
    p.min = 0;
    guardar();
    cerrarHoja();
    pintar();
    toast("Cambiado a «otra cosa»");
  },
  "plan-hecho": function (b) {
    const p = estado.planes.find(function (x) { return x.id === b.dataset.id; });
    if (!p) return;
    p.hecho = true;
    cancelarAvisosPlan(p.id);   // ya está hecho: no hace falta avisar
    guardar();
    cerrarHoja();
    cerrarCapa();
    pintar();
    vibrar(20);
    toast("✓ ¡Palabra cumplida!");
  },
  "borrar-plan": function (b) {
    if (!confirm("¿Borrar este plan?")) return;
    estado.planes = estado.planes.filter(function (p) { return p.id !== b.dataset.id; });
    cancelarAvisosPlan(b.dataset.id);
    guardar(); cerrarHoja(); pintar();
  },
  "mes": function (b) { mesVista = new Date(mesVista.getFullYear(), mesVista.getMonth() + Number(b.dataset.n), 1); pintarHorario(); },
  "dia": function (b) { diaSel = b.dataset.dia; pintarHorario(); },

  // Avisos y datos
  "activar-avisos": function () {
    if (permisoAvisos() === "no") { toast("Este navegador no permite avisos"); return; }
    Notification.requestPermission().then(function (p) {
      cerrarCapa();
      if (p === "granted") { toast("✓ Avisos activados"); mostrarAviso("Apix 📚", "¡Hola! Así te avisaré cuando toque estudiar."); olvidarAvisosGuardados(); programarTodosNube(); }
      else toast("No se han activado los avisos");
      if (!$("hoja").hidden) hojaAjustes();
      pintar();
    });
  },
  "diagnostico-avisos": function () { cerrarHoja(); diagnosticoAvisos(); },
  "borrar-todo": function () {
    if (!confirm("Se eliminará todo: exámenes, horario, notas, tarjetas y sesiones. No se puede recuperar. ¿Seguro?")) return;
    cancelarAvisoNube(null);
    estado = datosVacios();
    borrarCopiasOcultas();   // rescate.js: también la segunda copia y lo dañado
    guardar(); cerrarHoja(); irA("inicio");
  }
};

// Añadimos los botones del horario semanal (están en horario.js)
Object.assign(ACCIONES, ACCIONES_HORARIO, ACCIONES_DEBERES, ACCIONES_NOTAS, ACCIONES_TARJETAS, ACCIONES_SONIDOS, ACCIONES_BIENVENIDA, ACCIONES_PLANIFICADOR, ACCIONES_RANGOS, ACCIONES_APUNTES, ACCIONES_LECTOR, ACCIONES_CURSO, ACCIONES_RECUPERACIONES, ACCIONES_BOLETIN, ACCIONES_VACACIONES, ACCIONES_PAU, ACCIONES_CREAR, ACCIONES_PROFE, ACCIONES_INSISTIR, ACCIONES_RESCATE, ACCIONES_MUDANZA);

// Un solo "escuchador" para todos los clics de la app
document.addEventListener("click", function (ev) {
  const pestaña = ev.target.closest("nav.tabs button");
  if (pestaña) { irA(pestaña.dataset.tab); return; }
  const boton = ev.target.closest("[data-act]");
  if (boton && ACCIONES[boton.dataset.act]) { ACCIONES[boton.dataset.act](boton); return; }
  // Tocar fuera de la hoja la cierra
  if (ev.target.id === "hoja") cerrarHoja();
});

// Enlace con un horario dentro (crear-horario.js). Quitamos el código de la dirección para que no salga otra vez al recargar
function leerDelEnlace() {
  const codigo = location.hash.slice(3);
  history.replaceState(null, "", location.pathname);
  abrirHorarioRecibido(codigo);
}
window.addEventListener("hashchange", function () { if (location.hash.indexOf("#h=") === 0 && !estado.sesionActual) leerDelEnlace(); });

// ---------- ARRANQUE ----------
ponerTema(temaGuardado());
pintar();

// Lo que sale encima al abrir la app
function abrirLoQueToque() {
  // Si cerraste la app en mitad de una sesión o de un descanso, sigue donde estaba
  if (estado.sesionActual) abrirFoco();
  else if (estado.descanso) abrirDescanso();
  else if (location.hash.indexOf("#h=") === 0) leerDelEnlace();   // un compañero te ha pasado su horario
  else if (!estado.bienvenidaVista && esCasaNueva()) preguntarSiYaUsabas();   // mudanza.js
  else if (!estado.bienvenidaVista) abrirBienvenida();   // primera vez: Apix se presenta
  else if (estado.rangoVisto === undefined) setTimeout(presentarRangos, 1200);   // novedad: rangos (una sola vez)
  else setTimeout(recordarCopia, 2500);                  // una vez al mes: "¿hacemos una copia?"
}
try {
  if (problemaAlCargar) contarProblema();   // rescate.js: qué ha pasado con los datos
  else abrirLoQueToque();
} catch (e) { pintarRescate(e); }

// Resumen del domingo: lo actualizamos una vez al día (con los exámenes y deberes nuevos)
if (localStorage.getItem("apex-study-resumen") !== hoy()) {
  localStorage.setItem("apex-study-resumen", hoy());
  setTimeout(programarResumenSemana, 5000);
  setTimeout(programarAvisoRacha, 6000);
}

comprobarPlanes();
setInterval(comprobarPlanes, 20000);
setTimeout(revisarPermiso, 3000);   // avisos.js: por si has dado el permiso con la app cerrada

// Si se abrió la app tocando un aviso de Apix, enseña la pantalla del plan
function abrirDesdeAviso(planId) {
  if (planId === "descanso") return;   // ya lo gestiona el arranque
  if (planId.indexOf("resumen-") === 0) { vistaProgreso = "estudio"; irA("progreso"); return; }
  if (planId.indexOf("deb-") === 0) { vistaAgenda = "deberes"; irA("agenda"); return; }
  if (planId.indexOf("hor-") === 0) {
    const b = (estado.horario || []).find(function (x) { return planId.indexOf("hor-" + x.id + "-") === 0; });
    if (b && esAhora(b) && !estado.sesionActual) avisoBloque(b);
    else irA("horario");
    return;
  }
  // Aviso de examen ("ex-ID-antes" o "ex-ID-dia")
  if (planId.indexOf("ex-") === 0) {
    const e = estado.examenes.find(function (x) { return planId.indexOf("ex-" + x.id + "-") === 0; });
    if (e) { vistaAgenda = "examenes"; irA("agenda"); }
    return;
  }
  const id = planId.replace(/-(antes|ins\d+)$/, "");   // el aviso de "antes" y los de insistir llevan un final
  const p = estado.planes.find(function (x) { return x.id === id; });
  if (p && !p.hecho && !estado.sesionActual) { p.avisado = true; guardar(); avisoPalabra(p); }
}
const planDelEnlace = new URLSearchParams(location.search).get("plan");
if (planDelEnlace) { abrirDesdeAviso(planDelEnlace); history.replaceState(null, "", location.pathname); }
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", function (ev) {
    if (ev.data && ev.data.plan) abrirDesdeAviso(ev.data.plan);
  });
  // Por si cambió la suscripción del móvil, volvemos a guardar los avisos pendientes.
  // Solo una vez cada 12 horas (antes se hacía siempre y con mala cobertura se atascaba)
  navigator.serviceWorker.ready.then(function () {
    // "sync2": con la función nueva de avisos hay que volver a guardarlos todos una vez
    const ultima = Number(localStorage.getItem("apex-study-sync2") || 0);
    if (Date.now() - ultima < 12 * 3600000) return;
    if (!ultima) estado.syncHorario = 0;   // también el horario
    localStorage.setItem("apex-study-sync2", String(Date.now()));
    setTimeout(programarTodosNube, 3000);   // un poco después de abrir, para no frenar el arranque
  }).catch(function () {});

  // Cuando se instala una versión nueva: si acabas de abrir la app y no estás haciendo nada, recargamos
  const abiertaEn = Date.now();
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    const ocupado = estado.sesionActual || estado.descanso || repaso || leccion || !$("hoja").hidden || !$("capa").hidden;
    if (!ocupado && Date.now() - abiertaEn < 15000) location.reload();
  });
}
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) {
    // Si el descanso acabó mientras estabas fuera
    if (estado.descanso && Date.now() >= estado.descanso.fin) { terminarDescanso(true); return; }
    comprobarPlanes();
    revisarPermiso();   // avisos.js
    if (!estado.sesionActual && $("foco").hidden) pintar();
  }
});

// Service worker: guarda la app para que funcione sin internet y permite los avisos
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(function () { /* en local puede fallar */ });
}
