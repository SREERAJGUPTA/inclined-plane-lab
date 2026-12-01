import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const flags = Object.fromEntries(process.argv.slice(2).filter(v => v.startsWith('--')).map(value => {
  const [name, ...parts] = value.slice(2).split('=');
  return [name, parts.join('=')];
}));
const root = resolve(flags.root || fileURLToPath(new URL('../dist', import.meta.url)));
const base = flags.base ? '/' + flags.base.split('/').filter(Boolean).join('/') + '/' : '/';
const port = Number(flags.port || process.env.PORT || 4173);
const host = flags.host || '127.0.0.1';
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2'
};
if (!(await stat(resolve(root, 'index.html'))).isFile()) throw new Error('The production index.html is missing.');
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://offline.local').pathname);
    if (path === base.slice(0, -1)) { res.writeHead(308, { Location: base }).end(); return; }
    if (!path.startsWith(base) || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(404).end(); return; }
    const file = resolve(root, path === base ? 'index.html' : path.slice(base.length));
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) { res.writeHead(404).end(); return; }
    const size = (await stat(file)).size;
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Content-Length': size, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end(); }
}).listen(port, host, () => console.log(`Inclined Plane Lab · http://${host}:${port}${base}`));
