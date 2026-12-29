const CACHE_NAME = "geofauna-v6";
const CORE_ASSETS = [
  "/",
  "/index.html",
  "/style.css",
  "/sim.css",
  "/script.js",
  "/sim.js",
  "/manifest.json",
  "/data/countries.json",
  "/data/australia.json",
  "/data/azerbaijan.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open("geofauna-v8").then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const networked = fetch(e.request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networked;
    })
  );
});
