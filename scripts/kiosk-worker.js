// Only the kiosk's exported HTML and its fingerprinted scripts and styles.
const { revision, assets } = self.kioskBuild;
const page = new URL(self.registration.scope);
const prefix = `sound-finder-kiosk:${page.pathname}:`;
const cacheName = prefix + revision;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // addAll commits atomically. Integrity also rejects HTML from a different
    // deployment if Pages is still publishing when the worker is installed.
    await cache.addAll([
      new Request(page, { cache: "reload", integrity: `sha256-${revision}` }),
      ...assets.map((path) => new Request(path, { cache: "reload" })),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((key) => key.startsWith(prefix) && key !== cacheName).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function navigate(request) {
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok) return response;
    return await caches.match(page, { cacheName }) ?? response;
  } catch {
    return await caches.match(page, { cacheName }) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== page.origin) return;
  if (request.mode === "navigate" && (url.pathname === page.pathname || url.pathname === page.pathname + "index.html")) {
    event.respondWith(navigate(request));
  } else if (assets.includes(url.pathname) && !url.search) {
    event.respondWith(caches.match(request, { cacheName }).then((cached) => cached ?? fetch(request)));
  }
});
