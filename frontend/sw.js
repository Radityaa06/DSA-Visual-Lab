const CACHE = "tracelab-offline-v5";
const CORE = [
  "./",
  "./index.html",
  "./browse.html",
  "./notes/index.html",
  "./notes/CSE101-computer-programming.html",
  "./notes/CSE202-object-oriented-programming.html",
  "./notes/CSE205-data-structures-algorithms.html",
  "./notes/CSE310-programming-in-java.html",
  "./notes/CSE326-internet-programming.html",
  "./notes/INT108-python-programming.html",
  "./notes/INT306-database-management-systems.html",
  "./css/tracelab-ui.css",
  "./css/daylight-studio.css",
  "./css/mobile-redesign.css",
  "./css/tracelab-refresh.css",
  "./css/campus-connect-inspired.css?v=1",
  "./css/tracelab-professional.css?v=3",
  "./js/courses-catalog.js",
  "./js/api-client.js",
  "./js/access-control.js?v=2",
  "./js/compiler-ai.js",
  "./js/mobile-nav.js?v=4",
  "./js/exam-center.js",
  "./js/daily-hub.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("tracelab-offline-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/health" || url.pathname.startsWith("/v1/")) return;

  // Network-first so deployed website updates appear immediately, with offline cache fallback.
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) =>
          cached || (event.request.mode === "navigate"
            ? caches.match("./index.html").then((response) => response || Response.error())
            : Response.error())
        )
      )
  );
});
