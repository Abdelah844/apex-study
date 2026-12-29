// =====================================================
// APIX STUDY · DATOS, FECHAS Y CÁLCULOS
// Lo que se guarda en el móvil, cómo se cargan y guardan los datos,
// las ayudas de fechas, los cálculos (racha, minutos...) y las asignaturas.
// No toca la pantalla: por eso se puede probar sin navegador (test/correr.js).
// =====================================================

// ---------- 1. DATOS ----------
const CLAVE = "apex-study-v1";   // nombre con el que se guardan los datos en el navegador
const CLAVE_COPIA = CLAVE + "-copia";     // segunda copia automática, por si la principal se estropea
const CLAVE_DANADO = CLAVE + "-danado";   // lo que no se ha podido leer (nunca se borra solo)

function datosVacios() {
  return {
    sesiones: [],    // { fecha, hora, min, objetivo, asignatura, distracciones }
    examenes: [],    // { id, asignatura, tema, fecha, hora }
    planes: [],      // { id, objetivo, asignatura, fecha, hora, min, hecho, avisado, oculto }
    horario: [],     // { id, titulo, tipo, asignatura, dia, inicio, fin } (ver horario.js)
    deberes: [],     // { id, titulo, asignatura, fecha, hecho } (ver deberes.js)
    notas: [],       // { id, asignatura, nombre, nota, porcentaje, evaluacion, examenId } (ver notas.js)
    recuperaciones: [],  // evaluaciones por recuperar (ver recuperaciones.js)
    boletin: [],         // notas de la 1ª, 2ª, 3ª evaluación y final (ver boletin.js)
    boletinQuitadas: [], // asignaturas que no quieres ver en el boletín
    diasEstudio: null,   // días de la semana en que estudias (null = todos; ver recuperaciones.js)
    numEvaluaciones: 3,  // evaluaciones del curso: 3 o 2 (ver curso.js)
    tramos: [],          // horas de clase: [{ inicio, fin }] (ver crear-horario.js)
    apixEnInicio: true,   // Apix sale en Inicio (se cambia en Ajustes → Apix, la mascota)
    horarioAMedias: false,  // true si guardaste el horario con huecos por rellenar
    diasSinClase: [],    // festivos y puentes que has marcado: ["2027-02-12"]
    colores: {},         // color de cada asignatura que no está en la lista (ver asignaturas.js)
    pau: null,           // modo PAU de 2º de Bachillerato (ver pau.js)
    vacaciones: [],      // días con la racha congelada (ver vacaciones.js)
    objetivoNota: 5,
    nivel: "todos",      // qué estudia: "eso", "bachillerato", "fp" o "todos"
    misAsignaturas: [],  // asignaturas que añade el usuario (FP, universidad...)
    insistencias: {},    // avisos de "Apix, encima de ti" guardados en la nube (insistir.js)
    clase: null,         // la clase de hoy de Apix Profe (profe.js)
    clases: [],          // días con la clase terminada
    tarjetas: [],        // tarjetas de repaso (ver tarjetas.js)
    testsHechos: [],     // tests de versiones antiguas: ya no se hacen, pero conservan su XP
    nombre: "",          // cómo se llama (lo pregunta Apix en la bienvenida)
    bienvenidaVista: false,
    sonido: "nada",      // sonido para concentrarse (ver sonidos.js)
    // Copia de seguridad: cuándo se hizo la última, cuándo avisó Apix y si no quieres que te lo recuerde
    copia: { ultima: null, ultimoAviso: null, noRecordar: false },
    // Cuándo avisa Apix de exámenes y deberes (se cambia en Ajustes → Avisos)
    avisosConfig: { tarde: "18:00", manana: "07:30", semana: false, tresDias: true },
    avisosVistos: [],    // avisos que ya se enseñaron con la app abierta
    descanso: null,      // el descanso Pomodoro en marcha
    syncHorario: 0,
    mejorRacha: 0,
    sesionActual: null   // la sesión en marcha (por si cierras la app sin querer)
  };
}

// Lee uno de los textos guardados. Devuelve { texto, datos, quitados } (datos = null si está roto)
function leerGuardado(clave) {
  let texto = null;
  try { texto = localStorage.getItem(clave); } catch (e) { /* el navegador no deja leer */ }
  if (!texto) return { texto: "", datos: null, quitados: 0 };
  try {
    const r = revisarDatos(JSON.parse(texto));   // revisar.js
    if (r) return { texto: texto, datos: r.datos, quitados: r.quitados };
  } catch (e) { /* está roto */ }
  return { texto: texto, datos: null, quitados: 0 };
}

// Lo que está roto no se borra: se guarda aparte por si se puede arreglar a mano.
// Solo hay sitio para uno, así que se queda el más largo (el que más datos tiene)
function apartarRoto(texto) {
  try {
    const antes = localStorage.getItem(CLAVE_DANADO) || "";
    if (texto.length > antes.length) localStorage.setItem(CLAVE_DANADO, texto);
  } catch (e) { /* no cabe */ }
}

// Qué ha pasado al abrir (rescate.js lo cuenta en la pantalla):
// null = todo bien, "copia" = se ha usado la segunda copia, "quitados" = faltan cosas, "perdido" = no se podía leer nada
let problemaAlCargar = null;

function cargar() {
  problemaAlCargar = null;
  const principal = leerGuardado(CLAVE);
  if (principal.datos && !principal.quitados) return principal.datos;   // lo normal

  // Algo va mal: miramos la segunda copia
  const copia = leerGuardado(CLAVE_COPIA);
  if (!principal.texto && !copia.texto) return datosVacios();           // la primera vez que se abre
  if (principal.texto) apartarRoto(principal.texto);
  if (principal.datos) {
    const copiaMejor = copia.datos && copia.quitados < principal.quitados && copia.datos.sesiones.length >= principal.datos.sesiones.length;
    problemaAlCargar = copiaMejor ? "copia" : "quitados";
    return copiaMejor ? copia.datos : principal.datos;
  }
  if (copia.datos) { problemaAlCargar = "copia"; return copia.datos; }
  if (copia.texto) apartarRoto(copia.texto);
  problemaAlCargar = "perdido";
  return datosVacios();
}

function guardar() {
  const texto = JSON.stringify(estado);
  try { localStorage.setItem(CLAVE, texto); }
  catch (e) {
    // Puede que no quepa: quitamos la segunda copia y lo intentamos otra vez
    try { localStorage.removeItem(CLAVE_COPIA); localStorage.setItem(CLAVE, texto); }
    catch (e2) { toast("No se han podido guardar los datos"); }
    return;
  }
  try { localStorage.setItem(CLAVE_COPIA, texto); } catch (e) { /* no cabe dos veces: queda la principal */ }
}

let estado = cargar();

// Variables de la interfaz (no se guardan)
let tab = "inicio";             // pestaña abierta
let vistaAgenda = "examenes";   // "examenes", "deberes" o "planes"
let mesVista = primerDiaMes(new Date());
let diaSel = null;              // día pulsado en el calendario
let minutosElegidos = 25;
let relojFoco = null;           // el setInterval de la sesión
let enfadoHasta = 0;            // hasta cuándo Apix sigue enfadado tras volver

// Para crear identificadores únicos
function nuevoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

// Evita que un texto escrito por el usuario rompa el HTML (por ejemplo si escribe "<")
function esc(t) {
  return String(t).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

// Un número con su palabra en singular o plural: plural(1, "día", "días") → "1 día"
function plural(n, uno, varios) { return n + " " + (n === 1 ? uno : varios); }

function $(id) { return document.getElementById(id); }

// ---------- 2. FECHAS ----------
// Las fechas se guardan como texto "2026-11-05" (año-mes-día)
function fechaISO(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function hoy() { return fechaISO(new Date()); }
function horaActual() {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
function sumarDias(iso, n) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return fechaISO(d);
}
function diasEntre(a, b) {
  return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
}
function primerDiaMes(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function fechaCorta(iso) {
  return new Date(iso + "T12:00:00").toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
}
function fechaLarga(iso) {
  return new Date(iso + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
}
function fechaHoraPlan(p) { return new Date(p.fecha + "T" + p.hora + ":00"); }

// "Hoy", "Mañana", "En 5 días"...
function cuentaAtras(iso) {
  const d = diasEntre(hoy(), iso);
  if (d === 0) return "Hoy";
  if (d === 1) return "Mañana";
  if (d < 0) return "Pasado";
  return "En " + d + " días";
}

// ---------- 3. CÁLCULOS ----------
function minutosDelDia(iso) {
  let total = 0;
  for (const s of estado.sesiones) if (s.fecha === iso) total += s.min;
  return total;
}

// ---------- TIPOS DE PLAN ----------
// Un plan puede ser para estudiar (lo normal) o para otra cosa (cargar los cascos, preparar la mochila...).
// Los planes antiguos no tienen "tipo": cuentan como de estudio.
function esPlanEstudio(p) { return p.tipo !== "otro"; }

// El botón principal de un plan: "Estudiar" o "Hecho"
function botonPlan(p, textoEstudiar) {
  if (esPlanEstudio(p)) return '<button class="btn auto" data-act="empezar-plan" data-id="' + p.id + '">' + textoEstudiar + '</button>';
  return '<button class="btn auto" data-act="plan-hecho" data-id="' + p.id + '">✓ Hecho</button>';
}

// ---------- RACHA CON PROTECTOR 🛡️ ----------
// Una vez por semana (de lunes a domingo), si un día no estudias, no pierdes la racha.
// Reglas: solo salva días sueltos (el día de antes sí estudiaste) y uno por semana.
// El día salvado no suma a la racha, pero tampoco la rompe.

// Lunes de la semana de esa fecha
function lunesDe(fecha) {
  const diaSemana = new Date(fecha + "T12:00:00").getDay();   // 0 = domingo
  return sumarDias(fecha, -((diaSemana + 6) % 7));
}

// Cuenta la racha hacia atrás empezando en "dia".
// Devuelve los días estudiados y los días que salvó el protector.
function calcularRacha(dia) {
  let dias = 0;
  const salvados = [];
  const semanasUsadas = [];
  while (true) {
    if (minutosDelDia(dia) > 0) { dias++; dia = sumarDias(dia, -1); continue; }
    if (diaCongelado(dia)) { dia = sumarDias(dia, -1); continue; }   // vacaciones.js: ni suma ni resta
    // Día sin estudiar: ¿lo salva el protector? (miramos el día anterior que no sea de vacaciones)
    let antes = sumarDias(dia, -1);
    while (diaCongelado(antes)) antes = sumarDias(antes, -1);
    const semana = lunesDe(dia);
    if (minutosDelDia(antes) > 0 && !semanasUsadas.includes(semana)) {
      semanasUsadas.push(semana);
      salvados.push(dia);
      dia = antes;
      continue;
    }
    break;   // dos días seguidos sin estudiar, o ya usaste el protector esa semana
  }
  return { dias: dias, salvados: salvados };
}

// Si hoy aún no has estudiado, la racha se cuenta desde ayer
function inicioRacha() {
  return minutosDelDia(hoy()) > 0 ? hoy() : sumarDias(hoy(), -1);
}

// Días seguidos estudiando
function rachaActual() {
  return calcularRacha(inicioRacha()).dias;
}

// Días que el protector ha salvado en la racha actual
function diasSalvados() {
  const r = calcularRacha(inicioRacha());
  return r.dias ? r.salvados : [];
}

// ¿Te queda el protector de esta semana?
function protectorDisponible() {
  const lunes = lunesDe(hoy());
  return !diasSalvados().some(function (d) { return d >= lunes; });
}

// Si has perdido la racha: ¿cuántos días seguidos tenías antes?
function rachaPerdida() {
  if (rachaActual() > 0) return 0;
  return calcularRacha(sumarDias(hoy(), -2)).dias;
}

function proximosExamenes() {
  return estado.examenes
    .filter(function (e) { return e.fecha >= hoy(); })
    .sort(function (a, b) { return (a.fecha + a.hora) < (b.fecha + b.hora) ? -1 : 1; });
}

function planesDelDia(iso) {
  return estado.planes
    .filter(function (p) { return p.fecha === iso && !p.oculto; })
    .sort(function (a, b) { return a.hora < b.hora ? -1 : 1; });
}

function proximosPlanes() {
  const ahora = hoy();
  return estado.planes
    .filter(function (p) { return p.fecha >= ahora && !p.hecho; })
    .sort(function (a, b) { return (a.fecha + a.hora) < (b.fecha + b.hora) ? -1 : 1; });
}

// Los planes ya van por orden: junta los del mismo día debajo de "Hoy", "Mañana", "viernes, 25 de diciembre"…
function agruparPorDia(planes) {
  const grupos = [];
  for (const p of planes) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.fecha === p.fecha) { ultimo.lista.push(p); continue; }
    const dias = diasEntre(hoy(), p.fecha);
    grupos.push({ fecha: p.fecha, titulo: dias === 0 ? "Hoy" : dias === 1 ? "Mañana" : fechaLarga(p.fecha), lista: [p] });
  }
  return grupos;
}

// Lo anterior de la Agenda (se puede eliminar todo de una vez)
function planesAnteriores() {
  return estado.planes.filter(function (p) { return p.fecha < hoy() && !p.oculto; }).sort(function (a, b) { return (a.fecha + a.hora) < (b.fecha + b.hora) ? 1 : -1; });
}
function deberesHechos() {
  return (estado.deberes || []).filter(function (d) { return d.hecho; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
}
function examenesPasados() {
  return estado.examenes.filter(function (e) { return e.fecha < hoy(); }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
}

// que = "planes", "deberes" o "examenes"
function eliminarAnteriores(que) {
  if (que === "deberes") estado.deberes = estado.deberes.filter(function (d) { return !d.hecho; });
  if (que === "examenes") {
    // La recuperación se queda, pero sin fecha. Las notas también se quedan
    for (const e of examenesPasados()) { const recu = recuDelExamen(e.id); if (recu) recu.examenId = null; }
    estado.examenes = estado.examenes.filter(function (e) { return e.fecha >= hoy(); });
  }
  if (que === "planes") {
    // Los cumplidos dan puntos: se esconden en vez de borrarse, para que no bajes de rango
    for (const p of planesAnteriores()) if (p.hecho) p.oculto = true;
    estado.planes = estado.planes.filter(function (p) { return p.fecha >= hoy() || p.hecho; });
  }
}

// Estado de un plan: cumplido, no cumplido o pendiente
function estadoPlan(p) {
  if (p.hecho) return { texto: "Cumplido", clase: "ok" };
  // Damos 1 hora de margen antes de decir que no lo cumpliste
  if (fechaHoraPlan(p).getTime() + 3600000 < Date.now()) return { texto: "No cumplido", clase: "mal" };
  return { texto: "Pendiente", clase: "pend" };
}

// Asignaturas de la ESO y Bachillerato (salen en el desplegable)
const ASIGNATURAS = {
  "ESO": [
    "Lengua Castellana y Literatura", "Matemáticas", "Inglés", "Geografía e Historia",
    "Biología y Geología", "Física y Química", "Tecnología y Digitalización", "Educación Física",
    "Música", "Educación Plástica, Visual y Audiovisual", "Francés", "Latín",
    "Economía y Emprendimiento", "Filosofía", "Valores Cívicos y Éticos", "Religión", "Digitalización", "Tutoría"
  ],
  "Bachillerato": [
    "Lengua Castellana y Literatura", "Inglés", "Filosofía", "Educación Física", "Francés", "Latín", "Religión", "Tutoría",
    "Matemáticas I", "Matemáticas II", "Matemáticas Aplicadas a las CCSS", "Física", "Química",
    "Biología", "Geología y Ciencias Ambientales", "Dibujo Técnico", "Tecnología e Ingeniería",
    "Historia de España", "Historia de la Filosofía", "Historia del Mundo Contemporáneo",
    "Historia del Arte", "Geografía", "Griego", "Economía",
    "Empresa y Diseño de Modelos de Negocio", "Literatura Universal", "Dibujo Artístico"
  ]
};

// Desplegable de asignaturas. Si eliges "Otra…", aparece una caja para escribirla.
// Grupos que salen en el desplegable según lo que estudias
//   Primero "Mis asignaturas"; luego ESO y/o Bachillerato (en FP solo las tuyas)
function gruposAsignaturas() {
  const grupos = {};
  const mias = misAsignaturasDeVerdad();
  if (mias.length) grupos["Mis asignaturas"] = mias;
  const nivel = estado.nivel || "todos";
  if (nivel === "eso" || nivel === "todos") grupos["ESO"] = ASIGNATURAS["ESO"];
  if (nivel === "bachillerato") grupos["Bachillerato"] = ASIGNATURAS["Bachillerato"];
  if (nivel === "todos") grupos["Bachillerato"] = ASIGNATURAS["Bachillerato"].filter(function (a) { return !ASIGNATURAS["ESO"].includes(a); });   // sin repetir
  return grupos;
}

function selectorAsig(id, valor) {
  const grupos = gruposAsignaturas();
  let conocidas = [];
  for (const g in grupos) conocidas = conocidas.concat(grupos[g]);
  const esOtra = valor && !conocidas.includes(valor);
  let html = '<select id="' + id + '" data-cambio="asig-otra">';
  html += '<option value="">Sin asignatura</option>';
  for (const grupo in grupos) {
    html += '<optgroup label="' + grupo + '">';
    for (const a of grupos[grupo]) {
      html += '<option value="' + esc(a) + '"' + (a === valor ? ' selected' : '') + '>' + esc(a) + '</option>';
    }
    html += '</optgroup>';
  }
  html += '<option value="otra"' + (esOtra ? ' selected' : '') + '>Otra…</option></select>';
  html += '<input id="' + id + 'Otra" placeholder="Escribe la asignatura" maxlength="40" value="' + (esOtra ? esc(valor) : '') + '"' + (esOtra ? '' : ' hidden') + '>';
  return html;
}

// Lee la asignatura elegida (del desplegable o de la caja "Otra")
function leerAsig(id) {
  const elegida = $(id).value;
  if (elegida === "otra") {
    const nueva = $(id + "Otra").value.trim();
    anadirMiAsignatura(nueva);   // la guardamos para que salga en la lista la próxima vez
    return nueva;
  }
  return elegida;
}

// Añade una asignatura a "Mis asignaturas" (si no estaba ya)
function anadirMiAsignatura(nombre) {
  if (!nombre || esPalabraTodas(nombre)) return false;   // "Todas" no es una asignatura (boletin.js)
  estado.misAsignaturas = estado.misAsignaturas || [];
  const yaEsta = estado.misAsignaturas.some(function (a) { return a.toLowerCase() === nombre.toLowerCase(); });
  if (yaEsta) return false;
  estado.misAsignaturas.push(nombre);
  return true;
}


// ---------- COPIA DE SEGURIDAD (lógica) ----------
// Cuántas cosas importantes hay ahora. Se apunta al hacer una copia, para saber después qué es nuevo
function cosasDeLaCopia(e) {
  return { notas: e.notas.length, examenes: e.examenes.length, tarjetas: e.tarjetas.length };
}

// Lo que tienes nuevo desde la última copia, en texto: "4 notas y 12 tarjetas".
// Devuelve "" si aún es poco, si dijiste "Ahora no" hace menos de 2 semanas o si has quitado el aviso
const COSAS_PARA_AVISAR = 10;
function cosasSinCopia(e, fechaHoy) {
  const c = e.copia;
  if (c.noRecordar) return "";
  if (c.ultimoAviso && diasEntre(c.ultimoAviso, fechaHoy) < 14) return "";
  const ahora = cosasDeLaCopia(e);
  const antes = c.cosas || { notas: 0, examenes: 0, tarjetas: 0 };
  const notas = Math.max(0, ahora.notas - antes.notas);
  const examenes = Math.max(0, ahora.examenes - antes.examenes);
  const tarjetas = Math.max(0, ahora.tarjetas - antes.tarjetas);
  if (notas + examenes + tarjetas < COSAS_PARA_AVISAR) return "";

  const partes = [];
  if (notas) partes.push(plural(notas, "nota", "notas"));
  if (examenes) partes.push(plural(examenes, "examen", "exámenes"));
  if (tarjetas) partes.push(plural(tarjetas, "tarjeta", "tarjetas"));
  const ultima = partes.pop();
  return partes.length ? partes.join(", ") + " y " + ultima : ultima;
}
