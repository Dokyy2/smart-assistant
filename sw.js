const CACHE_NAME = "health-assistant-20261220-6";

// Precache only the small app shell. Gallery images, audio, PDFs and the
// admin pages are cached at runtime after the user actually opens them, so
// first install stays light on slow connections and limited data plans.
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles/main.css?v=20261220-6",
  "./styles/visual-overrides.css?v=20261220-6",
  "./styles/animated-polish.css?v=20261220-6",
  "./styles/citizen-dark-blue.css?v=20261220-6",
  "./scripts/core/state.js?v=20261220-6",
  "./scripts/core/analytics.js?v=20261220-6",
  "./scripts/features/home.js?v=20261220-6",
  "./scripts/features/directories.js?v=20261220-6",
  "./scripts/features/tools.js?v=20261220-6",
  "./scripts/features/vaccines.js?v=20261220-6",
  "./scripts/features/emergency.js?v=20261220-6",
  "./scripts/features/image-viewer.js?v=20261220-6",
  "./scripts/features/search-engine.js?v=20261220-6",
  "./scripts/features/assistant.js?v=20261220-6",
  "./scripts/features/card-interactions.js?v=20261220-6",
  "./scripts/app.js?v=20261220-6",
  "./scripts/ai-api.js?v=20260731-1",
  "./data/ai-config.js?v=20261220-1",
  "./data/analytics-config.js?v=20261218-1",
  "./data/cairo-health-offices.js?v=20260925-1",
  "./data/cairo-hospitals.js?v=20261012-1",
  "./data/vaccination-schedule.js?v=20260925-1",
  "./data/services.js?v=20261220-1",
  "./data/announcements.js?v=20260625-1",
  "./data/gallery.js?v=20261220-1",
  "./assets/images/assistant-logo.svg",
  "./assets/images/assistant-logo.png"
];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS))
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isFreshAsset =
    event.request.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".webmanifest");

  if (isFreshAsset) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.status === 200 && !event.request.headers.has("range")) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Images, audio and PDFs: serve from cache when present, otherwise fetch
  // once and keep a copy for offline use. Never cache error responses.
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response.status === 200 && !event.request.headers.has("range")) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      });
    })
  );
});
