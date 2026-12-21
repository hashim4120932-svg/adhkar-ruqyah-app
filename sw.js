const CACHE_NAME = "adhkar-ruqyah-pwa-v1.6.7";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Stale-While-Revalidate for navigation/HTML:
  // Instant 0ms open from cache on slow 3G/4G, silent background update when online!
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fallback = cached ? Promise.resolve(cached) : caches.match("./index.html");
        const bgUpdate = fetch(req, { cache: "no-cache" })
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put("./index.html", copy.clone());
                cache.put(req, copy);
              });
            }
            return res;
          })
          .catch(() => null);

        return fallback.then((c) => {
          if (c) {
            event.waitUntil(bgUpdate);
            return c;
          }
          return bgUpdate.then((r) => r || new Response("تعذر تحميل التطبيق، يرجى المحاولة لاحقًا", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
        });
      })
    );
    return;
  }

  // Cache-first with background refresh for static assets
  event.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
