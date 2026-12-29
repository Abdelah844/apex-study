// =====================================================
// APIX STUDY · AJUSTES
// Copia de seguridad, recordatorios, modo claro/oscuro y la hoja de Ajustes.
// =====================================================

// ---------- COPIA DE SEGURIDAD ----------
// Descarga todos tus datos en un archivo .json (texto con tus datos ordenados)
function descargarTexto(texto, nombre) {
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
}

function exportarDatos() {
  const texto = JSON.stringify({ app: "apex-study", version: 1, fecha: hoy(), datos: estado }, null, 2);
  descargarTexto(texto, "apix-study-copia-" + hoy() + ".json");
  estado.copia = Object.assign({}, estado.copia, { ultima: hoy(), cosas: cosasDeLaCopia() });
  guardar();
  toast("💾 Copia guardada en Descargas");
}

// ---------- Aviso en Inicio: tienes cosas nuevas sin guardar ----------
const COSAS_PARA_AVISAR = 10;
function cosasDeLaCopia() {
  return { notas: estado.notas.length, examenes: estado.examenes.length, tarjetas: estado.tarjetas.length };
}
function tarjetaCopia() {
  const c = estado.copia || {}, ahora = cosasDeLaCopia(), antes = c.cosas || { notas: 0, examenes: 0, tarjetas: 0 };
  if (c.noRecordar || (c.ultimoAviso && diasEntre(c.ultimoAviso, hoy()) < 14)) return "";   // "Ahora no" = 2 semanas de calma
  const notas = Math.max(0, ahora.notas - antes.notas), examenes = Math.max(0, ahora.examenes - antes.examenes), tarjetas = Math.max(0, ahora.tarjetas - antes.tarjetas);
  if (notas + examenes + tarjetas < COSAS_PARA_AVISAR) return "";
  const partes = [];
  if (notas) partes.push(plural(notas, "nota", "notas"));
  if (examenes) partes.push(plural(examenes, "examen", "exámenes"));
  if (tarjetas) partes.push(plural(tarjetas, "tarjeta", "tarjetas"));
  const lista = partes.length > 1 ? partes.slice(0, -1).join(", ") + " y " + partes[partes.length - 1] : partes[0];
  return '<div class="card stack tight consejo"><p>💾 <b>Tienes ' + lista + ' sin copia.</b> Solo están en este móvil: si lo pierdes, se pierden.</p>' +
    '<div class="acciones"><button class="btn auto" data-act="copia-inicio">Guardar copia</button><button class="btn-txt" data-act="copia-luego">Ahora no</button></div></div>';
}

// Apix te recuerda hacer copia (una vez al mes)
function recordarCopia() {
  if (!tocaRecordarCopia(estado, hoy())) return;
  if (!$("capa").hidden || !$("hoja").hidden) return;   // no interrumpir otra cosa
  estado.copia = Object.assign({}, estado.copia, { ultimoAviso: hoy() });
  guardar();
  const ultima = estado.copia.ultima ? "Tu última copia es del " + fechaLarga(estado.copia.ultima) + "." : "Todavía no has hecho ninguna copia.";
  mostrarCapa('<div class="msg">' + apixSVG("cuida", "lg") + '<p class="label">Apix · Copia de seguridad</p>' +
    '<h1>¿Hacemos una copia?</h1>' +
    '<p>Tus datos solo están en este móvil. Si borras la app o cambias de móvil, los perderías. ' + ultima + '</p>' +
    '<button class="btn" data-act="copia-ahora">💾 Guardar copia ahora</button>' +
    '<button class="btn-sec full" data-act="cerrar-capa">Recuérdamelo el mes que viene</button>' +
    '<button class="btn-txt" data-act="copia-no-recordar">No volver a recordar</button></div>');
}

// La copia puede venir de otro móvil o de la dirección vieja: allí los avisos ya estaban puestos, aquí no.
// Se borra esa nota para que se programen todos otra vez
function olvidarAvisosGuardados() {
  estado.syncHorario = 0;      // horario.js
  estado.insistencias = {};    // insistir.js
}

// Lee un archivo de copia y cambia los datos actuales por los de la copia.
// Si la copia no vale, avisa y deja tus datos como estaban
function importarDatos(archivo) {
  const lector = new FileReader();
  lector.onload = function () {
    const copia = leerCopia(lector.result);   // revisar.js: comprueba cada dato
    if (!copia) { avisoCopiaMala("Ese archivo no es una copia de Apix Study o está roto."); return; }
    let pregunta = "Se cambiarán tus datos actuales por los de la copia" + (copia.fecha ? " del " + fechaLarga(copia.fecha) : "") + ". ¿Seguro?";
    if (copia.quitados) pregunta = "⚠️ Esta copia está dañada: " + plural(copia.quitados, "cosa no se puede leer y faltará", "cosas no se pueden leer y faltarán") + ".\n\n" + pregunta;
    if (!confirm(pregunta)) return;

    const antes = estado;
    estado = copia.datos;
    estado.sesionActual = null;
    estado.descanso = null;
    olvidarAvisosGuardados();
    if (!pantallasFuncionan()) {              // rescate.js: si alguna pantalla no se abre, volvemos atrás
      estado = antes;
      pintar();
      avisoCopiaMala("Esa copia tiene datos que la app no puede abrir.");
      return;
    }
    guardar();
    cerrarHoja();
    cerrarCapa();
    programarTodosNube();
    irA("inicio");
    toast("📂 Copia recuperada");
  };
  lector.readAsText(archivo);
}

function avisoCopiaMala(motivo) {
  mostrarCapa('<div class="msg">' + apixSVG("cuida", "lg") + '<p class="label">Copia de seguridad</p>' +
    '<h1>No se ha podido recuperar</h1><p>' + esc(motivo) + ' <b>No se ha cambiado nada</b>: tus datos siguen como estaban.</p>' +
    '<button class="btn" data-act="cerrar-capa">Entendido</button></div>');
}

document.addEventListener("change", function (ev) {
  if (ev.target.id === "archivoCopia" && ev.target.files[0]) {
    importarDatos(ev.target.files[0]);
    ev.target.value = "";   // para poder elegir otra vez el mismo archivo
  }
  if (ev.target.dataset.cambio === "nombre") {
    estado.nombre = ev.target.value.trim();
    guardar();
    toast("✓ Nombre guardado");
    pintar();
  }
});


// ---------- RECORDATORIOS (Ajustes) ----------
// Permiso del móvil: activarlos, o comprobar que llegan
function permisoAvisosHTML() {
  const permiso = permisoAvisos();
  if (permiso === "granted") return '<div class="card row between"><p><b>✓ Avisos activados</b></p><button class="btn-txt" data-act="diagnostico-avisos">Probar</button></div>';
  if (permiso === "denied") return '<div class="card"><p class="small">Has bloqueado los avisos. Actívalos en los ajustes del navegador para esta página.</p></div>';
  if (permiso === "no") return '<div class="card"><p class="small">Este navegador no permite avisos.</p></div>';
  return '<button class="btn" data-act="activar-avisos">Activar avisos de Apix</button>';
}

function parteAvisos() {
  const c = configAvisos();
  function interruptor(clave, texto) {
    return '<button class="interruptor ' + (c[clave] ? "on" : "") + '" data-act="cambiar-aviso" data-clave="' + clave + '" role="switch" aria-checked="' + !!c[clave] + '"><span>' + texto + '</span><i></i></button>';
  }
  return permisoAvisosHTML() +
    '<div class="card stack tight"><h3>Exámenes y deberes</h3>' +
      '<div class="dos"><label class="f">El día antes a las<input id="avTarde" type="time" data-cambio="hora-aviso" value="' + c.tarde + '"></label>' +
      '<label class="f">El mismo día a las<input id="avManana" type="time" data-cambio="hora-aviso" value="' + c.manana + '"></label></div>' +
      interruptor("tresDias", "También 3 días antes del examen") +
      interruptor("semana", "También 1 semana antes del examen") + '</div>' +
    '<div class="card stack tight"><h3>Tu estudio</h3>' +
      interruptor("resumen", "Resumen de la semana (domingos, 20:00)") +
      interruptor("rachaAviso", "Si mi racha está en peligro (20:00)") + '</div>' +
    '<div class="card stack tight"><h3>Horas de silencio</h3>' +
      interruptor("silencio", "No avisar de noche") +
      '<div class="dos"><label class="f">Desde<input id="avSilDesde" type="time" data-cambio="hora-silencio" value="' + c.silDesde + '"></label>' +
      '<label class="f">Hasta<input id="avSilHasta" type="time" data-cambio="hora-silencio" value="' + c.silHasta + '"></label></div>' +
      interruptor("silencioClases", "No avisar durante mis clases") +
      '<p class="muted small">Lo de exámenes y deberes te llega al terminar. Los planes y el horario avisan siempre a su hora.</p></div>';
}

// Al cambiar los ajustes, se vuelven a programar todos los avisos con las horas nuevas
function guardarConfigAvisos(cambios) {
  estado.avisosConfig = Object.assign(configAvisos(), cambios);
  guardar();
  for (const e of proximosExamenes()) programarAvisosExamenNube(e);
  for (const d of deberesPendientes()) programarAvisosDeber(d);
  programarResumenSemana();
  sincronizarInsistencias();
}

document.addEventListener("change", function (ev) {
  if (ev.target.dataset.cambio === "hora-aviso" && ev.target.value) {
    guardarConfigAvisos({ tarde: $("avTarde").value || "18:00", manana: $("avManana").value || "07:30" });
    toast("✓ Recordatorios actualizados");
  }
  if (ev.target.dataset.cambio === "hora-silencio" && ev.target.value) {
    guardarConfigAvisos({ silDesde: $("avSilDesde").value || "23:00", silHasta: $("avSilHasta").value || "07:00" });
    toast("✓ Horas de silencio guardadas");
  }
});

// Número de versión (súbelo junto con VERSION en sw.js)
const VERSION_APP = "5.18.0";

// ---------- MODO CLARO / OSCURO ----------
// "auto" sigue al móvil; "claro" u "oscuro" lo fuerza. Se guarda aparte de los datos.
function temaGuardado() {
  try { return localStorage.getItem("apex-study-tema") || "auto"; } catch (e) { return "auto"; }
}

function ponerTema(tema) {
  try { localStorage.setItem("apex-study-tema", tema); } catch (e) { /* no pasa nada */ }
  if (tema === "auto") delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  // Color de la barra de arriba del móvil
  const oscuro = tema === "oscuro" || (tema === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]').setAttribute("content", oscuro ? "#08080C" : "#F4F3F8");
}

// ---------- HOJA DE AJUSTES ----------
// Primero sale una lista. Al tocar una línea se abre solo esa parte, con una flecha para volver.
let parteAjustes = "";   // "" = la lista

const PARTES_AJUSTES = {
  perfil: { titulo: "Perfil", html: partePerfil },
  asignaturas: { titulo: "Mis asignaturas", html: parteAsignaturas },
  curso: { titulo: "Mi curso", html: function () { return tarjetaFechasCurso(); } },   // curso.js
  avisos: { titulo: "Avisos", html: parteAvisos },
  modo: { titulo: "Modo", html: parteModo },
  insistir: { titulo: "Apix, encima de ti", html: function () { return parteInsistir(); } },   // insistir.js
  apix: { titulo: "Apix, la mascota", html: parteApix },
  datos: { titulo: "Tus datos", html: parteDatos },
  publicidad: { titulo: "Publicidad y colaboraciones", html: partePublicidad },
  instalar: { titulo: "Instalar en el móvil", html: function () { return '<div class="card">' + pasosInstalar() + '</div>'; } }
};

const NOMBRES_NIVEL = { eso: "ESO", bachillerato: "Bachillerato", fp: "FP", todos: "Otro" };
const NOMBRES_TEMA = { auto: "Automático", claro: "Claro", oscuro: "Oscuro" };

// Dibujos de cada línea
const ICONOS_AJUSTES = {
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  asignaturas: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  curso: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  avisos: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
  modo: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  datos: '<path d="M12 3v11M8 10l4 4 4-4"/><path d="M4 16v4h16v-4"/>',
  instalar: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  rangos: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5c0 3 1 4 3 4M16 6h3c0 3-1 4-3 4M12 13v4M8.5 20h7M12 17v3"/>',
  insistir: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M4 4 2.5 5.5M20 4l1.5 1.5"/>',
  apix: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4 4 0 0 0 7 0M9 9.5v.1M15 9.5v.1"/>',
  guia: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>',
  recomendar: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.5a4.2 4.2 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10z"/>',
  idea: '<path d="M9 17h6M10 20.5h4M8.5 14.5a6 6 0 1 1 7 0L15 17H9z"/>',
  fallo: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.1"/>',
  resena: '<path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z"/>',
  publicidad: '<path d="M4 10v4h4l8 5V5l-8 5z"/><path d="M19.5 9.5a4 4 0 0 1 0 5"/>',
  privacidad: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>'
};

// Las líneas que no abren un apartado, sino que hacen algo
const ACCION_LINEA = { rangos: "ver-rangos", guia: "guia-inicio", recomendar: "recomendar-app" };

function lineaAjustes(icono, texto, valor, destino) {
  const dentro = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONOS_AJUSTES[icono] + '</svg>' +
    '<span class="grow">' + texto + '</span>' + (valor ? '<span class="muted small">' + esc(valor) + '</span>' : '') + '<span class="flecha-lado" aria-hidden="true">›</span>';
  if (destino) return '<a class="linea-ajustes" ' + destino + '>' + dentro + '</a>';
  if (ACCION_LINEA[icono]) return '<button class="linea-ajustes" data-act="' + ACCION_LINEA[icono] + '">' + dentro + '</button>';
  return '<button class="linea-ajustes" data-act="ajustes" data-parte="' + icono + '">' + dentro + '</button>';
}

// parte = la que se abre. Sin nada, se vuelve a pintar la que ya estaba
function hojaAjustes(parte) {
  if (parte !== undefined) parteAjustes = parte;
  const p = PARTES_AJUSTES[parteAjustes];
  if (p) {
    abrirHoja('<div class="row between"><button class="icon-btn" data-act="ajustes" aria-label="Volver a Ajustes">‹</button><h2 class="grow">' + p.titulo + '</h2>' +
      '<button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' + p.html());
    return;
  }
  const mias = misAsignaturasDeVerdad().length;
  abrirHoja('<div class="row between"><h2>Ajustes</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<h3 class="grupo-ajustes">Tus estudios</h3><div class="card lineas">' +
      lineaAjustes("perfil", "Perfil", [estado.nombre, NOMBRES_NIVEL[estado.nivel]].filter(Boolean).join(" · ")) +
      lineaAjustes("asignaturas", "Mis asignaturas", mias ? String(mias) : "") +
      lineaAjustes("curso", "Mi curso", cuantasEvaluaciones() + " evaluaciones") + '</div>' +
    '<h3 class="grupo-ajustes">Preferencias</h3><div class="card lineas">' +
      lineaAjustes("avisos", "Avisos", permisoAvisos() === "granted" ? "Activados" : "Desactivados") +
      lineaAjustes("insistir", "Apix, encima de ti", NIVELES_INSISTIR[nivelInsistir()].nombre) +
      lineaAjustes("modo", "Modo", NOMBRES_TEMA[temaGuardado()]) +
      lineaAjustes("apix", "Apix, la mascota", "") +
      lineaAjustes("datos", "Tus datos", "") +
      (appInstalada() ? '' : lineaAjustes("instalar", "Instalar en el móvil", "")) + '</div>' +
    '<h3 class="grupo-ajustes">Guías</h3><div class="card lineas">' +
      lineaAjustes("guia", "Guía de inicio", "") +
      lineaAjustes("rangos", "Cómo funcionan los rangos", "") + '</div>' +
    '<h3 class="grupo-ajustes">Ayuda</h3><div class="card lineas">' +
      lineaAjustes("recomendar", "Recomienda Apix Study", "") +
      lineaAjustes("fallo", "Avisar de un fallo", "", correoSoporte("Fallo en Apix Study", "Cuéntame qué ha pasado:\n\n\n---\nVersión: " + VERSION_APP + "\nMóvil: " + navigator.userAgent)) +
      lineaAjustes("idea", "Sugiere una funcionalidad", "", correoSoporte("Idea para Apix Study", "¿Qué te gustaría que tuviera la app?\n\n")) +
      lineaAjustes("resena", "Déjanos una reseña", "", correoSoporte("Mi opinión sobre Apix Study", "¿Qué te parece la app? ¿Qué es lo que más te gusta y qué cambiarías?\n\n")) +
      lineaAjustes("publicidad", "Publicidad y colaboraciones", "") +
      lineaAjustes("privacidad", "Política de privacidad", "", 'href="privacidad.html" target="_blank" rel="noopener"') + '</div>' +
    '<button class="btn-sec btn-danger full" data-act="borrar-todo">Eliminar mis datos</button>' +
    '<p class="muted small" style="text-align:center">Versión ' + VERSION_APP + '</p>');
}

function partePerfil() {
  const niveles = Object.keys(NOMBRES_NIVEL).map(function (n) {
    return '<button class="' + ((estado.nivel || "todos") === n ? "on" : "") + '" data-act="nivel" data-n="' + n + '">' + NOMBRES_NIVEL[n] + '</button>';
  }).join("");
  return '<div class="card stack"><label class="f">Tu nombre<input id="ajNombre" data-cambio="nombre" maxlength="20" placeholder="¿Cómo te llamas?" value="' + esc(estado.nombre || "") + '"></label>' +
    '<div><p class="label" style="margin-bottom:8px">¿Qué estudias?</p><div class="seg">' + niveles + '</div></div></div>';
}

function parteAsignaturas() {
  const lista = misAsignaturasDeVerdad().map(function (a) {
    const repetida = esRepetida(a);   // asignaturas.js
    return '<div class="item"><span class="punto-asig" style="background:' + colorAsig(a) + '"></span><span class="name grow">' + esc(a) + '</span>' + (repetida ? '<span class="pill pend">¿Repetida?</span>' : '') +
      '<button class="icon-btn mini" data-act="borrar-mi-asig" data-asig="' + esc(a) + '" aria-label="Quitar ' + esc(a) + '">×</button></div>';
  }).join("");
  let ayuda = "Además de estas, verás las de ESO y Bachillerato.";
  if (estado.nivel === "eso") ayuda = "Además de estas, verás las de la ESO.";
  if (estado.nivel === "bachillerato") ayuda = "Además de estas, verás las de Bachillerato.";
  if (estado.nivel === "fp") ayuda = "En FP solo verás las que añadas aquí (los módulos de tu ciclo).";
  return '<div class="card stack tight"><p class="muted small">' + ayuda + '</p>' +
    '<div class="row"><input id="nuevaAsig" class="grow" aria-label="Nueva asignatura" placeholder="' + (estado.nivel === "fp" ? "Ej: Redes Locales" : "Ej: Robótica") + '" maxlength="40">' +
    '<button class="btn auto" data-act="anadir-mi-asig">Añadir</button></div>' +
    '<p class="err" id="asigErr"></p>' +
    (lista ? '<div class="list">' + lista + '</div>' : '') + '</div>';
}

// Abre tu correo con el asunto y el mensaje ya empezados
function correoSoporte(asunto, mensaje) {
  return 'href="mailto:apixgymsoporte@gmail.com?subject=' + encodeURIComponent(asunto) + '&amp;body=' + encodeURIComponent(mensaje) + '"';
}

function partePublicidad() {
  const opcion = function (icono, titulo, texto, enlace) {
    return '<a class="card opcion-crear" ' + enlace + ' style="color:inherit;text-decoration:none"><span aria-hidden="true">' + icono + '</span><span class="grow"><b>' + titulo + '</b><span class="muted small">' + texto + '</span></span><span class="flecha-lado" aria-hidden="true">›</span></a>';
  };
  return '<p class="small">¿Quieres trabajar con Apix Study? Elige qué eres y se abrirá tu correo con el mensaje ya empezado.</p>' +
    opcion("🏢", "Soy una marca", "Academias, papelerías, editoriales… que quieran anunciarse.",
      correoSoporte("Publicidad en Apix Study", "Hola, soy de (nombre de la empresa) y me interesa anunciarme en Apix Study.\n\nQué vendemos:\nQué tipo de anuncio buscamos:")) +
    opcion("🎬", "Soy creador", "Haz vídeos de Apix Study en TikTok, Instagram o YouTube.",
      correoSoporte("Colaboración como creador", "Hola, hago contenido en (TikTok / Instagram / YouTube) y me gustaría colaborar con Apix Study.\n\nMi cuenta:\nSeguidores aproximados:"));
}

function parteApix() {
  const sale = estado.apixEnInicio !== false;
  return '<div class="card stack tight"><button class="interruptor ' + (sale ? "on" : "") + '" data-act="apix-inicio" role="switch" aria-checked="' + sale + '"><span>Mostrar a Apix en Inicio</span><i></i></button>' +
    '<p class="muted small">Te anima, te recuerda tus planes y se enfada si no cumples tu palabra.</p></div>';
}

// Abre el menú de compartir del móvil. Si no hay, copia el mensaje
async function recomendarApp() {
  const texto = "Yo me organizo los exámenes, los deberes y el horario con Apix Study. Es gratis:";
  const enlace = location.origin + location.pathname.replace("index.html", "");   // la dirección en la que estés
  try {
    if (navigator.share) { await navigator.share({ text: texto, url: enlace }); return; }
    await navigator.clipboard.writeText(texto + " " + enlace);
    toast("📋 Mensaje copiado. Pégalo donde quieras");
  } catch (e) { /* has cerrado el menú sin compartir */ }
}

function parteModo() {
  return '<div class="card stack tight"><div class="seg">' + Object.keys(NOMBRES_TEMA).map(function (t) {
      return '<button class="' + (temaGuardado() === t ? "on" : "") + '" data-act="tema" data-tema="' + t + '">' + NOMBRES_TEMA[t] + '</button>';
    }).join("") + '</div><p class="muted small">Automático usa el mismo modo que tu móvil.</p></div>';
}

function parteDatos() {
  const copia = estado.copia || {};
  return '<div class="card stack tight"><p class="muted small">Se guardan solo en este móvil. Haz una copia de vez en cuando por si lo cambias o se borra.</p>' +
      '<p class="small">' + (copia.ultima ? "💾 Última copia: " + fechaLarga(copia.ultima) : "⚠️ Aún no has hecho ninguna copia") + '</p>' +
      '<div class="dos"><button class="btn-sec" data-act="exportar">Guardar copia</button>' +
      '<button class="btn-sec" data-act="importar">Recuperar copia</button></div>' +
      ENTRADA_COPIA +
      '<button class="interruptor ' + (copia.noRecordar ? "" : "on") + '" data-act="copia-recordar" role="switch" aria-checked="' + !copia.noRecordar + '"><span>Recordármelo cada mes</span><i></i></button></div>';
}

// Pasos para instalar la app en Android
function pasosInstalar() {
  return '<p class="small">1. Abre esta página en <b>Chrome</b>.<br>2. Pulsa el menú <b>⋮</b>.<br>3. Elige <b>Instalar aplicación</b>.</p>';
}
