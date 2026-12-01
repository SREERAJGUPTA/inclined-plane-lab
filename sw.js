const scope = self.registration.scope;
const key = 'sakura-incline:' + scope + ':';
const version = key + 'cb484c95b86ff54c';
const assets = ["assets/Workshop-DAQhnZhg.js","assets/dm-sans-latin-ext-wght-normal-BOFOeGcA.woff2","assets/dm-sans-latin-wght-normal-Xz1IZZA0.woff2","assets/index-CugqQd5y.css","assets/index-D9TWrCW8.js","assets/instrument-serif-latin-400-normal-BVbkICAY.woff","assets/instrument-serif-latin-400-normal-DnYpCC2O.woff2","index.html","sakura.svg"];
const index = new URL('index.html', scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(assets.map(name => new Request(new URL(name, scope), { cache: 'reload' }))))
    .catch(async error => { await caches.delete(version); throw error; }));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names.filter(name => name.startsWith(key) && name !== version).map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(version).then(cache => cache.match(index)).then(cached => cached || fetch(request)));
    return;
  }
  event.respondWith(caches.open(version).then(cache => cache.match(request)).then(cached => cached || fetch(request)));
});
