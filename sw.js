const CACHE_NAME = "geofauna-v47";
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
  "/data/azerbaijan.json",
  "/data/brazil.json",
  "/data/namibia.json",
  "/data/japan.json",
  "/data/canada.json",
  "/data/kenya.json",
  "/data/india.json",
  "/data/madagascar.json",
  "/data/norway.json",
  "/data/egypt.json",
  "/map.js",
  "/favicon.svg"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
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
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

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
        .catch(() => cached || Response.error());
      return cached || networked;
    })
  );
});
