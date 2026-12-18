// Dev-only static server for game/ (Node 22+, standard library only), plus tools/stage.js at /tools/stage.js for
// the screenshot staging. `node tools/serve.ts [port]`, then open http://127.0.0.1:8123/ in desktop Chrome.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../game', import.meta.url)));
const stage = fileURLToPath(new URL('./stage.js', import.meta.url));
const port = Number(process.argv[2] ?? 8123);
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

createServer(async (req, res) => {
  let path = '/';
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', 'http://local').pathname);
  } catch {
    res.writeHead(400).end('bad request');
    return;
  }
  const file = path === '/tools/stage.js' ? stage : resolve(join(root, normalize(path.endsWith('/') ? path + 'index.html' : path)));
  if (file !== stage && file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`game/ on http://127.0.0.1:${port}/`));
