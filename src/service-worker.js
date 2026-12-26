const prefix = "plotscale-shell-";
const cacheName = prefix + "__VERSION__";
const files = [
  ...["__ASSETS__"],
  "/assets/plotscale_logo_primary.svg",
  "/assets/plotscale-192.png",
  "/assets/plotscale-launch-512.png",
  "/manifest.webmanifest",
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(["/index.html", ...files])));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName);
    await Promise.all(old.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/index.html", { cacheName })));
  } else if (!url.search && files.includes(url.pathname)) {
    // Module requests can carry a different Origin than the install-time fetch.
    event.respondWith(caches.match(request, { cacheName, ignoreVary: true }).then(hit => hit || fetch(request)));
  }
});
