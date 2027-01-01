/* Fit Scan V2 offline worker. Scope: this folder only.
   Caches only the app's own static files, under names that start with "fitscan-v2-".
   Never caches photos, blobs, link fragments or anything outside /v2/, and never deletes other apps' caches. */
const VERSION = 'fitscan-v2-2027-01-01a';
const SHELL = ['./', 'index.html', 'app.css', 'sw-register.js', 'manifest.webmanifest', 'icons/icon-192.png',
  'src/ui/app.js', 'src/ui/ctx.js', 'src/ui/i18n.js', 'src/ui/dom.js', 'src/ui/art.js', 'src/ui/tee.js', 'src/ui/body.js', 'src/ui/compare.js', 'src/ui/shop.js', 'src/ui/editor.js', 'src/ui/camera-screen.js', 'src/ui/work.js', 'src/ui/speech.js',
  'src/core/units.js', 'src/core/contracts.js', 'src/core/session.js', 'src/core/store.js', 'src/fit/rank.js', 'src/fit/config.js',
  'src/geometry/homography.js', 'src/geometry/raster.js', 'src/geometry/stats.js', 'src/garment/defs.js', 'src/garment/measure.js', 'src/garment/paper.js', 'src/garment/detect.js', 'src/garment/mat.js',
  'src/body/measure.js', 'src/body/pose.js', 'src/capture/camera.js', 'src/capture/image.js', 'src/capture/coords.js', 'src/shop/csv.js', 'src/shop/share.js', 'src/workers/garment.worker.js',
  'vendor/qrcode/qrcode.mjs', 'vendor/js-aruco2/cv.js', 'vendor/js-aruco2/aruco.js'];
// large model files are cached the first time they are used, in their own versioned cache
const MODELS = 'fitscan-v2-models-2027-01-01a';
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fitscan-v2-') && k !== VERSION && k !== MODELS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const scope = new URL(self.registration.scope);
  if (!u.pathname.startsWith(scope.pathname)) return;
  const isModel = u.pathname.includes('/vendor/mediapipe/');
  const name = isModel ? MODELS : VERSION;
  e.respondWith(caches.open(name).then(async c => {
    const key = u.origin + u.pathname; // ignore query and fragment
    const hit = await c.match(key);
    if (hit) return hit;
    try { const r = await fetch(e.request); if (r.ok && r.type === 'basic') c.put(key, r.clone()); return r; }
    catch (err) { if (e.request.mode === 'navigate') { const shell = await c.match(new URL('index.html', scope).href); if (shell) return shell; } throw err; }
  }));
});
