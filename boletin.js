// =====================================================
// APIX STUDY · MI BOLETÍN
// Las notas oficiales: 1ª, 2ª y 3ª evaluación y la final.
// Van aparte de "Mis notas" (exámenes y trabajos) porque el profesor
// puede redondear o contar más cosas.
// Cada fila: { id, curso, asignatura, ev1, ev2, ev3, final }
//   curso: el año en que empieza (2026 = curso 2026/27)
//   null = aún no tienes esa nota
// =====================================================

let cursoVisto = null;   // qué curso se ve (null = el actual)

// ---------- 1. CÁLCULOS ----------
// Evaluaciones que se ven. Si un curso anterior tuvo 3, se siguen viendo las 3
function evaluacionesDe(curso) {
  const tuvoTres = (estado.boletin || []).some(function (f) { return f.curso === curso && f.ev3 !== null; });
  if (curso !== cursoActual() && tuvoTres) return [1, 2, 3];
  return numerosEvaluacion();   // curso.js
}

function cursoActual() { return fechasCurso(hoy()).curso; }

function filaBoletin(asignatura, curso) {
  return (estado.boletin || []).find(function (f) { return f.asignatura === asignatura && f.curso === curso; });
}

// Busca la fila de una asignatura y, si no existe, la crea
function crearFilaBoletin(asignatura, curso) {
  let fila = filaBoletin(asignatura, curso);
  if (!fila) {
    fila = { id: nuevoId(), curso: curso, asignatura: asignatura, ev1: null, ev2: null, ev3: null, final: null };
    estado.boletin = (estado.boletin || []).concat([fila]);
  }
  return fila;
}

// La recuperación aprobada de esa evaluación (si la hay)
function recuAprobada(asignatura, evaluacion, curso) {
  return (estado.recuperaciones || []).find(function (r) {
    return r.recuperada && r.asignatura === asignatura && r.evaluacion === evaluacion && cursoDeRecu(r) === curso;
  });
}

// Notas que cuentan para la final. Si recuperaste, vale la más alta de las dos
function notasQueCuentan(fila) {
  const notas = [];
  for (const ev of evaluacionesDe(fila.curso)) {
    const nota = fila["ev" + ev];
    if (nota === null) continue;
    const recu = recuAprobada(fila.asignatura, ev, fila.curso);
    notas.push(recu ? Math.max(nota, recu.notaFinal) : nota);
  }
  return notas;
}

// La nota final: la de verdad si ya la tienes; si no, la media de las evaluaciones (aproximada)
function finalBoletin(fila) {
  if (fila.final !== null) return { nota: fila.final, aproximada: false };
  const notas = notasQueCuentan(fila);
  if (!notas.length) return { nota: null, aproximada: true };
  let suma = 0;
  for (const n of notas) suma += n;
  return { nota: suma / notas.length, aproximada: true };
}

// ¿Qué nota necesitas en las evaluaciones que quedan?
function textoFinal(fila, objetivo) {
  const f = finalBoletin(fila);
  if (f.nota === null) return "";
  if (!f.aproximada) return "Nota final: " + formatoNota(f.nota) + (f.nota >= 5 ? ". ¡Aprobada! 🎉" : ".");
  const notas = notasQueCuentan(fila);
  const total = evaluacionesDe(fila.curso).length;
  const quedan = total - notas.length;
  if (!quedan) return "Final aproximada: " + formatoNota(f.nota) + ". Cuando te den la de verdad, ponla.";

  let suma = 0;
  for (const n of notas) suma += n;
  const necesitas = (objetivo * total - suma) / quedan;
  if (necesitas <= 0) return "✓ Ya tienes el " + objetivo + " final asegurado.";
  if (necesitas > 10) return "😬 Con las evaluaciones que quedan no llegas a un " + objetivo + " final.";
  const redondeada = Math.ceil(necesitas * 100 - 0.000001) / 100;   // hacia arriba, para no quedarse corto
  return "Para un " + objetivo + " final necesitas un " + formatoNota(redondeada) + (quedan > 1 ? " de media en las que quedan." : " en la que queda.");
}

// Asignaturas de este curso. Salen solas: las tuyas, las del boletín
// y las que ya usas en notas y recuperaciones (menos las que hayas quitado)
function asignaturasBoletin(curso) {
  const lista = [];
  const quitadas = curso === cursoActual() ? (estado.boletinQuitadas || []) : [];
  function anadir(nombre) { if (nombre && !lista.includes(nombre) && !quitadas.includes(nombre)) lista.push(nombre); }
  for (const f of estado.boletin || []) if (f.curso === curso) anadir(f.asignatura);
  if (curso === cursoActual()) {
    for (const a of estado.misAsignaturas || []) if (!esPalabraTodas(a)) anadir(a);
    for (const n of estado.notas || []) anadir(n.asignatura);
    for (const r of estado.recuperaciones || []) if (cursoDeRecu(r) === curso) anadir(r.asignatura);
  }
  return lista.sort(function (a, b) { return a.localeCompare(b, "es"); });
}

// Cursos que tienen notas (el actual siempre)
function cursosConBoletin() {
  const cursos = [cursoActual()];
  for (const f of estado.boletin || []) if (!cursos.includes(f.curso)) cursos.push(f.curso);
  return cursos.sort().reverse();
}

function nombreCurso(curso) { return curso + "/" + String(curso + 1).slice(-2); }

// Lee una nota de una caja. Vacía = null. Mal escrita = "mal"
function leerNotaBoletin(id) {
  const n = leerNumero(id);
  if (n !== null && (isNaN(n) || n < 0 || n > 10)) return "mal";
  return n;
}

// Resumen de una evaluación: su media y cuántas te quedan suspensas (las recuperadas no cuentan).
// Devuelve null si aún no tiene notas
function resumenEvaluacion(curso, ev) {
  let suma = 0, cuantas = 0, suspensas = 0;
  for (const a of asignaturasBoletin(curso)) {
    const fila = filaBoletin(a, curso);
    const nota = fila ? fila[ev === "final" ? "final" : "ev" + ev] : null;
    if (nota === null) continue;
    suma += nota;
    cuantas++;
    if (nota < 5 && !recuAprobada(a, ev, curso)) suspensas++;
  }
  return cuantas ? { media: suma / cuantas, suspensas: suspensas } : null;
}

// ---------- 2. LA TABLA (Progreso → Mis notas) ----------
// Una línea por cada evaluación con notas: "1ª evaluación: media 4,67 · 3 suspensas"
function lineasResumen(curso) {
  let html = "";
  for (const ev of evaluacionesDe(curso).concat(["final"])) {
    const r = resumenEvaluacion(curso, ev);
    if (!r) continue;
    let texto = "todo aprobado 🎉";
    if (r.suspensas) texto = r.suspensas + (r.suspensas === 1 ? " suspensa" : " suspensas");
    html += '<p class="small"><b>' + (ev === "final" ? "Final" : ev + "ª evaluación") + ':</b> media <b style="color:' + colorNota(r.media) + '">' + formatoNota(r.media) + '</b>' +
      ' · <span style="color:' + (r.suspensas ? "var(--danger)" : "var(--good)") + '">' + texto + '</span></p>';
  }
  return html;
}

function celdaNota(nota, asterisco) {
  if (nota === null) return '<span class="muted">–</span>';
  const unDecimal = Math.floor(nota * 10 + 0.000001) / 10;   // hacia abajo: un 4,96 no debe parecer un 5
  return '<b class="num" style="color:' + colorNota(nota) + '">' + formatoNota(unDecimal) + (asterisco ? "*" : "") + '</b>';
}

function tarjetaBoletin() {
  const curso = cursoVisto || cursoActual();
  const asigs = asignaturasBoletin(curso);
  const cursos = cursosConBoletin();
  let html = '<div class="card stack tight"><div class="row between"><h2>Mi boletín</h2>' +
    (curso === cursoActual() ? '<button class="btn-txt" data-act="elegir-boletin">Asignaturas</button>' : '') + '</div>';

  if (cursos.length > 1) {
    html += '<div class="chips">' + cursos.map(function (c) {
      return '<button class="chip ' + (c === curso ? "on" : "") + '" data-act="curso-boletin" data-c="' + c + '">' + nombreCurso(c) + '</button>';
    }).join("") + '</div>';
  }
  if (!asigs.length) {
    return html + '<p class="vacio">Elige tus asignaturas y pon la nota de cada evaluación. Apix te dice cómo va la final.</p>' +
      '<button class="btn" data-act="elegir-boletin">Elegir mis asignaturas</button></div>';
  }

  html += lineasResumen(curso);
  const evs = evaluacionesDe(curso);
  const clase = evs.length === 2 ? "fila-boletin dos-ev" : "fila-boletin";
  let hayAproximada = false;
  const filas = asigs.map(function (a) {
    const fila = filaBoletin(a, curso) || { asignatura: a, curso: curso, ev1: null, ev2: null, ev3: null, final: null };
    const f = finalBoletin(fila);
    if (f.nota !== null && f.aproximada) hayAproximada = true;
    let recus = "";
    for (const ev of evaluacionesDe(curso)) {
      const r = recuAprobada(a, ev, curso);
      if (r) recus += '<span class="muted small">' + ev + 'ª recuperada: ' + formatoNota(r.notaFinal) + '</span>';
    }
    return '<button class="' + clase + '" data-act="editar-boletin" data-asig="' + esc(a) + '">' +
      '<span class="asig-boletin"><span>' + esc(a) + '</span>' + recus + '</span>' +
      evs.map(function (ev) { return '<span>' + celdaNota(fila["ev" + ev]) + '</span>'; }).join("") +
      '<span class="final-boletin">' + celdaNota(f.nota, f.aproximada) + '</span></button>';
  }).join("");

  html += '<div><div class="' + clase + ' titulos muted small"><span class="asig-boletin">Asignatura</span>' + evs.map(function (ev) { return '<span>' + ev + 'ª</span>'; }).join("") + '<span>Final</span></div>' + filas + '</div>';
  if (hayAproximada) html += '<p class="muted small">* Aproximada: la media de tus evaluaciones. Pon la final cuando te la den.</p>';

  // Meter el boletín entero de una vez
  html += '<p class="label">Poner todas las notas de</p><div class="chips">' + evaluacionesDe(curso).concat(["final"]).map(function (ev) {
    return '<button class="chip" data-act="rellenar-boletin" data-ev="' + ev + '">' + (ev === "final" ? "Final" : ev + "ª eval.") + '</button>';
  }).join("") + '</div>';
  return html + '</div>';
}

// ---------- ELEGIR ASIGNATURAS ----------
// "Todas" no es una asignatura, aunque alguien la escriba en "Otra…"
function esPalabraTodas(nombre) {
  return ["todas", "todos", "todo", "todas las asignaturas"].includes(nombre.trim().toLowerCase());
}

// Pone o quita una asignatura del boletín. Al quitarla, sus notas no se borran.
// Devuelve true si ahora está puesta
function cambiarAsigBoletin(nombre) {
  const curso = cursoActual();
  const quitadas = estado.boletinQuitadas || [];
  if (asignaturasBoletin(curso).includes(nombre)) {
    estado.boletinQuitadas = quitadas.concat([nombre]);
    return false;
  }
  estado.boletinQuitadas = quitadas.filter(function (a) { return a !== nombre; });
  crearFilaBoletin(nombre, curso);
  return true;
}

// Todas las asignaturas a la vista: un toque la pone y otro la quita
function hojaElegirBoletin() {
  const puestas = asignaturasBoletin(cursoActual());
  const grupos = gruposAsignaturas();   // datos.js
  const vistas = [];
  function chips(lista) {
    return '<div class="chips">' + lista.map(function (a) {
      vistas.push(a);
      const puesta = puestas.includes(a);
      return '<button class="chip chip-asig' + (puesta ? " on" : "") + '" data-act="poner-asig-boletin" data-asig="' + esc(a) + '" aria-pressed="' + puesta + '">' + esc(a) + '</button>';
    }).join("") + '</div>';
  }
  let html = "";
  for (const g in grupos) {
    const lista = grupos[g].filter(function (a) { return !vistas.includes(a) && !esPalabraTodas(a); });
    if (lista.length) html += '<p class="label">' + g + '</p>' + chips(lista);
  }
  // Las que están en el boletín pero no en las listas
  const resto = puestas.filter(function (a) { return !vistas.includes(a); });
  if (resto.length) html = '<p class="label">En tu boletín</p>' + chips(resto) + html;

  abrirHoja('<div class="row between"><h2>Tus asignaturas</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<p class="muted small">Toca para ponerlas o quitarlas del boletín. Si quitas una, sus notas no se borran.</p>' + html +
    '<div class="row"><input id="boNueva" class="grow" maxlength="40" placeholder="¿Falta alguna? Escríbela" aria-label="Asignatura nueva"><button class="btn-sec" data-act="anadir-asig-boletin">Añadir</button></div>' +
    '<p class="err" id="boErr"></p>' +
    '<button class="btn" data-act="cerrar-hoja">Listo</button>');
}

function anadirAsigBoletin() {
  const nombre = $("boNueva").value.trim();
  if (!nombre) { $("boErr").textContent = "Escribe el nombre de la asignatura."; return; }
  if (esPalabraTodas(nombre)) { $("boErr").textContent = "Escribe una asignatura concreta."; return; }
  anadirMiAsignatura(nombre);   // datos.js: también sale en el resto de la app
  // Si ya la tenías escrita de otra forma ("inglés" / "Inglés"), usamos la que ya estaba
  const guardada = estado.misAsignaturas.find(function (a) { return a.toLowerCase() === nombre.toLowerCase(); });
  if (!asignaturasBoletin(cursoActual()).includes(guardada)) cambiarAsigBoletin(guardada);
  guardar(); pintar(); hojaElegirBoletin();
}

document.addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" && ev.target.id === "boNueva") anadirAsigBoletin();
});

// ---------- 3. UNA ASIGNATURA ----------
function hojaBoletin(asignatura) {
  const curso = cursoVisto || cursoActual();
  const fila = filaBoletin(asignatura, curso);
  function caja(clave, texto) {
    const nota = fila ? fila[clave] : null;
    return '<label class="f">' + texto + '<input id="bo-' + clave + '" inputmode="decimal" maxlength="5" placeholder="Aún no" value="' + (nota === null ? '' : formatoNota(nota)) + '"></label>';
  }
  // Evaluaciones suspensas sin recuperación apuntada
  let recus = "";
  if (fila && curso === cursoActual()) {
    for (const ev of evaluacionesDe(curso)) {
      const nota = fila["ev" + ev];
      if (nota !== null && nota < 5 && !hayRecu(asignatura, ev)) recus += botonRecuBoletin(asignatura, ev, nota);
    }
  }
  abrirHoja('<div class="row between"><h2>' + esc(asignatura) + '</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<p class="muted small">Las notas de tu boletín. Deja vacías las que aún no tengas.</p>' +
    '<div class="dos">' + caja("ev1", "1ª evaluación") + caja("ev2", "2ª evaluación") + '</div>' +
    '<div class="dos">' + (evaluacionesDe(curso).length === 3 ? caja("ev3", "3ª evaluación") : '') + caja("final", "Final") + '</div>' +
    (fila && textoFinal(fila, estado.objetivoNota || 5) ? '<p class="small necesitas">' + textoFinal(fila, estado.objetivoNota || 5) + '</p>' : '') +
    recus +
    '<p class="err" id="boErr"></p>' +
    '<button class="btn" data-act="guardar-boletin" data-asig="' + esc(asignatura) + '">Guardar</button>' +
    (fila ? '<button class="btn-sec btn-danger full" data-act="borrar-boletin" data-asig="' + esc(asignatura) + '">Quitar estas notas</button>' : ''));
}

function guardarBoletin(asignatura) {
  const curso = cursoVisto || cursoActual();
  const notas = {};
  for (const clave of ["ev1", "ev2", "ev3", "final"]) {
    if (!$("bo-" + clave)) continue;   // con 2 evaluaciones no hay caja de la 3ª: se queda como estaba
    notas[clave] = leerNotaBoletin("bo-" + clave);
    if (notas[clave] === "mal") { $("boErr").textContent = "Las notas van de 0 a 10."; return; }
  }
  const antes = Object.assign({}, filaBoletin(asignatura, curso));
  const fila = Object.assign(crearFilaBoletin(asignatura, curso), notas);
  guardar(); cerrarHoja(); pintar();
  toast("✓ Boletín guardado");

  // Suspensos nuevos
  const suspensos = [];
  for (const ev of evaluacionesDe(curso)) {
    if (fila["ev" + ev] !== antes["ev" + ev]) suspensos.push({ asignatura: asignatura, evaluacion: ev, nota: fila["ev" + ev] });
  }
  ofrecerRecus(suspensos, curso);
}

// ---------- 4. TODAS LAS NOTAS DE UNA EVALUACIÓN ----------
function hojaRellenar(ev) {
  const curso = cursoVisto || cursoActual();
  const clave = ev === "final" ? "final" : "ev" + ev;
  const filas = asignaturasBoletin(curso).map(function (a, i) {
    const fila = filaBoletin(a, curso);
    const nota = fila ? fila[clave] : null;
    // Ayuda: la media de tus exámenes y trabajos de esa evaluación
    let ayuda = "";
    const tuyas = notasDe(a).filter(function (n) { return n.evaluacion === Number(ev); });
    if (tuyas.length && curso === cursoActual()) ayuda = '<span class="muted small">Tu media: ' + formatoNota(mediaDe(tuyas)) + '</span>';
    return '<div class="item"><label class="grow" for="rb-' + i + '"><span class="name">' + esc(a) + '</span>' + ayuda + '</label>' +
      '<input id="rb-' + i + '" class="caja-nota" data-asig="' + esc(a) + '" inputmode="decimal" maxlength="5" placeholder="–" value="' + (nota === null ? '' : formatoNota(nota)) + '"></div>';
  }).join("");
  abrirHoja('<div class="row between"><h2>' + (ev === "final" ? "Notas finales" : ev + "ª evaluación") + '</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<p class="muted small">Copia aquí las notas de tu boletín. ¿Falta una asignatura? Añádela antes en «Asignaturas».</p>' +
    '<div class="card list">' + filas + '</div>' +
    '<p class="err" id="rbErr"></p>' +
    '<button class="btn" data-act="guardar-rellenar" data-ev="' + ev + '">Guardar notas</button>');
}

function guardarRellenar(ev) {
  const curso = cursoVisto || cursoActual();
  const clave = ev === "final" ? "final" : "ev" + ev;
  const cajas = Array.from(document.querySelectorAll("#hoja .caja-nota"));
  // Primero comprobamos todas: si una está mal, no guardamos ninguna
  for (const caja of cajas) {
    if (leerNotaBoletin(caja.id) === "mal") {
      $("rbErr").textContent = "Revisa la nota de " + caja.dataset.asig + ": tiene que ser entre 0 y 10.";
      caja.focus();
      return;
    }
  }
  const cambios = [];
  for (const caja of cajas) {
    const nota = leerNotaBoletin(caja.id);
    const antes = filaBoletin(caja.dataset.asig, curso);
    if (nota === (antes ? antes[clave] : null)) continue;   // no ha cambiado
    crearFilaBoletin(caja.dataset.asig, curso)[clave] = nota;
    cambios.push({ asignatura: caja.dataset.asig, evaluacion: Number(ev), nota: nota });
  }
  guardar(); cerrarHoja(); pintar();
  toast("✓ Boletín guardado");
  if (ev !== "final") ofrecerRecus(cambios, curso);
}

// ---------- 5. SUSPENSOS → RECUPERACIONES ----------
function botonRecuBoletin(asignatura, ev, nota) {
  return '<button class="btn-sec full" data-act="nueva-recu" data-asig="' + esc(asignatura) + '" data-ev="' + ev + '" data-nota="' + nota + '">🔁 Recuperar ' + esc(asignatura) + ' (' + ev + 'ª)</button>';
}

function ofrecerRecus(cambios, curso) {
  if (curso !== cursoActual()) return;
  const suspensos = cambios.filter(function (c) { return c.nota !== null && c.nota < 5 && !hayRecu(c.asignatura, c.evaluacion); });
  if (!suspensos.length) return;
  mostrarCapa('<div class="msg">' + apixSVG("cuida", "lg") + '<h1>Lo recuperamos</h1>' +
    '<p>' + (suspensos.length === 1 ? "Tienes una suspensa." : "Tienes " + suspensos.length + " suspensas.") + ' Apunta la recuperación y te ayudo a prepararla.</p>' +
    suspensos.map(function (s) { return botonRecuBoletin(s.asignatura, s.evaluacion, s.nota); }).join("") +
    '<button class="btn-txt" data-act="cerrar-capa">Ahora no</button></div>');
}

// ---------- Botones ----------
const ACCIONES_BOLETIN = {
  "elegir-boletin": function () { hojaElegirBoletin(); },
  "poner-asig-boletin": function (b) {
    const puesta = cambiarAsigBoletin(b.dataset.asig);
    guardar(); pintar();
    b.classList.toggle("on", puesta);
    b.setAttribute("aria-pressed", puesta);
  },
  "anadir-asig-boletin": function () { anadirAsigBoletin(); },
  "editar-boletin": function (b) { hojaBoletin(b.dataset.asig); },
  "guardar-boletin": function (b) { guardarBoletin(b.dataset.asig); },
  "borrar-boletin": function (b) {
    if (!confirm("¿Quitar las notas de boletín de " + b.dataset.asig + "?")) return;
    const curso = cursoVisto || cursoActual();
    estado.boletin = estado.boletin.filter(function (f) { return !(f.asignatura === b.dataset.asig && f.curso === curso); });
    guardar(); cerrarHoja(); pintar();
  },
  "rellenar-boletin": function (b) { hojaRellenar(b.dataset.ev); },
  "guardar-rellenar": function (b) { guardarRellenar(b.dataset.ev); },
  "curso-boletin": function (b) { cursoVisto = Number(b.dataset.c); pintarProgreso(); }
};
