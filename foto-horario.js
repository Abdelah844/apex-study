// =====================================================
// APIX STUDY · LEER EL HORARIO DE UNA FOTO
//   1. Busca la hoja en la foto y la pone recta.
//   2. Quita las sombras y las rayas de la tabla.
//   3. Lee las palabras (con Tesseract, el mismo que lee los apuntes).
//   4. Coloca cada palabra en su casilla, usando los días de arriba y las horas de la izquierda.
// Todo se hace en el móvil: la foto no se envía a ningún sitio.
// =====================================================

// ---------- 1. LA IMAGEN ----------
// Una imagen en gris: { g: luz de cada punto (0 negro - 255 blanco), w: ancho, h: alto }
function enGris(img, maximo) {
  const escala = Math.min(2, maximo / Math.max(img.width, img.height));
  const w = Math.round(img.width * escala), h = Math.round(img.height * escala);
  const lienzo = document.createElement("canvas");
  lienzo.width = w; lienzo.height = h;
  const c = lienzo.getContext("2d", { willReadFrequently: true });
  c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
  c.imageSmoothingQuality = "high";
  c.drawImage(img, 0, 0, w, h);
  const datos = c.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.3 * datos[i * 4] + 0.59 * datos[i * 4 + 1] + 0.11 * datos[i * 4 + 2];
  return { g: g, w: w, h: h };
}

// Luz media alrededor de cada punto. Sirve para saber si un punto es oscuro "para su zona" (así no molestan las sombras)
function luzMedia(im, radio) {
  const w = im.w, h = im.h;
  const suma = new Float64Array((w + 1) * (h + 1));   // sumas acumuladas: permiten calcular cualquier media al momento
  for (let y = 0; y < h; y++) {
    let fila = 0;
    for (let x = 0; x < w; x++) {
      fila += im.g[y * w + x];
      suma[(y + 1) * (w + 1) + x + 1] = suma[y * (w + 1) + x + 1] + fila;
    }
  }
  const media = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - radio), b = Math.min(h, y + radio + 1);
    for (let x = 0; x < w; x++) {
      const c = Math.max(0, x - radio), d = Math.min(w, x + radio + 1);
      const total = suma[b * (w + 1) + d] - suma[a * (w + 1) + d] - suma[b * (w + 1) + c] + suma[a * (w + 1) + c];
      media[y * w + x] = total / ((b - a) * (d - c));
    }
  }
  return media;
}

function puntosOscuros(im, radio, limite) {
  const media = luzMedia(im, radio);
  const o = new Uint8Array(im.w * im.h);
  for (let i = 0; i < o.length; i++) o[i] = im.g[i] < media[i] * limite ? 1 : 0;
  return o;
}

// Las 4 esquinas de la hoja o de la tabla: es la mancha más grande de rayas unidas
function buscarEsquinas(im) {
  const w = im.w, h = im.h;
  const o = puntosOscuros(im, Math.round(w / 40), 0.88);
  const visto = new Uint8Array(w * h);
  let mejor = null;
  for (let i = 0; i < o.length; i++) {
    if (!o[i] || visto[i]) continue;
    // Recorremos todos los puntos oscuros que se tocan
    const pila = [i];
    visto[i] = 1;
    let puntos = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    let a = Infinity, b = -Infinity, c = -Infinity, d = Infinity;
    let arribaIzq, abajoDer, arribaDer, abajoIzq;
    while (pila.length) {
      const p = pila.pop(), x = p % w, y = (p - x) / w;
      puntos++;
      if (x + y < a) { a = x + y; arribaIzq = [x, y]; }
      if (x + y > b) { b = x + y; abajoDer = [x, y]; }
      if (x - y > c) { c = x - y; arribaDer = [x, y]; }
      if (x - y < d) { d = x - y; abajoIzq = [x, y]; }
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const X = x + k, Y = y + j;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const q = Y * w + X;
        if (o[q] && !visto[q]) { visto[q] = 1; pila.push(q); }
      }
    }
    const area = (x1 - x0) * (y1 - y0);
    const sonRayas = puntos / area < 0.35;   // una foto o un dibujo tendría muchos más puntos
    if (area > w * h * 0.12 && sonRayas && (!mejor || area > mejor.area)) mejor = { area: area, q: [arribaIzq, arribaDer, abajoDer, abajoIzq] };
  }
  return mejor ? mejor.q : null;
}

// Números que convierten un rectángulo de W×H en las 4 esquinas de la foto (perspectiva)
function perspectiva(W, H, q) {
  const s = [[0, 0], [W, 0], [W, H], [0, H]], M = [];
  for (let i = 0; i < 4; i++) {
    const x = s[i][0], y = s[i][1], u = q[i][0], v = q[i][1];
    M.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let i = 0; i < 8; i++) {   // sistema de 8 ecuaciones
    let p = i;
    for (let r = i; r < 8; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    const t = M[i]; M[i] = M[p]; M[p] = t;
    for (let r = 0; r < 8; r++) {
      if (r === i) continue;
      const f = M[r][i] / M[i][i];
      for (let c = i; c < 9; c++) M[r][c] -= f * M[i][c];
    }
  }
  return M.map(function (f, i) { return f[8] / f[i]; });
}

function ponerRecta(im, q) {
  const lado = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const W = 1800;
  const H = Math.min(2600, Math.round(W * (lado(q[0], q[3]) + lado(q[1], q[2])) / (lado(q[0], q[1]) + lado(q[3], q[2]))));
  const p = perspectiva(W, H, q);
  const g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const z = p[6] * x + p[7] * y + 1;
    const u = (p[0] * x + p[1] * y + p[2]) / z, v = (p[3] * x + p[4] * y + p[5]) / z;
    const a = Math.floor(u), b = Math.floor(v);
    if (a < 0 || b < 0 || a >= im.w - 1 || b >= im.h - 1) { g[y * W + x] = 255; continue; }
    const f = u - a, k = v - b, i = b * im.w + a;
    g[y * W + x] = (im.g[i] * (1 - f) + im.g[i + 1] * f) * (1 - k) + (im.g[i + im.w] * (1 - f) + im.g[i + im.w + 1] * f) * k;
  }
  return { g: g, w: W, h: H };
}

// Deja las letras negras sobre blanco, sin sombras y sin las rayas de la tabla
function limpiarHoja(im) {
  const w = im.w, h = im.h;
  const media = luzMedia(im, 30), o = puntosOscuros(im, 22, 0.9);
  const lienzo = document.createElement("canvas");
  lienzo.width = w; lienzo.height = h;
  const c = lienzo.getContext("2d");
  const foto = c.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, Math.min(255, (im.g[i] / media[i] - 0.55) / 0.4 * 255));
    foto.data[i * 4] = foto.data[i * 4 + 1] = foto.data[i * 4 + 2] = v;
    foto.data[i * 4 + 3] = 255;
  }
  const blanco = function (x, y) { if (x >= 0 && y >= 0 && x < w && y < h) { const i = (y * w + x) * 4; foto.data[i] = foto.data[i + 1] = foto.data[i + 2] = 255; } };
  const hay = function (x, y) { return x >= 0 && y >= 0 && x < w && y < h && o[y * w + x]; };
  // Una raya es un tramo oscuro más largo que cualquier palabra. rayasH: dónde hay rayas horizontales (para las clases de 2 horas)
  const rayasH = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x <= w; x++) {
      if (x < w && (hay(x, y) || hay(x, y - 1) || hay(x, y + 1))) { n++; continue; }
      if (n > w * 0.13) for (let k = x - n; k < x; k++) { rayasH[y * w + k] = 1; for (let j = -2; j <= 2; j++) blanco(k, y + j); }
      n = 0;
    }
  }
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = 0; y <= h; y++) {
      if (y < h && (hay(x, y) || hay(x - 1, y) || hay(x + 1, y))) { n++; continue; }
      if (n > 62) for (let k = y - n; k < y; k++) for (let j = -2; j <= 2; j++) blanco(x + j, k);
      n = 0;
    }
  }
  c.putImageData(foto, 0, 0);
  return { lienzo: lienzo, rayasH: rayasH, w: w, h: h };
}

// ---------- 2. LAS PALABRAS ----------
function sinTildes(t) {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9:ñ ]/g, " ").replace(/\s+/g, " ").trim();
}

// letrasDistintas (tarjetas.js) dice cuántas letras cambian: "matematlcas" y "matematicas" = 1
function seParecen(a, b) { return letrasDistintas(a, b) <= (b.length >= 8 ? 2 : b.length >= 5 ? 1 : 0); }

// Abreviaturas normales en los horarios: "Hª de España", "Ed. Física", "Fis. y Quim."
// (el lector entiende "Hª" como "Ha" o "H2")
const ABREVIADAS = { h: "historia", ha: "historia", h2: "historia", ed: "educacion", educ: "educacion", fis: "fisica", quim: "quimica", biol: "biologia", geol: "geologia", geog: "geografia",
  tecn: "tecnologia", tecnol: "tecnologia", dib: "dibujo", tec: "tecnico", lit: "literatura", cast: "castellana", econ: "economia", filos: "filosofia", mates: "matematicas" };

// ¿Qué asignatura pone en esta casilla? lista = [{ nombre, siglas: [] }]
function asignaturaDe(palabras, lista) {
  const textos = palabras.map(function (p) { return p.t.replace(/:/g, ""); }).join(" ").split(" ").filter(Boolean);
  for (const t of textos.slice()) if (ABREVIADAS[t]) textos.push(ABREVIADAS[t]);
  // El lector confunde "II" con "ll", "Il" o "11"
  const esDos = textos.some(function (t) { return /^[il1]{2}$/.test(t); }), esUno = !esDos && textos.some(function (t) { return /^[il1]$/.test(t); });
  let mejor = null, puntos = 0;
  for (const a of lista) {
    const suyas = sinTildes(a.nombre).split(" ").filter(function (t) { return t.length > 2; });
    let bien = 0, total = 0;
    for (const s of suyas) {
      total += s.length;
      if (textos.some(function (t) { return seParecen(t, s); })) bien += s.length;
    }
    let nota = total ? bien / total + bien / 200 : 0;   // si empatan, gana la que tiene más letras iguales
    if ((a.siglas || []).some(function (s) { return textos.includes(s); })) nota = Math.max(nota, 0.9);
    if (nota && / II$/.test(a.nombre)) nota += esDos ? 0.05 : -0.05;   // "Matemáticas I" o "Matemáticas II"
    else if (nota && / I$/.test(a.nombre)) nota += esUno ? 0.05 : -0.05;
    if (nota > puntos) { puntos = nota; mejor = a.nombre; }
  }
  return puntos >= 0.45 ? mejor : null;
}

// Si no la conocemos, usamos lo que pone en la hoja: la línea con la letra más grande
function nombreEscrito(palabras) {
  const lineas = [];
  for (const p of palabras.slice().sort(function (a, b) { return a.y - b.y; })) {
    const u = lineas[lineas.length - 1];
    if (u && Math.abs(u.y - p.y) < p.alto * 0.5) u.p.push(p);
    else lineas.push({ y: p.y, p: [p] });
  }
  const buenas = lineas.map(function (l) {
    l.p.sort(function (a, b) { return a.x - b.x; });
    l.texto = l.p.map(function (p) { return p.texto; }).join(" ").replace(/[|_[\]{}<>«»]/g, "").trim();
    l.alto = Math.max.apply(null, l.p.map(function (p) { return p.alto; }));
    return l;
  }).filter(function (l) { return /[a-záéíóúñ]{2}/i.test(l.texto) && !/^(aula|prof|gr)/i.test(l.texto) && !l.texto.includes(","); });
  if (!buenas.length) return "";
  const alto = Math.max.apply(null, buenas.map(function (l) { return l.alto; }));
  // Las líneas seguidas con la misma letra son el mismo nombre ("Sistemas operativos" + "en red")
  let nombre = "";
  for (const l of buenas) {
    if (l.alto > alto * 0.62) nombre += (nombre ? " " : "") + l.texto;
    else if (nombre) break;
  }
  nombre = nombre.replace(/\s*\(?\ba?ula\b.*$/i, "").replace(/[\s.:;-]+$/, "");
  if (nombre.length > 4 && nombre === nombre.toUpperCase()) nombre = nombre[0] + nombre.slice(1).toLowerCase();
  return nombre.slice(0, 40);
}

// ---------- 3. DE PALABRAS A HORARIO ----------
const DIAS_FOTO = ["lunes", "martes", "miercoles", "jueves", "viernes"];
const promedio = function (lista) { return lista.reduce(function (s, x) { return s + x; }, 0) / lista.length; };

// Una hora escrita con 3 o 4 cifras: "815" → 495 minutos. Si no puede ser una hora de clase, null
function horaDeCifras(c) {
  const h = Number(c.slice(0, -2)), m = Number(c.slice(-2));
  return h >= 7 && h <= 23 && m < 60 && m % 5 === 0 ? h * 60 + m : null;
}

// Saca las horas de un texto: "8:15 - 9:10" → [495, 550]. A veces el lector se come los dos puntos: "815-910"
function horasDe(texto) {
  const c = texto.replace(/[oO]/g, "0").replace(/[lI|]/g, "1").replace(/\D/g, "");
  if (texto.replace(/[^a-záéíóúñ]/gi, "").length > 2) return [];
  if (c.length === 3 || c.length === 4) {
    const una = horaDeCifras(c);
    return una === null ? [] : [una];
  }
  for (const corte of [3, 4]) {
    const resto = c.length - corte;
    if (resto !== 3 && resto !== 4) continue;
    const a = horaDeCifras(c.slice(0, corte)), b = horaDeCifras(c.slice(corte));
    if (a !== null && b !== null && b > a && b - a <= 130) return [a, b];
  }
  return [];
}

// palabras: lo que devuelve Tesseract. hoja: para saber si hay raya entre dos casillas. lista: asignaturas conocidas
function montarHorario(palabrasTess, hoja, lista) {
  const p = [];
  for (const w of palabrasTess) {
    const t = sinTildes(w.text);
    const horas = horasDe(w.text);
    if (!t || (w.confidence < 25 && !horas.length)) continue;
    p.push({ texto: w.text, t: t, x: (w.bbox.x0 + w.bbox.x1) / 2, y: (w.bbox.y0 + w.bbox.y1) / 2, alto: w.bbox.y1 - w.bbox.y0, horas: horas });
  }

  // Las filas salen de las horas. Primero agrupamos las que están en la misma línea
  const conHora = p.filter(function (w) { return w.horas.length; });
  if (conHora.length < 3) return montarSinHoras(p, hoja, lista);
  // La columna de las horas es donde hay más horas una debajo de otra
  const cerca = function (x) { return conHora.filter(function (w) { return Math.abs(w.x - x) < hoja.w * 0.08; }).length; };
  const xHora = conHora.reduce(function (a, b) { return cerca(b.x) > cerca(a.x) ? b : a; }).x;
  const lineas = [];
  for (const w of conHora.filter(function (w) { return Math.abs(w.x - xHora) < hoja.w * 0.12; }).sort(function (a, b) { return a.y - b.y; })) {
    const u = lineas[lineas.length - 1];
    if (u && Math.abs(u.y - w.y) < w.alto * 0.8) { u.pal.push(w); continue; }
    lineas.push({ y: w.y, alto: w.alto, pal: [w] });
  }
  for (const l of lineas) {
    l.pal.sort(function (a, b) { return a.x - b.x; });
    l.horas = l.pal.reduce(function (s, w) { return s.concat(w.horas); }, []);
  }
  // ¿La hora de entrar y la de salir están una encima de otra? Entonces cada dos líneas son una fila
  let repetidas = 0;
  for (let i = 1; i < lineas.length; i++) if (lineas[i].horas.length === 1 && lineas[i].horas[0] === lineas[i - 1].horas[0]) repetidas++;
  let filas = [];
  if (repetidas >= 2 || lineas.every(function (l, i) { return l.horas.length === 1 && (i % 2 === 0 || l.horas[0] - lineas[i - 1].horas[0] <= 65 && l.y - lineas[i - 1].y < l.alto * 2.2); })) {
    for (let i = 0; i + 1 < lineas.length; i += 2) filas.push({ y: (lineas[i].y + lineas[i + 1].y) / 2, inicio: lineas[i].horas[0], fin: lineas[i + 1].horas[0] });
  } else {
    filas = lineas.map(function (l) { return { y: l.y, inicio: l.horas[0], fin: l.horas[1] || null }; });
  }
  filas = filas.filter(function (f, i) { return i === 0 || f.inicio > filas[i - 1].inicio; });
  if (filas.length < 3) return null;
  filas.forEach(function (f, i) {
    if (!f.fin || f.fin <= f.inicio) f.fin = filas[i + 1] ? filas[i + 1].inicio : f.inicio + (filas[0].fin ? filas[0].fin - filas[0].inicio : 55);
  });
  return colocar(p, filas, xHora, hoja, lista);
}

// Hojas que solo ponen "1ª, 2ª, 3ª…": las filas salen de las rayas de la tabla y las horas se preguntan después
function montarSinHoras(p, hoja, lista) {
  const dias = p.filter(function (w) { return DIAS_FOTO.some(function (d) { return seParecen(w.t, d); }); }).sort(function (a, b) { return a.x - b.x; });
  if (dias.length < 3) return null;
  const ancho = (dias[dias.length - 1].x - dias[0].x) / (dias.length - 1);
  const yDias = dias[0].y;
  // Buscamos rayas en la columna de la izquierda, que siempre las tiene todas
  const x0 = Math.max(0, Math.round(dias[0].x - ancho * 1.25)), x1 = Math.round(dias[0].x - ancho * 0.7);
  const rayas = [];
  for (let y = Math.round(yDias); y < hoja.h; y++) {
    let n = 0;
    for (let x = x0; x < x1; x++) if (hoja.rayasH[y * hoja.w + x]) n++;
    if (n > (x1 - x0) * 0.6 && (!rayas.length || y - rayas[rayas.length - 1] > 20)) rayas.push(y);
  }
  const filas = rayas.slice(0, -1).map(function (y, i) { return { y: (y + rayas[i + 1]) / 2, inicio: 0, fin: 60 }; });
  if (filas.length < 3) return null;
  const horario = colocar(p, filas, dias[0].x - ancho, hoja, lista);
  if (horario) horario.tramos = null;
  return horario;
}

// filas = [{ y, inicio, fin }]. Pone cada palabra en su casilla y saca la asignatura de cada una
function colocar(p, filas, xHora, hoja, lista) {
  const altoFila = promedio(filas.slice(1).map(function (f, i) { return f.y - filas[i].y; }));

  // Las columnas salen de los nombres de los días
  let dias = [];
  for (let d = 0; d < 5; d++) {
    const w = p.find(function (w) { return w.y < filas[0].y && seParecen(w.t, DIAS_FOTO[d]); });
    if (w) dias.push({ d: d, x: w.x });
  }
  const dentro = p.filter(function (w) { return !w.horas.length && w.y > filas[0].y - altoFila * 0.6 && w.y < filas[filas.length - 1].y + altoFila * 0.6 && w.x > xHora + hoja.w * 0.06; });
  let centros;
  if (dias.length >= 3) {
    const md = promedio(dias.map(function (c) { return c.d; })), mx = promedio(dias.map(function (c) { return c.x; }));
    let arriba = 0, abajo = 0;
    for (const c of dias) { arriba += (c.d - md) * (c.x - mx); abajo += (c.d - md) * (c.d - md); }
    centros = [0, 1, 2, 3, 4].map(function (d) { return mx + (d - md) * arriba / abajo; });
  } else {
    // No se leen los días (por ejemplo, letras blancas sobre color): 5 grupos de palabras de izquierda a derecha
    const x = dentro.map(function (w) { return w.x; });
    if (x.length < 10) return null;
    const x1 = Math.max.apply(null, x);
    centros = [0, 1, 2, 3, 4].map(function (d) { return xHora + (x1 - xHora) * (d + 0.9) / 5; });
    for (let v = 0; v < 25; v++) {
      centros = centros.map(function (c, i) {
        const suyas = x.filter(function (a) { return centros.every(function (o) { return Math.abs(a - c) <= Math.abs(a - o); }); });
        return suyas.length ? promedio(suyas) : c;
      });
    }
  }
  const ancho = (centros[4] - centros[0]) / 4;

  // Cada palabra, a su casilla
  const casillas = filas.map(function () { return [[], [], [], [], []]; });
  for (const w of dentro) {
    let f = 0, c = 0;
    filas.forEach(function (x, i) { if (Math.abs(x.y - w.y) < Math.abs(filas[f].y - w.y)) f = i; });
    centros.forEach(function (x, i) { if (Math.abs(x - w.x) < Math.abs(centros[c] - w.x)) c = i; });
    if (Math.abs(centros[c] - w.x) < ancho * 0.62) casillas[f][c].push(w);
  }
  // conocida = la hemos encontrado en la lista. dudosas = casillas que conviene mirar otra vez, más de cerca
  const conocida = casillas.map(function (fila) { return fila.map(function (pal) { return asignaturaDe(pal, lista); }); });
  const cuantas = conocida.reduce(function (n, fila) { return n + fila.filter(Boolean).length; }, 0);
  const llenas = casillas.reduce(function (n, fila) { return n + fila.filter(function (c) { return c.length; }).length; }, 0);
  const casiTodas = cuantas > llenas * 0.6;
  // Palabras que acompañan a las asignaturas conocidas: el profesor, el aula… No son nombres de asignatura
  const acompanan = {};
  casillas.forEach(function (fila, f) {
    fila.forEach(function (pal, c) {
      if (!conocida[f][c]) return;
      const suyas = sinTildes(conocida[f][c]).split(" ");
      for (const w of pal) if (!suyas.some(function (s) { return seParecen(w.t, s); })) acompanan[w.t] = true;
    });
  });
  const dudosas = [];
  const ponNombre = function (pal, f, c) {
    if (!pal.length) return "";
    const nombre = asignaturaDe(pal, lista);
    if (nombre) return nombre;
    dudosas.push({ f: f, c: c });
    const escrito = nombreEscrito(pal.filter(function (w) { return !acompanan[w.t]; }));
    const trozo = escrito.length < 4 && escrito !== escrito.toUpperCase();   // "ía" es un trozo mal leído; "SOR" son siglas
    return trozo ? "" : escrito;
  };
  const celdas = casillas.map(function (fila, f) { return fila.map(function (pal, c) { return ponNombre(pal, f, c); }); });

  // Clases de 2 o 3 horas: si no hay raya entre dos casillas, son la misma
  const hayRaya = function (f, centro) {
    const x0 = Math.max(0, Math.round(centro - ancho * 0.3)), x1 = Math.round(centro + ancho * 0.3);
    const y0 = Math.round(filas[f].y), y1 = Math.round(filas[f + 1].y);
    for (let y = y0; y <= y1; y++) {
      let n = 0;
      for (let x = x0; x < x1; x++) if (hoja.rayasH[y * hoja.w + x] || hoja.rayasH[Math.min(hoja.h - 1, y + 2) * hoja.w + x]) n++;
      if (n > (x1 - x0) * 0.6) return true;
    }
    return false;
  };
  for (let c = 0; c < 5; c++) {
    for (let f = 0; f + 1 < filas.length; f++) {
      // Si en otra columna (o en la de las horas) sí hay raya y aquí no, es que esta clase sigue abajo
      const enOtra = hayRaya(f, xHora) || centros.some(function (x) { return hayRaya(f, x); });
      if (enOtra && !hayRaya(f, centros[c])) filas[f]["junta" + c] = true;
    }
    for (let f = 0; f < filas.length; f++) {
      let u = f;
      while (filas[u] && filas[u]["junta" + c]) u++;
      if (u === f) continue;
      let todas = [];
      for (let k = f; k <= u; k++) todas = todas.concat(casillas[k][c]);
      const nombre = ponNombre(todas, f, c);
      for (let k = f; k <= u; k++) celdas[k][c] = nombre;
      f = u;
    }
  }

  // El recreo no es una clase
  const resultado = { tramos: [], celdas: [], dudosas: [], sitio: { centros: centros, ancho: ancho, altoFila: altoFila }, casiTodas: casiTodas };
  igualarNombres(celdas, lista);
  filas.forEach(function (f, i) {
    const texto = casillas[i].reduce(function (s, x) { return s.concat(x); }, []).map(function (w) { return w.t; }).join(" ");
    const puestas = celdas[i].filter(Boolean).length;
    if (/recreo|descanso|patio/.test(texto) || (f.inicio && f.fin - f.inicio <= 35 && puestas <= 2) || !puestas) return;
    for (const d of dudosas) if (d.f === i) resultado.dudosas.push({ f: resultado.tramos.length, c: d.c, y: f.y });
    resultado.tramos.push({ inicio: f.inicio, fin: f.fin });
    resultado.celdas.push(celdas[i]);
  });
  return resultado.tramos.length ? resultado : null;
}

// Si dos nombres casi iguales no están en la lista ("Servicios en red" y "Servicios en ned"), dejamos el que más sale
function igualarNombres(celdas, lista) {
  const veces = {};
  for (const fila of celdas) for (const n of fila) if (n && !lista.some(function (a) { return a.nombre === n; })) veces[n] = (veces[n] || 0) + 1;
  const nombres = Object.keys(veces).sort(function (a, b) { return veces[b] - veces[a]; });
  const cambio = {};
  nombres.forEach(function (n, i) {
    // "operativos en red" es "Sistemas operativos en red" a medias
    const entero = nombres.find(function (m) { return m.length > n.length && n.length >= 8 && sinTildes(m).includes(sinTildes(n)); });
    const igual = nombres.slice(0, i).find(function (m) { return letrasDistintas(sinTildes(n), sinTildes(m)) <= Math.max(1, m.length * 0.15); });
    if (entero) cambio[n] = entero;
    else if (igual) cambio[n] = cambio[igual] || igual;
  });
  for (const fila of celdas) fila.forEach(function (n, c) { if (cambio[n]) fila[c] = cambio[n]; });
}

// ---------- 4. TODO JUNTO ----------
// leer(lienzo) devuelve las palabras; paso(texto) enseña cómo va
async function horarioDeFoto(img, lista, leer, paso) {
  paso("Enderezando la foto…");
  await new Promise(function (r) { setTimeout(r, 30); });   // para que dé tiempo a pintar el mensaje
  const grande = enGris(img, 2200), peque = enGris(img, 1100);
  const esquinas = buscarEsquinas(peque);
  const recta = esquinas ? ponerRecta(grande, esquinas.map(function (q) { return [q[0] * grande.w / peque.w, q[1] * grande.h / peque.h]; })) : grande;
  const hoja = limpiarHoja(recta);
  paso("Leyendo tus clases…");
  let usada = hoja, horario = montarHorario(await leer(hoja.lienzo), hoja, lista);
  if (!horario && esquinas) {   // segundo intento, con la foto tal cual
    usada = limpiarHoja(grande);
    horario = montarHorario(await leer(usada.lienzo), usada, lista);
  }
  if (horario && horario.casiTodas) {
    for (const d of horario.dudosas) {   // segundo vistazo a las que no se han entendido
      if (horario.celdas[d.f][d.c] && !lista.length) continue;
      const palabras = await leer(ampliarCasilla(usada.lienzo, horario.sitio, d));
      const nombre = asignaturaDe(palabras.map(function (w) { return { t: sinTildes(w.text) }; }), lista);
      if (nombre) horario.celdas[d.f][d.c] = nombre;
    }
  }
  return horario;
}

// Gira la foto un cuarto de vuelta, por si la has hecho de lado
function girarFoto(img) {
  const l = document.createElement("canvas");
  l.width = img.height; l.height = img.width;
  const c = l.getContext("2d");
  c.translate(l.width, 0);
  c.rotate(Math.PI / 2);
  c.drawImage(img, 0, 0);
  return l;
}

// Recorta una casilla y la pone al doble de tamaño
function ampliarCasilla(lienzo, sitio, d) {
  const w = Math.round(sitio.ancho * 0.96), h = Math.round(sitio.altoFila * 0.96);
  const l = document.createElement("canvas");
  l.width = w * 2 + 40; l.height = h * 2 + 40;
  const c = l.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, l.width, l.height);
  c.imageSmoothingQuality = "high";
  c.drawImage(lienzo, sitio.centros[d.c] - w / 2, d.y - h / 2, w, h, 20, 20, w * 2, h * 2);
  return l;
}
