// Pone el tema guardado lo antes posible (para que no se vea un destello blanco).
// Va en un archivo aparte porque la página no deja ejecutar código escrito dentro del HTML (más seguro).
try {
  const temaPuesto = localStorage.getItem("apex-study-tema");
  if (temaPuesto === "claro" || temaPuesto === "oscuro") document.documentElement.dataset.tema = temaPuesto;
} catch (e) { /* se queda el tema del móvil */ }
