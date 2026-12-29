// =====================================================
// APIX STUDY · SERVICE WORKER
// Programa que el navegador ejecuta aparte de la página.
// Guarda una copia de la app en el móvil para que funcione SIN internet
// y es quien muestra los avisos de Apix.
// Si cambias algún archivo, sube el número de VERSION.
// =====================================================

const VERSION = "apex-study-5.21.1";

const ARCHIVOS = [
  "./", "./index.html", "./privacidad.html", "./manifest.json", "./rangos.js", "./curso.js", "./vacaciones.js", "./planificador.js", "./recuperaciones.js", "./boletin.js", "./pau.js", "./profe.js", "./insistir.js", "./lector.js", "./apuntes.js", "./app.js", "./tema.js", "./revisar.js", "./datos.js", "./rescate.js", "./mudanza.js", "./pantallas.js", "./formularios.js", "./ajustes.js", "./sesion.js", "./avisos.js",
  "./mascota.js", "./asignaturas.js", "./horario.js", "./crear-horario.js", "./deberes.js", "./notas.js", "./tarjetas.js", "./sonidos.js", "./bienvenida.js",
  "./iconos/icono-192.png", "./iconos/icono-512.png",
  "./manrope.woff", "./chakra-petch-medium.woff", "./chakra-petch-semibold.woff", "./chakra-petch-bold.woff"
];

// 1. Instalar: guarda los archivos
self.addEventListener("install", function (evento) {
  evento.waitUntil(caches.open(VERSION).then(function (cache) {
    // Se guardan uno a uno. Si falla alguno, no se instala y se sigue con la versión anterior
    return Promise.all(ARCHIVOS.map(function (url) {
      return fetch(new Request(url, { cache: "reload" })).then(function (r) {
        if (!r.ok) throw new Error("No se ha podido guardar " + url);
        return cache.put(url, sinRedireccion(r));
      });
    }));
  }));
  self.skipWaiting();
});

// Cloudflare manda "index.html" a "/" (una redirección). El navegador no deja abrir una página
// con una copia redirigida, así que se guarda una copia limpia con el mismo contenido.
function sinRedireccion(r) {
  if (!r.redirected) return r;
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers });
}

// Las apps Apix (Gym, Study…) comparten este espacio en el móvil: aquí solo se borran las copias viejas de Apix Study
function esCopiaVieja(n) {
  return n !== VERSION && (n.indexOf("apex-study-") === 0 || n.indexOf("apix-study-") === 0);
}

// 2. Activar: borra copias antiguas
self.addEventListener("activate", function (evento) {
  evento.waitUntil(caches.keys().then(function (nombres) {
    return Promise.all(nombres.filter(esCopiaVieja).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

// 3. Primero la copia guardada (se abre al instante, aunque no haya cobertura)
//    y a la vez se descarga la versión nueva para la próxima vez.
self.addEventListener("fetch", function (evento) {
  if (evento.request.method !== "GET") return;
  if (new URL(evento.request.url).origin !== self.location.origin) return;
  evento.respondWith(caches.open(VERSION).then(function (cache) {
    return cache.match(evento.request, { ignoreSearch: true }).then(function (guardada) {
      // Pedimos la versión nueva por internet (sin esperar a que llegue)
      const deInternet = fetch(evento.request, { cache: "no-cache" }).then(function (r) {
        if (r && r.ok) cache.put(evento.request, sinRedireccion(r.clone()));
        return r;
      }).catch(function () { return guardada || cache.match("./index.html"); });
      // Si tenemos copia, la damos ya; si no, esperamos a internet
      return guardada || deInternet;
    });
  }));
});

// 4. Llega un aviso desde Supabase (aunque la app esté cerrada): lo enseñamos
self.addEventListener("push", function (evento) {
  let datos = {};
  try { datos = evento.data.json(); } catch (e) { datos = { cuerpo: evento.data ? evento.data.text() : "" }; }
  evento.waitUntil(self.registration.showNotification(datos.titulo || "Apix Study", {
    body: datos.cuerpo || "",
    icon: "iconos/icono-192.png",
    badge: "iconos/icono-192.png",
    // Misma etiqueta que el aviso local: así no sale repetido. Los de insistir ("-ins1", "-ins2"...)
    // comparten la del plan, para que el nuevo sustituya al anterior y no se amontonen
    tag: (datos.tag || "apex-study").replace(/-ins\d+$/, ""),
    renotify: true,                       // aunque sustituya a otro, suena y vibra
    vibrate: [200, 100, 200],
    data: { plan: datos.plan || null }
  }));
});

// 5. Al tocar un aviso de Apix, abre la app (y si es de un plan, enseña su pantalla)
self.addEventListener("notificationclick", function (evento) {
  evento.notification.close();
  const plan = evento.notification.data ? evento.notification.data.plan : null;
  evento.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (ventanas) {
    for (const v of ventanas) {
      if ("focus" in v) {
        if (plan) v.postMessage({ plan: plan });
        return v.focus();
      }
    }
    return self.clients.openWindow(plan ? "./index.html?plan=" + plan : "./index.html");
  }));
});
