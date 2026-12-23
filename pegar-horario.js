// =====================================================
// APIX STUDY · PEGAR EL HORARIO
// La forma más rápida: ChatGPT o Gemini lee una foto de tu horario y te lo escribe así:
//   HORAS: 8:25-9:20 | 9:20-10:15
//   LUNES: Inglés | Lengua
// Tú copias la respuesta, la pegas aquí y ya está puesto. También vale el enlace de un compañero.
// La app no manda nada a ningún sitio: solo lee el texto que pegas.
// =====================================================

const MENSAJE_HORARIO = "Te mando una foto de mi horario de clase. Escríbelo con este formato, en un bloque de código y sin nada más:\n\n" +
  "HORAS: 8:15-9:10 | 9:10-10:05 | 10:05-11:00 | 11:30-12:25\n" +
  "LUNES: Matemáticas | Inglés | Lengua | -\nMARTES: ...\nMIÉRCOLES: ...\nJUEVES: ...\nVIERNES: ...\n\n" +
  "- En HORAS pon todas las horas de clase, sin el recreo.\n" +
  "- En cada día, una asignatura por cada hora y en el mismo orden. Si a esa hora no hay clase, pon un guion.\n" +
  "- Solo el nombre de la asignatura: sin profesor, aula ni grupo.\n" +
  "- Si una clase dura dos horas, repítela.";

// ---------- LEER EL TEXTO ----------
// "Miércoles " → "miercoles", para comparar sin tildes ni mayúsculas
function enLlano(texto) { return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }

// Todos los "8:25-9:20" que hay en un texto
function horasDelTexto(texto) {
  return Array.from(texto.matchAll(/(\d{1,2})[:.h](\d{2})\D+?(\d{1,2})[:.h](\d{2})/g), function (m) {
    return { inicio: m[1] * 60 + Number(m[2]), fin: m[3] * 60 + Number(m[4]), puesto: "fin" };
  });
}

function horasPosibles(horas) {
  return horas.length > 0 && horas.every(function (h, i) { return h.inicio < h.fin && h.fin < 1440 && (i === 0 || h.inicio >= horas[i - 1].fin); });
}

// Saca el horario de lo que has pegado: { horas, celdas, sinHoras }. Si no es un horario devuelve null
function leerTextoHorario(texto) {
  const enlace = texto.match(/#h=([\w-]+)/);
  if (enlace) return leerEnlaceHorario(enlace[1]);
  if (texto.includes(MENSAJE_HORARIO.slice(0, 40))) return null;   // has pegado la pregunta en vez de la respuesta

  let horas = [], filas = [];
  const dias = [[], [], [], [], []];
  for (const cruda of texto.split("\n")) {
    const linea = cruda.replace(/[*`_]/g, "").replace(/^[\s\-•>]+/, "").trim();
    if (linea.startsWith("|")) {   // ha respondido con una tabla: una fila por hora
      const trozos = linea.replace(/^\|/, "").replace(/\|$/, "").split("|"), hora = horasDelTexto(trozos[0]);
      if (hora.length === 1) { horas.push(hora[0]); filas.push([0, 1, 2, 3, 4].map(function (d) { return (trozos[d + 1] || "").trim(); })); }
      continue;
    }
    const dia = DIAS.slice(0, 5).findIndex(function (d) { return enLlano(linea).startsWith(enLlano(d)); });
    const resto = linea.slice(linea.indexOf(":") + 1);
    if (/^horas?\b/.test(enLlano(linea))) horas = horasDelTexto(resto);
    else if (dia >= 0 && linea.includes(":")) dias[dia] = resto.split(resto.includes("|") ? "|" : resto.includes(";") ? ";" : ",").map(function (x) { return x.trim(); });
  }

  const esRecreo = function (x) { return /^(recreo|patio|descanso)$/.test(enLlano(x)); };
  if (!filas.length) {
    // De una línea por día a una fila por hora
    for (let d = 0; d < 5; d++) if (horas.length && dias[d].length > horas.length) dias[d] = dias[d].filter(function (x) { return !esRecreo(x); });
    const cuantas = Math.max(horas.length, dias[0].length, dias[1].length, dias[2].length, dias[3].length, dias[4].length);
    for (let f = 0; f < cuantas; f++) filas.push(dias.map(function (lista) { return lista[f] || ""; }));
  }
  const sinHoras = !horasPosibles(horas) || horas.length < filas.length;
  // La fila del recreo no es una clase
  const buenas = filas.map(function (f, i) { return i; }).filter(function (i) { return !filas[i].some(esRecreo); });
  const celdas = buenas.map(function (i) {
    return filas[i].map(function (x) { return !x || /^[-–—.]+$/.test(x) || /^(libre|nada|vacio|sin clase)$/.test(enLlano(x)) ? SIN_CLASE : x.slice(0, 60); });
  });
  if (!celdas.length || celdas.length > 12 || !celdas.some(function (f) { return f.some(function (a) { return a !== SIN_CLASE; }); })) return null;
  usarMisNombres(celdas);
  for (let f = 6; f < celdas.length; f++) celdas[f] = celdas[f].map(function (a) { return a === SIN_CLASE ? "" : a; });   // de la 7ª en adelante, opcional
  return { horas: sinHoras ? horasParaFilas(celdas.length) : buenas.map(function (i) { return horas[i]; }), celdas: celdas, sinHoras: sinHoras };
}

// Si en la foto no salen las horas: las de un día normal, para cambiarlas
function horasParaFilas(cuantas) {
  const horas = HORAS_NORMALES.slice(0, cuantas).map(function (x) { return { inicio: x[0], fin: x[1] }; });
  while (horas.length < cuantas) {
    const u = horas[horas.length - 1];
    horas.push({ inicio: u.fin, fin: u.fin + 55 });
  }
  return horas;
}

// Si ya tienes esa asignatura escrita de otra forma, usa la tuya: "Sistemas operativos en red" → "Sistemas Operativos"
function usarMisNombres(celdas) {
  const mias = asignaturasParaHorario(), puesta = {}, usadas = [];
  const nuevas = [];
  for (const fila of celdas) for (const a of fila) if (a !== SIN_CLASE && !nuevas.some(function (n) { return enLlano(n) === enLlano(a); })) nuevas.push(a);
  // Primero las que son iguales y luego las que se parecen a una sola de las tuyas
  for (const a of nuevas) {
    const igual = mias.find(function (m) { return enLlano(m) === enLlano(a); });
    if (igual) { puesta[enLlano(a)] = igual; usadas.push(igual); }
  }
  for (const a of nuevas) {
    if (puesta[enLlano(a)]) continue;
    const corto = enLlano(nombreFacil(a));
    const parecidas = mias.filter(function (m) {
      const suyo = enLlano(m), otro = enLlano(a), mismoCorto = enLlano(fichaAsig(m).corto) === corto;
      return suyo.startsWith(otro + " ") || otro.startsWith(suyo + " ") || (mismoCorto && (suyo === corto || otro === corto));
    });
    const mia = parecidas.length === 1 && !usadas.includes(parecidas[0]) ? parecidas[0] : a;
    puesta[enLlano(a)] = mia;
    usadas.push(mia);
  }
  for (const fila of celdas) for (let d = 0; d < 5; d++) if (fila[d] !== SIN_CLASE) fila[d] = puesta[enLlano(fila[d])];
}

// ---------- LA PANTALLA ----------
function pantallaPegar() {
  creador = null;
  mostrarCapa('<div class="creador">' + cabeceraCreador('<h1>Pon tu horario</h1><p>Sin ir clase por clase</p>') +
    '<ol class="pegar-pasos">' +
    '<li><p>Copia este mensaje.</p><button class="btn-sec full" data-act="copiar-mensaje">Copiar mensaje</button></li>' +
    '<li><p>Pégalo en ChatGPT o Gemini con una foto de tu horario. Si sale tu nombre, tápalo.</p></li>' +
    '<li><p>Copia lo que te responda y vuelve aquí.</p><button class="btn" data-act="pegar-horario">Pegar</button>' +
    '<textarea id="peTexto" rows="4" placeholder="Mantén pulsado aquí y toca Pegar" aria-label="Texto del horario" hidden></textarea></li></ol>' +
    '<p class="muted">¿Un compañero ya lo tiene en Apix? Copia su enlace y toca «Pegar».</p>' +
    '<button class="btn-txt" data-act="horario-a-mano">Prefiero ponerlo a mano</button></div>');
}

// Lo enseña ya puesto para que lo mires. No se guarda hasta que pulsas "Listo". Dice si había un horario
function usarTextoHorario(texto) {
  const h = leerTextoHorario(texto);
  if (!h) return false;
  borradorNuevo(h.horas, h.celdas);
  borrador.cambiado = true;
  creador = { editando: false };
  if (h.sinHoras) { pintarHoras(); toast("En lo que has pegado no salen las horas. Ponlas tú"); }
  else abrirClases();
  return true;
}

document.addEventListener("input", function (ev) {
  if (ev.target.id === "peTexto") usarTextoHorario(ev.target.value);
});

async function copiarMensaje(boton) {
  try {
    await navigator.clipboard.writeText(MENSAJE_HORARIO);
    boton.textContent = "✓ Copiado";
  } catch (e) { toast("No he podido copiarlo en este móvil."); }
}

async function pegarHorario() {
  let texto = "";
  try { texto = await navigator.clipboard.readText(); } catch (e) { /* el móvil no deja leer lo copiado: se pega en la caja */ }
  if (texto && usarTextoHorario(texto)) return;
  if (texto) toast(texto.includes(MENSAJE_HORARIO.slice(0, 40)) ? "Eso es el mensaje. Copia la respuesta de ChatGPT" : "Ahí no hay un horario. Copia la respuesta entera");
  $("peTexto").hidden = false;
  $("peTexto").focus();
}

const ACCIONES_PEGAR = {
  "pegar-pantalla": function () { pantallaPegar(); },
  "copiar-mensaje": function (b) { copiarMensaje(b); },
  "pegar-horario": function () { pegarHorario(); }
};
