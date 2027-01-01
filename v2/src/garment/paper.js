// Automatic proposals for the A4 sheet: bright, low-saturation regions that are four-sided.
// The person always confirms the proposal and its orientation; corners stay editable.
import { toGray, downsample, otsu, components, keepLabel, traceBoundary, convexHull, simplifyClosed, openMask } from '../geometry/raster.js';
import { signedArea } from '../geometry/homography.js';

export const PAPER_ALGO = 'fitscan-paper/2.0.0';

function whiteness(img) {
  const { width: w, height: h, data } = img, out = new Float32Array(w * h);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    const r = data[j], g = data[j + 1], b = data[j + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    out[i] = mn - 0.8 * (mx - mn);
  }
  return out;
}

function orderCorners(q) {
  const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
  const byAng = q.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx)); // clockwise in y-down
  let s = 0, best = Infinity;
  byAng.forEach((p, i) => { const v = p[0] + p[1]; if (v < best) { best = v; s = i; } });
  return [0, 1, 2, 3].map(k => byAng[(s + k) % 4]);
}

function bestQuad(hull) {
  const n = hull.length; let best = null, area = -1;
  if (n < 4) return null;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const q = [hull[a], hull[b], hull[c], hull[d]], A = Math.abs(signedArea(q));
    if (A > area) { area = A; best = q; }
  }
  return { quad: best, area };
}

function fitLine(pts) {
  let mx = 0, my = 0; pts.forEach(p => { mx += p[0]; my += p[1]; }); mx /= pts.length; my /= pts.length;
  let sxx = 0, sxy = 0, syy = 0; pts.forEach(p => { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; });
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const dir = [Math.cos(th), Math.sin(th)], resid = pts.reduce((s, p) => s + Math.abs((p[0] - mx) * -dir[1] + (p[1] - my) * dir[0]), 0) / pts.length;
  return { p: [mx, my], dir, resid };
}
function intersect(l1, l2) {
  const [x1, y1] = l1.p, [dx1, dy1] = l1.dir, [x2, y2] = l2.p, [dx2, dy2] = l2.dir;
  const den = dx1 * dy2 - dy1 * dx2; if (Math.abs(den) < 1e-9) return null;
  const t = ((x2 - x1) * dy2 - (y2 - y1) * dx2) / den;
  return [x1 + t * dx1, y1 + t * dy1];
}

/**
 * Propose sheet quadrilaterals. img: full-resolution RGBA image.
 * Returns [{ quad (full-res px, TL TR BR BL), score, rectangularity, edgeResidualPx, orientation, touchesBorder }].
 */
export function detectPaper(img, { maxSide = 900 } = {}) {
  const { img: sm, scale } = downsample(img, maxSide);
  const w = sm.width, h = sm.height, white = whiteness(sm);
  const { t, separation } = otsu(white);
  const bin = new Uint8Array(w * h); for (let i = 0; i < bin.length; i++) bin[i] = white[i] > t ? 1 : 0;
  const cleaned = openMask({ width: w, height: h, data: bin }, 1);
  const { labels, comps } = components(cleaned);
  const out = []; let gray = null;
  for (const c of comps) {
    if (c.area < 0.004 * w * h || c.area > 0.6 * w * h) continue;
    const m = keepLabel(labels, c.id, w, h);
    const boundary = traceBoundary(m);
    if (boundary.length < 20) continue;
    const hull = convexHull(boundary);
    const simp = simplifyClosed(hull, Math.max(1.5, Math.sqrt(c.area) * 0.02)).map(i => hull[i]);
    const bq = bestQuad(simp.length >= 4 ? simp : hull);
    if (!bq || !bq.quad) continue;
    const rect = c.area / bq.area;
    if (rect < 0.85) continue;
    let q = orderCorners(bq.quad);
    // refine each side with a line fit to the traced boundary away from the corners
    const lines = [];
    for (let i = 0; i < 4; i++) {
      const A = q[i], B = q[(i + 1) % 4], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const near = boundary.filter(p => {
        const t2 = ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1])) / (L * L);
        const d = Math.abs((p[0] - A[0]) * (B[1] - A[1]) - (p[1] - A[1]) * (B[0] - A[0])) / L;
        return t2 > 0.12 && t2 < 0.88 && d < Math.max(3, L * 0.03);
      }).map(p => [p[0] + 0.5, p[1] + 0.5]);
      lines.push(near.length > 8 ? fitLine(near) : null);
    }
    let resid = 0;
    if (lines.every(Boolean)) {
      const r = [0, 1, 2, 3].map(i => intersect(lines[(i + 3) % 4], lines[i]));
      if (r.every(Boolean)) q = r;
      resid = lines.reduce((s, l) => s + l.resid, 0) / 4;
    } else resid = null;
    const coarse = q.map(p => [p[0] / scale, p[1] / scale]);
    const ref = refineQuad(gray || (gray = toGray(img)), coarse);
    const full = ref.quad;
    const top = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) + Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1]);
    const left = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]);
    const ratio = Math.max(top, left) / Math.min(top, left);
    const aspectScore = Math.exp(-Math.abs(ratio - Math.SQRT2) * 4); // a flat-on A4 sheet is 1.414
    const asp = rectangleAspect(full, img.width, img.height);
    const tr = asp.ratio < 1 ? 1 / asp.ratio : asp.ratio;
    out.push({
      trueAspect: tr, focalPx: asp.focalPx,
      quad: full, rectangularity: rect, edgeResidualPx: ref.residual, edgeSupport: ref.support,
      orientation: top < left ? 'portrait' : 'landscape', imageAspect: ratio, touchesBorder: c.touchesBorder,
      score: rect * aspectScore * (c.touchesBorder ? 0.2 : 1) * Math.sqrt(c.area / (w * h)), separation
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

/**
 * Refine a coarse quad on the full-resolution grey image: along each side, find the sub-pixel position where the
 * brightness crosses halfway between the sheet and the surface, then fit straight lines and intersect them.
 * Also returns edge support (share of samples with a clear step) and the line-fit residual in px.
 */
export function refineQuad(gray, quad, { search = 8, samples = 40 } = {}) {
  const { width: w, height: h, data } = gray;
  const at = (x, y) => { const xi = Math.max(0, Math.min(w - 2, Math.floor(x))), yi = Math.max(0, Math.min(h - 2, Math.floor(y))), fx = x - xi, fy = y - yi; const i = yi * w + xi; return (data[i] * (1 - fx) + data[i + 1] * fx) * (1 - fy) + (data[i + w] * (1 - fx) + data[i + w + 1] * fx) * fy; };
  const cx = quad.reduce((s, p) => s + p[0], 0) / 4, cy = quad.reduce((s, p) => s + p[1], 0) / 4;
  const lines = []; let strong = 0, total = 0;
  for (let i = 0; i < 4; i++) {
    const A = quad[i], B = quad[(i + 1) % 4], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; let n = [-d[1], d[0]];
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    if ((cx - mid[0]) * n[0] + (cy - mid[1]) * n[1] < 0) n = [-n[0], -n[1]]; // n points into the sheet
    const pts = [];
    for (let k = 0; k < samples; k++) {
      const t = 0.1 + 0.8 * k / (samples - 1), base = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
      const prof = []; for (let s = -search; s <= search; s += 0.5) prof.push(at(base[0] + n[0] * s, base[1] + n[1] * s));
      const inside = prof.slice(-4).reduce((a, b) => a + b, 0) / 4, outside = prof.slice(0, 4).reduce((a, b) => a + b, 0) / 4;
      total++;
      if (inside - outside < 25) continue; strong++;
      const half = (inside + outside) / 2;
      for (let j = 1; j < prof.length; j++) if (prof[j - 1] < half && prof[j] >= half) {
        const f = (half - prof[j - 1]) / (prof[j] - prof[j - 1]), s = -search + (j - 1 + f) * 0.5;
        pts.push([base[0] + n[0] * s, base[1] + n[1] * s]); break;
      }
    }
    lines.push(pts.length >= 6 ? fitLine(pts) : null);
  }
  const support = total ? strong / total : 0;
  if (!lines.every(Boolean)) return { quad, residual: null, support };
  const r = [0, 1, 2, 3].map(i => intersect(lines[(i + 3) % 4], lines[i]));
  if (!r.every(Boolean)) return { quad, residual: null, support };
  return { quad: r, residual: lines.reduce((s, l) => s + l.resid, 0) / 4, support };
}

/** Problems with a proposed sheet, from its own evidence. */
export function paperProblems(c, paper = 'A4', img) {
  const p = [];
  if (!c) return ['no_reference'];
  if (c.touchesBorder) p.push('reference_cropped');
  if (c.edgeSupport !== undefined && c.edgeSupport < 0.75) p.push('paper_edge_unclear');
  if (c.edgeResidualPx === null || c.edgeResidualPx > 0.9) p.push('paper_edges_not_straight');
  if (c.rectangularity < 0.93) p.push('paper_not_flat');
  // A flat-on A4 sheet is 1.41 : 1 and US Letter 1.29 : 1. A Letter-shaped sheet declared as A4 is refused.
  const r = c.trueAspect ?? c.imageAspect;
  if (paper === 'A4' && Math.abs(r - 1.294) < 0.045 && Math.abs(r - 1.414) > 0.07) p.push('looks_like_letter_not_a4');
  if (paper === 'Letter' && Math.abs(r - 1.414) < 0.045 && Math.abs(r - 1.294) > 0.07) p.push('looks_like_a4_not_letter');
  if (Math.abs(c.imageAspect - (paper === 'A4' ? 1.414 : 1.294)) > 0.35) p.push('too_much_perspective');
  // after removing perspective the sheet should have its own shape; curled, folded or other paper does not
  else if (Math.abs(r - (paper === 'A4' ? 1.414 : 1.294)) > 0.05 && !p.includes('looks_like_letter_not_a4')) p.push('paper_shape_mismatch');
  return p;
}

/**
 * Recover a rectangle's true side ratio (height / width for TL TR BR BL) from its image,
 * assuming square pixels and the principal point at the image centre (Zhang and He, whiteboard rectification).
 * Returns { ratio, focalPx } or { ratio, focalPx: null } when the view is too close to straight-on to estimate focal length.
 */
export function rectangleAspect(q, imgW, imgH) {
  const c = [imgW / 2, imgH / 2];
  const m = [q[0], q[1], q[3], q[2]].map(p => [p[0] - c[0], p[1] - c[1], 1]); // m1 TL, m2 TR, m3 BL, m4 BR
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const k2 = dot(cross(m[0], m[3]), m[2]) / dot(cross(m[1], m[3]), m[2]);
  const k3 = dot(cross(m[0], m[3]), m[1]) / dot(cross(m[2], m[3]), m[1]);
  const n2 = m[1].map((v, i) => k2 * v - m[0][i]), n3 = m[2].map((v, i) => k3 * v - m[0][i]);
  let f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]);
  const diag = Math.hypot(imgW, imgH);
  const weak = !(Number.isFinite(f2) && f2 > 0) || Math.abs(n2[2] * n3[2]) < 1e-6 || Math.sqrt(f2) > 20 * diag || Math.sqrt(f2) < 0.3 * diag;
  let ratio;
  if (weak) ratio = Math.sqrt((n3[0] ** 2 + n3[1] ** 2) / (n2[0] ** 2 + n2[1] ** 2));
  else ratio = Math.sqrt(((n3[0] ** 2 + n3[1] ** 2) / f2 + n3[2] ** 2) / ((n2[0] ** 2 + n2[1] ** 2) / f2 + n2[2] ** 2));
  return { ratio, focalPx: weak ? null : Math.sqrt(f2) };
}
