// Planar homography from image pixels to a metric plane (mm). Pure functions.

/** Symmetric eigen decomposition (Jacobi). Returns { values, vectors } with vectors as columns. */
export function eigSym(M) {
  const n = M.length, a = M.map(r => r.slice()), v = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < 1e-300) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
    }
  }
  return { values: a.map((r, i) => r[i]), vectors: v };
}

function normaliser(pts) {
  const n = pts.length; let cx = 0, cy = 0;
  pts.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= n; cy /= n;
  let d = 0; pts.forEach(p => { d += Math.hypot(p[0] - cx, p[1] - cy); }); d /= n;
  const s = d > 0 ? Math.SQRT2 / d : 1;
  return { T: [[s, 0, -s * cx], [0, s, -s * cy], [0, 0, 1]], apply: p => [(p[0] - cx) * s, (p[1] - cy) * s] };
}

export function mul3(A, B) { return A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])); }
export function inv3(m) {
  const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-300) throw new Error('singular');
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}
export function apply(H, p) {
  const w = H[2][0] * p[0] + H[2][1] * p[1] + H[2][2];
  return [(H[0][0] * p[0] + H[0][1] * p[1] + H[0][2]) / w, (H[1][0] * p[0] + H[1][1] * p[1] + H[1][2]) / w];
}

/**
 * Fit H with src -> dst for n >= 4 correspondences (normalised DLT).
 * Returns { H, condition } where condition is the ratio of the two smallest singular values
 * of the normalised system (small = well determined) and rank info.
 */
export function fitHomography(src, dst) {
  if (src.length !== dst.length || src.length < 4) throw new Error('need at least 4 points');
  const ns = normaliser(src), nd = normaliser(dst);
  const rows = [];
  src.forEach((p, i) => {
    const [x, y] = ns.apply(p), [u, v] = nd.apply(dst[i]);
    rows.push([-x, -y, -1, 0, 0, 0, u * x, u * y, u]);
    rows.push([0, 0, 0, -x, -y, -1, v * x, v * y, v]);
  });
  const AtA = Array.from({ length: 9 }, (_, i) => Array.from({ length: 9 }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)));
  const { values, vectors } = eigSym(AtA);
  const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const k = order[0][1];
  const h = vectors.map(r => r[k]);
  const Hn = [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], h[8]]];
  let H = mul3(inv3(nd.T), mul3(Hn, ns.T));
  const s = H[2][2]; H = H.map(r => r.map(x => x / s));
  const sv = order.map(o => Math.sqrt(Math.max(0, o[0])));
  return { H, secondSmallest: sv[1], largest: sv[8], conditioning: sv[1] / sv[8] };
}

export function signedArea(q) { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }

/**
 * Check four corners given in the order top-left, top-right, bottom-right, bottom-left (image y points down).
 * Returns list of problem codes; empty means usable.
 */
export function checkQuad(q, imgW, imgH, { minSidePx = 120, edgeMarginPx = 2 } = {}) {
  const problems = [];
  if (!Array.isArray(q) || q.length !== 4 || q.some(p => !Array.isArray(p) || !p.every(Number.isFinite))) return ['need_four_points'];
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]) < 4) problems.push('duplicate_points');
  // convex and consistently wound
  const cr = [];
  for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4]; cr.push((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])); }
  if (cr.some(c => Math.abs(c) < 1e-6)) problems.push('collinear_points');
  else if (!cr.every(c => c > 0)) problems.push(cr.every(c => c < 0) ? 'wrong_corner_order' : 'not_convex');
  const sides = [0, 1, 2, 3].map(i => Math.hypot(q[(i + 1) % 4][0] - q[i][0], q[(i + 1) % 4][1] - q[i][1]));
  if (Math.min(...sides) < minSidePx) problems.push('reference_too_small');
  if (imgW && imgH && q.some(p => p[0] <= edgeMarginPx || p[1] <= edgeMarginPx || p[0] >= imgW - 1 - edgeMarginPx || p[1] >= imgH - 1 - edgeMarginPx)) problems.push('reference_cropped');
  // strong perspective: opposite sides very different
  const r1 = Math.max(sides[0], sides[2]) / Math.max(1e-9, Math.min(sides[0], sides[2]));
  const r2 = Math.max(sides[1], sides[3]) / Math.max(1e-9, Math.min(sides[1], sides[3]));
  if (Math.max(r1, r2) > 1.5) problems.push('too_much_perspective');
  // corner angles
  for (let i = 0; i < 4 && !problems.includes('collinear_points'); i++) {
    const a = q[(i + 3) % 4], b = q[i], c = q[(i + 1) % 4];
    const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
    const ang = Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2))))) * 180 / Math.PI;
    if (ang < 50 || ang > 130) { problems.push('corner_angle_implausible'); break; }
  }
  return [...new Set(problems)];
}

export const PAPERS = { A4: [210, 297], Letter: [215.9, 279.4] };

/** Metric target corners for a sheet. orientation 'portrait' means the top edge (TL->TR) is the short side. */
export function paperCorners(paper = 'A4', orientation = 'portrait') {
  const [w, h] = PAPERS[paper];
  const [W, Hh] = orientation === 'portrait' ? [w, h] : [h, w];
  return [[0, 0], [W, 0], [W, Hh], [0, Hh]];
}

/**
 * Calibration from four sheet corners. Returns { H, Hinv, problems, conditioning }.
 */
export function calibrateFromPaper(q, { paper = 'A4', orientation = 'portrait', imgW, imgH, minSidePx } = {}) {
  const problems = checkQuad(q, imgW, imgH, { minSidePx });
  if (problems.length) return { H: null, problems };
  const dst = paperCorners(paper, orientation);
  const fit = fitHomography(q, dst);
  if (!(fit.conditioning > 1e-4)) return { H: null, problems: ['ill_conditioned'] };
  // orientation sanity: the ratio of image side lengths should agree with the chosen orientation
  const top = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) + Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1]);
  const left = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]);
  const warnings = [];
  if ((orientation === 'portrait') !== (top < left)) warnings.push('orientation_looks_swapped');
  return { H: fit.H, Hinv: inv3(fit.H), problems: [], warnings, conditioning: fit.conditioning, quad: q.map(p => p.slice()), paper, orientation };
}

export function metricDistance(H, a, b) { const p = apply(H, a), r = apply(H, b); return Math.hypot(p[0] - r[0], p[1] - r[1]); }

/**
 * How much the given measurements move when each corner is nudged by jitterPx in x or y.
 * pairs: [[p, q], ...] in image px. Returns max absolute change per pair in mm.
 */
export function cornerSensitivity(q, pairs, opts, jitterPx = 2) {
  const base = calibrateFromPaper(q, opts);
  if (!base.H) return null;
  const ref = pairs.map(([a, b]) => metricDistance(base.H, a, b));
  const worst = pairs.map(() => 0);
  for (let i = 0; i < 4; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const q2 = q.map(p => p.slice()); q2[i][0] += dx * jitterPx; q2[i][1] += dy * jitterPx;
    const c = calibrateFromPaper(q2, { ...opts, imgW: undefined, imgH: undefined });
    if (!c.H) continue;
    pairs.forEach(([a, b], k) => { worst[k] = Math.max(worst[k], Math.abs(metricDistance(c.H, a, b) - ref[k])); });
  }
  return worst;
}

/** Distance of a point from the sheet centre, in sheet half-diagonals (1 = at a corner). */
export function extrapolation(H, p, paper = 'A4', orientation = 'portrait') {
  const c = paperCorners(paper, orientation)[2]; const m = apply(H, p);
  return Math.hypot(m[0] - c[0] / 2, m[1] - c[1] / 2) / (Math.hypot(c[0], c[1]) / 2);
}
