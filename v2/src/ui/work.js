// Start the detection worker on demand; fall back to the main thread if module workers are unavailable.
let worker = null, seq = 0; const waiting = new Map();
function get() {
  if (worker === false) return null;
  if (!worker) {
    try { worker = new Worker(new URL('../workers/garment.worker.js', import.meta.url), { type: 'module' }); worker.onmessage = e => { const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); e.data.ok ? w.res(e.data.result) : w.rej(new Error(e.data.error)); } }; worker.onerror = () => { worker = false; waiting.forEach(w => w.rej(new Error('worker_failed'))); waiting.clear(); }; }
    catch { worker = false; return null; }
  }
  return worker;
}
async function inline(msg) {
  const { detectPaper, paperProblems } = await import('../garment/paper.js');
  const { detectGarment } = await import('../garment/detect.js');
  const { calibrateFromPaper } = await import('../geometry/homography.js');
  if (msg.op === 'paper') return detectPaper(msg.img).map(x => ({ ...x, problems: paperProblems(x, msg.paper) }));
  const cal = calibrateFromPaper(msg.quad, { paper: msg.paper, orientation: msg.orientation, imgW: msg.img.width, imgH: msg.img.height, minSidePx: 60 });
  if (!cal.H) return { ok: false, problems: cal.problems };
  const g = detectGarment(msg.img, cal); return { ok: g.ok, problems: g.problems, flags: g.flags || [], points: g.points || {}, axisImg: g.axisImg, outlineMetric: null, symmetry: g.symmetry, algorithm: g.algorithm };
}
export function run(msg) {
  const w = get();
  const img = { width: msg.img.width, height: msg.img.height, data: msg.img.data };
  if (!w) return inline({ ...msg, img });
  return new Promise((res, rej) => { const id = ++seq; waiting.set(id, { res, rej }); w.postMessage({ ...msg, id, img }); });
}
export function stopWorker() { if (worker) worker.terminate(); worker = null; waiting.forEach(w => w.rej(new Error('cancelled'))); waiting.clear(); }
