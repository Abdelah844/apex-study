// =====================================================
// APIX STUDY · MODO PAU (solo 2º de Bachillerato)
// 1. Eliges tu comunidad y tus asignaturas de la PAU.
// 2. Escribes los temas de cada una y los vas marcando.
// 3. Apix calcula cuántos temas tocan cada semana para llegar con tiempo de repasar.
// 4. Calculadora: qué nota necesitas en la PAU.
// estado.pau = { comunidad, asignaturas: [{ id, nombre, subir, temas: [{ texto, hecho, dia }] }], media, objetivo }
// =====================================================

const SEMANAS_REPASO = 2;   // las dos últimas semanas son para repasar, sin temas nuevos

// Primer día de la PAU de 2027 en las comunidades que ya lo han publicado oficialmente
// (consultado el 22-12-2026). Las demás usan el 1 de junio como fecha aproximada.
const PAU_OFICIAL = { curso: 2026, fechas: { "Andalucía": "2027-06-01", "Aragón": "2027-06-01", "Comunidad de Madrid": "2027-05-31", "País Vasco": "2027-06-01" } };

const COMUNIDADES = ["Andalucía", "Aragón", "Asturias", "Baleares", "Canarias", "Cantabria", "Castilla y León", "Castilla-La Mancha", "Cataluña",
  "Comunidad de Madrid", "Comunitat Valenciana", "Extremadura", "Galicia", "La Rioja", "Murcia", "Navarra", "País Vasco", "Ceuta", "Melilla"];

// Comunidades con lengua propia: tienen un examen más
const LENGUA_PROPIA = { "Baleares": "Catalán", "Cataluña": "Catalán", "Comunitat Valenciana": "Valenciano", "Galicia": "Gallego", "País Vasco": "Euskera", "Navarra": "Euskera" };

const IDIOMAS_PAU = ["Inglés", "Francés", "Alemán", "Italiano", "Portugués"];
const MODALIDAD_PAU = ["Matemáticas II", "Matemáticas Aplicadas a las CCSS II", "Latín II", "Ciencias Generales", "Dibujo Artístico II", "Análisis Musical II", "Artes Escénicas II"];
const SUBIR_PAU = ["Biología", "Química", "Física", "Dibujo Técnico II", "Geología y Ciencias Ambientales", "Tecnología e Ingeniería II", "Geografía",
  "Empresa y Diseño de Modelos de Negocio", "Historia del Arte", "Griego II", "Historia de España", "Historia de la Filosofía", "Fundamentos Artísticos", "Diseño"].concat(MODALIDAD_PAU);

// ---------- 1. CÁLCULOS ----------
function pauActiva() { return estado.nivel === "bachillerato" && !!estado.pau; }

function fechaPau() { return fechasCurso(hoy()).pau; }

function fechaPauOficial(comunidad) {
  return fechasCurso(hoy()).curso === PAU_OFICIAL.curso ? (PAU_OFICIAL.fechas[comunidad] || "") : "";
}

function temasPau(hechos) {
  let total = 0;
  for (const a of estado.pau.asignaturas) total += a.temas.filter(function (t) { return t.hecho === hechos; }).length;
  return total;
}

// Cuántos temas tocan por semana. Devuelve { porSemana, quedan, acaba, repaso } o null si no hay temas pendientes
//   quedan: los que faltan esta semana · repaso: semanas libres antes de la PAU
function planPau(fechaHoy) {
  const pendientes = temasPau(false);
  if (!pendientes) return null;
  const lunes = lunesDe(fechaHoy);
  let hechosSemana = 0;
  for (const a of estado.pau.asignaturas) hechosSemana += a.temas.filter(function (t) { return t.hecho && t.dia >= lunes; }).length;

  const semanasTotal = Math.max(1, Math.floor(diasEntre(lunes, fechaPau()) / 7));
  const semanas = Math.max(1, semanasTotal - SEMANAS_REPASO);
  const porSemana = Math.ceil((pendientes + hechosSemana) / semanas);
  const necesarias = Math.ceil((pendientes + hechosSemana) / porSemana);
  return {
    porSemana: porSemana,
    quedan: Math.min(pendientes, Math.max(0, porSemana - hechosSemana)),
    acaba: sumarDias(lunes, necesarias * 7 - 1),
    repaso: Math.max(0, semanasTotal - necesarias)
  };
}

// Los siguientes temas: siempre de la asignatura que llevas más atrasada
function siguientesPau(cuantos) {
  const cuenta = estado.pau.asignaturas.map(function (a) {
    return { asig: a, hechos: a.temas.filter(function (t) { return t.hecho; }).length, faltan: a.temas.filter(function (t) { return !t.hecho; }) };
  });
  const lista = [];
  while (lista.length < cuantos) {
    const libres = cuenta.filter(function (c) { return c.faltan.length; });
    if (!libres.length) break;
    libres.sort(function (x, y) { return x.hechos / x.asig.temas.length - y.hechos / y.asig.temas.length; });
    const c = libres[0];
    lista.push({ asig: c.asig, tema: c.faltan.shift() });
    c.hechos++;   // para que el siguiente sea de otra
  }
  return lista;
}

// Nota de acceso = 60 % Bachillerato + 40 % PAU. En la PAU hace falta al menos un 4
function notaPauNecesaria(media, objetivo) {
  const x = (objetivo - media * 0.6) / 0.4;
  return Math.max(4, Math.ceil(x * 100 - 0.000001) / 100);
}
function notaAcceso(media, pau) { return media * 0.6 + pau * 0.4; }

function textoNotaPau(media, objetivo) {
  const n = notaPauNecesaria(media, objetivo);
  if (n > 10) return { grande: "No llegas", texto: "Con un 10 en la PAU tendrías un " + formatoNota(notaAcceso(media, 10)) + "." };
  if (n === 4) return { grande: "4", texto: "Es el mínimo, y con eso ya tendrías un " + formatoNota(notaAcceso(media, 4)) + "." };
  return { grande: formatoNota(n), texto: "Así sacas un " + formatoNota(objetivo) + " de nota de acceso." };
}

// Al terminar una sesión (sesion.js): marca el tema estudiado
function temaPauDeLaSesion(s) {
  if (!s.pauId || !estado.pau) return "";
  const a = estado.pau.asignaturas.find(function (x) { return x.id === s.pauId; });
  const t = a ? a.temas.find(function (x) { return x.texto === s.pauTema && !x.hecho; }) : null;
  if (!t) return "";
  t.hecho = true;
  t.dia = hoy();
  const plan = planPau(hoy());
  return "✓ PAU: tema marcado. " + (!plan ? "¡Ya los tienes todos!" : plan.quedan ? "Esta semana te " + (plan.quedan === 1 ? "queda 1." : "quedan " + plan.quedan + ".") : "¡Semana cumplida!");
}

// ---------- 2. LA PESTAÑA (Estudiar → PAU) ----------
function vistaPauHTML() {
  const p = estado.pau;
  const dias = diasEntre(hoy(), fechaPau());
  const plan = planPau(hoy());
  const siguiente = siguientesPau(1)[0];
  const hayTemas = temasPau(true) + temasPau(false) > 0;

  let mensaje = "Escribe los temas de cada asignatura y te digo cuántos tocan cada semana.";
  if (hayTemas && !plan) mensaje = "¡Todos los temas hechos! Ahora toca repasar y hacer exámenes de otros años.";
  if (plan && plan.quedan) mensaje = "Esta semana " + (plan.quedan === 1 ? "te queda 1 tema" : "te quedan " + plan.quedan + " temas") + ". Voy poniendo primero lo que llevas más atrasado.";
  if (plan && !plan.quedan) mensaje = "¡Semana cumplida! Si te apetece adelantar, mejor.";
  if (dias < 0) mensaje = "La PAU ya ha pasado. ¡Espero que haya ido genial!";

  let html = tarjetaApix(plan && !plan.quedan ? "campeon" : "estudia", (dias === 1 ? "Falta 1 día" : "Faltan " + Math.max(0, dias) + " días") + " para la PAU", mensaje, "");
  if (siguiente && dias >= 0) {
    html += '<button class="btn" data-act="estudiar-pau">▶ ' + esc(siguiente.asig.nombre) + ': ' + esc(siguiente.tema.texto) + '</button>';
  }
  if (plan && dias >= 0) {
    html += '<div class="card stack tight"><h2>Tu ritmo</h2><p><b>' + plan.porSemana + (plan.porSemana === 1 ? ' tema' : ' temas') + ' a la semana.</b> Acabas el ' + fechaLarga(plan.acaba).toLowerCase() +
      (plan.repaso ? ' y te ' + (plan.repaso === 1 ? 'queda 1 semana' : 'quedan ' + plan.repaso + ' semanas') + ' para repasar.' : '.') + '</p>' +
      (plan.porSemana > 10 ? '<p class="muted small">Es mucho. Junta temas cortos o empieza por los que más caen.</p>' : '') + '</div>';
  }
  html += '<div class="card"><h2>Mis asignaturas</h2>' + p.asignaturas.map(function (a) {
    const hechos = a.temas.filter(function (t) { return t.hecho; }).length;
    return '<button class="fila-asig" data-act="ver-pau" data-id="' + a.id + '"><span class="grow"><span class="name"><span class="punto-asig" style="background:' + colorAsig(a.nombre) + '"></span> ' + esc(a.nombre) + '</span>' +
      (a.temas.length ? '<span class="bar"><i style="width:' + Math.round(hechos / a.temas.length * 100) + '%;background:' + colorAsig(a.nombre) + '"></i></span>' : '') +
      '<span class="muted small">' + (a.subir ? "Para subir nota · " : "") + (a.temas.length ? hechos + " de " + plural(a.temas.length, "tema", "temas") : "Toca para escribir los temas") + '</span></span><span class="flecha-lado" aria-hidden="true">›</span></button>';
  }).join("") + '</div>';

  const r = textoNotaPau(p.media, p.objetivo);
  html += '<div class="card stack tight"><h2>¿Qué nota necesito?</h2>' +
    '<label class="f">Media de Bachillerato: <b id="pauMediaTxt">' + formatoNota(p.media) + '</b><input type="range" id="pauMedia" min="5" max="10" step="0.1" value="' + p.media + '"></label>' +
    '<label class="f">Nota de acceso que quiero: <b id="pauObjTxt">' + formatoNota(p.objetivo) + '</b><input type="range" id="pauObj" min="5" max="10" step="0.1" value="' + p.objetivo + '"></label>' +
    '<div class="necesitas" aria-live="polite"><p class="muted small">Necesitas en la PAU</p><p class="big-num num" id="pauNota">' + r.grande + '</p><p class="small" id="pauTexto">' + r.texto + '</p></div>' +
    '<p class="muted small">Bachillerato cuenta el 60 % y la fase obligatoria de la PAU el 40 %. Las asignaturas para subir nota suman aparte, y cuánto suman depende de la carrera.</p></div>';

  const oficial = fechaPauOficial(p.comunidad) === fechaPau();
  return html + '<button class="btn-txt" data-act="config-pau">' + esc(p.comunidad || "Mi PAU") + ' · ' + fechaCorta(fechaPau()) + (oficial ? ' (oficial)' : ' (aproximada)') + ' · Cambiar</button>';
}

// En Inicio, para los de Bachillerato que aún no lo han activado
function tarjetaOfrecerPau() {
  if (estado.nivel !== "bachillerato" || estado.pau || estado.pauNo === fechasCurso(hoy()).curso || fechaPau() < hoy()) return "";
  return '<div class="card stack tight consejo"><p>🎓 <b>¿Estás en 2º y haces la PAU?</b> Te reparto los temas por semanas y te digo qué nota necesitas.</p>' +
    '<div class="acciones"><button class="btn auto" data-act="config-pau">Activar modo PAU</button><button class="btn-txt" data-act="no-pau">Estoy en 1º</button></div></div>';
}

// ---------- 3. CONFIGURAR ----------
function listaPau(id, opciones, valor, vacio) {
  const todas = valor && !opciones.includes(valor) ? opciones.concat([valor]) : opciones;
  return '<select id="' + id + '">' + (vacio ? '<option value="">' + vacio + '</option>' : '') + todas.map(function (o) {
    return '<option' + (o === valor ? ' selected' : '') + '>' + esc(o) + '</option>';
  }).join("") + '</select>';
}

function hojaPau() {
  const p = estado.pau;
  const nombres = p ? p.asignaturas.filter(function (a) { return !a.subir; }).map(function (a) { return a.nombre; }) : [];
  const subir = p ? p.asignaturas.filter(function (a) { return a.subir; }).map(function (a) { return a.nombre; }) : [];
  const que = function (lista) { return nombres.find(function (n) { return lista.includes(n); }) || ""; };
  abrirHoja('<div class="row between"><h2>Mi PAU</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<label class="f">Comunidad' + listaPau("paCom", COMUNIDADES, p ? p.comunidad : "", "Elige") + '</label>' +
    '<p class="label">Obligatorias (además de Lengua)</p>' +
    '<label class="f">Idioma' + listaPau("paIdioma", IDIOMAS_PAU, que(IDIOMAS_PAU) || "Inglés") + '</label>' +
    '<label class="f">Historia o Filosofía' + listaPau("paHist", ["Historia de España", "Historia de la Filosofía"], que(["Historia de España", "Historia de la Filosofía"]) || "Historia de España") + '</label>' +
    '<label class="f">La obligatoria de tu modalidad' + listaPau("paMod", MODALIDAD_PAU, que(MODALIDAD_PAU), "Elige") + '</label>' +
    '<p class="label">Para subir nota (opcional)</p>' +
    '<div class="dos"><label class="f">Primera' + listaPau("paSub1", SUBIR_PAU, subir[0] || "", "Ninguna") + '</label>' +
    '<label class="f">Segunda' + listaPau("paSub2", SUBIR_PAU, subir[1] || "", "Ninguna") + '</label></div>' +
    '<p class="err" id="paErr"></p>' +
    '<button class="btn" data-act="guardar-pau">' + (p ? "Guardar" : "Empezar") + '</button>' +
    (p ? '<button class="btn-sec btn-danger full" data-act="quitar-pau">Quitar el modo PAU</button>' : ''));
}

function guardarPau() {
  const comunidad = $("paCom").value;
  if (!comunidad) { $("paErr").textContent = "Elige tu comunidad: cada una tiene sus fechas."; return; }
  if (!$("paMod").value) { $("paErr").textContent = "Elige la obligatoria de tu modalidad."; return; }
  const obligatorias = ["Lengua Castellana y Literatura II", $("paIdioma").value, $("paHist").value, $("paMod").value];
  if (LENGUA_PROPIA[comunidad]) obligatorias.splice(1, 0, LENGUA_PROPIA[comunidad]);
  const subir = [$("paSub1").value, $("paSub2").value].filter(Boolean);
  const todas = obligatorias.concat(subir);
  if (new Set(todas).size !== todas.length) { $("paErr").textContent = "Hay una asignatura repetida."; return; }

  const antes = estado.pau;
  const viejas = antes ? antes.asignaturas : [];
  estado.pau = {
    comunidad: comunidad,
    media: antes ? antes.media : 7,
    objetivo: antes ? antes.objetivo : 7,
    asignaturas: todas.map(function (nombre) {
      const vieja = viejas.find(function (a) { return a.nombre === nombre; });   // si ya estaba, conserva sus temas
      return { id: vieja ? vieja.id : nuevoId(), nombre: nombre, subir: subir.includes(nombre), temas: vieja ? vieja.temas : [] };
    })
  };
  // Pone la fecha de su comunidad (si la has cambiado tú en Ajustes, solo al cambiar de comunidad)
  if (!antes || antes.comunidad !== comunidad) {
    const curso = fechasCurso(hoy()).curso;
    const propias = estado.fechasCurso && estado.fechasCurso.curso === curso ? estado.fechasCurso : { curso: curso };
    estado.fechasCurso = Object.assign({}, propias, { pau: fechaPauOficial(comunidad) || (curso + 1) + "-06-01" });
  }
  guardar(); cerrarHoja();
  vistaEstudiar = "pau";
  irA("estudiar");
  toast(antes ? "✓ Guardado" : "🎓 Modo PAU activado");
}

// ---------- 4. UNA ASIGNATURA ----------
function buscarPau(id) { return estado.pau.asignaturas.find(function (a) { return a.id === id; }); }

function hojaPauAsig(id, editando) {
  const a = buscarPau(id);
  const cabeza = '<div class="row between"><div><p class="label">PAU</p><h2>' + esc(a.nombre) + '</h2></div><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>';
  if (editando || !a.temas.length) {
    abrirHoja(cabeza + '<p class="muted small">Escribe un tema por línea, como te los haya dado tu profesor.</p>' +
      '<label class="f">Temas<textarea id="ptTemas" rows="9" maxlength="4000" placeholder="Tema 1&#10;Tema 2&#10;Tema 3">' + esc(a.temas.map(function (t) { return t.texto; }).join("\n")) + '</textarea></label>' +
      '<p class="err" id="ptErr"></p>' +
      '<button class="btn" data-act="guardar-temas-pau" data-id="' + id + '">Guardar temas</button>');
    return;
  }
  const hechos = a.temas.filter(function (t) { return t.hecho; }).length;
  abrirHoja(cabeza + '<div class="card stack tight"><p class="muted small">' + hechos + ' de ' + plural(a.temas.length, 'tema', 'temas') + '</p>' +
    '<div class="bar"><i style="width:' + Math.round(hechos / a.temas.length * 100) + '%"></i></div>' +
    '<div class="list">' + a.temas.map(function (t, i) {
      return '<div class="item"><button class="check' + (t.hecho ? ' on' : '') + '" data-act="tema-pau" data-id="' + id + '" data-i="' + i + '" aria-pressed="' + t.hecho + '" aria-label="Hecho: ' + esc(t.texto) + '">✓</button>' +
        '<span class="grow' + (t.hecho ? ' muted' : '') + '">' + esc(t.texto) + '</span>' +
        (t.hecho ? '' : '<button class="btn-sec" data-act="estudiar-tema-pau" data-id="' + id + '" data-i="' + i + '" aria-label="Estudiar ' + esc(t.texto) + '">▶</button>') + '</div>';
    }).join("") + '</div></div>' +
    '<button class="btn-sec full" data-act="editar-temas-pau" data-id="' + id + '">Editar temas</button>');
}

function estudiarTemaPau(asig, tema) {
  cerrarHoja(); cerrarCapa();
  empezarSesion("PAU: " + tema.texto, asig.nombre, 45, null);
  estado.sesionActual.pauId = asig.id;
  estado.sesionActual.pauTema = tema.texto;
  guardar();
}

// Calculadora: se actualiza al mover las barras
document.addEventListener("input", function (ev) {
  if (ev.target.id !== "pauMedia" && ev.target.id !== "pauObj") return;
  estado.pau.media = Number($("pauMedia").value);
  estado.pau.objetivo = Number($("pauObj").value);
  const r = textoNotaPau(estado.pau.media, estado.pau.objetivo);
  $("pauMediaTxt").textContent = formatoNota(estado.pau.media);
  $("pauObjTxt").textContent = formatoNota(estado.pau.objetivo);
  $("pauNota").textContent = r.grande;
  $("pauTexto").textContent = r.texto;
  guardar();
});

// ---------- Botones ----------
const ACCIONES_PAU = {
  "config-pau": function () { hojaPau(); },
  "no-pau": function () { estado.pauNo = fechasCurso(hoy()).curso; guardar(); pintar(); },
  "guardar-pau": function () { guardarPau(); },
  "quitar-pau": function () {
    if (!confirm("¿Quitar el modo PAU? Se borran los temas que has escrito.")) return;
    estado.pau = null;
    estado.pauNo = fechasCurso(hoy()).curso;
    vistaEstudiar = "sesion";
    guardar(); cerrarHoja(); pintar();
  },
  "ir-pau": function () { cerrarCapa(); vistaEstudiar = "pau"; irA("estudiar"); },
  "ver-pau": function (b) { hojaPauAsig(b.dataset.id, false); },
  "editar-temas-pau": function (b) { hojaPauAsig(b.dataset.id, true); },
  "guardar-temas-pau": function (b) {
    const a = buscarPau(b.dataset.id);
    const temas = leerTemas($("ptTemas").value, a.temas);   // recuperaciones.js: conserva los ✓
    if (!temas.length) { $("ptErr").textContent = "Escribe al menos un tema."; return; }
    for (const t of temas) {
      const antes = a.temas.find(function (x) { return x.texto === t.texto; });
      if (antes && antes.dia) t.dia = antes.dia;
    }
    a.temas = temas;
    guardar(); pintar(); hojaPauAsig(a.id, false);
  },
  "tema-pau": function (b) {
    const t = buscarPau(b.dataset.id).temas[Number(b.dataset.i)];
    t.hecho = !t.hecho;
    t.dia = t.hecho ? hoy() : "";
    guardar(); pintar();
    const bajado = document.querySelector("#hoja .sheet").scrollTop;
    hojaPauAsig(b.dataset.id, false);
    document.querySelector("#hoja .sheet").style.animation = "none";
    document.querySelector("#hoja .sheet").scrollTop = bajado;
  },
  "estudiar-tema-pau": function (b) { const a = buscarPau(b.dataset.id); estudiarTemaPau(a, a.temas[Number(b.dataset.i)]); },
  "estudiar-pau": function () { const s = siguientesPau(1)[0]; if (s) estudiarTemaPau(s.asig, s.tema); }
};
