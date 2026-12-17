// Share one worker for offline assets and Firebase background notifications.
try {
  importScripts("./config.js", "https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js", "https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js");
  firebase.initializeApp(self.FIREBASE_CONFIG);
  firebase.messaging().onBackgroundMessage(({ data }) => self.registration.showNotification(data.title || "Flickverse", {
    body: data.body || "You have a new update.", icon: "./icons/icon-192.png", data: { url: data.url || self.registration.scope }
  }));
  self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow(event.notification.data?.url || self.registration.scope));
  });
} catch (error) { console.warn("Firebase background messaging is not enabled in this worker:", error); }

const SHELL_CACHE = "flickverse-shell-v1";
const POSTER_CACHE = "flickverse-poster-cache-v1";
const RUNTIME_CACHE = "flickverse-runtime-v1";
const SHELL = ["./", "./index.html", "./style.css", "./config.js", "./js/app.js", "./js/firebase.js", "./js/i18n.js", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.allSettled(SHELL.map((url) => cache.add(url)));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, POSTER_CACHE, RUNTIME_CACHE]);
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("flickverse-") && !keep.has(name)).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const posterHost = url.hostname === "image.tmdb.org" || url.hostname === "images.flickverseanimation.online";
  if (request.destination === "image") {
    event.respondWith((async () => {
      const saved = await caches.open(POSTER_CACHE);
      const cached = await saved.match(request);
      if (cached) return cached;
      if (!posterHost) return fetch(request);
      try {
        const response = await fetch(request);
        if (response.ok || response.type === "opaque") await saved.put(request, response.clone());
        return response;
      } catch {
        return new Response("", { status: 504, statusText: "Poster unavailable offline" });
      }
    })());
    return;
  }
  if (url.origin === self.location.origin && request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        const cache = await caches.open(SHELL_CACHE);
        cache.put("./index.html", response.clone());
        return response;
      } catch {
        return (await caches.match(request)) || (await caches.match("./index.html")) || Response.error();
      }
    })());
    return;
  }
  const cacheableAsset = request.destination === "script" || request.destination === "style" || request.destination === "font" || /\.(?:js|css|woff2?)(?:$|\?)/i.test(url.href);
  const trustedExternal = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"].includes(url.hostname);
  if (cacheableAsset && (url.origin === self.location.origin || trustedExternal)) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      const network = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
      }).catch(() => null);
      return cached || await network || Response.error();
    })());
  }
});
