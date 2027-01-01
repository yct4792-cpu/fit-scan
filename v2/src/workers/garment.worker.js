// Runs sheet and garment detection off the main thread. Receives pixels, returns geometry only.
import { detectPaper, paperProblems } from '../garment/paper.js';
import { detectGarment } from '../garment/detect.js';
import { calibrateFromPaper } from '../geometry/homography.js';

self.onmessage = e => {
  const { id, op, img, quad, paper, orientation } = e.data;
  try {
    if (op === 'paper') {
      const c = detectPaper(img).map(x => ({ ...x, problems: paperProblems(x, paper) }));
      self.postMessage({ id, ok: true, result: c });
    } else if (op === 'garment') {
      const cal = calibrateFromPaper(quad, { paper, orientation, imgW: img.width, imgH: img.height, minSidePx: 60 });
      if (!cal.H) { self.postMessage({ id, ok: true, result: { ok: false, problems: cal.problems } }); return; }
      const g = detectGarment(img, cal);
      // send back only what the page needs: points in image px, problems and the outline for drawing
      let outline = null;
      if (g.mask) { outline = []; const m = g.mask, r = g.rect; for (let y = 0; y < m.height; y += 3) { let l = -1, rr = -1; for (let x = 0; x < m.width; x++) if (m.data[y * m.width + x]) { if (l < 0) l = x; rr = x; } if (l >= 0) outline.push([r.toMetric(l, y), r.toMetric(rr, y)]); } }
      self.postMessage({ id, ok: true, result: { ok: g.ok, problems: g.problems, flags: g.flags || [], points: g.points || {}, axisImg: g.axisImg || null, outlineMetric: outline, symmetry: g.symmetry, algorithm: g.algorithm } });
    }
  } catch (err) { self.postMessage({ id, ok: false, error: String(err && err.message || err) }); }
};
