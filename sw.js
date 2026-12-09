/* PLAYTV — shell offline (app abre sem rede; streams exigem conexão) */
const CACHE = "playtv-shell-v14";
const ASSETS = ["./", "./index.html", "./css/styles.css", "./js/storage.js", "./js/config.js", "./js/catalog.js", "./js/tmdb.js", "./js/xtream.js", "./js/app.js", "./manifest.webmanifest", "./assets/icon.svg"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.location.origin)) return;
  // Só assets estáticos entram no cache — mídia/range nunca (era custo e lentidão à toa)
  const path = new URL(e.request.url).pathname;
  if (!/\.(html|css|js|svg|webmanifest|json)$/i.test(path) && path !== "/" && path !== "/index.html") return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
  );
});
