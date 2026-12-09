const CACHE_NAME = "v-player-offline-v2";
const PRECACHE_URLS = [
    "./",
    "./index.html",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png",
    "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css",
    "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            for (const url of PRECACHE_URLS) {
                try {
                    await cache.add(url);
                } catch {
                    // Skip optional external assets if unreachable during install
                }
            }
        })
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") return;

    // Avoid caching range requests (media streaming/seeking)
    if (event.request.headers.has("range")) return;

    const url = new URL(event.request.url);

    // Do not intercept YouTube embeds or external media streams
    if (
        url.hostname.includes("youtube.com") ||
        url.hostname.includes("youtu.be") ||
        url.hostname.includes("ytimg.com")
    ) {
        return;
    }

    if (event.request.mode === "navigate") {
        event.respondWith(
            caches.match("./index.html").then((cached) =>
                fetch(event.request)
                    .then((response) => {
                        if (response && response.ok) {
                            const copy = response.clone();
                            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
                        }
                        return response;
                    })
                    .catch(() => cached || caches.match("./"))
            )
        );
        return;
    }

    event.respondWith(
        caches.match(event.request).then((cached) => {
            if (cached) return cached;
            return fetch(event.request).then((response) => {
                if (response && (response.ok || response.type === "opaque")) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                }
                return response;
            });
        })
    );
});