// =====================================================
// APIX STUDY · TUS APUNTES
// Los apuntes se guardan por asignatura y sirven para crear tarjetas:
//   1. Parte el texto en frases y las enseña de una en una.
//   2. Tocas la palabra que quieres preguntar y esa será la respuesta.
//   3. Si la frase es una definición ("X es un..."), propone la tarjeta ya hecha.
// La app no decide qué es importante: lo decides tú. Así las tarjetas tienen sentido.
// Funciona sin internet y sin IA.
// =====================================================

const HUECO = "_____";

// Palabras muy comunes que nunca son la respuesta
const PALABRAS_VACIAS = new Set(("de la que el en y a los del se las por un para con no una su al lo como más pero sus le ya o este " +
  "sí porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra " +
  "otros ese eso ante ellos e esto mí antes algunos qué unos yo otro otras otra él tanto esa estos mucho quienes nada muchos " +
  "cual poco ella estar estas algunas algo nosotros mi mis tú te ti tu tus ellas nosotras vosotros vosotras os mío mía " +
  "es son ser fue fueron era eran será serán sido está están estaba estaban tiene tienen tenía tener hace hacen hacer " +
  "puede pueden poder debe deben cada mismo misma mismos mismas tipo tipos forma formas parte partes manera través " +
  "además mientras según aunque entonces así bien solo sólo tan tal tales cuyo cuya dicho dicha dichos dichas siempre " +
  "nunca menos mayor menor mejor peor gran grande grandes primero primera segundo segunda último última luego después " +
  "otro aquí allí ahora hoy cosa cosas vez veces caso casos ejemplo ejemplos etc decir llamado llamada llamados llamadas " +
  "permite permiten utiliza utilizan usar usa usan uso sirve sirven existe existen cual cuales cuales donde cómo cuándo " +
  // adjetivos que no aportan nada como respuesta ("84 _____ hosts" → posibles)
  "posible posibles distinto distinta distintos distintas diferente diferentes diverso diversa diversos diversas varios varias " +
  "nuevo nueva nuevos nuevas propio propia propios propias general generales especial especiales principal principales " +
  "importante importantes necesario necesaria necesarios necesarias básico básica básicos básicas habitual habituales " +
  "normal normales siguiente siguientes anterior anteriores cierto cierta ciertos ciertas total totales único única únicos " +
  "únicas actual actuales concreto concreta concretos concretas determinado determinada determinados determinadas").split(" "));

// ---------- 1. Partir los apuntes en frases ----------
// Quita lo que no son apuntes: índice, encabezados y pies de página, números de página
function limpiarTexto(texto) {
  const lineas = String(texto || "").replace(/\r/g, "").split("\n");
  // Las líneas que se repiten 3 veces o más son encabezados o pies de página
  // (por ejemplo "Ministerio de Educación" en cada hoja de un PDF)
  const veces = {};
  const comoClave = function (l) { return l.trim().toLowerCase().replace(/\d+/g, "#"); };
  for (const l of lineas) {
    const k = comoClave(l);
    if (k.length >= 3) veces[k] = (veces[k] || 0) + 1;
  }
  return lineas.filter(function (l) {
    const t = l.trim();
    if (!t) return true;
    if (veces[comoClave(t)] >= 3 && t.length < 120 && !/\.$/.test(t)) return false;   // encabezado o pie (no acaban en punto)
    if (/(\.{4,}|…{2,}|·{4,}|_{4,}|\. \. \. \.)/.test(t)) return false;    // línea del índice "Tema 1 ........ 5"
    if (/^(p[áa]g(ina)?\.?\s*)?\d+(\s*(\/|de)\s*\d+)?$/i.test(t)) return false; // "Página 3", "3 / 20", "14"
    return true;
  }).join("\n");
}

// Frases que no se entienden solas ("Esta división es...", "Por ello...")
const EMPIEZA_SIN_CONTEXTO = /^(est[aeo]s?|es[aeo]s?|aquel(l[oa]s?)?|dich[oa]s?|ell[oa]s?|por (ello|eso|tanto|lo tanto|este motivo)|sin embargo|además|también|así|asimismo|en este caso|de esta (forma|manera)|de este modo|otr[oa]s?|lo anterior|en cambio|no obstante|esto)\b/i;
// En los PDF y en las fotos una frase suele venir cortada en varias líneas: las volvemos a juntar
function juntarLineas(texto) {
  const lineas = limpiarTexto(texto).split("\n");
  const juntas = [];
  for (const bruta of lineas) {
    const linea = bruta.trim();
    if (!linea) { juntas.push(""); continue; }
    // El lector de fotos a veces mete una línea en blanco en mitad de una frase: la quitamos
    const antesDelHueco = juntas.length > 1 ? juntas[juntas.length - 2] : "";
    if (juntas[juntas.length - 1] === "" && antesDelHueco && !/[.!?:;]$/.test(antesDelHueco) && /^[\p{Ll}0-9(]/u.test(linea)) juntas.pop();
    const anterior = juntas.length ? juntas[juntas.length - 1] : "";
    const esVineta = /^([-–—•*·▪►\uF000-\uF0FF]|\d+[.)]|[a-zA-Z][)])\s/.test(linea);
    const anteriorAcaba = /[.!?:;]$/.test(anterior);
    const esApartado = /^\d+(\.\d+)+\.?\s/.test(linea);   // "5.1.7 Servicios..." es un título nuevo
    const empiezaMinuscula = /^[\p{Ll}0-9(]/u.test(linea) && !esApartado;
    if (anterior && !esVineta && !anteriorAcaba && empiezaMinuscula) {
      // "palabra-" al final de línea: era una palabra partida
      juntas[juntas.length - 1] = /-$/.test(anterior) ? anterior.slice(0, -1) + linea : anterior + " " + linea;
    } else {
      juntas.push(linea);
    }
  }
  return juntas;
}

// titulos (opcional): se rellena con el título del apartado de cada frase
function dividirFrases(texto, titulos) {
  const frases = [];
  let tituloActual = "";
  for (let linea of juntarLineas(texto)) {
    // Quita viñetas y números de lista: "- ", "• ", "1. ", "a) "
    const esVineta = /^\s*([-–—•*·▪►\uF000-\uF0FF]|\d+[.)]|[a-zA-Z][)])\s+/.test(linea);
    linea = linea.replace(/^\s*([-–—•*·▪►\uF000-\uF0FF]|\d+[.)]|[a-zA-Z][)])\s+/, "").trim();
    if (!linea) continue;
    // Un título no acaba en punto: no se pregunta, pero se guarda como pista de las frases de debajo
    if (!esVineta && !/[.!?:;»")]$/.test(linea)) {
      const palabrasTitulo = linea.split(/\s+/).length;
      const esPieDeFoto = /^(recurso|figura|imagen|tabla|ilustración|gráfico)\s*\d*$/i.test(linea);
      const pareceTitulo = palabrasTitulo <= 10 && !esPieDeFoto && !/[=+×]/.test(linea) && /^[\d.\s]*\p{Lu}/u.test(linea);
      if (pareceTitulo) tituloActual = linea.replace(/^[\d.\s]+/, "").trim();
      continue;
    }
    // Corta en ". " "! " "? " cuando lo siguiente empieza por mayúscula o número
    const trozos = linea.split(/(?<=[.!?;])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9])/);
    for (const t of trozos) {
      const frase = t.trim();
      const palabras = frase.split(/\s+/).length;
      if (palabras < 6 || palabras > 45) continue;
      if (EMPIEZA_SIN_CONTEXTO.test(frase)) continue;
      if (/^\p{Ll}/u.test(frase)) continue;   // empieza en minúscula: es un trozo de otra frase
      if (/\d+\s+\(?\d+\s*-\s*[\w\d]/.test(frase)) continue;   // fórmula rota del PDF ("32 32-X" era 2 elevado a 32-X)
      if (/\?$/.test(frase)) continue;
      if (/\b\d+\.\d+\.\d+(\.\d+)?\s+\p{Lu}/u.test(frase)) continue;   // lleva pegado un título "5.1.8.2 Protocolo"   // las preguntas de los apuntes no sirven como afirmación
      if (/\b(este|esta|estos|estas|dicho|dicha)\s+(fin|tipo|caso|motivo|proceso|método|sistema|forma|manera|apartado|tema)\b/i.test(frase)) continue;
      if (/^\d+(\s+\d+)+\s/.test(frase)) continue;   // "14 5 Introducción..." (números de apartado y página)
      frases.push(frase);
      if (titulos) titulos.push(tituloActual);
    }
  }
  return frases;
}

// ---------- 2. Definiciones: "X es ..." ----------
function claseDe(palabra) {
  const p = palabra.toLowerCase();
  if (/mente$/.test(p)) return "adverbio";
  if (/(ar|er|ir|ando|iendo|aron|ieron|aba|aban|ían)$/.test(p)) return "verbo";
  if (/(an|en)$/.test(p) && !/(men|gen)$/.test(p)) return "verbo";   // examen, imagen... son nombres
  return "nombre";
}

function recortar(t, max) { return t.length > max ? t.slice(0, max - 1).trim() + "…" : t; }

function buscarDefiniciones(frases) {
  const lista = [];
  frases.forEach(function (frase, posicion) {
    const m = frase.match(/^([\p{L}][\p{L}\p{N}\s()-]{1,45}?)\s+(es|son|se define como|consiste en|se denomina)\s+(.{15,})$/u);
    if (!m) return;
    const termino = m[1].trim();
    if (termino.split(/\s+/).length > 5) return;
    if (PALABRAS_VACIAS.has(termino.toLowerCase())) return;
    // No son definiciones: "Quitando la primera dirección que es...", "La diferencia con DHCP es que..."
    if (/\b(que|cual|donde|cuando|como|si)\b/i.test(termino)) return;
    if (/^(en|de|del|con|para|por|a|desde|según|hay|se)\b/i.test(termino)) return;
    if (claseDe(termino.split(/\s+/)[0]) === "verbo") return;   // "Existen máscaras que..."
    if (/^\p{L}+(ando|iendo)\b/u.test(termino)) return;
    if (/^((el|la|los|las|un|una)\s+)?(diferencia|ventaja|desventaja|ejemplo|objetivo|idea|problema|resultado|motivo|razón|causa|clave|novedad|única|principal)\b/i.test(termino)) return;
    if (/^(que|de|en|con|para|por)\b/i.test(m[3])) return;
    // Con "es", la definición empieza por un artículo: "es un equipo...", "es la palabra..."
    if (m[2] === "es" && !/^(un|una|el|la|los|las|unos|unas|aquel|aquella|cualquier)\s/i.test(m[3])) return;
    if (/^\S+\s+\d/.test(m[3])) return;   // "es la 192.168.1.0" es un dato, no una definición
    // "X es imprescindible para..." no es una definición
    const primera = m[3].split(/\s+/)[0].toLowerCase();
    if (/(ble|nte|oso|osa|ivo|iva|ario|aria)$/.test(primera) || ["muy", "más", "menos", "necesario", "importante", "fundamental"].includes(primera)) return;
    lista.push({ termino: termino, verbo: m[2], definicion: m[3].replace(/[.;]$/, ""), frase: frase, posicion: posicion });
  });
  return lista;
}

// "El controlador" → "el controlador", pero "Kerberos" se queda con mayúscula
function terminoEnFrase(termino) {
  const articulo = /^(El|La|Los|Las|Un|Una|Unos|Unas)\s/.test(termino);
  return articulo ? termino.charAt(0).toLowerCase() + termino.slice(1) : termino;
}

// ---------- 3. Apuntes guardados por asignatura ----------
// estado.apuntes = { "Redes Locales": "texto...", "": "apuntes sin asignatura" }
function todosLosApuntes() {
  if (!estado.apuntes) {
    estado.apuntes = {};
    if (estado.testApuntes) estado.apuntes[estado.testAsignatura || ""] = estado.testApuntes;   // los de antes
  }
  return estado.apuntes;
}
function apuntesDe(asignatura) { return todosLosApuntes()[asignatura || ""] || ""; }
function guardarApuntes(asignatura, texto) {
  const todos = todosLosApuntes();
  if (texto) todos[asignatura || ""] = texto.slice(0, 60000);
  else delete todos[asignatura || ""];
  delete estado.testApuntes;   // ya no se usa
  guardar();
}

// ---------- 4. Crear una tarjeta tocando palabras ----------
let tocar = null;   // { asignatura, frases, titulos, i, puestas: [2, 3], creadas }

// Separa una palabra de sus signos: "«red»," → { antes: "«", palabra: "red", despues: "»," }
function partesPalabra(trozo) {
  const m = trozo.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}%]*)$/u);
  return { antes: m[1], palabra: m[2], despues: m[3] };
}

// Hace la tarjeta: las palabras tocadas se cambian por un hueco y son la respuesta
// titulo: el del apartado. Se pone delante si la frase no dice de qué habla ("Permite enviar...")
function tarjetaDeFrase(frase, puestas, titulo) {
  const trozos = frase.split(/\s+/);
  if (!puestas.length) {
    // Sin tocar nada: si es una definición, la pregunta es "¿Qué es X?"
    const d = buscarDefiniciones([frase])[0];
    if (!d) return null;
    return { pregunta: (d.verbo === "son" ? "¿Qué son " : "¿Qué es ") + terminoEnFrase(d.termino) + "?", respuesta: recortar(d.definicion, 200) };
  }
  const texto = [];
  const respuestas = [];
  trozos.forEach(function (trozo, i) {
    if (!puestas.includes(i)) { texto.push(trozo); return; }
    const p = partesPalabra(trozo);
    if (puestas.includes(i - 1)) {   // sigue el mismo hueco: "controlador de dominio"
      respuestas[respuestas.length - 1] += " " + p.palabra;
      texto[texto.length - 1] += p.despues;
    } else {
      respuestas.push(p.palabra);
      texto.push(p.antes + HUECO + p.despues);
    }
  });
  const sinSujeto = /^(es|son|permiten?|sirven?|utilizan?|usan?|incluyen?|ofrecen?|tienen?|contienen?|consisten?|se|puertos?|funciona|asigna|traduce|puede)\s/i.test(frase);
  const delante = titulo && sinSujeto && !puestas.includes(0) ? titulo.replace(/[:.]$/, "") + ": " : "";
  return { pregunta: delante + texto.join(" "), respuesta: respuestas.join(", ") };
}

// Ventana para elegir o subir los apuntes
function hojaApuntes(asignatura) {
  const texto = apuntesDe(asignatura);
  abrirHoja('<div class="row between"><h2>Desde mis apuntes</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<p class="muted small">Te enseño tus apuntes frase a frase. Tú tocas la palabra que quieres que te pregunte.</p>' +
    '<label class="f">Asignatura' + selectorAsig("apAsig", asignatura || "") + '</label>' +
    '<button class="btn-sec full" data-act="subir-apuntes">📎 ' + (texto ? "Añadir más" : "Subir PDF, Word, foto o texto") + '</button>' +
    '<input type="file" id="apArchivo" accept=".pdf,.docx,.doc,.txt,.md,image/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple hidden>' +
    '<p class="muted small" id="apLeyendo" aria-live="polite"></p>' +
    '<label class="f">O escribe y pega aquí<textarea id="apTexto" rows="6" placeholder="La máscara de red tiene 32 bits.">' + esc(texto) + '</textarea></label>' +
    '<p class="err" id="apErr"></p>' +
    '<button class="btn" data-act="empezar-tocar">Empezar</button>' +
    (texto ? '<button class="btn-txt" data-act="borrar-apuntes">Borrar estos apuntes</button>' : ''));
}

function empezarTocar() {
  const asignatura = leerAsig("apAsig");
  if (!asignatura) { $("apErr").textContent = "Elige la asignatura."; return; }
  const antes = apuntesDe(asignatura);
  const texto = $("apTexto").value.trim();
  const titulos = [];
  const frases = dividirFrases(texto, titulos);
  if (!frases.length) { $("apErr").textContent = "No encuentro frases completas. Tienen que acabar en punto y tener al menos 6 palabras."; return; }
  guardarApuntes(asignatura, texto);
  // Si los apuntes no han cambiado, seguimos por donde lo dejaste
  const sitio = (estado.apuntesSitio || {})[asignatura] || 0;
  tocar = { asignatura: asignatura, frases: frases, titulos: titulos, i: antes === texto && sitio < frases.length ? sitio : 0, puestas: [], creadas: 0 };
  pintarTocar();
}

function pintarTocar() {
  const t = tocar;
  const frase = t.frases[t.i];
  const tarjeta = tarjetaDeFrase(frase, t.puestas, t.titulos[t.i]);
  const palabras = frase.split(/\s+/).map(function (p, i) {
    const puesta = t.puestas.includes(i);
    return '<button class="palabra' + (puesta ? ' on' : '') + '" data-act="tocar-palabra" data-i="' + i + '" aria-pressed="' + puesta + '">' + esc(p) + '</button>';
  }).join(" ");
  abrirHoja('<div class="row between"><h2>' + esc(t.asignatura) + '</h2><button class="btn-txt" data-act="terminar-tocar">Terminar</button></div>' +
    '<div class="row between"><p class="muted small">Frase ' + (t.i + 1) + ' de ' + t.frases.length + '</p><p class="muted small" aria-live="polite">' + (t.creadas ? '🃏 ' + t.creadas + (t.creadas === 1 ? ' creada' : ' creadas') : '') + '</p></div>' +
    '<div class="bar"><i style="width:' + Math.round((t.i + 1) / t.frases.length * 100) + '%"></i></div>' +
    '<div class="card">' + (t.titulos[t.i] ? '<p class="label">' + esc(t.titulos[t.i]) + '</p>' : '') + '<p class="frase-tocar">' + palabras + '</p></div>' +
    '<div class="card stack tight" aria-live="polite"><p class="label">Tu tarjeta</p>' +
      (tarjeta ? '<p>' + esc(tarjeta.pregunta) + '</p><p><b>' + esc(tarjeta.respuesta) + '</b></p>' : '<p class="muted">Toca arriba la palabra importante. Pueden ser varias.</p>') + '</div>' +
    '<button class="btn" data-act="guardar-tocar"' + (tarjeta ? '' : ' disabled') + '>Guardar y siguiente</button>' +
    '<div class="dos"><button class="btn-sec" data-act="frase-anterior"' + (t.i ? '' : ' disabled') + '>‹ Anterior</button><button class="btn-sec" data-act="frase-siguiente">Saltar ›</button></div>');
  document.querySelector("#hoja .sheet").style.animation = "none";
}

function moverFrase(pasos) {
  tocar.i += pasos;
  tocar.puestas = [];
  if (tocar.i >= tocar.frases.length) { tocar.i = 0; terminarTocar(true); return; }
  recordarSitio();
  pintarTocar();
}

function recordarSitio() {
  estado.apuntesSitio = estado.apuntesSitio || {};
  estado.apuntesSitio[tocar.asignatura] = tocar.i;
  guardar();
}

function guardarTocar() {
  const t = tarjetaDeFrase(tocar.frases[tocar.i], tocar.puestas, tocar.titulos[tocar.i]);
  if (!t) return;
  const repetida = estado.tarjetas.some(function (x) { return x.asignatura === tocar.asignatura && x.pregunta === t.pregunta; });
  if (repetida) { toast("Esa tarjeta ya la tenías"); }
  else {
    estado.tarjetas.push({ id: nuevoId(), asignatura: tocar.asignatura, pregunta: t.pregunta, respuesta: t.respuesta, caja: 1, proxima: hoy() });
    tocar.creadas++;
  }
  moverFrase(1);
}

function terminarTocar(alFinal) {
  recordarSitio();
  const creadas = tocar.creadas;
  tocar = null;
  cerrarHoja();
  vistaEstudiar = "tarjetas";
  asigVerTarjetas = null;
  irA("estudiar");
  if (creadas) toast("🃏 " + creadas + (creadas === 1 ? " tarjeta creada" : " tarjetas creadas"));
  else if (alFinal) toast("Has llegado al final de los apuntes");
}

// Al cambiar de asignatura, enseña sus apuntes
document.addEventListener("change", function (ev) {
  if (ev.target.id === "apAsig" && ev.target.value !== "otra") hojaApuntes(ev.target.value);
});

// ---------- Botones ----------
const ACCIONES_APUNTES = {
  "tarjetas-apuntes-ir": function (b) { hojaApuntes(b.dataset.asig || ""); },
  "empezar-tocar": function () { empezarTocar(); },
  "tocar-palabra": function (b) {
    const i = Number(b.dataset.i);
    if (tocar.puestas.includes(i)) tocar.puestas = tocar.puestas.filter(function (x) { return x !== i; });
    else tocar.puestas = tocar.puestas.concat([i]).sort(function (x, y) { return x - y; });
    const bajado = document.querySelector("#hoja .sheet").scrollTop;
    pintarTocar();
    document.querySelector("#hoja .sheet").scrollTop = bajado;
    document.querySelector('.palabra[data-i="' + i + '"]').focus({ preventScroll: true });
  },
  "guardar-tocar": function () { guardarTocar(); },
  "frase-siguiente": function () { moverFrase(1); },
  "frase-anterior": function () { moverFrase(-1); },
  "terminar-tocar": function () { terminarTocar(false); }
};
