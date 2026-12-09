// Salary Calendar v3.7 service worker: network first, cache as offline fallback
const CACHE = 'salary-calendar-v3-7';
const FILES = ['./', 'index.html', 'login.html', 'signup.html', 'recover.html', 'base.css', 'app.css', 'auth.css', 'auth.js', 'cloud.js', 'i18n.js', 'theme.js', 'security.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).hostname.endsWith('supabase.co')) return;   // live data: never cache
  e.respondWith(
    fetch(e.request,{cache:'no-store'}).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
