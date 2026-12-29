// =====================================================
// APIX STUDY · LA MUDANZA
// La app se ha mudado de abdelah844.github.io/apex-study a apixstudy.pages.dev.
// Los datos se guardan en cada dirección por separado, así que hay que llevarlos con una copia.
//   - En la dirección vieja: tarjeta en Inicio y los 6 pasos.
//   - En la nueva: la primera vez, Apix pregunta si ya usabas la app.
// El mismo código está en las dos: miramos la dirección para saber en cuál estamos.
// =====================================================

const DIRECCION_NUEVA = "https://apixstudy.pages.dev/";
const CLAVE_MUDANZA = "apex-study-mudanza";   // va aparte de los datos: no se copia a la app nueva

function esCasaVieja() { return location.hostname === "abdelah844.github.io"; }
function esCasaNueva() { return location.hostname === "apixstudy.pages.dev"; }

// La dirección que se comparte: desde la vieja, siempre la nueva
function direccionApp() {
  if (esCasaVieja()) return DIRECCION_NUEVA;
  return location.origin + location.pathname.replace("index.html", "");
}

// ---------- POR DÓNDE VAS ----------
// paso: del 1 al 7 (7 = terminada) · luego: hasta qué día no enseñar la tarjeta · parados: si ya no llegan avisos aquí
function leerMudanza() {
  const m = { paso: 1, luego: "", parados: false };
  try { Object.assign(m, JSON.parse(localStorage.getItem(CLAVE_MUDANZA))); } catch (e) { /* empezamos de cero */ }
  return m;
}
function guardarMudanza(cambios) {
  try { localStorage.setItem(CLAVE_MUDANZA, JSON.stringify(Object.assign(leerMudanza(), cambios))); } catch (e) { /* no pasa nada */ }
}

// avisos.js lo mira antes de programar nada: si no, volverían a llegar avisos repetidos
function avisosParados() { return esCasaVieja() && leerMudanza().parados; }

// ---------- TARJETA DE INICIO (solo en la dirección vieja) ----------
function tarjetaMudanza() {
  if (!esCasaVieja()) return "";
  const m = leerMudanza();
  if (m.luego > hoy()) return "";
  if (m.paso > 6) {
    return '<div class="card stack tight mudanza"><p class="label">Nos hemos mudado</p><h2>Ya tienes la app nueva</h2>' +
      '<p>Esta ya no la necesitas. Lo que apuntes aquí no sale en la nueva.</p>' +
      '<a class="btn" href="' + DIRECCION_NUEVA + '" target="_blank" rel="noopener">Abrir la app nueva</a>' +
      '<button class="btn-txt" data-act="ver-mudanza">Ver los pasos</button></div>';
  }
  return '<div class="card stack tight mudanza"><p class="label">Nos hemos mudado</p><h2>Apix Study tiene casa nueva</h2>' +
    '<p>Tus datos están solo en este móvil. Te ayudo a llevártelos en 5 minutos.</p>' +
    '<button class="btn" data-act="ver-mudanza">' + (m.paso > 1 ? 'Seguir con la mudanza' : 'Empezar la mudanza') + '</button>' +
    '<button class="btn-txt" data-act="mudanza-luego">Ahora no</button></div>';
}

// ---------- LOS 6 PASOS ----------
function textoAnadirInicio() {
  const esApple = /iPhone|iPad/.test(navigator.userAgent);
  if (esApple) return "En Safari: botón Compartir → «Añadir a pantalla de inicio». Si no sale, abre antes " + "apixstudy.pages.dev en Safari.";
  return "En Chrome: menú ⋮ → «Añadir a pantalla de inicio» o «Instalar aplicación».";
}

function hojaMudanza() {
  const m = leerMudanza();
  const hecho = '<button class="btn-sec full" data-act="mudanza-hecho">Hecho</button>';
  const pasos = [
    ["Guarda tu copia", "Es un archivo con todos tus datos. Se queda en Descargas.", '<button class="btn-sec full" data-act="mudanza-copia">Guardar copia</button>'],
    ["Abre la app nueva", "apixstudy.pages.dev", '<a class="btn-sec full" data-act="mudanza-abrir" href="' + DIRECCION_NUEVA + '" target="_blank" rel="noopener">Abrir la app nueva</a>'],
    ["Añádela a la pantalla de inicio", textoAnadirInicio(), hecho],
    ["Ábrela desde el icono y recupera la copia", "Pulsa «Recuperar mi copia» y elige el archivo apix-study-copia.", hecho],
    ["Activa los avisos en la nueva", "En la nueva: Ajustes → Avisos.", hecho],
    ["Mira que está todo y borra la vieja", "Antes, para los avisos de aquí para que no te lleguen dos veces.", '<button class="btn-sec full" data-act="mudanza-parar">Parar los avisos de aquí</button>']
  ];
  const lista = pasos.map(function (p, i) {
    const n = i + 1, ya = n < m.paso, aqui = n === m.paso;
    return '<div class="paso-mud ' + (ya ? "ya" : aqui ? "aqui" : "") + '"><i>' + (ya ? "✓" : n) + '</i><div class="grow"><b>' + p[0] + '</b>' +
      (aqui ? '<span class="muted small">' + p[1] + '</span>' + p[2] : '') +
      (ya && n === 1 ? '<button class="btn-txt" data-act="mudanza-copia">Guardar otra vez</button>' : '') + '</div></div>';
  }).join("");
  abrirHoja('<div class="row between"><h2>La mudanza</h2><button class="btn-txt" data-act="cerrar-hoja">Cerrar</button></div>' +
    '<div class="card">' + lista + '</div>' +
    (m.parados ? '<p class="small">Los avisos de esta app están parados. <button class="btn-txt" data-act="mudanza-reactivar">Volver a activarlos</button></p>' : '') +
    '<p class="muted small">' + (m.paso > 6 ? 'Ya puedes borrar esta app si has visto tus datos en la nueva.' : 'No borres esta app hasta ver tus datos en la nueva. Si apuntas algo aquí después del paso 1, guarda la copia otra vez.') + '</p>');
}

// ---------- LA PREGUNTA (solo en la dirección nueva, la primera vez) ----------
function preguntarSiYaUsabas() {
  mostrarCapa('<div class="msg">' + apixSVG("contento", "xl") + '<h1>¡Hola! Soy Apix</h1><p>¿Ya usabas Apix Study en la dirección de antes?</p>' +
    '<button class="btn" data-act="importar">Recuperar mi copia</button>' +
    '<button class="btn-sec full" data-act="soy-nuevo">Soy nuevo</button>' + ENTRADA_COPIA +
    '<p class="muted small">La copia es el archivo que guardaste en la app vieja.</p></div>');
}

async function pararAvisosAqui() {
  // Si nunca diste permiso, no hay avisos que parar
  if (permisoAvisos() === "granted" && !(await cancelarAvisoNube(null))) { toast("No se han podido parar. Mira tu conexión y prueba otra vez"); return; }
  guardarMudanza({ paso: 7, parados: true });
  hojaMudanza();
  pintar();
  toast("Avisos parados en esta app");
}

const ACCIONES_MUDANZA = {
  "ver-mudanza": function () { hojaMudanza(); },
  "mudanza-luego": function () { guardarMudanza({ luego: sumarDias(hoy(), 3) }); pintar(); },
  "mudanza-copia": function () {
    exportarDatos();   // ajustes.js
    guardarMudanza({ paso: Math.max(2, leerMudanza().paso) });
    hojaMudanza();
  },
  "mudanza-abrir": function () { guardarMudanza({ paso: 3 }); setTimeout(hojaMudanza, 300); },   // el enlace lo abre el navegador
  "mudanza-hecho": function () { guardarMudanza({ paso: leerMudanza().paso + 1 }); hojaMudanza(); },
  "mudanza-parar": function () { pararAvisosAqui(); },
  "mudanza-reactivar": function () {
    guardarMudanza({ parados: false });
    olvidarAvisosGuardados();   // ajustes.js
    programarTodosNube();
    hojaMudanza();
    toast("Avisos activados otra vez aquí");
  },
  "soy-nuevo": function () { abrirBienvenida(); }
};
