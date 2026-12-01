import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = new URL('../dist/', import.meta.url);
const root = fileURLToPath(output);
const entries = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile() && !['.nojekyll', 'sw.js', 'offline-manifest.json'].includes(entry.name))
  .map(entry => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();
const hash = createHash('sha256');
for (const name of entries) hash.update(name).update(await readFile(new URL(name, output)));
const revision = hash.digest('hex').slice(0, 16);
await writeFile(new URL('offline-manifest.json', output), JSON.stringify({ revision, assets: entries }, null, 2));
await writeFile(new URL('sw.js', output), `const scope = self.registration.scope;
const key = 'sakura-incline:' + scope + ':';
const version = key + '${revision}';
const assets = ${JSON.stringify(entries)};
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
`);
console.log(`Precache ${revision} · ${entries.length} local assets`);
