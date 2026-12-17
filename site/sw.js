// Offline support: keeps the page itself, the latest photo list, and the
// last 100 photos shown, so the slideshow carries on without a connection.
const SHELL = "nf-shell-v9";
const PHOTOS = "nf-photos-v1";
const KEEP_PHOTOS = 100;
const FILES = ["./", "index.html", "styles.css", "app.js", "icon.svg", "logo.svg", "icon-180.png", "icon-512.png", "manifest.webmanifest", "zen-sound.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => ![SHELL, PHOTOS].includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;

  // Photos from Unsplash: network first, keep a copy, fall back to the copy.
  if (url.hostname === "images.unsplash.com") {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(PHOTOS).then(async (c) => {
        await c.put(e.request, copy);
        const keys = await c.keys();
        for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_PHOTOS))) await c.delete(k);
      });
      return r;
    }).catch(() => caches.match(e.request, { cacheName: PHOTOS }).then((r) => r || Response.error())));
    return;
  }

  // The page and the photo list: network first (always fresh), cache offline.
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(SHELL).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || Response.error())));
  }
});
