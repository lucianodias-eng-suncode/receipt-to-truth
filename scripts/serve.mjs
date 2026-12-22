// Local preview on 127.0.0.1: app on 8080 and API on 8787, no cloud account needed.
import { readFileSync, readdirSync } from 'node:fs';
import http from 'node:http';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../workers/api/src/index.js';

const root = fileURLToPath(new URL('../apps/web/', import.meta.url));
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const files = new Map(readdirSync(root, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name)).map((f) => [`/${relative(root, f).split(sep).join('/')}`, f]));

export const web = () => http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  const file = files.get(path === '/' ? '/index.html' : path);
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': `${TYPES[file.split('.').pop()]}; charset=utf-8`, 'x-content-type-options': 'nosniff' }).end(readFileSync(file));
});

export const api = (env) => http.createServer(async (req, res) => {
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 8192) return res.writeHead(413).end();
      chunks.push(chunk);
    }
    const body = ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks);
    const response = await worker.fetch(new Request(`http://127.0.0.1${req.url.startsWith('/') ? req.url : '/'}`, { method: req.method, headers: req.headers, body }), env);
    res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(400).end();
  }
});

if (process.argv[1]?.endsWith('serve.mjs')) {
  web().listen(8080, '127.0.0.1');
  api({ ALLOWED_ORIGINS: 'http://127.0.0.1:8080' }).listen(8787, '127.0.0.1', () => console.log('Open http://127.0.0.1:8080'));
}
