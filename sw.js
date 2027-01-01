// Bump this version string whenever you deploy new content,
// so users' browsers pick up the update instead of the old cache.
const CACHE_NAME = "lvt-cache-v37";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./cloud-sync.js",
  "./app-polish.css",
  "./app.css",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith("lvt-cache-") && k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate: responde rápido com o cache (funciona offline)
// e atualiza o cache em segundo plano quando há rede disponível.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const isAppShell = event.request.mode === "navigate" || new URL(event.request.url).pathname.endsWith("/index.html");
  event.respondWith(
    (isAppShell ? fetch(event.request).then((response) => {
      if (response && response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response.clone()));
      return response;
    }).catch(() => caches.match(event.request)) : caches.match(event.request).then((cached) => {
      const network = fetch(event.request).then((response) => {
        if (response && response.ok && event.request.url.startsWith(self.location.origin)) {
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response.clone()));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    }))
  );
});