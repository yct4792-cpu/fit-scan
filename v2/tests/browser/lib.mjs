// Shared helpers for browser tests: a static server for the repository and a Chromium launcher.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.tflite': 'application/octet-stream', '.csv': 'text/csv', '.webm': 'video/webm' };
export function serve(root, port = 0) {
  const log = [];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); log.push({ path: u.pathname, search: u.search, method: req.method });
    let p = path.join(root, decodeURIComponent(u.pathname)); if (p.endsWith('/')) p += 'index.html';
    if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(p).pipe(res);
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ srv, port: srv.address().port, log, close: () => new Promise(c => srv.close(c)) })));
}
export async function browser() {
  const base = process.env.PW_DIR || '/tmp/pw/node_modules';
  const { chromium } = require(base + '/playwright-core'); let sc = require(base + '/@sparticuz/chromium'); sc = sc.default || sc;
  const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  return chromium.launch({ executablePath: await sc.executablePath(), args: sc.args.concat(gl), headless: true });
}
