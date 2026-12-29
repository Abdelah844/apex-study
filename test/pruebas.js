// =====================================================
// APIX STUDY · PRUEBAS AUTOMÁTICAS
// Comprueban que los cálculos de la app dan lo que tienen que dar.
// Se ejecutan con:  node test/correr.js
// Cada prueba empieza con datos vacíos (no toca tus datos reales).
// =====================================================

const PRUEBAS = [];
function prueba(grupo, nombre, fn) { PRUEBAS.push({ grupo: grupo, nombre: nombre, fn: fn }); }

// Ayudas para comprobar resultados
function igual(sale, esperado, que) {
  if (JSON.stringify(sale) !== JSON.stringify(esperado)) {
    throw new Error((que ? que + ": " : "") + "esperaba " + JSON.stringify(esperado) + " y salió " + JSON.stringify(sale));
  }
}
function cierto(condicion, que) { if (!condicion) throw new Error(que || "tenía que ser verdad"); }
function cerca(sale, esperado, que) { if (Math.abs(sale - esperado) > 0.01) igual(sale, esperado, que); }

// Una sesión de estudio de prueba hace "dias" días
function sesionHace(dias, min) {
  estado.sesiones.push({ fecha: sumarDias(hoy(), -dias), hora: "18:00", min: min || 25, objetivo: "Prueba", asignatura: "", distracciones: 0 });
}

// ---------- FECHAS ----------
prueba("Fechas", "sumarDias cruza meses y años", function () {
  igual(sumarDias("2026-12-31", 1), "2027-01-01");
  igual(sumarDias("2026-03-01", -1), "2026-02-28");
  igual(sumarDias("2028-02-28", 1), "2028-02-29", "año bisiesto");
});
prueba("Fechas", "diasEntre cuenta bien (también con cambio de hora)", function () {
  igual(diasEntre("2026-03-28", "2026-03-30"), 2);
  igual(diasEntre("2026-10-24", "2026-10-26"), 2);
  igual(diasEntre("2026-11-10", "2026-11-03"), -7);
});
prueba("Fechas", "cuentaAtras dice Hoy, Mañana y En X días", function () {
  igual(cuentaAtras(hoy()), "Hoy");
  igual(cuentaAtras(sumarDias(hoy(), 1)), "Mañana");
  igual(cuentaAtras(sumarDias(hoy(), 5)), "En 5 días");
  igual(cuentaAtras(sumarDias(hoy(), -1)), "Pasado");
});

// ---------- RACHA Y MINUTOS ----------
prueba("Racha", "sin sesiones la racha es 0", function () {
  igual(rachaActual(), 0);
});
prueba("Racha", "3 días seguidos hasta hoy = racha de 3", function () {
  sesionHace(0); sesionHace(1); sesionHace(2);
  igual(rachaActual(), 3);
});
prueba("Racha", "si hoy aún no estudiaste, cuenta desde ayer", function () {
  sesionHace(1); sesionHace(2);
  igual(rachaActual(), 2);
});
prueba("Racha", "dos días seguidos sin estudiar cortan la racha", function () {
  sesionHace(0); sesionHace(3); sesionHace(4);
  igual(rachaActual(), 1);
});
prueba("Racha", "racha perdida: estudiabas y llevas 2 días sin estudiar", function () {
  sesionHace(3); sesionHace(4); sesionHace(5);
  igual(rachaActual(), 0);
  igual(rachaPerdida(), 3);
});

// ---------- PROTECTOR DE RACHA ----------
// Fechas fijas para no depender del día de hoy: usamos calcularRacha(fecha)
function estudio(fechas) { for (const f of fechas) estado.sesiones.push({ fecha: f, hora: "18:00", min: 25, objetivo: "x", asignatura: "" }); }
prueba("Protector", "lunesDe da el lunes de cada semana", function () {
  igual(lunesDe("2026-11-10"), "2026-11-09", "martes");
  igual(lunesDe("2026-11-15"), "2026-11-09", "domingo");
  igual(lunesDe("2026-11-16"), "2026-11-16", "lunes");
});
prueba("Protector", "un día suelto sin estudiar no rompe la racha (y no suma)", function () {
  estudio(["2026-11-10", "2026-11-11", "2026-11-13"]);   // falta el jueves 12
  const r = calcularRacha("2026-11-13");
  igual(r.dias, 3);
  igual(r.salvados, ["2026-11-12"]);
});
prueba("Protector", "solo salva un día por semana", function () {
  estudio(["2026-11-09", "2026-11-11", "2026-11-13"]);   // faltan martes 10 y jueves 12
  const r = calcularRacha("2026-11-13");
  igual(r.dias, 2, "salva el jueves, pero el martes ya no");
});
prueba("Protector", "en semanas distintas salva uno en cada una", function () {
  estudio(["2026-11-06", "2026-11-08", "2026-11-09", "2026-11-11"]);   // faltan sáb 7 y mar 10
  igual(calcularRacha("2026-11-11").dias, 4);
});
prueba("Protector", "no salva dos días seguidos aunque sean de semanas distintas", function () {
  estudio(["2026-11-14", "2026-11-17"]);   // faltan domingo 15 y lunes 16
  igual(calcularRacha("2026-11-17").dias, 1);
});
prueba("Protector", "si ayer no estudiaste, hoy aún puedes salvar la racha", function () {
  sesionHace(2); sesionHace(3);
  igual(rachaActual(), 2);
  igual(diasSalvados(), [sumarDias(hoy(), -1)]);
});
prueba("Protector", "con la racha a 0 no se gasta el protector", function () {
  igual(rachaActual(), 0);
  cierto(protectorDisponible());
});

prueba("Racha", "minutosDelDia suma todas las sesiones del día", function () {
  sesionHace(0, 25); sesionHace(0, 45); sesionHace(1, 60);
  igual(minutosDelDia(hoy()), 70);
});

// ---------- PLANES ----------
prueba("Planes", "estado de un plan: pendiente, cumplido y no cumplido", function () {
  const futuro = { fecha: sumarDias(hoy(), 1), hora: "18:00", hecho: false };
  const hecho = { fecha: sumarDias(hoy(), -1), hora: "18:00", hecho: true };
  const pasado = { fecha: sumarDias(hoy(), -1), hora: "18:00", hecho: false };
  igual(estadoPlan(futuro).texto, "Pendiente");
  igual(estadoPlan(hecho).texto, "Cumplido");
  igual(estadoPlan(pasado).texto, "No cumplido");
});

// ---------- NOTAS ----------
prueba("Notas", "media con porcentajes (8 al 30 % y 4,5 al 20 % = 6,6)", function () {
  const lista = [{ nota: 8, porcentaje: 30 }, { nota: 4.5, porcentaje: 20 }];
  cerca(mediaDe(lista), 6.6);
});
prueba("Notas", "qué necesitas para el 5: un 3,4 en el 50 % que queda", function () {
  const lista = [{ nota: 8, porcentaje: 30 }, { nota: 4.5, porcentaje: 20 }];
  cierto(textoNecesitas(lista, 5).includes("3,4"), textoNecesitas(lista, 5));
  cierto(textoNecesitas(lista, 5).includes("50 %"));
});
prueba("Notas", "si ya está aprobado pase lo que pase, lo dice", function () {
  const lista = [{ nota: 10, porcentaje: 60 }];
  cierto(textoNecesitas(lista, 5).includes("asegurado"), textoNecesitas(lista, 5));
});
prueba("Notas", "si ya no se puede llegar, lo dice", function () {
  const lista = [{ nota: 1, porcentaje: 80 }];
  cierto(textoNecesitas(lista, 5).includes("ya no es posible"), textoNecesitas(lista, 5));
});
prueba("Notas", "con el 100 % puesto, da la nota final", function () {
  const lista = [{ nota: 6, porcentaje: 50 }, { nota: 8, porcentaje: 50 }];
  cierto(textoNecesitas(lista, 5).includes("nota final es un <b>7</b>"), textoNecesitas(lista, 5));
});
prueba("Notas", "sin porcentajes usa la media normal (y las antiguas con peso)", function () {
  cerca(mediaDe([{ nota: 4 }, { nota: 8 }]), 6);
  cerca(mediaDe([{ nota: 4, peso: 1 }, { nota: 10, peso: 2 }]), 8);
});
prueba("Notas", "formatoNota usa coma y quita ceros", function () {
  igual(formatoNota(7.5), "7,5");
  igual(formatoNota(7), "7");
  igual(formatoNota(6.333), "6,33");
});

// ---------- TARJETAS (sistema Leitner) ----------
prueba("Tarjetas", "acertar sube de caja y espera más días", function () {
  const t = { caja: 1, proxima: hoy() };
  aplicarRespuesta(t, "si", "2026-11-10");
  igual([t.caja, t.proxima], [2, "2026-11-11"]);
  aplicarRespuesta(t, "si", "2026-11-11");
  igual([t.caja, t.proxima], [3, "2026-11-14"]);
});
prueba("Tarjetas", "fallar vuelve a la caja 1 y sale hoy", function () {
  const t = { caja: 4, proxima: "2026-11-20" };
  aplicarRespuesta(t, "no", "2026-11-10");
  igual([t.caja, t.proxima], [1, "2026-11-10"]);
});
prueba("Tarjetas", "'más o menos' se queda en su caja y vuelve mañana", function () {
  const t = { caja: 3, proxima: "2026-11-10" };
  aplicarRespuesta(t, "casi", "2026-11-10");
  igual([t.caja, t.proxima], [3, "2026-11-11"]);
});
prueba("Tarjetas", "la caja 5 es la máxima", function () {
  const t = { caja: 5, proxima: hoy() };
  aplicarRespuesta(t, "si", "2026-11-10");
  igual(t.caja, 5);
});
prueba("Tarjetas", "tarjetasParaHoy incluye las atrasadas pero no las futuras", function () {
  estado.tarjetas = [
    { id: "a", asignatura: "Inglés", caja: 1, proxima: sumarDias(hoy(), -3) },
    { id: "b", asignatura: "Inglés", caja: 2, proxima: hoy() },
    { id: "c", asignatura: "Inglés", caja: 3, proxima: sumarDias(hoy(), 2) }
  ];
  igual(tarjetasParaHoy(null).map(function (t) { return t.id; }), ["a", "b"]);
});

// ---------- DEBERES ----------
prueba("Deberes", "etiqueta de entrega: Atrasado, Hoy, Mañana, En X días, Hecho", function () {
  igual(etiquetaEntrega({ fecha: sumarDias(hoy(), -1), hecho: false }).texto, "Atrasado");
  igual(etiquetaEntrega({ fecha: hoy(), hecho: false }).texto, "Hoy");
  igual(etiquetaEntrega({ fecha: sumarDias(hoy(), 1), hecho: false }).texto, "Mañana");
  igual(etiquetaEntrega({ fecha: sumarDias(hoy(), 4), hecho: false }).texto, "En 4 días");
  igual(etiquetaEntrega({ fecha: hoy(), hecho: true }).texto, "Hecho");
});
prueba("Deberes", "pendientes ordenados por fecha de entrega y sin los hechos", function () {
  estado.deberes = [
    { id: "1", titulo: "B", fecha: sumarDias(hoy(), 5), hecho: false },
    { id: "2", titulo: "A", fecha: sumarDias(hoy(), 1), hecho: false },
    { id: "3", titulo: "C", fecha: sumarDias(hoy(), 2), hecho: true }
  ];
  igual(deberesPendientes().map(function (d) { return d.id; }), ["2", "1"]);
});
prueba("Deberes", "los avisos usan las horas de Ajustes", function () {
  estado.avisosConfig = { tarde: "20:00", manana: "08:15", semana: false, tresDias: true };
  const avisos = avisosDeDeber({ id: "x", titulo: "Ejercicios", asignatura: "", fecha: "2026-12-10" });
  igual(avisos[0].cuando.getHours() + ":" + avisos[0].cuando.getMinutes(), "20:0", "día antes");
  igual(fechaISO(avisos[0].cuando), "2026-12-09");
  igual(avisos[1].cuando.getHours() + ":" + avisos[1].cuando.getMinutes(), "8:15", "mismo día");
});

// ---------- EXÁMENES ----------
prueba("Exámenes", "avisos de 1 semana y 3 días se encienden y apagan en Ajustes", function () {
  estado.avisosConfig = { tarde: "18:00", manana: "07:30", semana: false, tresDias: true };
  const e = { id: "e1", asignatura: "Matemáticas", tema: "", fecha: "2026-12-20", hora: "" };
  const activos = avisosDeExamen(e).filter(function (a) { return a.activo; }).map(function (a) { return a.clave; });
  igual(activos, ["ex-e1-3d", "ex-e1-antes", "ex-e1-dia"]);
  estado.avisosConfig.semana = true;
  cierto(avisosDeExamen(e)[0].activo, "el de 1 semana debería estar activo");
  igual(fechaISO(avisosDeExamen(e)[0].cuando), "2026-12-13");
});
prueba("Exámenes", "próximos exámenes: solo los futuros y en orden", function () {
  estado.examenes = [
    { id: "a", asignatura: "X", fecha: sumarDias(hoy(), 9), hora: "" },
    { id: "b", asignatura: "Y", fecha: sumarDias(hoy(), -2), hora: "" },
    { id: "c", asignatura: "Z", fecha: sumarDias(hoy(), 3), hora: "" }
  ];
  igual(proximosExamenes().map(function (e) { return e.id; }), ["c", "a"]);
});

// ---------- HORARIO ----------
prueba("Horario", "aMinutos y duración en texto", function () {
  igual(aMinutos("16:30"), 990);
  igual(duracionTexto({ inicio: "16:00", fin: "17:30" }), "1 h 30 min");
  igual(duracionTexto({ inicio: "08:00", fin: "14:00" }), "6 h");
  igual(duracionTexto({ inicio: "10:00", fin: "10:45" }), "45 min");
});
prueba("Horario", "cada bloque se programa 2 veces en las próximas 2 semanas", function () {
  const b = { id: "b1", titulo: "Repasar", tipo: "estudio", dia: (diaDeHoy() + 1) % 7, inicio: "17:00", fin: "18:00" };
  igual(proximasVecesBloque(b).length, 2);
});
prueba("Horario", "detecta cuando dos bloques coinciden en hora", function () {
  estado.horario = [
    { id: "a", titulo: "Clase", tipo: "clase", dia: 0, inicio: "08:00", fin: "14:30" },
    { id: "b", titulo: "Repasar", tipo: "estudio", dia: 0, inicio: "14:00", fin: "15:00" }
  ];
  igual(buscarChoque("Repasar", "14:00", "15:00").id, "a");
  estado.horario[1].inicio = "14:30";
  igual(buscarChoque("Repasar", "14:30", "15:00"), null, "pegados no chocan");
});
prueba("Horario", "por defecto avisan los bloques de estudio y deberes, no las clases", function () {
  cierto(avisaBloque({ tipo: "estudio" }));
  cierto(avisaBloque({ tipo: "deberes" }));
  cierto(!avisaBloque({ tipo: "clase" }));
  cierto(!avisaBloque({ tipo: "estudio", avisar: false }), "si lo apagas, no avisa");
});

// ---------- CREAR EL HORARIO ----------
const enTexto = function (horas) { return horas.map(function (h) { return horaTexto(h.inicio) + "-" + horaTexto(h.fin); }).join(" "); };
function clasePrueba(id, asignatura, dia, inicio, fin) { return { id: id, titulo: asignatura, asignatura: asignatura, tipo: "clase", dia: dia, inicio: inicio, fin: fin }; }
function borradorPrueba(celdas, horas) { borradorNuevo(horas, celdas); }
// Un día normal, de 8:15 a 14:15, sin clases puestas
function semanaVacia() { estado.horario = []; estado.tramos = []; borradorNuevo(horasDeSalida()); }
// Rellena la semana entera con la misma asignatura, para no depender del día en que se pasen las pruebas
function semanaDe(asignatura) { estado.horario = [0, 1, 2, 3, 4, 5, 6].map(function (d) { return clasePrueba("c" + d, asignatura, d, "08:15", "09:10"); }); }

prueba("Crear horario", "eliges una hora y las de debajo van detrás", function () {
  semanaVacia();
  igual(enTexto(borrador.horas.slice(0, 6)), "8:15-9:10 9:10-10:05 10:05-11:00 11:30-12:25 12:25-13:20 13:20-14:15", "para no empezar en blanco");
  cambiarHora(0, "inicio", 505);
  igual(enTexto(borrador.horas), "8:25-9:20 9:20-10:15 10:15-11:10 11:40-12:35 12:35-13:30 13:30-14:25 14:25-15:20");
  cambiarHora(3, "inicio", 690);
  igual(enTexto(borrador.horas.slice(0, 6)), "8:25-9:20 9:20-10:15 10:15-11:10 11:30-12:25 12:25-13:20 13:20-14:15", "con dos cambios, un horario de verdad");
  semanaVacia(); cambiarHora(0, "fin", 545);
  igual(enTexto(borrador.horas.slice(0, 6)), "8:15-9:05 9:05-9:55 9:55-10:45 11:15-12:05 12:05-12:55 12:55-13:45", "la primera dice cuánto dura una clase");
});
prueba("Crear horario", "lo que has elegido tú no se cambia solo", function () {
  semanaVacia();
  cambiarHora(3, "inicio", 700); cambiarHora(0, "inicio", 480);
  igual(enTexto(borrador.horas.slice(2, 5)), "9:50-10:45 11:40-12:35 12:35-13:30");
  cambiarHora(1, "fin", 585); cambiarHora(1, "inicio", 540);
  igual(enTexto(borrador.horas.slice(1, 2)), "9:00-9:45", "si pones el final, ya no se mueve");
  semanaVacia(); cambiarHora(0, "fin", 550); cambiarHora(0, "inicio", 510);
  igual(enTexto(borrador.horas.slice(0, 1)), "8:30-9:25", "abrir el reloj y dejar la misma hora no cuenta como elegirla");
});
prueba("Crear horario", "pasar por una hora imposible mientras giras el reloj no estropea las demás", function () {
  semanaVacia(); cambiarHora(2, "fin", 600); cambiarHora(2, "fin", 665);
  igual(enTexto(borrador.horas.slice(2, 5)), "10:05-11:05 11:35-12:30 12:30-13:25", "el recreo sigue siendo de 30");
});
prueba("Crear horario", "si dos horas se pisan, la de antes acaba cuando empieza la otra", function () {
  semanaVacia(); cambiarHora(0, "fin", 555); cambiarHora(1, "inicio", 545); cuadrarHoras();
  igual([enTexto(borrador.horas.slice(0, 2)), falloEnHoras()], ["8:15-9:05 9:05-10:05", null]);
});
prueba("Crear horario", "avisa de una hora imposible y dice cuál es", function () {
  semanaVacia(); cambiarHora(2, "fin", 600); cuadrarHoras();
  igual(falloEnHoras(), 2);
});
prueba("Crear horario", "una hora que pones al final pero es temprano va a su sitio, con su clase", function () {
  semanaVacia();
  borrador.cursor = { f: 6, d: 2 }; cambiarHora(6, "inicio", 430); ponerEnHueco("Coro"); cuadrarHoras();
  igual([enTexto(borrador.horas.slice(0, 2)), borrador.celdas[0][2], falloEnHoras()], ["7:10-8:05 8:15-9:10", "Coro", null]);
});
prueba("Crear horario", "siempre queda una fila de más para salir más tarde", function () {
  semanaVacia();
  igual(borrador.horas.map(function (h) { return h.aparte; }), [false, false, false, false, false, false, true]);
  borrador.cursor = { f: 6, d: 2 }; ponerEnHueco("FFE2");
  igual([borrador.horas.length, enTexto(borrador.horas.slice(6))], [8, "14:15-15:10 15:10-16:05"]);
});
prueba("Crear horario", "guardar cambia las clases y respeta lo demás", function () {
  estado.nivel = "fp";
  estado.horario = [Object.assign(clasePrueba("a", "Redes", 0, "08:15", "09:10"), { aula: "Aula 3" }), clasePrueba("s", "Música", 5, "10:00", "11:00"), { id: "f", titulo: "Fútbol", tipo: "deporte", dia: 0, inicio: "17:30", fin: "19:00" }];
  borradorPrueba([["Redes", "Redes", "-", "Web", "-"], ["-", "-", "-", "-", "-"]], [{ inicio: 495, fin: 550 }, { inicio: 550, fin: 605 }]);
  aplicarBorrador();
  igual(estado.horario.map(function (b) { return b.titulo + b.dia; }).sort(), ["Fútbol0", "Música5", "Redes0", "Redes1", "Web3"]);
  igual(estado.horario.find(function (b) { return b.dia === 0 && b.tipo === "clase"; }).id, "a", "la misma clase se queda igual");
  igual(estado.horario.find(function (b) { return b.dia === 1; }).aula, "Aula 3", "el aula pasa a las demás de esa asignatura");
  igual(estado.tramos, [{ inicio: "08:15", fin: "09:10" }], "la hora vacía del final se quita");
  igual(estado.misAsignaturas, ["Redes", "Web"], "las nuevas pasan a ser tuyas");
  cierto(colorAsig("Redes") !== colorAsig("Web"), "cada una con su color");
});
prueba("Crear horario", "un horario antiguo con clases de distinta duración no se rompe", function () {
  estado.horario = [clasePrueba("a", "Redes", 0, "08:30", "10:20"), clasePrueba("b", "Web", 1, "08:30", "09:25"), clasePrueba("c", "Redes", 1, "09:25", "10:20"), clasePrueba("d", "Web", 0, "10:50", "11:45")];
  igual(tramosHorario(), [{ inicio: "08:30", fin: "09:25" }, { inicio: "09:25", fin: "10:20" }, { inicio: "10:50", fin: "11:45" }]);
  borradorDelHorario(9, "");
  igual(borrador.celdas.map(function (f) { return f.slice(0, 2); }), [["Redes", "Web"], ["Redes", "Redes"], ["Web", "-"], ["", ""]], "la de 2 horas ocupa dos casillas");
  aplicarBorrador();
  igual(juntarSeguidas(bloquesDelDia(0)).map(function (b) { return b.titulo + b.inicio + b.fin; }), ["Redes08:3010:20", "Web10:5011:45"], "y se sigue viendo como una sola");
});
prueba("Horario", "en las filas, solo se acortan los nombres largos", function () {
  igual(asigEnFila("Lengua Castellana y Literatura"), "Lengua");
  igual(asigEnFila("Biología y Geología"), "Biología y Geología");
  igual(asigEnFila("Redes"), "Redes");
});

prueba("Crear horario", "el horario de antes («Instituto» y actividades sueltas) no estorba ni se pierde", function () {
  estado.nivel = "fp"; estado.misAsignaturas = ["Python", "Entrenar abdomen", "Batido", "Todas"];
  estado.horario = [clasePrueba("i", "Instituto", 0, "08:30", "14:30"), clasePrueba("e", "Entrenar abdomen", 0, "16:00", "17:00"), clasePrueba("b", "Batido", 5, "19:00", "19:15")];
  estado.horario[0].asignatura = "Todas";
  cierto(esHorarioAntiguo());
  igual(asignaturasParaHorario(), ["Python", "Inglés", "Tutoría"], "solo asignaturas de verdad");
  borradorNuevo(horasDeSalida());
  igual(enTexto(borrador.horas.slice(0, 2)), "8:30-9:25 9:25-10:20");
  while (borrador.cursor) ponerEnHueco("Python");
  aplicarBorrador();
  igual(estado.horario.filter(function (b) { return b.tipo === "otro"; }).map(function (b) { return b.titulo + b.dia + b.inicio; }), ["Entrenar abdomen016:00", "Batido519:00"], "siguen, como actividades");
  igual([estado.horario.length, estado.horario.some(function (b) { return b.titulo === "Instituto"; }), esHorarioAntiguo()], [32, false, false]);
});
prueba("Crear horario", "«Todas» no sale como clase", function () {
  estado.horario = [clasePrueba("a", "Redes", 0, "08:00", "09:00"), clasePrueba("b", "Web", 0, "09:00", "10:00"), clasePrueba("c", "Python", 0, "10:00", "11:00")];
  estado.horario[0].asignatura = "Todas";
  borradorDelHorario(9, "");
  igual(borrador.celdas[0][0], "Redes");
});
prueba("Crear horario", "el hueco baja por el día y salta al siguiente", function () {
  borradorNuevo([{ inicio: 495, fin: 550 }, { inicio: 550, fin: 605 }]);
  igual(borrador.cursor, { f: 0, d: 0 }, "empieza el lunes a primera");
  ponerEnHueco("Mates"); igual(borrador.cursor, { f: 1, d: 0 });
  ponerEnHueco("Mates"); igual(borrador.cursor, { f: 0, d: 1 });
  for (let i = 0; i < 8; i++) ponerEnHueco(SIN_CLASE);
  igual(borrador.cursor, null, "semana completa");
});
prueba("Crear horario", "después de corregir una clase vuelve a donde ibas", function () {
  semanaVacia();
  ponerEnHueco("Mates"); ponerEnHueco("Lengua"); ponerEnHueco("Música");
  borrador.cursor = { f: 0, d: 0 }; ponerEnHueco("Inglés");
  igual(borrador.cursor, { f: 3, d: 0 });
  borrador.cursor = { f: 6, d: 2 }; ponerEnHueco("Física");
  igual(borrador.cursor, { f: 3, d: 0 }, "también al poner una 7ª hora");
  borrador.cursor = { f: 0, d: 4 }; ponerEnHueco("Latín");
  igual(borrador.cursor, { f: 1, d: 4 }, "si saltas a un día vacío, sigue por ese día");
});
prueba("Crear horario", "deshacer quita la última clase", function () {
  semanaVacia();
  ponerEnHueco("Mates"); ponerEnHueco("Lengua");
  cierto(deshacer() && deshacer());
  igual([borrador.celdas[0][0], borrador.celdas[1][0], borrador.cursor], ["", "", { f: 0, d: 0 }]);
  cierto(!deshacer(), "no queda nada que deshacer");
});
prueba("Crear horario", "si lo dejas a medias, al volver sigue por donde ibas", function () {
  semanaVacia();
  for (let i = 0; i < 4; i++) ponerEnHueco("Mates");
  aplicarBorrador();
  igual([estado.horario.length, estado.tramos.length], [4, 6], "no se pierden las horas que aún no tienen clase");
  borradorDelHorario(9, "");
  igual([borrador.horas.length, borrador.cursor], [7, { f: 4, d: 0 }]);
  while (borrador.cursor) ponerEnHueco("Lengua");
  aplicarBorrador();
  borradorDelHorario(9, "");
  igual([estado.horario.length, borrador.cursor], [30, null], "ya terminado, no pregunta más");
});
prueba("Crear horario", "un horario de verdad de FP, con su 7ª hora solo un día", function () {
  estado.nivel = "fp";
  semanaVacia();
  cambiarHora(0, "inicio", 505); cambiarHora(3, "inicio", 690); cambiarHora(6, "inicio", 865);
  for (let i = 0; i < 30; i++) ponerEnHueco("Módulo " + i % 6);
  igual(borrador.cursor, null, "la 7ª no se pregunta todos los días");
  borrador.cursor = { f: 6, d: 2 }; ponerEnHueco("FFE2");
  aplicarBorrador();
  igual(estado.horario.length, 31);
  igual(estado.tramos.map(function (t) { return t.inicio; }), ["08:25", "09:20", "10:15", "11:30", "12:25", "13:20", "14:25"]);
  igual(bloquesDelDia(2)[6].titulo + " " + bloquesDelDia(2)[6].inicio + " " + bloquesDelDia(2)[6].fin, "FFE2 14:25 15:20");
  borradorDelHorario(9, "");
  igual([borrador.cursor, borrador.celdas[6]], [null, ["", "", "FFE2", "", ""]]);
  cambiarHora(0, "inicio", 500);
  igual(enTexto(borrador.horas.slice(0, 2)), "8:20-9:20 9:20-10:15", "en uno ya hecho solo cambia lo que tocas");
});
prueba("Crear horario", "el enlace lleva el horario entero y nada más", function () {
  estado.horario = [Object.assign(clasePrueba("a", "Matemáticas", 0, "08:15", "09:10"), { aula: "Aula 3" }), clasePrueba("b", "Inglés", 4, "09:10", "10:05"), { id: "f", titulo: "Fútbol", tipo: "deporte", dia: 0, inicio: "17:30", fin: "19:00" }];
  estado.nombre = "Abde";
  const enlace = enlaceHorario(), codigo = enlace.split("#h=")[1];
  igual(leerEnlaceHorario(codigo), { horas: [{ inicio: 495, fin: 550 }, { inicio: 550, fin: 605 }], celdas: [["Matemáticas", "-", "-", "-", "-"], ["-", "-", "-", "-", "Inglés"]] });
  const dentro = Buffer.from(codigo, "base64").toString();
  cierto(!/Abde|Fútbol|Aula/.test(dentro), "ni tu nombre, ni actividades, ni aulas");
  igual(leerEnlaceHorario(codigo.slice(0, 20)), null, "cortado");
  igual(leerEnlaceHorario(Buffer.from('{"t":[[600,500]],"a":["X"],"c":"0...."}').toString("base64")), null, "horas imposibles");
  igual(leerEnlaceHorario("<script>"), null);
});

// ---------- DÍAS SIN CLASE ----------
prueba("Horario", "en vacaciones y festivos no hay clase, pero sí actividades", function () {
  semanaDe("Inglés");
  estado.horario.push({ id: "f", titulo: "Fútbol", tipo: "deporte", dia: diaDeHoy(), inicio: "17:30", fin: "19:00" });
  igual(bloquesDeFecha(hoy()).length, 2);
  estado.diasSinClase = [hoy()];
  igual(bloquesDeFecha(hoy()).map(function (b) { return b.titulo; }), ["Fútbol"]);
  estado.diasSinClase = [];
  estado.vacaciones = [{ id: "v", desde: hoy(), hasta: sumarDias(hoy(), 10) }];
  igual(bloquesDeFecha(hoy()).map(function (b) { return b.titulo; }), ["Fútbol"]);
  igual(proximaClase("Inglés"), sumarDias(hoy(), 11), "los deberes, para la vuelta");
});
prueba("Horario", "«Sales a las» sale una vez, después de la última clase", function () {
  const act = function (id, inicio, fin) { return { id: id, titulo: id, tipo: "estudio", dia: 3, inicio: inicio, fin: fin }; };
  estado.horario = [clasePrueba("a", "Som", 3, "11:30", "12:25"), act("Estudio", "12:00", "14:00"), clasePrueba("b", "Python", 3, "12:25", "13:20"), act("Gimnasio", "15:00", "16:30")];
  globalThis.cabecera = function () { return ""; };   // la de verdad está en pantallas.js, que aquí no se carga
  diaHorario = 3;
  igual(diaHTML().match(/Sales a las [\d:]+/g), ["Sales a las 13:20"], "con una actividad en medio");
  estado.horario = estado.horario.slice(0, 1);
  igual(diaHTML().match(/Sales a las [\d:]+/g), ["Sales a las 12:25"], "solo con clases");
});
prueba("Horario", "la semana tiene una fila por hora: primero las clases y luego las actividades", function () {
  const act = function (id, titulo, dia, inicio, fin) { return { id: id, titulo: titulo, tipo: "otro", dia: dia, inicio: inicio, fin: fin }; };
  estado.horario = [clasePrueba("a", "Som", 0, "08:30", "09:20"), clasePrueba("b", "Web", 0, "09:20", "10:15"), clasePrueba("c", "Redes", 1, "08:30", "10:15"),
    act("g", "Gimnasio", 0, "15:00", "16:30"), act("h", "Gimnasio", 1, "15:00", "16:30"), act("e", "Estudio", 0, "09:00", "10:00"), act("d", "Desayuno", 0, "07:30", "08:00")];
  const f = filasSemana();
  igual(f.map(function (x) { return x.inicio + "-" + x.fin; }), ["07:30-08:00", "08:30-09:20", "09:20-10:15", "09:00-10:00", "15:00-16:30"]);
  igual(f[1].celdas.map(function (c) { return c.bloque.id + c.dia + c.alto; }), ["a01", "c12"], "la clase larga ocupa dos filas");
  igual(f[4].celdas.map(function (c) { return c.bloque.id; }), ["g", "h"], "la misma hora comparte fila");
});
prueba("Horario", "dos actividades el mismo día a la misma hora van en filas distintas", function () {
  const act = function (id) { return { id: id, titulo: id, tipo: "otro", dia: 0, inicio: "15:00", fin: "16:00" }; };
  estado.horario = [act("a"), act("b")];
  igual(filasSemana().map(function (x) { return x.celdas.length; }), [1, 1]);
});
prueba("Agenda", "eliminar los planes anteriores no toca los de hoy en adelante ni quita puntos", function () {
  const plan = function (id, dias, hecho) { return { id: id, objetivo: id, asignatura: "Inglés", fecha: sumarDias(hoy(), dias), hora: "18:00", min: 45, hecho: hecho }; };
  estado.planes = [plan("fallado", -3, false), plan("cumplido", -2, true), plan("hoy", 0, false), plan("luego", 4, false)];
  const antes = JSON.stringify(xpPorDia());
  eliminarAnteriores("planes");
  igual(planesAnteriores(), []);
  igual(estado.planes.map(function (p) { return p.id; }), ["cumplido", "hoy", "luego"], "el cumplido se guarda escondido");
  igual(JSON.stringify(xpPorDia()), antes, "los puntos no cambian");
});
prueba("Agenda", "eliminar los deberes hechos y los exámenes pasados deja lo pendiente y las notas", function () {
  estado.deberes = [{ id: "a", titulo: "x", fecha: hoy(), hecho: true }, { id: "b", titulo: "y", fecha: sumarDias(hoy(), -1), hecho: false }];
  estado.examenes = [{ id: "v", asignatura: "Inglés", fecha: sumarDias(hoy(), -5) }, { id: "n", asignatura: "Inglés", fecha: sumarDias(hoy(), 5) }];
  estado.notas = [{ id: "nota", asignatura: "Inglés", nota: 7, examenId: "v" }];
  estado.recuperaciones = [{ id: "r", asignatura: "Inglés", temas: [], examenId: "v" }];
  eliminarAnteriores("deberes"); eliminarAnteriores("examenes");
  igual([estado.deberes.map(function (d) { return d.id; }), estado.examenes.map(function (e) { return e.id; }), estado.notas.length, estado.recuperaciones[0].examenId], [["b"], ["n"], 1, null]);
});
prueba("Agenda", "los planes se agrupan por día", function () {
  const plan = function (dias, hora) { return { id: "p" + dias + hora, fecha: sumarDias(hoy(), dias), hora: hora }; };
  const g = agruparPorDia([plan(0, "17:00"), plan(0, "18:00"), plan(1, "18:00")]);
  igual(g.map(function (x) { return x.titulo + x.lista.length; }), ["Hoy2", "Mañana1"]);
});
prueba("Asignaturas", "Mis asignaturas no cuenta el recreo, el instituto ni las actividades", function () {
  estado.misAsignaturas = ["Python", "Recreo", "Todas", "Instituto", "Batido", "Guitarra", "Web"];
  estado.horario = [{ id: "b", titulo: "Batido", tipo: "otro", dia: 0, inicio: "19:00", fin: "19:15" }, { id: "g", titulo: "Guitarra", tipo: "musica", dia: 0, inicio: "17:00", fin: "18:00" }];
  estado.notas = [{ id: "n", asignatura: "Guitarra", nota: 8 }];
  igual(misAsignaturasDeVerdad(), ["Python", "Guitarra", "Web"], "Guitarra tiene nota: sí es asignatura");
  igual(gruposAsignaturas()["Mis asignaturas"], ["Python", "Guitarra", "Web"]);
});
prueba("Asignaturas", "avisa si una está dos veces con otro nombre", function () {
  estado.misAsignaturas = ["Web", "Aplicaciones Web", "Sistemas Operativos en Red", "Sistemas Microinformáticos"];
  igual(estado.misAsignaturas.filter(esRepetida), ["Aplicaciones Web"]);
});
prueba("Horario", "la próxima clase de cada asignatura", function () {
  const pasado = (diaDeHoy() + 2) % 7;
  estado.horario = [clasePrueba("a", "Inglés", pasado, "08:15", "09:10")];
  igual(proximaClase("Inglés"), sumarDias(hoy(), 2));
  igual(proximaClase("Latín"), null);
  estado.horario[0].dia = diaDeHoy();
  igual(proximaClase("Inglés"), sumarDias(hoy(), 7), "la de hoy ya no cuenta");
});
prueba("Horario", "Apix no te pone a estudiar durante el fútbol", function () {
  const dia = sumarDias(hoy(), 1);
  estado.horario = [{ id: "f", titulo: "Fútbol", tipo: "deporte", dia: diaDeFecha(dia), inicio: "17:30", fin: "19:00" }];
  igual(horaLibre(dia, "18:00", 45, []), "19:00");
  igual(horaLibre(sumarDias(dia, 1), "18:00", 45, []), "18:00", "otro día no molesta");
  estado.horario[0].tipo = "estudio";
  igual(horaLibre(dia, "18:00", 45, []), "18:00", "tu rato de estudio es justo para eso");
});
prueba("Horario", "una copia trucada no puede meter código por las horas", function () {
  const d = revisarDatos({ horario: [{ id: "a", dia: 0, inicio: '08:00"><b>', fin: "09:00" }, { id: "b", dia: 9, inicio: "08:00", fin: "09:00" }, { id: "c", dia: 1, inicio: "08:00", fin: "09:00" }], tramos: [{ inicio: "<i>", fin: "09:00" }], colores: { X: "red;" }, diasSinClase: ["hoy"] }).datos;
  igual([d.horario.map(function (b) { return b.id; }), d.tramos, d.colores, d.diasSinClase], [["c"], [], {}, []]);
});

// ---------- ASIGNATURAS ----------
prueba("Asignaturas", "cada una con su nombre corto, y las de la ESO sin colores repetidos en un curso normal", function () {
  const tercero = ["Matemáticas", "Lengua Castellana y Literatura", "Inglés", "Geografía e Historia", "Biología y Geología", "Física y Química", "Educación Física", "Tecnología y Digitalización", "Música", "Religión", "Tutoría"].map(colorAsig);
  igual(new Set(tercero).size, tercero.length);
});
prueba("Asignaturas", "el nombre corto se entiende: nada de siglas raras", function () {
  igual(["Servicios en red", "Sistemas operativos en red", "Seguridad informática", "Aplicaciones web", "Módulo optativo II"].map(nombreCorto), ["Servicios", "Sistemas", "Seguridad", "Web", "Optativo"]);
  igual(["Itinerario personal para la empleabilidad II", "Inglés profesional", "Digitalización aplicada a los sectores productivos", "Formación y Orientación Laboral"].map(nombreCorto), ["IPE 2", "Inglés", "Digital", "FOL"]);
  igual(["Sostenibilidad", "Programación", "Python", "Ipe 2", "Web"].map(nombreCorto), ["Sosteni.", "Program.", "Python", "Ipe 2", "Web"]);
});
prueba("Asignaturas", "si dos tuyas se acortan igual, salen con sus siglas", function () {
  estado.misAsignaturas = ["Sistemas Operativos Monopuesto", "Sistemas Operativos en Red", "Programación", "Programación de Servicios y Procesos"];
  igual(estado.misAsignaturas.map(nombreCorto), ["SOM", "SOR", "Program.", "PSP"]);
});
prueba("Asignaturas", "todas llevan el mismo dibujo", function () {
  igual(["Matemáticas", "Música", "Python", "Servicios en red"].map(function (a) { return fichaAsig(a).icono; }), ["📘", "📘", "📘", "📘"]);
});
prueba("Crear horario", "las piezas son asignaturas: ni actividades, ni «Instituto», ni repetidas", function () {
  estado.nivel = "fp";
  estado.misAsignaturas = ["Python", "Instituto", "Batido", "Inglés profesional"];
  estado.horario = [{ id: "b", titulo: "Batido", tipo: "otro", dia: 0, inicio: "17:30", fin: "19:00" }];
  igual(asignaturasParaHorario(), ["Python", "Inglés profesional", "Tutoría"]);
});
prueba("Crear horario", "nunca salen dos piezas con el mismo nombre", function () {
  for (const nivel of ["eso", "bachillerato", "fp", "todos"]) {
    estado.nivel = nivel;
    estado.misAsignaturas = ["Mates", "Taller de Inglés"];
    const cortos = asignaturasParaHorario().map(function (a) { return fichaAsig(a).corto; });
    igual(cortos.length, new Set(cortos).size, nivel);
  }
});
prueba("Asignaturas", "en FP solo salen las tuyas", function () {
  estado.nivel = "fp";
  estado.misAsignaturas = ["Redes Locales"];
  igual(Object.keys(gruposAsignaturas()), ["Mis asignaturas"]);
});
prueba("Asignaturas", "en ESO salen las tuyas y las de la ESO", function () {
  estado.nivel = "eso";
  estado.misAsignaturas = ["Robótica"];
  igual(Object.keys(gruposAsignaturas()), ["Mis asignaturas", "ESO"]);
});
prueba("Asignaturas", "no se repiten (aunque cambien mayúsculas)", function () {
  cierto(anadirMiAsignatura("Redes Locales"));
  cierto(!anadirMiAsignatura("redes locales"));
  igual(estado.misAsignaturas.length, 1);
});

// ---------- COPIA DE SEGURIDAD ----------
function llenarDatos(n) { for (let i = 0; i < n; i++) sesionHace(i); }
prueba("Copia", "no molesta si aún no hay datos que perder", function () {
  llenarDatos(2);
  cierto(!tocaRecordarCopia(estado, hoy()));
});
prueba("Copia", "recuerda si nunca has hecho copia y ya tienes datos", function () {
  llenarDatos(6);
  cierto(tocaRecordarCopia(estado, hoy()));
});
prueba("Copia", "no recuerda si hiciste copia hace menos de un mes", function () {
  llenarDatos(6);
  estado.copia = { ultima: sumarDias(hoy(), -10), ultimoAviso: null, noRecordar: false };
  cierto(!tocaRecordarCopia(estado, hoy()));
  estado.copia.ultima = sumarDias(hoy(), -31);
  cierto(tocaRecordarCopia(estado, hoy()), "a los 31 días sí");
});
prueba("Copia", "solo avisa una vez al mes", function () {
  llenarDatos(6);
  estado.copia = { ultima: null, ultimoAviso: sumarDias(hoy(), -5), noRecordar: false };
  cierto(!tocaRecordarCopia(estado, hoy()));
});
prueba("Copia", "'No volver a recordar' lo apaga para siempre", function () {
  llenarDatos(6);
  estado.copia = { ultima: null, ultimoAviso: null, noRecordar: true };
  cierto(!tocaRecordarCopia(estado, hoy()));
});
prueba("Copia", "una copia trucada no puede meter código por los id", function () {
  const trucada = revisarDatos({ sesiones: [], examenes: [{ id: 'x" onfocus="alert(1)', asignatura: "Mates", fecha: hoy() }], notas: [{ id: "n<1>", nota: 5, examenId: "a b" }] }).datos;
  igual(trucada.examenes[0].id, "xonfocusalert1");
  igual(trucada.notas[0].id, "n1");
  igual(trucada.notas[0].examenId, "ab");
  igual(trucada.deberes, [], "listas que faltan se crean vacías");
});

// ---------- Datos a salvo (revisar.js y datos.js) ----------
// Abre la app con estos textos guardados en el móvil y devuelve lo que carga
function abrirCon(principal, copia) {
  for (const k of [CLAVE, CLAVE + "-copia", CLAVE + "-danado"]) localStorage.removeItem(k);
  if (principal !== null) localStorage.setItem(CLAVE, principal);
  if (copia) localStorage.setItem(CLAVE + "-copia", copia);
  return cargar();
}
// Los mismos datos con los campos por orden alfabético (el orden da igual al comparar)
function orden(x) {
  if (Array.isArray(x)) return x.map(orden);
  if (!x || typeof x !== "object") return x;
  const y = {};
  for (const k of Object.keys(x).sort()) y[k] = orden(x[k]);
  return y;
}
function datosDePrueba() {
  const d = datosVacios();
  for (let i = 0; i < 15; i++) d.sesiones.push({ fecha: sumarDias("2026-12-01", i), hora: "18:00", min: 25, objetivo: "Tema", asignatura: "Redes", distracciones: 0 });
  d.examenes = [{ id: "e1", asignatura: "Redes", tema: "Tema 4", fecha: "2027-01-10", hora: "" }];
  return d;
}
prueba("Datos a salvo", "si los datos se estropean, salen de la segunda copia (15 sesiones)", function () {
  estado = datosDePrueba();
  guardar();
  const texto = localStorage.getItem(CLAVE), copia = localStorage.getItem(CLAVE + "-copia");
  igual(abrirCon(texto.slice(0, -300), copia).sesiones.length, 15);
  igual(problemaAlCargar, "copia");
  igual(localStorage.getItem(CLAVE + "-danado"), texto.slice(0, -300), "lo roto se guarda aparte");
});
prueba("Datos a salvo", "sin segunda copia, lo roto no se pierde al volver a guardar", function () {
  const roto = JSON.stringify(datosDePrueba()).slice(0, -300);
  estado = abrirCon(roto);
  guardar();
  igual([problemaAlCargar, localStorage.getItem(CLAVE + "-danado") === roto], ["perdido", true]);
});
prueba("Datos a salvo", "con los datos bien no sale ningún aviso y no cambia nada", function () {
  const d = datosDePrueba();
  igual(orden(abrirCon(JSON.stringify(d))), orden(d));
  igual([problemaAlCargar, localStorage.getItem(CLAVE + "-danado")], [null, null]);
  abrirCon(null);
  igual(problemaAlCargar, null, "la primera vez tampoco");
});
prueba("Datos a salvo", "un valor raro no tira lo demás", function () {
  const d = datosDePrueba();
  d.examenes = null; d.planes = [null, 5]; d.horario = {};
  const r = abrirCon(JSON.stringify(d));
  igual([r.sesiones.length, r.examenes, r.planes, r.horario, problemaAlCargar], [15, [], [], [], "quitados"]);
});
prueba("Datos a salvo", "si a los datos les falta algo y la segunda copia está entera, gana la copia", function () {
  const d = datosDePrueba(), bien = JSON.stringify(d);
  d.examenes = null;
  igual(abrirCon(JSON.stringify(d), bien).examenes.length, 1);
});
prueba("Datos a salvo", "una segunda copia más vieja no quita sesiones nuevas", function () {
  const vieja = datosDePrueba(), d = datosDePrueba();
  vieja.sesiones.length = 3;
  d.examenes = null;
  igual(abrirCon(JSON.stringify(d), JSON.stringify(vieja)).sesiones.length, 15);
});
prueba("Datos a salvo", "revisar no cambia unos datos completos y buenos", function () {
  const d = datosDePrueba();
  d.planes = [{ id: "p", tipo: "estudio", objetivo: "A", asignatura: "B", fecha: "2027-01-02", hora: "18:00", min: 25, antes: 10, hecho: false, avisado: true, recuId: "r", temas: ["IP"], empezado: true, hoyNo: false }];
  d.notas = [{ id: "n", asignatura: "B", nombre: "X", nota: 0, porcentaje: null, evaluacion: 1, peso: 1, examenId: null }];
  d.recuperaciones = [{ id: "r", curso: 2026, asignatura: "B", evaluacion: 1, notaAnterior: null, temas: [{ texto: "IP", hecho: true }], examenId: null, recuperada: false, notaFinal: null }];
  d.tarjetas = [{ id: "t", asignatura: "B", pregunta: "¿?", respuesta: "", caja: 3, proxima: "2027-01-02", ultimoFallo: "2026-12-20" }];
  d.pau = { comunidad: "Aragón", media: 7.5, objetivo: 9, asignaturas: [{ id: "a", nombre: "Física", subir: true, temas: [{ texto: "Ondas", hecho: true, dia: "2026-12-01" }, { texto: "Luz", hecho: false, dia: "" }] }] };
  d.sesionActual = { objetivo: "A", asignatura: "B", min: 25, planId: null, inicio: 1, fin: 2, distracciones: 0, pausaUsada: 0, rapida: false, corta: false, clase: true, pausa: { inicio: 1, fin: 2 } };
  d.descanso = { fin: 9, min: 5, objetivo: "A", asignatura: "B", minEstudio: 25 };
  d.clase = { fecha: "2026-12-01", asignatura: "B", tema: "C", motivo: "D", min: 25, planId: null, estudiado: false, hecha: false };
  d.fechasCurso = { curso: 2026, fin2: "2027-03-20" };
  d.consejos = { vistos: ["a"], ultimo: null, actual: null };
  d.apuntes = { B: "Mis <apuntes>" }; d.apuntesSitio = { B: 40 }; d.repasos = { "2026-12-01": 4 }; d.colores = { B: 3 };
  d.insistencias = { "p-ins1": "2026-12-01T10:00:00Z" }; d.diasEstudio = [1, 3]; d.pauNo = 2026; d.rangoVisto = 2;
  const r = revisarDatos(JSON.parse(JSON.stringify(d)));
  igual(orden(r.datos), orden(d));
  igual(r.quitados, 0);
});
prueba("Datos a salvo", "4.000 datos estropeados a propósito: siempre salen datos con los tipos buenos", function () {
  const raros = [null, 5, "x", [], {}, [null], [5], [{}], '<img src=x onerror="1">', NaN, -1, true, [[]], { a: { b: 1 } }];
  let n = 7;
  const azar = function (max) { n = (n * 1103515245 + 12345) % 2147483648; return Math.floor(n / 65536) % max; };
  for (let i = 0; i < 4000; i++) {
    const d = datosDePrueba();
    const claves = Object.keys(d);
    let sitio = d, clave = claves[azar(claves.length)];
    if (azar(2)) { const lista = azar(2) ? d.sesiones : d.examenes; sitio = lista[azar(lista.length)]; const c = Object.keys(sitio); clave = c[azar(c.length)]; }
    sitio[clave] = raros[azar(raros.length)];
    const r = revisarDatos(JSON.parse(JSON.stringify(d))).datos;
    for (const l of Object.keys(FICHA)) cierto(Array.isArray(r[l]), l);
    for (const s of r.sesiones) cierto(typeof s.min === "number" && /^(\d\d:\d\d)?$/.test(s.hora) && /^\d{4}-\d\d-\d\d$/.test(s.fecha) && typeof s.objetivo === "string", JSON.stringify(s));
    for (const e of r.examenes) cierto(/^[\w-]+$/.test(e.id) && /^\d{4}-\d\d-\d\d$/.test(e.fecha) && typeof e.asignatura === "string", JSON.stringify(e));
    cierto(typeof r.mejorRacha === "number" && typeof r.copia === "object" && r.copia !== null, clave);
  }
});
prueba("Datos a salvo", "una copia que no vale devuelve null y una dañada dice cuánto falta", function () {
  for (const t of ["", "hola{", "null", "[]", '{"app":"otra","datos":{"sesiones":[]}}', '{"app":"apex-study"}', '{"app":"apex-study","datos":[]}', '{"app":"apex-study","datos":{"sesiones":7}}']) igual(leerCopia(t), null, t);
  const d = datosDePrueba();
  d.sesiones[0] = { min: "<b>" };
  const c = leerCopia(JSON.stringify({ app: "apex-study", fecha: "<b>", datos: d }));
  igual([c.quitados, c.datos.sesiones.length, c.fecha], [1, 14, ""]);
});

prueba("Textos", "singular y plural", function () {
  igual([plural(1, "día", "días"), plural(0, "día", "días"), plural(2, "día", "días")], ["1 día", "0 días", "2 días"]);
});

prueba("Mudanza", "solo sale en la dirección vieja, y al compartir se da la nueva", function () {
  const antes = [location.hostname, location.origin, location.pathname];
  location.hostname = "abdelah844.github.io"; location.origin = "https://abdelah844.github.io"; location.pathname = "/apex-study/";
  localStorage.removeItem(CLAVE_MUDANZA);
  cierto(tarjetaMudanza().includes("casa nueva"));
  igual(direccionApp(), "https://apixstudy.pages.dev/");
  guardarMudanza({ luego: sumarDias(hoy(), 3) });
  igual(tarjetaMudanza(), "", "«Ahora no» la quita 3 días");
  location.hostname = "apixstudy.pages.dev"; location.origin = "https://apixstudy.pages.dev"; location.pathname = "/";
  localStorage.removeItem(CLAVE_MUDANZA);
  igual(tarjetaMudanza(), "");
  igual(direccionApp(), "https://apixstudy.pages.dev/");
  [location.hostname, location.origin, location.pathname] = antes;
});

// ---------- SEGURIDAD ----------
prueba("Seguridad", "esc() convierte los caracteres peligrosos", function () {
  igual(esc('<img src=x onerror="a">'), "&lt;img src=x onerror=&quot;a&quot;&gt;");
  igual(esc("Lengua & Literatura"), "Lengua &amp; Literatura");
});

// ---------- APIX ----------
prueba("Apix", "se enfada si no cumpliste un plan de hoy", function () {
  const hace10 = new Date(Date.now() - 10 * 60000);
  if (fechaISO(hace10) !== hoy()) return;   // justo a medianoche no se puede comprobar
  estado.planes = [{ id: "p", objetivo: "Repasar", fecha: hoy(), hora: String(hace10.getHours()).padStart(2, "0") + ":" + String(hace10.getMinutes()).padStart(2, "0"), min: 25, hecho: false }];
  const m = estadoMascota();
  igual(m.humor, "enfadado");
  cierto(m.mensaje.includes(FRASE_PALABRA));
});
prueba("Apix", "brilla (campeón) si hoy ya has estudiado", function () {
  sesionHace(0, 30);
  igual(estadoMascota().humor, "campeon");
});
prueba("Apix", "te recuerda los deberes de mañana", function () {
  estado.deberes = [{ id: "d", titulo: "Redacción", asignatura: "", fecha: sumarDias(hoy(), 1), hecho: false }];
  cierto(estadoMascota().mensaje.includes("Redacción"));
});


// ---------- PLAN AUTOMÁTICO DE EXAMEN ----------
const EXAMEN = { id: "ex1", asignatura: "Matemáticas", tema: "Ecuaciones", fecha: "2026-11-30", hora: "" };
prueba("Plan de examen", "con tiempo de sobra propone 5 sesiones (10, 7, 4, 2 y 1 día antes)", function () {
  const s = propuestaPlanExamen(EXAMEN, "2026-11-10", "18:00", "09:00");
  igual(s.map(function (x) { return x.fecha; }), ["2026-11-20", "2026-11-23", "2026-11-26", "2026-11-28", "2026-11-29"]);
});
prueba("Plan de examen", "la primera es para empezar y la última es el repaso final", function () {
  const s = propuestaPlanExamen(EXAMEN, "2026-11-10", "18:00", "09:00");
  igual(s[0].objetivo, "Estudiar Ecuaciones");
  igual(s[2].objetivo, "Repasar Ecuaciones");
  igual(s[4].objetivo, "Repaso final de Ecuaciones");
});
prueba("Plan de examen", "con el examen en 3 días solo propone los días que quedan", function () {
  const s = propuestaPlanExamen(EXAMEN, "2026-11-27", "18:00", "09:00");
  igual(s.map(function (x) { return x.antes; }), [2, 1]);
});
prueba("Plan de examen", "no propone hoy si la hora ya ha pasado", function () {
  igual(propuestaPlanExamen(EXAMEN, "2026-11-28", "18:00", "09:00").length, 2, "por la mañana: hoy y mañana");
  igual(propuestaPlanExamen(EXAMEN, "2026-11-28", "18:00", "19:30").length, 1, "por la noche: solo mañana");
});
prueba("Plan de examen", "si el examen es hoy, no propone nada", function () {
  igual(propuestaPlanExamen(EXAMEN, "2026-11-30", "18:00", "09:00").length, 0);
});
prueba("Plan de examen", "no repite días que ya tienen plan de ese examen", function () {
  estado.planes = [{ id: "p", examenId: "ex1", fecha: "2026-11-29", hora: "18:00", hecho: false }];
  const s = propuestaPlanExamen(EXAMEN, "2026-11-10", "18:00", "09:00");
  igual(s.length, 4);
  cierto(!s.some(function (x) { return x.fecha === "2026-11-29"; }));
});

// ---------- ¿QUÉ ESTUDIO HOY? ----------
prueba("Qué estudio hoy", "sin nada pendiente no propone nada", function () {
  igual(queEstudioHoy(hoy()), []);
});
prueba("Qué estudio hoy", "una entrega atrasada va antes que un examen", function () {
  estado.deberes = [{ id: "d", titulo: "Redacción", fecha: sumarDias(hoy(), -1), hecho: false }];
  estado.examenes = [{ id: "e", asignatura: "Física", tema: "", fecha: sumarDias(hoy(), 2), hora: "" }];
  igual(queEstudioHoy(hoy()).map(function (c) { return c.tipo; }), ["deber", "examen"]);
});
prueba("Qué estudio hoy", "el examen más cercano va primero", function () {
  estado.examenes = [
    { id: "a", asignatura: "Inglés", tema: "", fecha: sumarDias(hoy(), 6), hora: "" },
    { id: "b", asignatura: "Historia", tema: "", fecha: sumarDias(hoy(), 1), hora: "" },
    { id: "c", asignatura: "Lengua", tema: "", fecha: sumarDias(hoy(), 20), hora: "" }
  ];
  const c = queEstudioHoy(hoy());
  igual(c.map(function (x) { return x.asignatura; }), ["Historia", "Inglés"], "el de dentro de 20 días no sale");
  cierto(c[0].texto.includes("mañana"));
});
prueba("Qué estudio hoy", "como mucho enseña 3 cosas", function () {
  for (let i = 0; i < 6; i++) estado.examenes.push({ id: "e" + i, asignatura: "A" + i, tema: "", fecha: sumarDias(hoy(), i + 1), hora: "" });
  igual(queEstudioHoy(hoy()).length, 3);
});
prueba("Qué estudio hoy", "incluye las tarjetas que tocan hoy", function () {
  estado.tarjetas = [{ id: "t", asignatura: "Inglés", caja: 1, proxima: hoy() }];
  igual(queEstudioHoy(hoy())[0].tipo, "tarjetas");
});

// ---------- RESUMEN DEL DOMINGO ----------
prueba("Resumen", "domingoDeLaSemana", function () {
  igual(domingoDeLaSemana("2026-11-10"), "2026-11-15", "martes");
  igual(domingoDeLaSemana("2026-11-15"), "2026-11-15", "domingo");
  igual(domingoDeLaSemana("2026-11-16"), "2026-11-22", "lunes");
});
prueba("Resumen", "textoMinutos", function () {
  igual(textoMinutos(45), "45 min");
  igual(textoMinutos(120), "2 h");
  igual(textoMinutos(200), "3 h 20 min");
});
prueba("Resumen", "cuenta los minutos y días de la semana y lo que viene", function () {
  estado.sesiones = [
    { fecha: "2026-11-10", min: 60 }, { fecha: "2026-11-10", min: 40 }, { fecha: "2026-11-12", min: 100 },
    { fecha: "2026-11-08", min: 500 }   // la semana anterior: no cuenta
  ];
  estado.examenes = [{ id: "e", asignatura: "Física", fecha: "2026-11-18" }, { id: "f", asignatura: "Lengua", fecha: "2026-11-30" }];
  estado.deberes = [{ id: "d", titulo: "X", fecha: "2026-11-17", hecho: false }];
  const r = textoResumenSemana("2026-11-15");
  cierto(r.cuerpo.includes("3 h 20 min en 2 días"), r.cuerpo);
  cierto(r.cuerpo.includes("1 examen (Física) y 1 entrega"), r.cuerpo);
});
prueba("Resumen", "si no estudiaste, te anima", function () {
  cierto(textoResumenSemana("2026-11-15").cuerpo.includes("no has estudiado"));
});
prueba("Resumen", "el texto cabe en el aviso (máximo 300 letras)", function () {
  for (let i = 0; i < 40; i++) estado.examenes.push({ id: "e" + i, asignatura: "Asignatura con nombre muy largo " + i, fecha: "2026-11-17" });
  cierto(textoResumenSemana("2026-11-15").cuerpo.length <= 300);
});

// ---------- ESTADÍSTICAS POR ASIGNATURA ----------
prueba("Por asignatura", "suma los minutos de cada asignatura desde una fecha", function () {
  estado.sesiones = [
    { fecha: sumarDias(hoy(), -2), min: 30, asignatura: "Inglés" },
    { fecha: sumarDias(hoy(), -1), min: 20, asignatura: "Inglés" },
    { fecha: sumarDias(hoy(), -40), min: 99, asignatura: "Inglés" },
    { fecha: hoy(), min: 25, asignatura: "" }
  ];
  igual(minutosPorAsignatura(sumarDias(hoy(), -6)), { "Inglés": 50, "Sin asignatura": 25 });
  igual(minutosPorAsignatura(null)["Inglés"], 149, "siempre");
});
prueba("Por asignatura", "avisa de asignaturas con examen cerca que no has tocado", function () {
  estado.sesiones = [{ fecha: hoy(), min: 30, asignatura: "Inglés" }];
  estado.examenes = [
    { id: "a", asignatura: "Inglés", fecha: sumarDias(hoy(), 3) },
    { id: "b", asignatura: "Física", fecha: sumarDias(hoy(), 5) },
    { id: "c", asignatura: "Lengua", fecha: sumarDias(hoy(), 30) }
  ];
  igual(asignaturasOlvidadas(hoy()).map(function (o) { return o.asignatura; }), ["Física"]);
});


// ---------- RANGOS Y XP ----------
function sesionDia(fecha, min, salidas) { estado.sesiones.push({ fecha: fecha, hora: "18:00", min: min, objetivo: "x", asignatura: "", distracciones: salidas || 0 }); }
prueba("Rangos", "1 XP por minuto y +10 si no sales de la app", function () {
  sesionDia("2026-11-10", 45, 0);
  sesionDia("2026-11-10", 30, 2);
  igual(xpPorDia(), [{ fecha: "2026-11-10", xp: 85 }]);
});
prueba("Rangos", "+20 por cada plan cumplido y +1 por tarjeta", function () {
  sesionDia("2026-11-10", 25, 1);
  estado.planes = [{ id: "p", fecha: "2026-11-10", hecho: true }, { id: "q", fecha: "2026-11-10", hecho: false }];
  estado.repasos = { "2026-11-10": 12 };
  igual(xpTotal(), 25 + 20 + 12);
});
prueba("Rangos", "como mucho 300 XP al día", function () {
  sesionDia("2026-11-10", 500, 0);
  sesionDia("2026-11-11", 50, 1);
  igual(xpTotal(), 350);
});
prueba("Rangos", "bonus al llegar a 7 días de racha", function () {
  for (let i = 1; i <= 7; i++) sesionDia("2026-11-0" + i, 10, 1);
  igual(bonusRacha(), [{ fecha: "2026-11-07", xp: 50 }]);
  igual(xpTotal(), 70 + 50);
});
prueba("Rangos", "hay 19 escalones: 6 rangos con 3 divisiones y Apex", function () {
  const e = escalones();
  igual(e.length, 19);
  igual([e[0].xp, e[1].xp, e[2].xp, e[3].xp], [0, 100, 200, 300]);
  igual(e[18].xp, 18000);
});
prueba("Rangos", "nombre y división según la XP", function () {
  igual(rangoDe(0).nombre, "Bronce III");
  igual(rangoDe(150).nombre, "Bronce II");
  igual(rangoDe(299).nombre, "Bronce I");
  igual(rangoDe(300).nombre, "Plata III");
  igual(rangoDe(1400).nombre, "Oro II");
  igual(rangoDe(25000).nombre, "Apex");
});
prueba("Rangos", "cuánto falta y la barra", function () {
  const r = rangoDe(150);
  igual([r.siguiente, r.falta, r.porcentaje], ["Bronce I", 50, 50]);
  igual(rangoDe(18000).falta, 0, "en Apex no falta nada");
});
prueba("Rangos", "historial: el día en que conseguiste cada rango", function () {
  sesionDia("2026-11-01", 200, 1);
  sesionDia("2026-11-02", 200, 1);   // aquí pasas de 300: Plata
  igual(historialRangos(), [{ rango: 0, fecha: null }, { rango: 1, fecha: "2026-11-02" }]);
});
prueba("Rangos", "detecta cuando subes (y solo una vez)", function () {
  estado.rangoVisto = 0;
  sesionDia("2026-11-10", 120, 1);
  cierto(comprobarSubida().endsWith(" ¡Subes a Bronce II!"));
  igual(comprobarSubida(), "");
});
prueba("Rangos", "numeroBonito pone el punto de miles", function () {
  igual(numeroBonito(18000), "18.000");
  igual(numeroBonito(950), "950");
});


// ---------- PLANES DE "OTRA COSA" ----------
prueba("Planes", "los planes antiguos (sin tipo) son de estudio", function () {
  cierto(esPlanEstudio({ objetivo: "Repasar" }));
  cierto(!esPlanEstudio({ tipo: "otro", objetivo: "Cargar los cascos" }));
});
prueba("Planes", "un plan de otra cosa tiene botón Hecho, no Estudiar", function () {
  cierto(botonPlan({ id: "a", tipo: "otro" }, "▶ Estudiar").includes("plan-hecho"));
  cierto(botonPlan({ id: "b" }, "▶ Estudiar").includes("empezar-plan"));
});
prueba("Planes", "el aviso de otra cosa no habla de minutos de estudio", function () {
  igual(textoAvisoPlan({ tipo: "otro", objetivo: "Abrigo", min: 0 }), FRASE_PALABRA + " Toca: «Abrigo».");
  cierto(textoAvisoPlan({ objetivo: "Repasar", min: 25 }).includes("25 min"));
});
prueba("Planes", "cumplir un plan de otra cosa no da XP", function () {
  estado.planes = [{ id: "a", tipo: "otro", fecha: "2026-11-10", hecho: true }];
  igual(xpTotal(), 0);
});
prueba("Planes", "¿Qué estudio hoy? no propone planes de otra cosa", function () {
  estado.planes = [{ id: "a", tipo: "otro", objetivo: "Abrigo", fecha: hoy(), hora: "23:59", hecho: false }];
  igual(queEstudioHoy(hoy()), []);
});


// ---------- GENERADOR DE TEST ----------
// Azar fijo para que las pruebas den siempre lo mismo
function azarFijo() { let x = 7; return function () { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }
const APUNTES = "La Revolución Francesa comenzó en 1789 con la toma de la Bastilla, el 14 de julio.\n" +
  "Las causas principales fueron la crisis económica, las desigualdades sociales y la influencia de la Ilustración.\n" +
  "La sociedad del Antiguo Régimen estaba dividida en tres estamentos: nobleza, clero y tercer estado.\n" +
  "- Luis XVI fue ejecutado en la guillotina en 1793, durante la etapa de la Convención.\n" +
  "Robespierre dirigió el período del Terror, en el que miles de personas fueron ejecutadas.\n" +
  "Los jacobinos eran el grupo más radical, mientras que los girondinos eran más moderados.\n" +
  "En 1799 Napoleón Bonaparte dio un golpe de Estado y puso fin a la Revolución.\n" +
  "Napoleón se coronó emperador en 1804 y extendió su imperio por gran parte de Europa.\n" +
  "Napoleón fue derrotado definitivamente en la batalla de Waterloo en 1815.\n" +
  "Rousseau escribió El contrato social, donde defendía la soberanía nacional.";
prueba("Apuntes", "parte los apuntes en frases y quita las viñetas", function () {
  const f = dividirFrases("TEMA 1\n- El primer punto tiene más de seis palabras. El segundo también tiene seis palabras o más.\nCorta");
  igual(f, ["El primer punto tiene más de seis palabras.", "El segundo también tiene seis palabras o más."]);
});


prueba("Apuntes", "junta las frases que vienen cortadas en dos líneas (PDF y fotos)", function () {
  igual(juntarLineas("La Revolución comenzó\nen 1789 con la toma de la Bas-\ntilla.\n- Punto nuevo"), ["La Revolución comenzó en 1789 con la toma de la Bastilla.", "- Punto nuevo"]);
  igual(juntarLineas("clero y tercer\n\nestado.\n\nOtra frase."), ["clero y tercer estado.", "", "Otra frase."]);
});
prueba("Lector de archivos", "reconoce el tipo de archivo", function () {
  igual([tipoArchivo("tema1.PDF", ""), tipoArchivo("a.docx", ""), tipoArchivo("a.doc", ""), tipoArchivo("foto.jpg", ""), tipoArchivo("x", "image/png"), tipoArchivo("n.txt", ""), tipoArchivo("a.zip", "")],
    ["pdf", "docx", "doc", "imagen", "imagen", "texto", "otro"]);
});
prueba("Lector de archivos", "saca el texto del XML de Word por párrafos", function () {
  igual(textoDeWord('<w:p><w:r><w:t>Tema 1</w:t></w:r></w:p><w:p><w:r><w:t>Uno &amp; </w:t></w:r><w:r><w:t>dos</w:t></w:r></w:p>'), "Tema 1\nUno & dos");
});


prueba("Apuntes", "quita el índice, los encabezados y los números de página", function () {
  const pdf = "Ministerio de Educación\nÍNDICE\n14 5 Introducción a protocolos en red ............ 14\n" +
    "Ministerio de Educación\nPágina 2\nUn protocolo es un conjunto de reglas para comunicar equipos en una red.\n" +
    "Ministerio de Educación\n3 / 20\nEl modelo OSI divide la comunicación en siete capas distintas.";
  igual(dividirFrases(pdf), ["Un protocolo es un conjunto de reglas para comunicar equipos en una red.", "El modelo OSI divide la comunicación en siete capas distintas."]);
});
prueba("Apuntes", "no usa frases que no se entienden solas ni títulos", function () {
  const t = "Las redes se dividen en subredes más pequeñas.\nEsta división es un paso para facilitar la gestión del tráfico.\n" +
    "Introducción a los protocolos de red de área local\nPor ello los routers necesitan tablas de rutas actualizadas.";
  igual(dividirFrases(t), ["Las redes se dividen en subredes más pequeñas."]);
});


prueba("Apuntes", "no confunde frases normales con definiciones", function () {
  const d = buscarDefiniciones([
    "Quitando la primera dirección que es la dirección de la subred quedarían 30 hosts.",
    "La diferencia con DHCP es que DHCP configura la conexión de los equipos.",
    "Existen máscaras que no son estándares y que se usan para crear subredes.",
    "El servidor es un equipo o programa que ofrece una funcionalidad a otros."]);
  igual(d.map(function (x) { return x.termino; }), ["El servidor"]);
});




// ---------- HORAS DE SILENCIO ----------
const SILENCIO = { silencio: true, silDesde: "23:00", silHasta: "07:00", silencioClases: false };
function hhmm(d) { return fechaISO(d) + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
prueba("Silencio", "un aviso a las 23:30 pasa a las 07:00 del día siguiente", function () {
  igual(hhmm(fueraDeSilencio(new Date("2026-11-20T23:30:00"), SILENCIO, [])), "2026-11-21 07:00");
});
prueba("Silencio", "un aviso a las 05:00 pasa a las 07:00 del mismo día", function () {
  igual(hhmm(fueraDeSilencio(new Date("2026-11-20T05:00:00"), SILENCIO, [])), "2026-11-20 07:00");
});
prueba("Silencio", "fuera del silencio no cambia", function () {
  igual(hhmm(fueraDeSilencio(new Date("2026-11-20T18:00:00"), SILENCIO, [])), "2026-11-20 18:00");
});
prueba("Silencio", "si está apagado, no cambia nada", function () {
  igual(hhmm(fueraDeSilencio(new Date("2026-11-20T23:30:00"), Object.assign({}, SILENCIO, { silencio: false }), [])), "2026-11-20 23:30");
});
prueba("Silencio", "en clase: se mueve al final de la clase", function () {
  // 2026-11-20 es viernes → dia 4
  const horario = [{ tipo: "clase", dia: 4, inicio: "08:00", fin: "14:30" }, { tipo: "estudio", dia: 4, inicio: "17:00", fin: "18:00" }];
  const c = Object.assign({}, SILENCIO, { silencioClases: true });
  igual(hhmm(fueraDeSilencio(new Date("2026-11-20T10:00:00"), c, horario)), "2026-11-20 14:30");
  igual(hhmm(fueraDeSilencio(new Date("2026-11-20T17:30:00"), c, horario)), "2026-11-20 17:30", "los bloques de estudio no silencian");
});
prueba("Silencio", "al terminar la noche, si empieza una clase, espera a que acabe", function () {
  const horario = [{ tipo: "clase", dia: 4, inicio: "07:00", fin: "08:00" }];
  igual(hhmm(fueraDeSilencio(new Date("2026-11-20T06:00:00"), Object.assign({}, SILENCIO, { silencioClases: true }), horario)), "2026-11-20 08:00");
});

// ---------- PEGAR UNA LISTA DE TARJETAS ----------
prueba("Tarjetas", "pegar una lista: una tarjeta por línea con distintos separadores", function () {
  const r = parsearListaTarjetas("¿Qué es DHCP? - Reparte direcciones IP\nPuerto de HTTPS = 443\n- Capital de Francia: París\n\nlínea sin separador\nIPv4\t32 bits");
  igual(r.tarjetas, [
    { pregunta: "¿Qué es DHCP?", respuesta: "Reparte direcciones IP" },
    { pregunta: "Puerto de HTTPS", respuesta: "443" },
    { pregunta: "Capital de Francia", respuesta: "París" },
    { pregunta: "IPv4", respuesta: "32 bits" }]);
  igual(r.malas, 1);
});
prueba("Tarjetas", "un guion dentro de una palabra no corta la tarjeta", function () {
  igual(parsearListaTarjetas("Wi-Fi - red inalámbrica").tarjetas, [{ pregunta: "Wi-Fi", respuesta: "red inalámbrica" }]);
});


// ---------- NOVEDADES 3.8 ----------
prueba("Rangos", "un test da 3 XP por punto de nota", function () {
  estado.testsHechos = [{ fecha: "2026-11-10", nota: 8, bien: 8, preguntas: 10 }, { fecha: "2026-11-10", nota: 5.5, bien: 11, preguntas: 20 }];
  igual(xpTotal(), 24 + 17);
});
prueba("Tarjetas", "compartir y volver a pegar da las mismas tarjetas", function () {
  estado.tarjetas = [
    { id: "a", asignatura: "Redes", pregunta: "¿Qué es DHCP?", respuesta: "Reparte IP", caja: 1, proxima: hoy() },
    { id: "b", asignatura: "Redes", pregunta: "Wi-Fi - estándar", respuesta: "802.11 = inalámbrico", caja: 1, proxima: hoy() },
    { id: "c", asignatura: "Redes", pregunta: "Puerto de HTTPS: cuál", respuesta: "443", caja: 1, proxima: hoy() },
    { id: "d", asignatura: "Otra", pregunta: "No sale", respuesta: "x", caja: 1, proxima: hoy() }];
  const texto = textoCompartirTarjetas("Redes");
  cierto(texto.indexOf("📚 Tarjetas de Redes") === 0);
  const r = parsearListaTarjetas(texto);
  igual(r.malas, 0);
  igual(r.tarjetas.map(function (t) { return t.respuesta; }), ["Reparte IP", "802.11=inalámbrico", "443"]);
  igual(r.tarjetas[0].pregunta, "¿Qué es DHCP?");
});
prueba("Repaso exprés", "sale con un examen hoy o mañana, no pasado mañana", function () {
  estado.examenes = [{ id: "e", asignatura: "Redes", fecha: sumarDias(hoy(), 2), hora: "" }];
  igual(examenParaRepasoExpres(hoy()), null);
  estado.examenes[0].fecha = sumarDias(hoy(), 1);
  igual(examenParaRepasoExpres(hoy()).asignatura, "Redes");
});
prueba("Consejos", "enseña uno que no has usado, y el siguiente a los 2 días", function () {
  estado.consejos = { vistos: [], ultimo: null, actual: null };
  const primero = consejoDeHoy("2026-11-10");
  igual(primero.id, "tocar");
  igual(consejoDeHoy("2026-11-10").id, "tocar", "sigue saliendo hasta que lo cierras");
  cerrarConsejo("2026-11-10");
  igual(consejoDeHoy("2026-11-11"), null, "al día siguiente no");
  igual(consejoDeHoy("2026-11-12").id, "rapido");
});
prueba("Consejos", "no enseña lo que ya usas", function () {
  estado.consejos = { vistos: [], ultimo: null, actual: null };
  estado.tarjetas = [{ id: "t", asignatura: "Som", caja: 1, proxima: hoy() }];
  igual(consejoDeHoy("2026-11-10").id, "rapido");
});


// ---------- TEST Y TARJETAS PARA LA ESO ----------
prueba("Modo escribir", "acepta mayúsculas, signos y artículos", function () {
  igual(compararRespuesta("París", "parís"), "si");
  igual(compararRespuesta("the dog", "dog"), "si");
  igual(compararRespuesta("  ¡Mitocondria! ", "La mitocondria"), "si");
});
prueba("Modo escribir", "una tilde o una letra mal es «casi»", function () {
  igual(compararRespuesta("paris", "París"), "casi");
  igual(compararRespuesta("fotosintesis", "fotosíntesis"), "casi");
  igual(compararRespuesta("beatiful", "beautiful"), "casi");
});
prueba("Modo escribir", "otra palabra es «no» y vale cualquiera de varias opciones", function () {
  igual(compararRespuesta("gato", "perro"), "no");
  igual(compararRespuesta("", "perro"), "no");
  igual(compararRespuesta("coche", "car / coche"), "si");
  igual(compararRespuesta("rojo", "red, rojo"), "si");
});
prueba("Modo escribir", "las respuestas largas las compara el alumno", function () {
  igual(compararRespuesta("algo", "Un servicio que reparte direcciones IP a los equipos de la red"), null);
});
prueba("Apuntes", "se guardan por asignatura y se conservan los de antes", function () {
  estado.testApuntes = "apuntes viejos";
  estado.testAsignatura = "Historia";
  igual(apuntesDe("Historia"), "apuntes viejos");
  guardarApuntes("Inglés", "vocabulario");
  igual([apuntesDe("Inglés"), apuntesDe("Historia"), apuntesDe("Física")], ["vocabulario", "apuntes viejos", ""]);
  guardarApuntes("Inglés", "");
  igual(Object.keys(estado.apuntes), ["Historia"]);
});

// ---------- Curso: fechas, evaluaciones y resúmenes ----------
prueba("Curso", "las fechas por defecto dependen del curso (septiembre a junio)", function () {
  const nov = fechasCurso("2026-11-22");
  igual([nov.curso, nov.fin1, nov.fin2, nov.pau], [2026, "2026-12-22", "2027-03-19", "2027-06-01"]);
  igual(fechasCurso("2027-02-10").curso, 2026);
  igual(fechasCurso("2027-09-15").curso, 2027);
});
prueba("Curso", "se usan las fechas propias solo si son de este curso", function () {
  estado.fechasCurso = { curso: 2026, fin1: "2026-12-19" };
  igual(fechasCurso("2026-11-22").fin1, "2026-12-19");
  igual(fechasCurso("2027-10-01").fin1, "2027-12-22");
});
prueba("Curso", "sabe en qué evaluación estamos", function () {
  igual(evaluacionActual("2026-11-22").numero, 1);
  igual(evaluacionActual("2026-12-23").numero, 2);
  igual(evaluacionActual("2027-04-01").numero, 3);
  igual(evaluacionActual("2027-07-15"), null);
});
prueba("Curso", "el aviso de racha avisa del protector", function () {
  cierto(textoAvisoRacha(5, true).includes("5 días"));
  cierto(textoAvisoRacha(5, true).includes("protector"));
  cierto(!textoAvisoRacha(1, false).includes("protector"));
  cierto(textoAvisoRacha(1, false).includes("1 día "));
});
prueba("Curso", "mejor racha y resumen de un periodo", function () {
  estado.sesiones = [
    { fecha: "2026-10-01", min: 30, asignatura: "Historia" },
    { fecha: "2026-10-02", min: 20, asignatura: "Inglés" },
    { fecha: "2026-10-03", min: 40, asignatura: "Historia" },
    { fecha: "2026-10-05", min: 10, asignatura: "Inglés" },
    { fecha: "2026-12-30", min: 99, asignatura: "Física" }
  ];
  estado.testsHechos = [{ fecha: "2026-10-02", nota: 7.5 }, { fecha: "2026-10-04", nota: 9 }];
  estado.repasos = { "2026-10-03": 12, "2027-01-01": 5 };
  const r = resumenPeriodo("2026-09-08", "2026-12-22");
  igual([r.minutos, r.dias, r.asignaturaTop, r.minutosTop, r.mejorRacha, r.tests, r.mejorNota, r.tarjetas],
    [100, 4, "Historia", 70, 3, 2, 9, 12]);
});
prueba("Curso", "solo avisa del resumen cerca del fin y si no lo has visto", function () {
  estado.sesiones = [{ fecha: "2026-10-01", min: 30, asignatura: "Historia" }];
  igual(evaluacionParaAvisar("2026-11-22"), null);
  igual(evaluacionParaAvisar("2026-12-20").numero, 1);
  igual(evaluacionParaAvisar("2027-01-03").numero, 1);
  estado.resumenesVistos = ["2026-1"];
  igual(evaluacionParaAvisar("2026-12-20"), null);
});

// ---------- Recuperaciones ----------
const TODOS = [0, 1, 2, 3, 4, 5, 6];
function recuDePrueba(datos) {
  const r = Object.assign({ id: "r1", asignatura: "Matemáticas", evaluacion: 1, notaAnterior: 4, temas: [{ texto: "Polinomios", hecho: false }, { texto: "Ecuaciones", hecho: false }], examenId: "e1", recuperada: false, notaFinal: null }, datos);
  estado.recuperaciones = [r];
  estado.examenes = [{ id: "e1", recuId: "r1", asignatura: "Matemáticas", tema: "Recuperación 1ª evaluación", fecha: sumarDias(hoy(), 5), hora: "" }];
  return r;
}
prueba("Recuperaciones", "reparte un tema por sesión y deja el último día para repasar", function () {
  const s = repartirTemas(["A", "B", "C", "D"], diasParaEstudiar("2026-12-23", "2027-01-14", TODOS), []);
  igual(s.map(function (x) { return x.fecha; }), ["2026-12-23", "2026-12-28", "2027-01-03", "2027-01-08", "2027-01-13"]);
  igual(s.map(function (x) { return x.temas.join(); }), ["A", "B", "C", "D", ""]);
  cierto(s[4].final);
});
prueba("Recuperaciones", "si hay más temas que días, los junta y no se deja ninguno", function () {
  const s = repartirTemas(["A", "B", "C", "D", "E"], diasParaEstudiar("2027-01-11", "2027-01-14", TODOS), []);
  igual(s.map(function (x) { return x.temas.length; }), [3, 2, 0]);
  igual(repartirTemas(["A", "B"], ["2027-01-13"], []).map(function (x) { return x.temas.join(); }), ["A,B"]);
  igual(repartirTemas(["A"], [], []), []);
});
prueba("Recuperaciones", "al editar los temas se conservan los ya repasados", function () {
  const t = leerTemas("Polinomios\n\n Ecuaciones \nPolinomios\nFunciones", [{ texto: "Ecuaciones", hecho: true }]);
  igual(t, [{ texto: "Polinomios", hecho: false }, { texto: "Ecuaciones", hecho: true }, { texto: "Funciones", hecho: false }]);
});
prueba("Recuperaciones", "propone recuperar la evaluación anterior", function () {
  igual(["2026-12-10", "2027-01-15", "2027-04-10", "2027-07-01"].map(evaluacionARecuperar), [1, 1, 2, 3]);
});
prueba("Recuperaciones", "con un 5 está recuperada; con menos, sigue pendiente", function () {
  let r = recuDePrueba();
  ponerNotaRecu(r, 5);
  igual([r.recuperada, recusPendientes().length, notaDeExamen("e1").nota], [true, 0, 5]);
  r = recuDePrueba({ temas: [{ texto: "Polinomios", hecho: true }] });
  ponerNotaRecu(r, 4.9);
  igual([r.recuperada, r.examenId, r.temas[0].hecho, recusPendientes().length], [false, null, false, 1]);
});
prueba("Recuperaciones", "la nota de recuperación no cambia la media", function () {
  estado.notas = [{ id: "n", asignatura: "Matemáticas", nota: 4, evaluacion: 1 }];
  ponerNotaRecu(recuDePrueba(), 8);
  igual(mediaAsignatura(notasDe("Matemáticas")), 4);
});
prueba("Recuperaciones", "al terminar la sesión se marca solo el tema estudiado", function () {
  const r = recuDePrueba();
  temasDeLaSesion({ recuId: "r1", temas: ["Polinomios"], planId: null });
  igual(r.temas.map(function (t) { return t.hecho; }), [true, false]);
  igual(temasDeLaSesion({ planId: null }), "");
});
prueba("Recuperaciones", "«¿Qué estudio hoy?» propone el tema que toca, sin repetir el examen", function () {
  recuDePrueba();
  const c = queEstudioHoy(hoy());
  igual(c.map(function (x) { return x.tipo + ":" + x.titulo; }), ["recu:Polinomios"]);
});
prueba("Recuperaciones", "una copia de seguridad antigua (sin recuperaciones) funciona", function () {
  igual(revisarDatos({ sesiones: [], notas: [{ id: "a", nota: 5 }] }).datos.recuperaciones, []);
});
prueba("Notas", "los porcentajes se cuentan por separado en cada evaluación", function () {
  estado.notas = [{ id: "a", asignatura: "Inglés", nota: 4, porcentaje: 100, evaluacion: 1 }, { id: "b", asignatura: "Inglés", nota: 8, porcentaje: 40, evaluacion: 2 }];
  igual([1, 2, 3].map(function (ev) { return porcentajeUsado(otrasNotas("Inglés", ev, "")); }), [100, 40, 0]);
  igual(mediaAsignatura(notasDe("Inglés")), 6);
});

prueba("Recuperaciones", "respeta los días elegidos y evita las fiestas", function () {
  igual(diasParaEstudiar("2026-12-31", "2027-01-08", [1, 3, 5]), ["2027-01-04"]);   // el 1 y el 6 son fiesta
  igual(diasParaEstudiar("2027-01-01", "2027-01-02", TODOS), ["2027-01-01"], "si solo queda la fiesta, la usa");
});
prueba("Recuperaciones", "varias recuperaciones no se pisan", function () {
  estado.examenes = []; estado.recuperaciones = [];
  for (const id of ["a", "b", "c"]) {
    estado.recuperaciones.push({ id: id, asignatura: id, evaluacion: 1, notaAnterior: 3, examenId: "e" + id, recuperada: false, notaFinal: null,
      temas: ["1", "2", "3"].map(function (t) { return { texto: id + t, hecho: false }; }) });
    estado.examenes.push({ id: "e" + id, asignatura: id, tema: "", fecha: sumarDias(hoy(), 16), hora: "" });
  }
  for (const r of estado.recuperaciones) {
    planRecu = { id: r.id, hora: "18:00", min: 45 };
    for (const s of sesionesRecu(r)) estado.planes.push({ id: nuevoId(), recuId: r.id, fecha: s.fecha, hora: s.hora, min: s.min, hecho: false });
  }
  igual(estado.planes.length, 12);
  for (const p of estado.planes) for (const q of estado.planes) {
    if (p === q || p.fecha !== q.fecha) continue;
    cierto(aMinutos(p.hora) >= aMinutos(q.hora) + q.min || aMinutos(q.hora) >= aMinutos(p.hora) + p.min, p.fecha + " " + p.hora + " choca con " + q.hora);
  }
});
prueba("Recuperaciones", "el día antes propone los temas que faltan", function () {
  const r = recuDePrueba();
  estado.examenes[0].fecha = sumarDias(hoy(), 1);
  cierto(tarjetaRepasoExpres().includes("Polinomios, Ecuaciones"));
  cierto(tarjetaRepasoExpres().includes("estudiar-recu"));
  for (const t of r.temas) t.hecho = true;
  cierto(!tarjetaRepasoExpres().includes("estudiar-recu"), "sin temas pendientes, lo de siempre");
});
prueba("Planificador", "busca una hora libre: después, y si no antes", function () {
  const dia = sumarDias(hoy(), 3);
  igual(horaLibre(dia, "18:00", 45, []), "18:00");
  igual(horaLibre(dia, "18:00", 45, [{ fecha: dia, hora: "18:00", min: 45 }]), "18:45");
  igual(horaLibre(dia, "18:00", 45, [{ fecha: dia, hora: "17:30", min: 300 }]), "16:00");
  igual(horaLibre(dia, "18:00", 45, [{ fecha: sumarDias(dia, 1), hora: "18:00", min: 45 }]), "18:00");
});

// ---------- Tarjetas tocando y Apix te conoce ----------
prueba("Apuntes", "las palabras tocadas son la respuesta", function () {
  igual(tarjetaDeFrase("El puerto habitual de HTTPS es el 443.", [7]), { pregunta: "El puerto habitual de HTTPS es el _____.", respuesta: "443" });
  igual(tarjetaDeFrase("Usa un «controlador de dominio», que manda.", [2, 3, 4]), { pregunta: "Usa un «_____», que manda.", respuesta: "controlador de dominio" });
  igual(tarjetaDeFrase("HTTP usa el 80 y HTTPS el 443.", [3, 7]).respuesta, "80, 443");
  igual(tarjetaDeFrase("Hoy llueve mucho en toda la sierra.", []), null);
});
prueba("Apuntes", "si es una definición, propone la pregunta sin tocar nada", function () {
  igual(tarjetaDeFrase("El protocolo es el conjunto de reglas que usan dos equipos.", []), { pregunta: "¿Qué es el protocolo?", respuesta: "el conjunto de reglas que usan dos equipos" });
});
prueba("Apuntes", "si la frase no tiene sujeto, pone delante su título", function () {
  igual(tarjetaDeFrase("Permite publicar páginas web en un servidor.", [2, 3], "Servidor web").pregunta, "Servidor web: Permite publicar _____ en un servidor.");
  igual(tarjetaDeFrase("El puerto habitual de HTTPS es el 443.", [7], "Puertos").pregunta, "El puerto habitual de HTTPS es el _____.");
});
prueba("Tarjetas", "ninguna vuelve después del examen", function () {
  estado.examenes = [{ id: "e", asignatura: "Som", tema: "", fecha: sumarDias(hoy(), 5), hora: "" }];
  igual(aplicarRespuesta({ asignatura: "Som", caja: 4 }, "si", hoy()).proxima, sumarDias(hoy(), 4));
  igual(aplicarRespuesta({ asignatura: "Som", caja: 1 }, "si", hoy()).proxima, sumarDias(hoy(), 1));
  igual(aplicarRespuesta({ asignatura: "Inglés", caja: 4 }, "si", hoy()).proxima, sumarDias(hoy(), 14));
});
prueba("Tarjetas", "el día antes del examen salen todas, una sola vez", function () {
  estado.examenes = [{ id: "e", asignatura: "Som", tema: "", fecha: sumarDias(hoy(), 1), hora: "" }];
  estado.tarjetas = [{ id: "1", asignatura: "Som", caja: 5, proxima: sumarDias(hoy(), 9) }, { id: "2", asignatura: "Inglés", caja: 5, proxima: sumarDias(hoy(), 9) }];
  igual(tarjetasParaHoy(null).length, 1);
  aplicarRespuesta(estado.tarjetas[0], "si", hoy());
  igual(tarjetasParaHoy(null).length, 0);
});
prueba("Apix", "avisa de lo que se te atraganta", function () {
  estado.tarjetas = ["a", "b", "c"].map(function (id) { return { id: id, asignatura: "Python", caja: 1, proxima: hoy(), ultimoFallo: sumarDias(hoy(), -2) }; });
  cierto(apixTeConoce(hoy()).mensaje.includes("Python"));
  estado.tarjetas[0].ultimoFallo = sumarDias(hoy(), -20);
  igual(apixTeConoce(hoy()), null);
});
prueba("Apix", "avisa de la asignatura suspensa que llevas días sin tocar", function () {
  estado.sesiones = [{ fecha: sumarDias(hoy(), -9), min: 30, asignatura: "Python" }, { fecha: sumarDias(hoy(), -9), min: 30, asignatura: "Som" }];
  crearFilaBoletin("Python", cursoActual()).ev1 = 3;
  crearFilaBoletin("Som", cursoActual()).ev1 = 8;
  const a = apixTeConoce(hoy());
  igual(a.asignatura, "Python");
  cierto(a.mensaje.includes("9 días") && a.mensaje.includes("suspensa"));
  estado.sesiones.push({ fecha: sumarDias(hoy(), -1), min: 30, asignatura: "Python" });
  igual(apixTeConoce(hoy()), null);
});
prueba("Rangos", "los tests antiguos conservan su XP", function () {
  estado.testsHechos = [{ fecha: sumarDias(hoy(), -3), nota: 8 }];
  igual(xpTotal(), 24);
});

// ---------- Vacaciones ----------
function estudia() { for (const n of arguments) estado.sesiones.push({ fecha: sumarDias(hoy(), -n), min: 30, asignatura: "Som" }); }
prueba("Vacaciones", "la racha no se pierde, y esos días no suman", function () {
  estudia(10, 11, 12);
  igual(rachaActual(), 0);
  estado.vacaciones = [{ id: "v", desde: sumarDias(hoy(), -9), hasta: sumarDias(hoy(), 3) }];
  igual(rachaActual(), 3);
  estudia(5, 0);
  igual(rachaActual(), 5, "si estudias, suma");
});
prueba("Vacaciones", "al volver, la racha sigue y luego se puede perder", function () {
  estudia(10, 11);
  estado.vacaciones = [{ id: "v", desde: sumarDias(hoy(), -9), hasta: sumarDias(hoy(), -2) }];
  igual(rachaActual(), 2, "ayer lo salva el protector");
  estado.vacaciones[0].hasta = sumarDias(hoy(), -4);
  igual(rachaActual(), 0, "tres días sin estudiar tras volver");
});
prueba("Vacaciones", "no sirven para revivir una racha perdida", function () {
  cierto(errorVacaciones(sumarDias(hoy(), -5), sumarDias(hoy(), 5), "").includes("como mucho"));
  igual(errorVacaciones(sumarDias(hoy(), -2), sumarDias(hoy(), 5), ""), "");
  cierto(errorVacaciones(hoy(), sumarDias(hoy(), 200), "") !== "");
  cierto(errorVacaciones(sumarDias(hoy(), 3), hoy(), "") !== "");
  estado.vacaciones = [{ id: "v", desde: hoy(), hasta: sumarDias(hoy(), 5) }];
  cierto(errorVacaciones(sumarDias(hoy(), 4), sumarDias(hoy(), 9), "").includes("otras"));
  igual(errorVacaciones(hoy(), sumarDias(hoy(), 9), "v"), "");
});
prueba("Vacaciones", "Apix las ofrece a su tiempo", function () {
  igual(vacacionesParaOfrecer("2026-12-10"), null);
  igual(vacacionesParaOfrecer("2026-12-22").nombre, "Navidad");
  igual(vacacionesParaOfrecer("2027-01-02").nombre, "Navidad");
  igual(domingoPascua(2027), "2027-03-28");
  igual([2024, 2025, 2026].map(domingoPascua), ["2024-03-31", "2025-04-20", "2026-04-05"]);
  igual(vacacionesParaOfrecer("2027-03-20").nombre, "Semana Santa");
  estado.vacacionesVistas = ["2026-navidad"];
  igual(vacacionesParaOfrecer("2026-12-22"), null);
});
prueba("Vacaciones", "una copia con fechas raras no bloquea la app", function () {
  igual(revisarDatos({ vacaciones: [{ id: "a", desde: "0001-01-01", hasta: "2027-01-01" }, { id: "b", desde: "x", hasta: "y" }] }).datos.vacaciones, []);
});

// ---------- Modo PAU ----------
function pauDePrueba(temas) {
  estado.nivel = "bachillerato";
  estado.fechasCurso = { curso: fechasCurso(hoy()).curso, pau: sumarDias(lunesDe(hoy()), 70) };   // 10 semanas
  estado.pau = { comunidad: "Aragón", media: 7, objetivo: 7, asignaturas: Object.keys(temas).map(function (n) {
    return { id: n, nombre: n, subir: false, temas: temas[n].map(function (h, i) { return { texto: n + i, hecho: h, dia: h ? "2020-01-01" : "" }; }) };
  }) };
}
prueba("PAU", "calcula la nota que necesitas", function () {
  igual(notaPauNecesaria(7.5, 7), 6.25);
  igual(notaPauNecesaria(7, 7), 7);
  igual(notaPauNecesaria(9, 5), 4, "el mínimo es un 4");
  igual(textoNotaPau(5, 9).grande, "No llegas");
  igual(textoNotaPau(5, 9).texto, "Con un 10 en la PAU tendrías un 7.");
});
prueba("PAU", "reparte los temas y deja dos semanas para repasar", function () {
  pauDePrueba({ A: Array(12).fill(false), B: Array(12).fill(false) });
  const p = planPau(hoy());
  igual([p.porSemana, p.quedan, p.repaso], [3, 3, 2]);
  estado.pau.asignaturas[0].temas[0].hecho = true; estado.pau.asignaturas[0].temas[0].dia = hoy();
  igual([planPau(hoy()).porSemana, planPau(hoy()).quedan], [3, 2]);
});
prueba("PAU", "primero la asignatura más atrasada, y se van alternando", function () {
  pauDePrueba({ A: [true, true, false, false], B: [false, false], C: [] });
  igual(siguientesPau(9).map(function (s) { return s.tema.texto; }), ["B0", "A2", "B1", "A3"]);
  pauDePrueba({ A: [true], B: [] });
  igual([planPau(hoy()), siguientesPau(3).length], [null, 0]);
});
prueba("PAU", "al terminar la sesión marca el tema", function () {
  pauDePrueba({ A: [false, false] });
  cierto(temaPauDeLaSesion({ pauId: "A", pauTema: "A0" }).includes("PAU"));
  igual([temasPau(true), temaPauDeLaSesion({ pauId: "A", pauTema: "A0" }), temaPauDeLaSesion({})], [1, "", ""]);
});
prueba("PAU", "solo sale en Bachillerato, y las copias viejas funcionan", function () {
  igual(pauActiva(), false);
  pauDePrueba({ A: [false] });
  igual(pauActiva(), true);
  estado.nivel = "eso";
  igual(pauActiva(), false);
  igual(revisarDatos({ pau: { asignaturas: [{ id: "<x>", nombre: "A" }] } }).datos.pau.asignaturas[0].id, "x");
});

// ---------- Boletín ----------
function filaDePrueba(ev1, ev2, ev3, final) { return { id: "f", curso: cursoActual(), asignatura: "Inglés", ev1: ev1, ev2: ev2, ev3: ev3, final: final }; }
prueba("Boletín", "la final es la media, y la de verdad manda", function () {
  igual(finalBoletin(filaDePrueba(4, 6, null, null)), { nota: 5, aproximada: true });
  igual(finalBoletin(filaDePrueba(4, 6, 8, 7)), { nota: 7, aproximada: false });
  igual(finalBoletin(filaDePrueba(null, null, null, null)).nota, null);
  igual(finalBoletin(filaDePrueba(0, 6, null, null)).nota, 3);
});
prueba("Boletín", "si recuperas, cuenta la nota más alta y solo en su curso", function () {
  estado.recuperaciones = [{ id: "r", asignatura: "Inglés", evaluacion: 1, recuperada: true, notaFinal: 6, temas: [] }];
  igual(notasQueCuentan(filaDePrueba(4, 7, null, null)), [6, 7]);
  igual(notasQueCuentan(Object.assign(filaDePrueba(4, 7, null, null), { curso: 2020 })), [4, 7]);
  estado.recuperaciones[0].recuperada = false;
  igual(notasQueCuentan(filaDePrueba(4, 7, null, null)), [4, 7]);
});
prueba("Boletín", "dice qué necesitas para la final", function () {
  cierto(textoFinal(filaDePrueba(4, 6, null, null), 5).includes("necesitas un 5 en la que queda"));
  cierto(textoFinal(filaDePrueba(4, null, null, null), 5).includes("un 5,5 de media"));
  cierto(textoFinal(filaDePrueba(8, 7, null, null), 5).includes("asegurado"));
  cierto(textoFinal(filaDePrueba(1, 1, null, null), 5).includes("no llegas"));
});
prueba("Boletín", "cada curso va por separado", function () {
  crearFilaBoletin("Inglés", 2020).ev1 = 3;
  crearFilaBoletin("Música", cursoActual()).ev1 = 8;
  igual(asignaturasBoletin(2020), ["Inglés"]);
  igual(asignaturasBoletin(cursoActual()), ["Música"]);
  igual(crearFilaBoletin("Música", cursoActual()).ev1, 8);
  igual(estado.boletin.length, 2);
});
prueba("Boletín", "tus asignaturas salen solas y «Todas» no cuenta como asignatura", function () {
  estado.misAsignaturas = ["Python", "Todas", "Som"];
  igual(asignaturasBoletin(cursoActual()), ["Python", "Som"]);
  igual(gruposAsignaturas()["Mis asignaturas"], ["Python", "Som"]);
  igual(anadirMiAsignatura("todas"), false);
});
prueba("Boletín", "quitar una asignatura no borra sus notas", function () {
  estado.misAsignaturas = ["Python"];
  crearFilaBoletin("Python", cursoActual()).ev1 = 7;
  igual(cambiarAsigBoletin("Python"), false);
  igual(asignaturasBoletin(cursoActual()), []);
  igual(cambiarAsigBoletin("Python"), true);
  igual(filaBoletin("Python", cursoActual()).ev1, 7);
});
prueba("Boletín", "el resumen cuenta las suspensas, menos las recuperadas", function () {
  const notas = { "Aplicaciones Web": 1, "Digitalización": 5, "Inglés": 6, "Ipe 2": 6, "Python": 3, "Redes Locales": 5, "Seguridad Informática": 3, "Som": 7, "Sostenibilidad": 6 };
  for (const a in notas) crearFilaBoletin(a, cursoActual()).ev1 = notas[a];
  igual(resumenEvaluacion(cursoActual(), 1), { media: 42 / 9, suspensas: 3 });
  igual(resumenEvaluacion(cursoActual(), 2), null);
  estado.recuperaciones = [{ id: "r", asignatura: "Python", evaluacion: 1, recuperada: true, notaFinal: 6, temas: [] }];
  igual(resumenEvaluacion(cursoActual(), 1).suspensas, 2);
});
prueba("Boletín", "con 2 evaluaciones, los cálculos van sobre 2", function () {
  estado.numEvaluaciones = 2;
  igual(evaluaciones("2026-11-22").length, 2);
  igual(evaluacionARecuperar("2027-07-01"), 2);
  cierto(textoFinal(filaDePrueba(4, null, null, null), 5).includes("necesitas un 6 en la que queda"));
  cierto(textoFinal(filaDePrueba(4, 7, null, null), 5).includes("Final aproximada: 5,5"));
  igual(notasQueCuentan(filaDePrueba(4, 7, 1, null)), [4, 7]);
  cierto(!selectorEvaluacion("x", 1, false).includes("3ª"));
  cierto(selectorEvaluacion("x", 3, false).includes("3ª"), "algo ya guardado en la 3ª se conserva");
});
prueba("Boletín", "un curso anterior con 3 evaluaciones se sigue viendo entero", function () {
  estado.numEvaluaciones = 2;
  crearFilaBoletin("Latín", 2020).ev3 = 6;
  igual([evaluacionesDe(2020).length, evaluacionesDe(cursoActual()).length], [3, 2]);
});
prueba("Notas", "el texto corto dice lo mismo que el largo", function () {
  const casos = [[{ nota: 4, porcentaje: 40 }], [{ nota: 9, porcentaje: 60 }], [{ nota: 1, porcentaje: 80 }], [{ nota: 6, porcentaje: 100 }], [{ nota: 4 }], [{ nota: 10 }, { nota: 9 }], [{ nota: 0 }, { nota: 1 }]];
  igual(casos.map(function (c) { return textoCorto(c, 5); }),
    ["Necesitas un 5,67", "✓ 5 asegurado", "El 5 ya no es posible", "Ya está todo evaluado", "Necesitas un 6", "✓ 5 asegurado", "Con un solo examen no llegas al 5"]);
  cierto(textoNecesitas(casos[0], 5).includes("5,67"));
  cierto(textoNecesitas(casos[4], 5).includes("<b>6</b>"));
});
prueba("Notas", "en Exámenes van primero las peores y solo se abre una", function () {
  estado.notas = [{ id: "a", asignatura: "Arte", nota: 8, evaluacion: 1 }, { id: "b", asignatura: "Som", nota: 3, evaluacion: 1 }, { id: "c", asignatura: "Som", nota: 6, porcentaje: 50, evaluacion: 2 }];
  asigAbierta = "Som";
  const html = vistaNotasHTML();
  cierto(html.indexOf('data-asig="Som"') < html.indexOf('data-asig="Arte"'));
  igual(html.split('aria-expanded="true"').length - 1, 1);
  cierto(html.includes("Necesitas un 4 en la 2ª"));
  asigAbierta = "";
});
prueba("Notas", "pone la evaluación a todas las que no la tienen, sin pasar del 100 %", function () {
  estado.notas = [
    { id: "a", asignatura: "Inglés", nota: 4, porcentaje: 60, evaluacion: 1 }, { id: "b", asignatura: "Inglés", nota: 8, porcentaje: 50 },
    { id: "c", asignatura: "Som", nota: 8 }, { id: "d", asignatura: "Som", nota: 5, evaluacion: 2 }
  ];
  igual(ponerEvaluacionATodas(1), 1);
  igual(estado.notas.map(function (n) { return n.evaluacion || 0; }), [1, 0, 1, 2]);
});
prueba("Boletín", "una copia trucada no mete texto en las notas", function () {
  const f = revisarDatos({ boletin: [{ id: "<b>", curso: "2026", asignatura: "A", ev1: "<img>", ev2: 5 }] }).datos.boletin[0];
  igual([f.id, f.curso, f.ev1, f.ev2, f.ev3], ["b", 2026, null, 5, null]);
});

prueba("Profe", "la clase de hoy es lo más urgente y, si no hay prisa, el próximo examen", function () {
  igual(claseDeHoy(), null);
  estado.examenes = [{ id: "e", asignatura: "Redes", tema: "Tema 4", fecha: sumarDias(hoy(), 20) }];
  igual([claseDeHoy().asignatura, claseDeHoy().tema, claseDeHoy().min], ["Redes", "Tema 4", 25]);
  estado.planes = [{ id: "p", objetivo: "Bucles", asignatura: "Python", fecha: hoy(), hora: "18:00", min: 45, hecho: false }];
  igual([claseDeHoy().asignatura, claseDeHoy().min, claseDeHoy().planId], ["Python", 45, "p"]);
  estado.clase = { fecha: sumarDias(hoy(), -1), asignatura: "Ayer" };
  igual(claseDeHoy().asignatura, "Python", "la de ayer ya no vale");
});
prueba("Profe", "el repaso es solo de esa asignatura y de 8 preguntas como mucho", function () {
  estado.tarjetas = [];
  for (let i = 0; i < 12; i++) estado.tarjetas.push({ id: "r" + i, asignatura: "Redes", pregunta: "p", respuesta: "r", caja: 1, proxima: hoy() });
  estado.tarjetas.push({ id: "s", asignatura: "Som", pregunta: "p", respuesta: "r", caja: 1, proxima: hoy() });
  igual([tarjetasDeClase({ asignatura: "Redes" }).length, tarjetasDeClase({ asignatura: "Som" }).length, tarjetasDeClase({ asignatura: "Inglés" }).length], [8, 1, 0]);
});
prueba("Profe", "cuenta las clases de esta semana, una por día", function () {
  estado.clases = ["2026-12-18", "2026-12-21", "2026-12-23"];
  igual(clasesDeLaSemana("2026-12-24"), 2);
  estado.clase = { fecha: hoy() };
  terminarClase(); terminarClase();
  igual(estado.clases.filter(function (f) { return f === hoy(); }).length, 1);
});

function planPrueba(id, dia, hora) { return { id: id, tipo: "estudio", objetivo: id, asignatura: "Redes", fecha: dia, hora: hora, min: 25, hecho: false }; }
prueba("Insistir", "cada nivel avisa las veces que dice, y por defecto ninguna", function () {
  const p = planPrueba("p", "2026-03-10", "18:00");
  igual(insistenciasDePlan(p).length, 0);
  igual(["suave", "normal", "pesado"].map(function (n) { estado.avisosConfig = { insistir: n }; return insistenciasDePlan(p).length; }), [1, 3, 8]);
  igual(insistenciasDePlan(p)[0].cuando.getTime(), new Date("2026-03-10T18:10:00").getTime());
  igual(insistenciasDePlan(p)[0].clave, "p-ins1");
});
prueba("Insistir", "en las horas de silencio no insiste", function () {
  estado.avisosConfig = { insistir: "pesado" };   // silencio de 23:00 a 07:00
  igual(insistenciasDePlan(planPrueba("p", "2026-03-10", "22:30")).length, 2, "solo 22:40 y 22:55");
});
prueba("Insistir", "para si empiezas, cumples o hoy no puedes, y solo mira 5 planes", function () {
  estado.avisosConfig = { insistir: "suave" };
  const ahora = new Date("2026-03-10T17:00:00").getTime();
  estado.planes = ["a", "b", "c", "d", "e", "f", "g", "h"].map(function (id) { return planPrueba(id, "2026-03-10", "18:00"); });
  estado.planes[0].hecho = true; estado.planes[1].empezado = true; estado.planes[2].hoyNo = true;
  igual(insistenciasPendientes(ahora).map(function (a) { return a.clave[0]; }), ["d", "e", "f", "g", "h"]);
  estado.planes = [Object.assign(planPrueba("x", "2026-03-10", "18:00"), { tipo: "otro", min: 0 })];
  igual(insistenciasPendientes(ahora).length, 0, "«otra cosa» no es estudiar");
});

// ---------- Ejecutar todas ----------
function ejecutarPruebas() {
  const guardado = estado;
  const resultados = [];
  for (const p of PRUEBAS) {
    estado = datosVacios();
    try {
      p.fn();
      resultados.push({ grupo: p.grupo, nombre: p.nombre, ok: true });
    } catch (e) {
      resultados.push({ grupo: p.grupo, nombre: p.nombre, ok: false, detalle: e.message });
    }
  }
  estado = guardado;
  return resultados;
}
