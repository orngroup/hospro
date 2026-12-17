/* HosPRO 2 service worker — network first, so a new upload reaches phones at once.
   The shell is kept only as an offline fallback. Server calls (cloudfunctions.net) are never cached. */
var CACHE = 'hospro2-v2.0.0';
var SHELL = ['./', './index.html', './app.js?v=2.0.0', './modules.js?v=2.0.0', './v2.css?v=2.0.0', '../biz/styles.css?v=24', '../biz/host-icon.svg', './manifest.webmanifest'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {}));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('hospro2-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) { return hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined); });
  }));
});
