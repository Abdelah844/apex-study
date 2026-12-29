// =====================================================
// APIX STUDY · REVISAR LOS DATOS
// Comprueba que cada dato es del tipo que tiene que ser (fecha, hora, número, texto...).
// Se usa en dos sitios: al abrir la app y al recuperar una copia de seguridad.
// Así un dato raro no deja la pantalla en blanco, y un archivo trucado no puede meter código.
// No toca la pantalla ni guarda nada: solo devuelve los datos revisados.
// =====================================================

// ---------- 1. TIPOS ----------
// Cada función devuelve el valor bueno, o undefined si no vale
const TIPO = {
  texto: function (v) { return typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined; },
  numero: function (v) { const n = typeof v === "string" && v.trim() ? Number(v) : v; return typeof n === "number" && isFinite(n) ? n : undefined; },
  positivo: function (v) { const n = TIPO.numero(v); return n >= 0 ? n : undefined; },
  siNo: function (v) { return typeof v === "boolean" ? v : undefined; },
  fecha: function (v) {
    if (typeof v !== "string" || !/^20\d\d-\d\d-\d\d$/.test(v)) return undefined;
    return isNaN(new Date(v + "T12:00:00")) ? undefined : v;
  },
  hora: function (v) { return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : undefined; },
  id: function (v) {
    if (typeof v !== "string" && typeof v !== "number") return undefined;
    return String(v).replace(/[^a-zA-Z0-9_-]/g, "") || undefined;
  },
  // Una palabra de las que usa la app por dentro (nunca lleva espacios ni símbolos)
  palabra: function (v) { return typeof v === "string" && /^[a-zA-Z0-9_-]*$/.test(v) ? v : undefined; },
  dia: function (v) { return [0, 1, 2, 3, 4, 5, 6].includes(v) ? v : undefined; },
  caja: function (v) { return [1, 2, 3, 4, 5].includes(v) ? v : undefined; },
  textos: function (v) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : undefined; },
  fechas: function (v) { return Array.isArray(v) ? v.filter(TIPO.fecha) : undefined; },
  temas: function (v) {
    if (!Array.isArray(v)) return undefined;
    return v.filter(esObjeto).map(function (t) { return revisarObjeto(t, { texto: ["texto", ""], hecho: ["siNo", false], dia: ["fecha"] }); });
  }
};

function esObjeto(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

// ---------- 2. CÓMO ES CADA COSA QUE SE GUARDA ----------
// campo: ["tipo"]          → si no vale, se quita ese campo
// campo: ["tipo", valor]   → si no vale o falta, se pone ese valor
// campo: ["tipo", OBLIGATORIO] → sin él, la ficha entera no sirve
const OBLIGATORIO = {};
const FICHA = {
  sesiones: { fecha: ["fecha", OBLIGATORIO], min: ["positivo", OBLIGATORIO], hora: ["hora", ""], objetivo: ["texto", ""], asignatura: ["texto", ""],
    distracciones: ["positivo", 0], aprendido: ["texto"], rapida: ["siNo"] },
  examenes: { id: ["id", null], fecha: ["fecha", OBLIGATORIO], hora: ["hora", ""], asignatura: ["texto", ""], tema: ["texto", ""], recuId: ["id"] },
  planes: { id: ["id", null], fecha: ["fecha", OBLIGATORIO], hora: ["hora", "18:00"], min: ["positivo", 25], tipo: ["palabra"], objetivo: ["texto", ""],
    asignatura: ["texto", ""], antes: ["positivo", 0], hecho: ["siNo", false], examenId: ["id"], recuId: ["id"], temas: ["textos"] },
  horario: { id: ["id", null], dia: ["dia", OBLIGATORIO], inicio: ["hora", OBLIGATORIO], fin: ["hora", OBLIGATORIO], titulo: ["texto", ""],
    tipo: ["palabra", "otro"], asignatura: ["texto", ""], aula: ["texto"], avisar: ["siNo"] },
  deberes: { id: ["id", null], fecha: ["fecha", OBLIGATORIO], titulo: ["texto", ""], asignatura: ["texto", ""], hecho: ["siNo", false] },
  notas: { id: ["id", null], nota: ["numero", OBLIGATORIO], asignatura: ["texto", ""], nombre: ["texto", "Nota"], porcentaje: ["positivo", null],
    evaluacion: ["positivo", 0], peso: ["positivo"], examenId: ["id"] },
  recuperaciones: { id: ["id", null], asignatura: ["texto", ""], evaluacion: ["positivo", 0], curso: ["positivo"], notaAnterior: ["numero", null],
    temas: ["temas", []], examenId: ["id", null], recuperada: ["siNo", false], notaFinal: ["numero", null] },
  boletin: { id: ["id", null], asignatura: ["texto", ""], curso: ["positivo", 0], ev1: ["numero", null], ev2: ["numero", null], ev3: ["numero", null], final: ["numero", null] },
  tarjetas: { id: ["id", null], asignatura: ["texto", ""], pregunta: ["texto", OBLIGATORIO], respuesta: ["texto", ""], caja: ["caja", 1],
    proxima: ["fecha", "2020-01-01"], ultimoFallo: ["fecha"] },
  testsHechos: { fecha: ["fecha", OBLIGATORIO], nota: ["positivo", OBLIGATORIO] },
  vacaciones: { id: ["id", null], desde: ["fecha", OBLIGATORIO], hasta: ["fecha", OBLIGATORIO] },
  tramos: { inicio: ["hora", OBLIGATORIO], fin: ["hora", OBLIGATORIO] }
};

const FICHA_SESION = { objetivo: ["texto", ""], asignatura: ["texto", ""], min: ["positivo", OBLIGATORIO], inicio: ["positivo", OBLIGATORIO], fin: ["positivo", OBLIGATORIO],
  planId: ["id", null], distracciones: ["positivo", 0], pausaUsada: ["positivo"], recuId: ["id"], temas: ["textos"], pauId: ["id"], pauTema: ["texto"] };
const FICHA_CLASE = { fecha: ["fecha", OBLIGATORIO], asignatura: ["texto", ""], tema: ["texto", ""], motivo: ["texto", ""], min: ["positivo", 25],
  planId: ["id", null], estudiado: ["siNo", false], hecha: ["siNo", false] };
const FICHA_DESCANSO = { fin: ["positivo", OBLIGATORIO], min: ["positivo", 5], objetivo: ["texto", ""], asignatura: ["texto", ""], minEstudio: ["positivo", 25] };
const FICHA_AVISOS = { tarde: ["hora", "18:00"], manana: ["hora", "07:30"], silDesde: ["hora"], silHasta: ["hora"], insistir: ["palabra"] };

// ---------- 3. REVISAR UNA FICHA ----------
// Devuelve la ficha revisada, o null si le falta algo obligatorio.
// Los campos que no conocemos se quedan solo si son un valor sencillo (un número, un sí/no...)
function revisarObjeto(x, ficha) {
  const bien = {};
  for (const campo of Object.keys(x)) {
    if (campo === "__proto__" || ficha[campo]) continue;
    if (x[campo] === null || ["string", "number", "boolean"].includes(typeof x[campo])) bien[campo] = x[campo];
  }
  for (const campo in ficha) {
    const tipo = ficha[campo][0], sinValor = ficha[campo][1];
    const valor = TIPO[tipo](x[campo]);
    if (valor !== undefined) bien[campo] = valor;
    else if (sinValor === OBLIGATORIO) return null;
    else if (tipo === "id" && sinValor === null && campo === "id") bien.id = nuevoId();
    else if (sinValor !== undefined) bien[campo] = sinValor;
    else if (x[campo] === null || x[campo] === "") bien[campo] = x[campo];   // vacío a propósito
  }
  return bien;
}

// Un grupo de valores con nombre, como los colores: { "Redes": 3, "Som": 5 }
function revisarGrupo(v, tipo) {
  const bien = {};
  if (!esObjeto(v)) return bien;
  for (const nombre of Object.keys(v)) {
    const valor = TIPO[tipo](v[nombre]);
    if (nombre !== "__proto__" && valor !== undefined) bien[nombre] = valor;
  }
  return bien;
}

const MAX_DIAS_VACACIONES = 100;   // más o menos, un verano (vacaciones.js)

// ---------- 4. REVISARLO TODO ----------
// Devuelve { datos, quitados }: los datos revisados y cuántas cosas no se han podido aprovechar.
// Si "original" no son datos, devuelve null
function revisarDatos(original) {
  if (!esObjeto(original)) return null;
  const datos = datosVacios();
  let quitados = 0;

  // Las listas de fichas
  for (const lista in FICHA) {
    const v = original[lista];
    if (v === undefined || v === null) { if (v === null) quitados++; continue; }
    if (!Array.isArray(v)) { quitados++; continue; }
    datos[lista] = [];
    for (const x of v) {
      const bien = esObjeto(x) ? revisarObjeto(x, FICHA[lista]) : null;
      if (bien && fichaPosible(lista, bien)) datos[lista].push(bien);
      else quitados++;
    }
  }

  // Las listas de textos y de fechas
  for (const lista of ["misAsignaturas", "boletinQuitadas", "avisosVistos", "vacacionesVistas", "resumenesVistos", "recusPreguntadas"]) {
    if (original[lista] === undefined) continue;
    datos[lista] = TIPO.textos(original[lista]) || [];
    if (original[lista] !== null && !Array.isArray(original[lista])) quitados++;
  }
  for (const lista of ["diasSinClase", "clases"]) datos[lista] = TIPO.fechas(original[lista]) || [];
  const dias = Array.isArray(original.diasEstudio) ? original.diasEstudio.filter(function (d) { return TIPO.dia(d) !== undefined; }) : [];
  datos.diasEstudio = dias.length ? dias : null;

  // Los grupos con nombre
  datos.colores = revisarGrupo(original.colores, "numero");
  datos.insistencias = revisarGrupo(original.insistencias, "texto");
  if (original.repasos !== undefined) datos.repasos = revisarGrupo(original.repasos, "positivo");
  if (original.apuntesSitio !== undefined) datos.apuntesSitio = revisarGrupo(original.apuntesSitio, "positivo");
  if (original.apuntes) {
    datos.apuntes = revisarGrupo(original.apuntes, "texto");
    if (!esObjeto(original.apuntes)) quitados++;
  }

  // Valores sueltos: [tipo] de cada uno. Si no vale, se queda el de siempre
  const sueltos = { nombre: "texto", bienvenidaVista: "siNo", apixEnInicio: "siNo", horarioAMedias: "siNo", compartido: "siNo", repasoEscribir: "siNo", repasoReves: "siNo",
    objetivoNota: "positivo", mejorRacha: "positivo", syncHorario: "positivo", rangoVisto: "numero", pauNo: "numero", testApuntes: "texto", testAsignatura: "texto" };
  for (const campo in sueltos) {
    const valor = TIPO[sueltos[campo]](original[campo]);
    if (valor !== undefined) datos[campo] = valor;
  }
  if (["eso", "bachillerato", "fp", "todos"].includes(original.nivel)) datos.nivel = original.nivel;
  if (["nada", "lluvia", "olas", "marron"].includes(original.sonido)) datos.sonido = original.sonido;
  if (original.numEvaluaciones === 2) datos.numEvaluaciones = 2;

  // Lo que tiene partes dentro
  if (esObjeto(original.copia)) Object.assign(datos.copia, revisarObjeto(original.copia, { ultima: ["fecha", null], ultimoAviso: ["fecha", null], noRecordar: ["siNo", false] }));
  // Cuánto había en la última copia. Si la copia es de antes de apuntar esto, se cuenta desde ahora
  if (esObjeto(original.copia) && esObjeto(original.copia.cosas)) datos.copia.cosas = revisarObjeto(original.copia.cosas, { notas: ["positivo", 0], examenes: ["positivo", 0], tarjetas: ["positivo", 0] });
  else if (datos.copia.ultima) datos.copia.cosas = cosasDeLaCopia(datos);
  if (esObjeto(original.avisosConfig)) datos.avisosConfig = revisarObjeto(original.avisosConfig, FICHA_AVISOS);
  if (esObjeto(original.fechasCurso)) {
    const f = revisarObjeto(original.fechasCurso, { curso: ["positivo", OBLIGATORIO], fin1: ["fecha"], fin2: ["fecha"], fin3: ["fecha"], pau: ["fecha"] });
    if (f) datos.fechasCurso = f;
  }
  if (esObjeto(original.consejos)) datos.consejos = revisarObjeto(original.consejos, { vistos: ["textos", []], ultimo: ["fecha", null], actual: ["texto", null] });
  if (esObjeto(original.pau)) datos.pau = revisarPau(original.pau);
  else if (original.pau) quitados++;
  if (esObjeto(original.clase)) datos.clase = revisarObjeto(original.clase, FICHA_CLASE);
  if (esObjeto(original.descanso)) datos.descanso = revisarObjeto(original.descanso, FICHA_DESCANSO);
  if (esObjeto(original.sesionActual)) {
    datos.sesionActual = revisarObjeto(original.sesionActual, FICHA_SESION);
    const pausa = original.sesionActual.pausa;
    if (datos.sesionActual && esObjeto(pausa)) datos.sesionActual.pausa = revisarObjeto(pausa, { inicio: ["positivo", OBLIGATORIO], fin: ["positivo", OBLIGATORIO] });
  }
  return { datos: datos, quitados: quitados };
}

// Fichas con todos los campos bien, pero que juntos no pueden ser
function fichaPosible(lista, x) {
  if (lista === "horario" || lista === "tramos") return x.inicio < x.fin;
  // Unas vacaciones larguísimas podrían bloquear la racha
  if (lista === "vacaciones") return x.desde <= x.hasta && diasEntre(x.desde, x.hasta) <= MAX_DIAS_VACACIONES;
  return true;
}

function revisarPau(p) {
  const bien = revisarObjeto(p, { comunidad: ["texto", ""], media: ["positivo", 7], objetivo: ["positivo", 7] });
  bien.asignaturas = (Array.isArray(p.asignaturas) ? p.asignaturas : []).filter(esObjeto).map(function (a) {
    return revisarObjeto(a, { id: ["id", null], nombre: ["texto", ""], subir: ["siNo", false], temas: ["temas", []] });
  });
  return bien;
}

// Lee el archivo de una copia. Devuelve { fecha, datos, quitados } o null si no es una copia de Apix Study
function leerCopia(texto) {
  let copia = null;
  try { copia = JSON.parse(texto); } catch (e) { return null; }
  if (!esObjeto(copia) || copia.app !== "apex-study" || !esObjeto(copia.datos) || !Array.isArray(copia.datos.sesiones)) return null;
  const r = revisarDatos(copia.datos);
  return { fecha: TIPO.fecha(copia.fecha) || "", datos: r.datos, quitados: r.quitados };
}
