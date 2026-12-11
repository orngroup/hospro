/* Host by HosPRO (was HosBIZ) service worker — v9.
   Network first for the app shell, so a new deploy reaches phones on the next open;
   the cached copy is only used when there is no signal. API calls are never cached.
   Also receives the 07:15 morning alerts (Firebase Cloud Messaging, same set-up as HosFIX). */
const CACHE = 'host-v21';
const SHELL = [
  '/biz/',
  '/biz/index.html',
  '/biz/app.js?v=21',
  '/biz/ops.js?v=21',
  '/biz/styles.css?v=21',
  '/biz/manifest.webmanifest',
  '/biz/icon-192.png',
  '/biz/icon-512.png',
  '/biz/apple-touch-icon.png',
  '/biz/host-icon.svg',
  '/biz/host-light.css',
  '/biz/host-dark.css'
];
const ICON = '/biz/icon-192.png';

try {
  importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');
  firebase.initializeApp({
    apiKey: 'AIzaSyDnPWrPGInDRTCF1Go710XC_8_77l_72i0',
    authDomain: 'brandonhall-7bdef.firebaseapp.com',
    projectId: 'brandonhall-7bdef',
    storageBucket: 'brandonhall-7bdef.firebasestorage.app',
    messagingSenderId: '391317900568',
    appId: '1:391317900568:web:643c9d6691f7f16d65226d'
  });
  // Alerts arrive as data-only messages so this worker decides how they look.
  // Each alert kind gets its own tag per day, so two alerts never replace each other.
  firebase.messaging().onBackgroundMessage(payload => {
    const d = payload.data || {};
    const loud = d.kind === 'low_occ' || d.kind === 'af_missing' || d.kind === 'test';
    return self.registration.showNotification(d.title || 'Host', {
      body: d.body || '',
      icon: ICON,
      badge: ICON,
      tag: d.tag || ('hosbiz-' + Date.now()),
      renotify: true,
      requireInteraction: loud,
      vibrate: loud ? [400, 150, 400] : [250],
      timestamp: Date.now(),
      data: { url: d.url || '/biz/' }
    });
  });
} catch (e) { /* offline at install: the app still works, alerts start on the next update */ }

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/biz/';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const open = list.find(c => c.url.includes('/biz/'));
      if (!open) return clients.openWindow(url);
      return (open.navigate ? open.navigate(url).catch(() => open) : Promise.resolve(open)).then(c => (c || open).focus());
    })
  );
});

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.hostname !== location.hostname || e.request.method !== 'GET') return;
  e.respondWith(
    // Pages and app files always ask the server first (no 10-minute browser cache), so an upload shows at once.
    fetch(e.request, (e.request.mode === 'navigate' || /\.(js|css|html|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/')) ? { cache: 'no-cache' } : undefined).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then(hit => hit || caches.match('/biz/')))
  );
});
