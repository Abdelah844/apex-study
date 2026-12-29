// =====================================================
// APIX STUDY · SESIÓN DE ESTUDIO Y DESCANSOS
// Pantalla de concentración, fin de la sesión y descansos Pomodoro.
// =====================================================

// ---------- PANTALLA ENCENDIDA ----------
// Mientras estudias, pedimos al móvil que no apague la pantalla solo (Wake Lock).
// Si se apagara sola, el móvil avisaría a la app igual que si salieras a otra app,
// y Apix pensaría que te has ido.
let bloqueoPantalla = null;
let estadoPantalla = "";   // qué ha pasado al pedirlo (se enseña en la pantalla de estudio)
async function pedirPantallaEncendida() {
  if (!("wakeLock" in navigator)) {
    estadoPantalla = "⚠️ Tu móvil no puede mantener la pantalla encendida desde la app. Actualiza el sistema o súbele el tiempo de bloqueo automático.";
    pintarEstadoPantalla();
    return;
  }
  if (bloqueoPantalla) return;
  try {
    bloqueoPantalla = await navigator.wakeLock.request("screen");
    estadoPantalla = "🔆 Pantalla siempre encendida mientras estudias";
    bloqueoPantalla.addEventListener("release", function () { bloqueoPantalla = null; });
  } catch (e) {
    bloqueoPantalla = null;   // el móvil no lo deja (por ejemplo, con ahorro de batería)
    estadoPantalla = "⚠️ Tu móvil no ha dejado mantener la pantalla encendida (" + e.name + "). Quita el ahorro de batería o súbele el tiempo de bloqueo automático.";
  }
  pintarEstadoPantalla();
}
function pintarEstadoPantalla() {
  if ($("focoPantalla")) $("focoPantalla").textContent = estadoPantalla;
}
function soltarPantalla() {
  if (bloqueoPantalla) bloqueoPantalla.release();
  bloqueoPantalla = null;
}

// ---------- 6. SESIÓN DE ESTUDIO ----------
function empezarSesion(objetivo, asignatura, minutos, planId) {
  estado.sesionActual = {
    objetivo: objetivo, asignatura: asignatura, min: minutos, planId: planId || null,
    inicio: Date.now(), fin: Date.now() + minutos * 60000, distracciones: 0
  };
  dejarDeInsistir(planId);   // insistir.js
  guardar();
  abrirFoco();
}

function abrirFoco() {
  const s = estado.sesionActual;
  $("tabs").hidden = true;
  $("foco").hidden = false;
  $("foco").innerHTML = '<div class="in">' +
    '<p class="label">Estudiando' + (s.asignatura ? ' · ' + esc(s.asignatura) : '') + '</p>' +
    '<p class="objetivo">' + esc(s.objetivo) + '</p>' +
    '<div id="focoApix"></div>' +
    '<div class="bocadillo"><p id="focoFrase"></p></div>' +
    '<div class="anillo"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="fondo"/><circle cx="50" cy="50" r="44" class="avance" id="focoAnillo" stroke-dasharray="276.5" stroke-dashoffset="0"/></svg><span class="t num" id="focoReloj">--:--</span></div>' +
    '<p class="muted small" id="focoSalidas"></p>' +
    '<p class="muted small" id="focoPantalla"></p>' +
    '<button class="btn-txt" id="focoNoSali" data-act="no-he-salido" hidden>No he salido, se apagó la pantalla</button>' +
    '<button class="btn-txt" data-act="ver-sonidos">🎵 Sonido de fondo' + (estado.sonido && estado.sonido !== "nada" ? ": " + SONIDOS[estado.sonido].nombre : "") + '</button>' +
    '<div id="focoSonidos" hidden>' + botonesSonido() + '</div>' +
    '<button class="btn" id="focoSeguir" data-act="seguir-estudiando" hidden>▶ Seguir estudiando</button>' +
    '<button class="btn-txt" id="focoPausar" data-act="pausar"></button>' +
    '<button class="btn-sec" data-act="rendirse">Me rindo</button></div>';
  focoHumor = "";
  pedirPantallaEncendida();
  sonar(estado.sonido || "nada");
  actualizarFoco();
  clearInterval(relojFoco);
  relojFoco = setInterval(actualizarFoco, 1000);   // se repite cada segundo
}

let focoHumor = "";
let rondasSeguidas = 0;   // sesiones seguidas (cada 4, el descanso es largo)
function ponerApixFoco(humor, frase) {
  if (humor !== focoHumor) { $("focoApix").innerHTML = apixSVG(humor, "lg"); focoHumor = humor; }
  if ($("focoFrase").textContent !== frase) $("focoFrase").textContent = frase;
}

// Se ejecuta cada segundo mientras estudias
function actualizarFoco() {
  const s = estado.sesionActual;
  if (!s) return;
  if (s.pausa) { actualizarPausa(); return; }
  pintarBotonPausa();
  const total = s.min * 60;
  const restantes = Math.max(0, Math.round((s.fin - Date.now()) / 1000));
  const pasados = total - restantes;

  if (restantes <= 0) { terminarSesion(); return; }

  // Reloj mm:ss y anillo
  const m = Math.floor(restantes / 60);
  const seg = restantes % 60;
  $("focoReloj").textContent = String(m).padStart(2, "0") + ":" + String(seg).padStart(2, "0");
  $("focoAnillo").setAttribute("stroke-dashoffset", (276.5 * pasados / total).toFixed(1));
  $("focoSalidas").textContent = s.distracciones ? "Has salido " + s.distracciones + (s.distracciones === 1 ? " vez" : " veces") : "";

  // Qué dice Apix
  if (Date.now() < enfadoHasta) {
    ponerApixFoco("enfadado", "¡Te he visto salir! Vuelve a tu objetivo 😠");
  } else if (pasados < 8) {
    ponerApixFoco("anima", "¡Vamos! A por «" + s.objetivo + "» 💪");
  } else if (restantes <= 60) {
    ponerApixFoco("anima", "¡Último minuto! Aguanta, ya casi lo tienes.");
  } else if (pasados >= total / 2 && pasados < total / 2 + 60) {
    ponerApixFoco("anima", "¡Ya llevas la mitad! No lo dejes ahora.");
  } else {
    const indice = Math.floor(pasados / 300);     // cambia cada 5 minutos
    ponerApixFoco("estudia", FRASES_ESTUDIO[indice % FRASES_ESTUDIO.length]);
  }
}

// ---------- PAUSA ----------
// 5 minutos de pausa por cada 25 de estudio (en una sesión de 25 min: 5; de 50: 10).
// Mientras dura, el reloj se para y salir de la app no cuenta como distracción.
function pausaPermitida(s) { return Math.ceil(s.min / 25) * 5 * 60000; }      // en milisegundos
function pausaQueQueda(s) { return Math.max(0, pausaPermitida(s) - (s.pausaUsada || 0)); }

function pintarBotonPausa() {
  const s = estado.sesionActual;
  const boton = $("focoPausar");
  if (!s || !boton) return;
  const quedan = Math.floor(pausaQueQueda(s) / 60000);
  boton.hidden = quedan < 1 || !!s.pausa;
  boton.textContent = "⏸ Pausa (te quedan " + quedan + " min)";
  $("focoSeguir").hidden = !s.pausa;
}

function pausar() {
  const s = estado.sesionActual;
  if (!s || s.pausa || pausaQueQueda(s) < 60000) return;
  s.pausa = { inicio: Date.now(), fin: Date.now() + pausaQueQueda(s) };
  guardar();
  // Si cierras la app, Apix te avisa desde la nube cuando se acabe la pausa
  avisoNube("pausa", new Date(s.pausa.fin), "Apix ⏸", "Se acabó la pausa. ¡Vuelve a «" + s.objetivo + "»!");
  actualizarFoco();
}

// Sigue el estudio. El reloj se mueve hacia delante lo que has estado en pausa,
// así esos minutos no cuentan para la XP ni para la racha.
// porTiempo = true si la pausa se ha acabado sola
function seguirEstudiando(porTiempo) {
  const s = estado.sesionActual;
  if (!s || !s.pausa) return;
  // Si vuelves más de 10 segundos tarde, cuenta como una salida
  const tarde = Date.now() - s.pausa.fin > 10000;
  const ahora = Math.min(Date.now(), s.pausa.fin);
  const duracion = ahora - s.pausa.inicio;
  s.fin += duracion;
  s.pausaUsada = (s.pausaUsada || 0) + duracion;
  s.pausa = null;
  if (tarde) { s.distracciones++; enfadoHasta = Date.now() + 4000; }
  guardar();
  if (porTiempo) {
    vibrar([200, 100, 200]);
    mostrarAviso("Apix ⏸", "Se acabó la pausa. ¡Vuelve a «" + s.objetivo + "»!", "pausa");
  } else {
    cancelarAvisoNube("pausa");
  }
  actualizarFoco();
}

function actualizarPausa() {
  const s = estado.sesionActual;
  const restantes = Math.max(0, Math.round((s.pausa.fin - Date.now()) / 1000));
  if (restantes <= 0) { seguirEstudiando(true); return; }
  pintarBotonPausa();
  $("focoReloj").textContent = String(Math.floor(restantes / 60)).padStart(2, "0") + ":" + String(restantes % 60).padStart(2, "0");
  ponerApixFoco("descanso", restantes <= 30 ? "¡Se acaba la pausa! Prepárate para volver." : "En pausa ⏸ El reloj está parado. Vuelve antes de que se acabe la cuenta atrás.");
}

// "▶ 25 min ya": empieza al momento con la asignatura de la última sesión
function estudioRapido() {
  const ultima = estado.sesiones.slice().reverse().find(function (x) { return !x.tipo; });
  empezarSesion("Estudio libre", ultima ? ultima.asignatura : "", 25, null);
  estado.sesionActual.rapida = true;
  guardar();
}

// Guarda lo que has aprendido en la última sesión (y en las rápidas, lo usa como objetivo)
function guardarAprendido() {
  const texto = $("finAprendido").value.trim().slice(0, 200);
  if (!texto) return;
  const ultima = estado.sesiones[estado.sesiones.length - 1];
  ultima.aprendido = texto;
  if (ultima.objetivo === "Estudio libre") ultima.objetivo = texto.slice(0, 60);
  guardar();
  $("cajaAprendido").innerHTML = '<p class="small">✓ Apuntado en tu diario: «' + esc(texto) + '»</p>';
}

function terminarSesion() {
  clearInterval(relojFoco);
  const s = estado.sesionActual;
  const xpAntes = xpTotal();
  estado.sesiones.push({ fecha: hoy(), hora: horaActual(), min: s.min, objetivo: s.objetivo, asignatura: s.asignatura, distracciones: s.distracciones, rapida: s.rapida || undefined });

  // El plan queda cumplido: el de esta sesión, o el primero pendiente de hoy
  let plan = estado.planes.find(function (p) { return p.id === s.planId; });
  if (!plan) plan = planesDelDia(hoy()).find(function (p) { return !p.hecho && esPlanEstudio(p); });
  if (s.corta) plan = null;   // "Solo 5 minutos": cuenta el tiempo, pero no el plan
  if (plan) { plan.hecho = true; cancelarAvisosPlan(plan.id); }
  const botonesClase = s.clase ? claseEstudiada() : "";   // profe.js: la segunda parte de la clase
  const textoRecu = temasDeLaSesion(s) || temaPauDeLaSesion(s);   // recuperaciones.js y pau.js: marcan el tema

  estado.sesionActual = null;
  rondasSeguidas++;
  estado.mejorRacha = Math.max(estado.mejorRacha, rachaActual());
  guardar();
  programarResumenSemana();   // el resumen del domingo, con los minutos de hoy
  programarAvisoRacha();      // hoy ya has estudiado: preparamos el aviso de mañana
  cerrarFoco();
  confeti();
  vibrar([120, 60, 120]);
  mostrarAviso("Apix 🎉", (s.corta ? "¡Ya has empezado! " : "¡Objetivo cumplido! ") + s.min + " min de " + s.objetivo + ".");

  let extra = s.distracciones ? "Saliste " + s.distracciones + (s.distracciones === 1 ? " vez" : " veces") + ". La próxima, a por 0." : "¡Sin salir ni una vez! Eres una máquina.";
  if (plan) extra = "Has cumplido tu palabra. " + extra;
  if (s.corta) extra = "Era lo más difícil. ¿Sigues un rato?";
  const xpGanada = xpTotal() - xpAntes;
  const subida = comprobarSubida();   // "¡Subes a Oro I!" o ""
  mostrarCapa('<div class="msg">' + apixSVG("campeon", "xl") + '<p class="label">Sesión completada</p><h1>' + (s.corta ? 'Ya has empezado' : '¡Objetivo cumplido!') + '</h1>' +
    '<p><b>' + esc(s.min) + ' min</b> de «' + esc(s.objetivo) + '»</p><p class="muted">' + extra + '</p>' +
    (textoRecu ? '<p class="small">' + esc(textoRecu) + '</p>' : '') +
    '<p class="big-num">🔥 ' + rachaActual() + ' ' + (rachaActual() === 1 ? "día" : "días") + '</p>' +
    '<p><span class="pill ok">+' + xpGanada + ' XP</span>' + (xpGanada === 0 ? ' <span class="muted small">(ya llegaste al máximo de hoy)</span>' : '') + '</p>' +
    (subida ? '<p class="subida">' + subida + '</p>' : '') +
    (s.corta ? '' : '<div id="cajaAprendido" class="stack tight" style="width:100%;text-align:left">' +
      '<label class="f">¿Qué has aprendido? <span class="muted">(una frase, opcional)</span>' +
      '<input id="finAprendido" maxlength="200" placeholder="Ej: cómo calcular la máscara de una subred"></label>' +
      '<button class="btn-sec full" data-act="guardar-aprendido">Apuntar en mi diario</button></div>') +
    (s.corta ? botonesSoloCinco(s.planId) : botonesClase || botonesDescanso(s)) + '</div>');
}

// =====================================================
// DESCANSOS POMODORO
// Después de cada sesión, 5 minutos de descanso. Cada 4 sesiones, 15.
// Al acabar el descanso, Apix te llama para seguir (aunque la app esté cerrada).
// =====================================================
function minutosDescanso() { return rondasSeguidas % 4 === 0 ? 15 : 5; }

function botonesDescanso(s) {
  const min = minutosDescanso();
  return '<button class="btn" data-act="empezar-descanso" data-min="' + min + '" data-objetivo="' + esc(s.objetivo) + '" data-asig="' + esc(s.asignatura || "") + '" data-estudio="' + s.min + '">☕ Descanso de ' + min + ' min</button>' +
    (min === 15 ? '<p class="muted small">Llevas 4 sesiones seguidas: te toca un descanso largo 💜</p>' : '') +
    '<button class="btn-sec full" data-act="terminar-por-hoy">Terminar por hoy</button>';
}

function empezarDescanso(min, objetivo, asignatura, minEstudio) {
  estado.descanso = { fin: Date.now() + min * 60000, min: min, objetivo: objetivo, asignatura: asignatura, minEstudio: minEstudio };
  guardar();
  cerrarCapa();
  // Aviso desde la nube por si cierras la app durante el descanso
  avisoNube("descanso", new Date(estado.descanso.fin), "Apix ☕", "¡Se acabó el descanso! Vuelve a «" + objetivo + "».");
  abrirDescanso();
}

function abrirDescanso() {
  $("tabs").hidden = true;
  $("foco").hidden = false;
  $("foco").innerHTML = '<div class="in">' +
    '<p class="label">Descanso</p><p class="objetivo">☕ ' + estado.descanso.min + ' minutos</p>' +
    '<div id="focoApix"></div>' +
    '<div class="bocadillo"><p id="focoFrase"></p></div>' +
    '<div class="anillo descanso"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="fondo"/><circle cx="50" cy="50" r="44" class="avance" id="focoAnillo" stroke-dasharray="276.5" stroke-dashoffset="0"/></svg><span class="t num" id="focoReloj">--:--</span></div>' +
    '<button class="btn-sec" data-act="saltar-descanso">Saltar descanso</button></div>';
  focoHumor = "";
  ponerApixFoco("descanso", "Respira, bebe agua y estira las piernas. Nada de redes, que luego cuesta volver 😉");
  actualizarDescanso();
  clearInterval(relojFoco);
  relojFoco = setInterval(actualizarDescanso, 1000);
}

function actualizarDescanso() {
  const d = estado.descanso;
  if (!d) return;
  const total = d.min * 60;
  const restantes = Math.max(0, Math.round((d.fin - Date.now()) / 1000));
  if (restantes <= 0) { terminarDescanso(true); return; }
  $("focoReloj").textContent = String(Math.floor(restantes / 60)).padStart(2, "0") + ":" + String(restantes % 60).padStart(2, "0");
  $("focoAnillo").setAttribute("stroke-dashoffset", (276.5 * (total - restantes) / total).toFixed(1));
  if (restantes <= 30) ponerApixFoco("anima", "¡Últimos segundos! Prepárate para volver.");
}

// porTiempo = true si el descanso acabó solo; false si lo has saltado
function terminarDescanso(porTiempo) {
  clearInterval(relojFoco);
  const d = estado.descanso;
  estado.descanso = null;
  guardar();
  if (!porTiempo) cancelarAvisoNube("descanso");
  else mostrarAviso("Apix ☕", "¡Se acabó el descanso! Vuelve a «" + d.objetivo + "».", "descanso");
  cerrarFoco();
  mostrarCapa('<div class="msg">' + apixSVG("anima", "xl") + '<p class="label">Apix</p><h1>¡Vuelta al estudio!</h1>' +
    '<p>¿Otra sesión de «' + esc(d.objetivo) + '»?</p>' +
    '<button class="btn" data-act="otra-sesion" data-objetivo="' + esc(d.objetivo) + '" data-asig="' + esc(d.asignatura || "") + '" data-min="' + d.minEstudio + '">Otra sesión de ' + d.minEstudio + ' min</button>' +
    '<button class="btn-sec full" data-act="terminar-por-hoy">Terminar por hoy</button></div>');
}

function cerrarFoco() {
  pararSonido();
  soltarPantalla();
  $("foco").hidden = true;
  $("foco").innerHTML = "";
  $("tabs").hidden = false;
  pintar();
}

// Si sales de la app mientras estudias, Apix lo nota
document.addEventListener("visibilitychange", function () {
  if (!estado.sesionActual) return;
  if (estado.sesionActual.pausa) {   // en pausa puedes salir sin que cuente
    if (!document.hidden) actualizarFoco();
    return;
  }
  if (document.hidden) {
    estado.sesionActual.distracciones++;
    guardar();
    const quedan = Math.max(1, Math.round((estado.sesionActual.fin - Date.now()) / 60000));
    mostrarAviso("Apix 😠", "¡Vuelve a estudiar! Te quedan " + quedan + " min de «" + estado.sesionActual.objetivo + "».");
  } else {
    enfadoHasta = Date.now() + 4000;   // 4 segundos enfadado
    pedirPantallaEncendida();          // al salir, el móvil la suelta: la volvemos a pedir
    actualizarFoco();
    // Durante 15 segundos puedes decir que no saliste (la pantalla se apagó sola)
    const boton = $("focoNoSali");
    if (boton) {
      boton.hidden = false;
      clearTimeout(boton.temporizador);
      boton.temporizador = setTimeout(function () { boton.hidden = true; }, 15000);
    }
  }
});

// "No he salido": quitamos esa salida y Apix deja de estar enfadado
function noHeSalido() {
  const s = estado.sesionActual;
  if (!s) return;
  if (s.distracciones > 0) s.distracciones--;
  guardar();
  enfadoHasta = 0;
  $("focoNoSali").hidden = true;
  actualizarFoco();
  toast("Vale, no cuenta como salida");
}


// Pulsar Intro en "¿Qué has aprendido?" también lo guarda
document.addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" && ev.target.id === "finAprendido") guardarAprendido();
});
