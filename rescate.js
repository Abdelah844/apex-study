// =====================================================
// APIX STUDY · RESCATE
// Lo que se ve cuando algo va mal con los datos:
//   - Al abrir: si estaban estropeados, Apix cuenta qué ha pasado.
//   - Si una pantalla no se puede pintar: explicación y dos botones, en vez de quedarse en blanco.
// =====================================================

// ---------- 1. AL ABRIR ----------
// problemaAlCargar lo pone cargar() en datos.js
function contarProblema() {
  const textos = {
    copia: ["Tus datos están a salvo", "Los datos guardados se habían estropeado, así que he usado la <b>copia automática</b> del móvil. Mira que esté todo."],
    quitados: ["Faltan algunas cosas", "Una parte de tus datos estaba estropeada y no se puede leer. Lo demás sigue aquí."],
    perdido: ["No puedo leer tus datos", "Estaban estropeados y no había copia automática. Si tienes una <b>copia de seguridad</b>, recupérala ahora."]
  };
  const t = textos[problemaAlCargar];
  mostrarCapa('<div class="msg">' + apixSVG("cuida", "lg") + '<p class="label">Apix · Tus datos</p>' +
    '<h1>' + t[0] + '</h1><p>' + t[1] + '</p>' +
    (problemaAlCargar === "copia" ? "" : '<p class="muted small">No he borrado lo estropeado: está guardado aparte.</p>') +
    '<button class="btn" data-act="problema-visto">' + (problemaAlCargar === "copia" ? "Entendido" : "Seguir") + '</button>' +
    (problemaAlCargar === "copia" ? "" : '<button class="btn-sec full" data-act="importar">Recuperar una copia</button>' +
      '<button class="btn-txt" data-act="guardar-danado">Guardar lo estropeado en un archivo</button>' + ENTRADA_COPIA) + '</div>');
}

// El selector de archivos de "Recuperar una copia" (lo lee ajustes.js)
const ENTRADA_COPIA = '<input type="file" id="archivoCopia" accept=".json,application/json" hidden>';

// ---------- 2. SI UNA PANTALLA NO SE PUEDE PINTAR ----------
function pintarRescate(error) {
  console.error(error);
  $("app").innerHTML = '<div class="card stack rescate"><h1>Algo ha fallado</h1>' +
    '<p>No he podido abrir esta pantalla, pero <b>tus datos siguen en el móvil</b>.</p>' +
    '<p class="muted small">1. Guarda tus datos.<br>2. Cierra la app y ábrela otra vez.<br>3. Si sigue igual, recupera una copia.</p>' +
    '<button class="btn" data-act="exportar">Guardar mis datos</button>' +
    '<button class="btn-sec full" data-act="importar">Recuperar una copia</button>' + ENTRADA_COPIA +
    '<p class="muted small">Error: ' + esc(error && error.message) + '</p></div>';
}

// ¿Se abren todas las pestañas? Se mira antes de dar por buena una copia
function pantallasFuncionan() {
  try {
    for (const cual of ["inicio", "estudiar", "horario", "agenda", "progreso"]) pintarPestana(cual);
    return true;
  } catch (e) { return false; }
}

// Al eliminar tus datos se elimina todo, también lo que no se ve
function borrarCopiasOcultas() {
  localStorage.removeItem(CLAVE_COPIA);
  localStorage.removeItem(CLAVE_DANADO);
}

const ACCIONES_RESCATE = {
  "problema-visto": function () {
    cerrarCapa();
    guardar();   // deja bien los datos del móvil
    abrirLoQueToque();
  },
  "guardar-danado": function () {
    descargarTexto(localStorage.getItem(CLAVE_DANADO) || "", "apix-study-datos-estropeados-" + hoy() + ".txt");
    toast("Guardado en Descargas");
  }
};
