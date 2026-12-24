// =====================================================
// APIX STUDY · APIX PROFE
// Apix te organiza una clase cada día: primero estudias y luego repasas tus tarjetas.
// No corrige: enseña lo que pone en TU tarjeta y tú dices si lo sabías. Así no se puede equivocar.
//
// estado.clase  = la de hoy: { fecha, asignatura, tema, motivo, min, planId, estudiado, hecha }
// estado.clases = los días que has terminado la clase: ["2026-12-24", ...]
// =====================================================

const CLASES_POR_SEMANA = 5;
const PREGUNTAS_CLASE = 8;      // como mucho, para que la clase sea corta

let leccion = null;             // el repaso en marcha: { cola, hechas, sabidas, total, inicio, vista }
let verSemanaProfe = false;     // en la pestaña Profe: la clase de hoy o tu semana

// ---------- Qué toca hoy ----------
// Coge lo más urgente. Si no hay nada urgente: el próximo examen, las tarjetas de hoy o lo último que estudiaste
function claseParaHoy(fechaHoy) {
  const nueva = function (asignatura, tema, motivo, min, planId) {
    return { fecha: fechaHoy, asignatura: asignatura || "", tema: tema || "", motivo: motivo || "", min: min || 25, planId: planId || null, estudiado: false, hecha: false };
  };
  const urgente = queEstudioHoy(fechaHoy).find(function (c) { return c.tipo !== "tarjetas"; });   // planificador.js
  if (urgente && urgente.tipo === "plan") {
    const p = estado.planes.find(function (x) { return x.id === urgente.id; });
    return nueva(p.asignatura, p.objetivo, urgente.texto, p.min, p.id);
  }
  if (urgente && urgente.tipo === "conoce") return nueva(urgente.titulo, "", urgente.texto);
  if (urgente) return nueva(urgente.asignatura, urgente.titulo, urgente.texto);

  const examen = proximosExamenes()[0];
  if (examen) return nueva(examen.asignatura, examen.tema, "Examen en " + diasEntre(fechaHoy, examen.fecha) + " días");
  const tarjeta = tarjetasParaHoy(null)[0];
  if (tarjeta) return nueva(tarjeta.asignatura, "", "Tienes tarjetas por repasar");
  const ultima = estado.sesiones.slice().reverse().find(function (s) { return s.asignatura; });
  return ultima ? nueva(ultima.asignatura, "", "Seguimos donde lo dejaste") : null;
}

// La clase de hoy: la que ya has empezado o elegido y, si no, la que toca
function claseDeHoy() {
  if (estado.clase && estado.clase.fecha === hoy()) return estado.clase;
  return claseParaHoy(hoy());
}

function tarjetasDeClase(c) {
  return tarjetasParaHoy(c.asignatura || null).slice(0, PREGUNTAS_CLASE);
}

function terminarClase() {
  estado.clase.hecha = true;
  estado.clases = estado.clases || [];
  if (!estado.clases.includes(hoy())) estado.clases.push(hoy());
}

function clasesDeLaSemana(fechaHoy) {
  const lunes = lunesDe(fechaHoy);
  return (estado.clases || []).filter(function (f) { return f >= lunes && f <= fechaHoy; }).length;
}

// ---------- Dibujos ----------
// Apix con birrete, gafas, corbata y puntero
function apixProfeSVG() {
  const tinta = "#1F2B2B";
  return apixSVG("contento", "profe").replace('viewBox="0 -16 120 136"', 'viewBox="0 -24 146 144"').replace("</svg>",
    '<g fill="rgba(255,255,255,.18)" stroke="' + tinta + '" stroke-width="2.6"><circle cx="46" cy="63" r="12.5"/><circle cx="74" cy="63" r="12.5"/></g>' +
    '<path d="M58.5,62 Q60,59.5 61.5,62" fill="none" stroke="' + tinta + '" stroke-width="2.6"/>' +
    '<path d="M36,26 Q60,14 84,26 L84,35 Q60,24 36,35 Z" fill="#2A2340"/><path d="M60,2 L102,17 L60,32 L18,17 Z" fill="#3B3159" stroke="#2A2340" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M60,17 L27,24 L27,37" fill="none" stroke="#FFC94D" stroke-width="2.4" stroke-linecap="round"/><path d="M23.5,36 h7 l1.5,9 h-10 z" fill="#FFC94D"/>' +
    '<path d="M55,88 L65,88 L62.5,93 L66,103 L60,108 L54,103 L57.5,93 Z" fill="#FF4D6D" stroke="#B3213F" stroke-width="1.2" stroke-linejoin="round"/>' +
    '<path d="M106,78 L138,-14" stroke="#A8713F" stroke-width="4" stroke-linecap="round"/><circle cx="138.5" cy="-15" r="3.5" fill="#fff" stroke="#A8713F" stroke-width="1.5"/>' +
    '<ellipse cx="105" cy="79" rx="7" ry="8" fill="#5B2BE0"/></svg>');
}

// La pizarra con Apix debajo. arriba y abajo son las líneas pequeñas
function pizarraHTML(arriba, grande, abajo, frase) {
  return '<div class="clase-profe"><div class="pizarra"><span>' + esc(arriba) + '</span><b>' + esc(grande) + '</b>' + (abajo ? '<span>' + esc(abajo) + '</span>' : '') + '</div>' +
    '<div class="aula">' + apixProfeSVG() + '<p>' + esc(frase) + '</p></div></div>';
}

// ---------- Pestaña Profe (dentro de Estudiar) ----------
function vistaProfeHTML() {
  if (verSemanaProfe) return semanaProfeHTML();
  const c = claseDeHoy();
  if (!c) {
    return pizarraHTML("Primer día", "¿Qué damos hoy?", "", "Elige una asignatura y empezamos.") +
      '<button class="btn" data-act="profe-elegir">Elegir asignatura</button><button class="btn-sec full" data-act="nuevo-examen">Apuntar un examen</button>';
  }
  const tarjetas = tarjetasDeClase(c).length;
  const preguntas = tarjetas + (tarjetas === 1 ? " pregunta" : " preguntas");
  const semana = '<button class="btn-sec full" data-act="profe-semana">Ver mi semana</button>';
  const nombre = c.asignatura || c.tema;

  if (c.hecha) {
    return pizarraHTML("Clase de hoy", "¡Hecha!", clasesDeLaSemana(hoy()) + " de " + CLASES_POR_SEMANA + " esta semana", "Muy bien. Mañana, a la misma hora.") + semana +
      '<button class="btn-txt" data-act="profe-elegir">Dar otra clase</button>';
  }
  if (c.estudiado) {
    return pizarraHTML("Segunda parte", "Repaso de " + nombre, preguntas, "Guarda los apuntes. Ahora, de memoria.") +
      '<button class="btn" data-act="profe-repaso">Empezar el repaso</button><button class="btn-txt" data-act="profe-acabar">Hoy no, acabar la clase</button>';
  }
  const tema = c.asignatura && c.tema && c.tema !== c.asignatura ? c.tema : "";
  return pizarraHTML("Hoy toca", nombre, [tema, c.min + " min"].filter(Boolean).join(" · "), "Saca los apuntes, que empezamos.") +
    (c.motivo ? '<p class="motivo-clase">📌 ' + esc(c.motivo) + '</p>' : '') +
    '<button class="btn" data-act="profe-empezar">Empezar la clase</button>' +
    '<div class="card row between"><p class="grow"><b>Después:</b> ' + (tarjetas ? 'repaso de ' + preguntas : 'nada, que no tienes tarjetas de esto') + '</p>' +
      (tarjetas ? '' : '<button class="btn-txt" data-act="crear-tarjetas" data-asig="' + esc(c.asignatura) + '">Crear</button>') + '</div>' +
    '<div class="dos"><button class="btn-sec full" data-act="profe-elegir">Cambiar</button>' + semana + '</div>';
}

function semanaProfeHTML() {
  const hechas = clasesDeLaSemana(hoy());
  let minutos = 0;
  for (let f = lunesDe(hoy()); f <= hoy(); f = sumarDias(f, 1)) minutos += minutosDelDia(f);
  const porRepasar = mazos().map(function (a) { return { asig: a, cuantas: tarjetasParaHoy(a).length }; })
    .filter(function (x) { return x.cuantas; }).sort(function (a, b) { return b.cuantas - a.cuantas; });
  let frase = "¡Semana completa! Así da gusto.";
  if (hechas < CLASES_POR_SEMANA) frase = hechas ? "Vas bien. No lo dejes ahora." : "Esta semana aún no has venido a clase.";

  return pizarraHTML("Clases de esta semana", hechas + " de " + CLASES_POR_SEMANA, minutos + " min de estudio", frase) +
    '<div class="card"><h2>Te queda por repasar</h2>' + (porRepasar.length ? '<div class="list">' + porRepasar.map(function (x) {
      return '<div class="item"><span class="punto-asig" style="background:' + colorAsig(x.asig) + '"></span><span class="name grow">' + esc(x.asig) + '</span><span class="muted">' + x.cuantas + (x.cuantas === 1 ? ' tarjeta' : ' tarjetas') + '</span></div>';
    }).join("") + '</div>' : '<p class="muted">Nada. Lo llevas al día.</p>') + '</div>' +
    '<button class="btn-sec full" data-act="profe-semana">Volver a la clase</button>';
}

// Elegir otra asignatura para la clase
function hojaElegirClase() {
  const lista = misAsignaturasDeVerdad().concat(asignaturasParaHorario()).filter(function (a, i, todas) { return todas.indexOf(a) === i && !/^recreo$/i.test(a); });
  abrirHoja('<div class="row between"><h2>¿Qué damos hoy?</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<div class="elegir-clase">' + lista.map(function (a) {
      return '<button style="background:' + colorAsig(a) + '" data-act="profe-asig" data-asig="' + esc(a) + '">' + esc(asigEnFila(a)) + '</button>';
    }).join("") + '</div>');
}

// ---------- Primera parte: estudiar ----------
function empezarClase() {
  estado.clase = claseDeHoy();
  const c = estado.clase;
  empezarSesion(c.tema || "Estudiar " + c.asignatura, c.asignatura, c.min, c.planId);   // sesion.js
  estado.sesionActual.clase = true;
  guardar();
}

// Lo llama sesion.js al acabar una sesión de clase. Devuelve los botones de la pantalla final
function claseEstudiada() {
  const c = estado.clase;
  if (!c || c.fecha !== hoy()) return "";
  c.estudiado = true;
  if (!tarjetasDeClase(c).length) {
    terminarClase();
    return '<button class="btn" data-act="cerrar-capa">Terminar la clase</button>' +
      '<button class="btn-sec full" data-act="profe-crear" data-asig="' + esc(c.asignatura) + '">Crear tarjetas para mañana</button>';
  }
  return '<button class="btn" data-act="profe-repaso">Ahora, el repaso</button><button class="btn-txt" data-act="cerrar-capa">Lo hago luego</button>';
}

// ---------- Segunda parte: el repaso en la pizarra ----------
function empezarLeccion() {
  const cola = mezclar(tarjetasDeClase(estado.clase)).map(function (t) { return t.id; });
  if (!cola.length) { terminarClase(); guardar(); pintar(); return; }
  leccion = { cola: cola, total: cola.length, hechas: 0, sabidas: 0, inicio: Date.now(), vista: false };
  $("tabs").hidden = true;
  $("foco").hidden = false;
  pintarLeccion();
}

function pintarLeccion() {
  const t = estado.tarjetas.find(function (x) { return x.id === leccion.cola[0]; });
  $("foco").innerHTML = '<div class="in">' +
    '<div class="row between" style="width:100%"><button class="btn-txt" data-act="profe-salir">✕ Salir</button><span class="muted small num">' + (leccion.hechas + 1) + ' / ' + leccion.total + '</span></div>' +
    pizarraHTML("¿Te acuerdas?", t.pregunta, "", leccion.vista ? "¿Era lo que habías dicho?" : "Dilo en voz alta o escríbelo en papel. Luego miras.") +
    (leccion.vista
      ? '<div class="card respuesta-clase"><p class="muted small">En tu tarjeta pone</p><p>' + esc(t.respuesta) + '</p></div>' +
        '<div class="dos" style="width:100%"><button class="btn-sec full" data-act="profe-responder" data-r="no">No lo sabía</button><button class="btn" data-act="profe-responder" data-r="si">Lo sabía</button></div>'
      : '<button class="btn" data-act="profe-ver">Ver la respuesta</button>') + '</div>';
}

function responderLeccion(r) {
  const t = estado.tarjetas.find(function (x) { return x.id === leccion.cola[0]; });
  aplicarRespuesta(t, r, hoy());                          // tarjetas.js: cuándo vuelve a salir
  if (r === "no") t.proxima = sumarDias(hoy(), 1);        // en clase se pregunta una vez: vuelve mañana
  contarRepaso();                                         // +1 XP
  if (r === "si") leccion.sabidas++;
  leccion.hechas++;
  leccion.cola.shift();
  leccion.vista = false;
  guardar();
  if (leccion.cola.length) pintarLeccion();
  else terminarLeccion();
}

function terminarLeccion() {
  const l = leccion, minutos = Math.round((Date.now() - l.inicio) / 60000);
  leccion = null;
  if (minutos >= 1) estado.sesiones.push({ fecha: hoy(), hora: horaActual(), min: minutos, objetivo: "Repaso de clase", asignatura: estado.clase.asignatura, distracciones: 0 });
  terminarClase();
  guardar();
  cerrarFoco();
  confeti();
  const subida = comprobarSubida(), fallos = l.total - l.sabidas;
  let textoFallos = "Te lo sabías todo. Así se hace.";
  if (fallos === 1) textoFallos = "La que no sabías te la vuelvo a preguntar mañana.";
  if (fallos > 1) textoFallos = "Las " + fallos + " que no sabías te las vuelvo a preguntar mañana.";
  mostrarCapa('<div class="msg">' + apixProfeSVG() + '<p class="label">Apix Profe</p><h1>Clase terminada</h1>' +
    '<p>Te sabías <b>' + l.sabidas + ' de ' + l.total + '</b>.</p>' +
    '<p class="muted">' + textoFallos + '</p>' +
    (subida ? '<p class="subida">' + subida + '</p>' : '') +
    '<button class="btn" data-act="cerrar-capa">Hasta mañana, profe</button></div>');
}

// ---------- Botones ----------
const ACCIONES_PROFE = {
  "profe-empezar": function () { empezarClase(); },
  "profe-repaso": function () { cerrarCapa(); empezarLeccion(); },
  "profe-acabar": function () { terminarClase(); guardar(); pintar(); },
  "profe-ver": function () { leccion.vista = true; pintarLeccion(); },
  "profe-responder": function (b) { responderLeccion(b.dataset.r); },
  "profe-salir": function () { leccion = null; cerrarFoco(); },   // lo respondido ya está guardado
  "profe-crear": function (b) { cerrarCapa(); pintar(); hojaCrearTarjetas(b.dataset.asig); },
  "profe-semana": function () { verSemanaProfe = !verSemanaProfe; pintarEstudiar(); },
  "profe-elegir": function () { hojaElegirClase(); },
  "profe-asig": function (b) {
    estado.clase = { fecha: hoy(), asignatura: b.dataset.asig, tema: "", motivo: "", min: 25, planId: null, estudiado: false, hecha: false };
    guardar(); cerrarHoja(); pintarEstudiar();
  }
};
