// Controlled-background garment detection on the rectified (metric) plane.
// Baseline: colour distance from the surface, mask clean-up, contour geometry, symmetry and curvature.
// A silhouette cannot show hidden seams, so shoulder tips and the neck are only ever "suggested".
import { apply } from '../geometry/homography.js';
import { otsu, components, keepLabel, closeMask, openMask, fillHoles, traceBoundary, convexHull, simplifyClosed, sampleRGB } from '../geometry/raster.js';
import { paperCorners } from '../geometry/homography.js';

export const GARMENT_ALGO = 'fitscan-garment-detect/2.0.0';

/** Rectify the photo onto the paper plane. mmPerPx sets the output resolution. */
export function rectify(img, cal, { mmPerPx = 2, limitMm = 1800 } = {}) {
  const corners = [[0, 0], [img.width, 0], [img.width, img.height], [0, img.height]].map(p => apply(cal.H, p));
  const sheet = cal.matSize || paperCorners(cal.paper, cal.orientation)[2];
  const cx = sheet[0] / 2, cy = sheet[1] / 2;
  let x0 = Math.max(cx - limitMm, Math.min(...corners.map(p => p[0]))), x1 = Math.min(cx + limitMm, Math.max(...corners.map(p => p[0])));
  let y0 = Math.max(cy - limitMm, Math.min(...corners.map(p => p[1]))), y1 = Math.min(cy + limitMm, Math.max(...corners.map(p => p[1])));
  if (cal.matSize) { x0 = Math.max(x0, 3); y0 = Math.max(y0, 3); x1 = Math.min(x1, sheet[0] - 3); y1 = Math.min(y1, sheet[1] - 3); } // the mat itself is the surface
  const W = Math.max(1, Math.round((x1 - x0) / mmPerPx)), Hh = Math.max(1, Math.round((y1 - y0) / mmPerPx));
  const data = new Uint8ClampedArray(W * Hh * 4), valid = new Uint8Array(W * Hh), rgb = [0, 0, 0];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const X = x0 + (x + 0.5) * mmPerPx, Y = y0 + (y + 0.5) * mmPerPx;
    const p = apply(cal.Hinv, [X, Y]), i = y * W + x;
    if (sampleRGB(img, p[0] - 0.5, p[1] - 0.5, rgb)) { data[i * 4] = rgb[0]; data[i * 4 + 1] = rgb[1]; data[i * 4 + 2] = rgb[2]; data[i * 4 + 3] = 255; valid[i] = 1; }
  }
  return { img: { width: W, height: Hh, data }, valid, x0, y0, mmPerPx, toMetric: (px, py) => [x0 + (px + 0.5) * mmPerPx, y0 + (py + 0.5) * mmPerPx], toPx: (X, Y) => [(X - x0) / mmPerPx - 0.5, (Y - y0) / mmPerPx - 0.5] };
}

function lab(r, g, b) { // approximate perceptual space (no gamma), good enough for a contrast test
  const l = 0.299 * r + 0.587 * g + 0.114 * b; return [l, (r - g) * 0.9, (r + g - 2 * b) * 0.45];
}

/**
 * Segment the garment. Returns { mask, problems, contrast, comp }.
 */
export function segmentGarment(rect, cal) {
  const { img, valid } = rect, W = img.width, H = img.height, N = W * H;
  const paperMask = new Uint8Array(N), pad = 10;
  // areas to ignore: the A4 sheet, or the mat's markers
  const rects = cal.exclude || (() => { const sh = paperCorners(cal.paper, cal.orientation)[2]; return [[0, 0, sh[0], sh[1]]]; })();
  for (const [ax, ay, bx, by] of rects) {
    const [p0x, p0y] = rect.toPx(ax - pad, ay - pad), [p1x, p1y] = rect.toPx(bx + pad, by + pad);
    for (let y = Math.max(0, Math.floor(p0y)); y <= Math.min(H - 1, Math.ceil(p1y)); y++) for (let x = Math.max(0, Math.floor(p0x)); x <= Math.min(W - 1, Math.ceil(p1x)); x++) paperMask[y * W + x] = 1;
  }
  // surface colour: median of valid pixels on the border of the valid area
  const L = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N);
  for (let i = 0; i < N; i++) { const c = lab(img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]); L[i] = c[0]; A[i] = c[1]; B[i] = c[2]; }
  const border = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const i = y * W + x; if (!valid[i] || paperMask[i]) continue;
    const edge = x < 6 || y < 6 || x > W - 7 || y > H - 7 || !valid[Math.max(0, i - 6)] || !valid[Math.min(N - 1, i + 6)] || !valid[Math.max(0, i - 6 * W)] || !valid[Math.min(N - 1, i + 6 * W)];
    if (edge) border.push(i);
  }
  if (border.length < 50) return { mask: null, problems: ['no_surface_visible'] };
  const med = arr => { const s = arr.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
  const bg = [med(border.map(i => L[i])), med(border.map(i => A[i])), med(border.map(i => B[i]))];
  const bgSpread = med(border.map(i => Math.hypot(L[i] - bg[0], A[i] - bg[1], B[i] - bg[2])));
  const dist = new Float32Array(N), use = new Uint8Array(N);
  for (let i = 0; i < N; i++) { if (!valid[i] || paperMask[i]) continue; use[i] = 1; dist[i] = Math.hypot(L[i] - bg[0], A[i] - bg[1], B[i] - bg[2]); }
  const { t, separation } = otsu(dist, undefined, undefined, use);
  const thr = Math.max(t, bgSpread * 2.5 + 8);
  const bin = new Uint8Array(N); for (let i = 0; i < N; i++) bin[i] = use[i] && dist[i] > thr ? 1 : 0;
  let m = openMask({ width: W, height: H, data: bin }, 1);
  m = closeMask(m, 1);
  const { labels, comps } = components(m);
  if (!comps.length) return { mask: null, problems: ['garment_not_found'], contrast: separation };
  const big = comps.sort((a, b) => b.area - a.area)[0];
  const problems = [];
  const areaMm2 = big.area * rect.mmPerPx ** 2;
  if (areaMm2 < 60000) problems.push('garment_not_found');
  if (separation < 0.55) problems.push('low_contrast');
  let mask = fillHoles(keepLabel(labels, big.id, W, H));
  // garment reaching the edge of the photo means part of it is cut off
  let touches = false;
  for (let y = 0; y < H && !touches; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!mask.data[i]) continue;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || !valid[i - 1] || !valid[i + 1] || !valid[i - W] || !valid[i + W]) { touches = true; break; }
  }
  if (touches) problems.push('garment_cropped');
  // garment touching the paper zone: the paper is too close, parts may be hidden
  let nearPaper = 0; for (let i = 0; i < N; i++) if (mask.data[i] && paperMask[Math.min(N - 1, i + 2)]) nearPaper++;
  if (nearPaper > 20) problems.push('garment_touches_paper');
  return { mask, problems, contrast: separation, background: bg, threshold: thr };
}

function mirrorIoU(pts, ang, cx, cy) {
  // rotate by -ang so the candidate axis is vertical, then compare the point set with its mirror on a grid
  const c = Math.cos(-ang), s = Math.sin(-ang), g = new Map(), step = 8;
  const R = pts.map(([x, y]) => { const dx = x - cx, dy = y - cy; return [dx * c - dy * s, dx * s + dy * c]; });
  let mx = 0; R.forEach(p => { mx += p[0]; }); mx /= R.length;
  R.forEach(([x, y]) => g.set(Math.round((x - mx) / step) + ',' + Math.round(y / step), 1));
  let inter = 0; for (const k of g.keys()) { const [a, b] = k.split(',').map(Number); if (g.has(-a + ',' + b)) inter++; }
  return inter / g.size;
}

/**
 * Find landmarks on the mask. Returns { points (metric mm), axis, problems, cutFlags } or problems when unsupported.
 * Points: hspL, hspR, neckL, neckR, tipL, tipR, cuffTopL, cuffBotL, cuffTopR, cuffBotR, underarmL, underarmR, hemL, hemR, hemBottom
 */
export function findLandmarks(mask, rect) {
  const W = mask.width, H = mask.height, mm = rect.mmPerPx;
  const pts = []; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (mask.data[y * W + x]) pts.push(rect.toMetric(x, y));
  if (pts.length < 200) return { problems: ['garment_not_found'] };
  let cx = 0, cy = 0; pts.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= pts.length; cy /= pts.length;
  // centreline by reflection symmetry (coarse then fine)
  let best = 0, bestA = 0;
  for (let a = -Math.PI / 2; a < Math.PI / 2; a += Math.PI / 90) { const v = mirrorIoU(pts, a, cx, cy); if (v > best) { best = v; bestA = a; } }
  for (let a = bestA - 0.04; a <= bestA + 0.04; a += 0.004) { const v = mirrorIoU(pts, a, cx, cy); if (v > best) { best = v; bestA = a; } }
  const problems = [];
  if (best < 0.8) problems.push('not_symmetric');
  // canonical frame: u across, v down the tee
  // mirrorIoU turns the points by -a, so its vertical axis is (-sin a, cos a) in the plane
  let axis = [-Math.sin(bestA), Math.cos(bestA)];
  const across = [axis[1], -axis[0]];
  const toC = p => { const dx = p[0] - cx, dy = p[1] - cy; return [dx * across[0] + dy * across[1], dx * axis[0] + dy * axis[1]]; };
  let C = pts.map(toC);
  // put the collar at the top: the wider end (sleeves) is the top
  const vs = C.map(p => p[1]), vmin = Math.min(...vs), vmax = Math.max(...vs), span = vmax - vmin;
  const widthNear = (lo, hi) => { let a = Infinity, b = -Infinity; C.forEach(([u, v]) => { if (v >= lo && v <= hi) { if (u < a) a = u; if (u > b) b = u; } }); return b - a; };
  if (widthNear(vmax - span * 0.35, vmax) > widthNear(vmin, vmin + span * 0.35)) { axis = [-axis[0], -axis[1]]; }
  const across2 = [axis[1], -axis[0]];
  const toC2 = p => { const dx = p[0] - cx, dy = p[1] - cy; return [dx * across2[0] + dy * across2[1], dx * axis[0] + dy * axis[1]]; };
  const fromC = ([u, v]) => [cx + u * across2[0] + v * axis[0], cy + u * across2[1] + v * axis[1]];
  // boundary in canonical coordinates, centred on the symmetry line
  const bnd = traceBoundary(mask).map(([x, y]) => toC2(rect.toMetric(x, y)));
  let mu = 0; { let a = 0, n = 0; C = pts.map(toC2); C.forEach(p => { a += p[0]; n++; }); mu = a / n; }
  const B = bnd.map(([u, v]) => [u - mu, v]);
  const top = Math.min(...B.map(p => p[1])), bottom = Math.max(...B.map(p => p[1])), len = bottom - top;
  const bin = 2; // mm rows
  const rows = new Map();
  for (const [u, v] of B) { const k = Math.round(v / bin); const r = rows.get(k) || [Infinity, -Infinity]; r[0] = Math.min(r[0], u); r[1] = Math.max(r[1], u); rows.set(k, r); }
  const rowAt = v => { for (let d = 0; d < 4; d++) { const r = rows.get(Math.round(v / bin) + d) || rows.get(Math.round(v / bin) - d); if (r) return r; } return null; };
  // body width: median width in the lower 30 %
  const lower = []; for (let v = top + len * 0.65; v < top + len * 0.92; v += bin) { const r = rowAt(v); if (r) lower.push(r[1] - r[0]); }
  lower.sort((a, b) => a - b); const bodyW = lower[lower.length >> 1];
  // underarms: deepest convexity defects on each side in the upper 60 %
  const hull = convexHull(B);
  const defect = side => {
    let bestD = 0, bp = null;
    for (const p of B) {
      if (side < 0 ? p[0] > -bodyW * 0.2 : p[0] < bodyW * 0.2) continue;
      if (p[1] > top + len * 0.6 || p[1] < top + len * 0.08) continue;
      // distance to the hull outline (point to segment, all edges)
      let d = Infinity;
      for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length]; const ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey; const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / L2)) : 0; d = Math.min(d, Math.hypot(p[0] - a[0] - t * ex, p[1] - a[1] - t * ey)); }
      if (d !== Infinity && d > bestD) { bestD = d; bp = p; }
    }
    return { p: bp, depth: bestD };
  };
  const uL = defect(-1), uR = defect(1);
  if (!uL.p || !uR.p || uL.depth < 25 || uR.depth < 25) return { problems: [...problems, 'underarms_not_found'], axis };
  // sleeves: farthest points from each underarm on the outer side, above the underarm
  const poly = simplifyClosed(B, 4).map(i => B[i]);
  const sleeve = (side, U) => {
    const cand = B.filter(p => Math.sign(p[0]) === side && p[1] < U[1] + len * 0.3 && p[1] > top && Math.abs(p[0]) > bodyW / 2 + 15);
    if (cand.length < 5) return null;
    // the sleeve end is the most lateral part; its axis runs from the armhole middle to that extreme
    let far = cand[0]; cand.forEach(p => { if (Math.abs(p[0]) > Math.abs(far[0])) far = p; });
    const topEdge = B.filter(p => Math.sign(p[0]) === side && Math.abs(Math.abs(p[0]) - bodyW / 2) < 4).reduce((m, p) => (p[1] < m[1] ? p : m), [0, Infinity]);
    const mid = [(U[0] + topEdge[0]) / 2, (U[1] + topEdge[1]) / 2];
    let dir = [far[0] - mid[0], far[1] - mid[1]]; const dn = Math.hypot(...dir); dir = [dir[0] / dn, dir[1] / dn];
    // cuff edge: the longest nearly straight piece of the simplified outline whose middle is farthest from the armhole
    let bestE = null, bestScore = -Infinity, bestI = -1;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (Math.sign(a[0]) !== side || Math.sign(b[0]) !== side) continue;
      if (Math.abs(a[0]) < bodyW / 2 + 10 || Math.abs(b[0]) < bodyW / 2 + 10) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 40) continue;
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], far2 = Math.hypot(m[0] - mid[0], m[1] - mid[1]);
      if (far2 > bestScore) { bestScore = far2; bestE = [a, b]; bestI = i; }
    }
    if (!bestE) return null;
    // the cuff may be split into several nearly straight pieces: extend while the direction stays within 15 degrees
    const n = poly.length, dirOf = (i) => { const a = poly[(i + n) % n], b = poly[(i + 1 + n) % n]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    const d0 = dirOf(bestI), close = x => Math.abs(Math.atan2(Math.sin(x - d0), Math.cos(x - d0))) < 0.26;
    let i0 = bestI, i1 = bestI;
    for (let k = 0; k < 4 && close(dirOf(i0 - 1)); k++) i0--;
    for (let k = 0; k < 4 && close(dirOf(i1 + 1)); k++) i1++;
    const a0 = poly[(i0 + n) % n], b0 = poly[(i1 + 1 + n) % n];
    // refine: fit a line to the outline along the cuff, then take its extreme points on that line
    const ex = b0[0] - a0[0], ey = b0[1] - a0[1], L2 = ex * ex + ey * ey, L = Math.sqrt(L2);
    const near = B.filter(p => { const t = ((p[0] - a0[0]) * ex + (p[1] - a0[1]) * ey) / L2; const d = Math.abs((p[0] - a0[0]) * ey - (p[1] - a0[1]) * ex) / L; return t > 0.2 && t < 0.8 && d < 4; });
    let a = a0, b = b0;
    if (near.length > 6) {
      let mx = 0, my = 0; near.forEach(p => { mx += p[0]; my += p[1]; }); mx /= near.length; my /= near.length;
      let sxx = 0, sxy = 0, syy = 0; near.forEach(p => { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; });
      const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), dir = [Math.cos(th), Math.sin(th)];
      let lo = Infinity, hi = -Infinity;
      B.forEach(p => { const dx = p[0] - mx, dy = p[1] - my, t = dx * dir[0] + dy * dir[1], d = Math.abs(-dx * dir[1] + dy * dir[0]); if (d < 2.5 && Math.abs(t) < L * 0.8) { lo = Math.min(lo, t); hi = Math.max(hi, t); } });
      if (Number.isFinite(lo)) { a = [mx + dir[0] * lo, my + dir[1] * lo]; b = [mx + dir[0] * hi, my + dir[1] * hi]; }
    }
    return a[1] < b[1] ? { top: a, bot: b } : { top: b, bot: a };
  };
  const sL = sleeve(-1, uL.p), sR = sleeve(1, uR.p);
  if (!sL || !sR) return { problems: [...problems, 'sleeves_not_found'], axis };
  // high shoulder points: topmost boundary points on each side of the neck
  const neckZone = bodyW * 0.32;
  const topAt = u => { let m = Infinity; B.forEach(p => { if (Math.abs(p[0] - u) < 2 && p[1] < m) m = p[1]; }); return m; };
  const hsp = side => { let bp = null, bv = Infinity; B.forEach(p => { if (Math.sign(p[0]) === side && Math.abs(p[0]) < neckZone && Math.abs(p[0]) > 8 && p[1] < top + len * 0.15 && p[1] < bv) { bv = p[1]; bp = p; } }); return bp; };
  const hL = hsp(-1), hR = hsp(1);
  if (!hL || !hR) return { problems: [...problems, 'collar_not_found'], axis };
  const neckDepth = topAt(0) - (hL[1] + hR[1]) / 2;
  // A flat silhouette shows the back neck, not the front scoop, so the neck points sit at the high shoulder points.
  const nL = hL, nR = hR;
  // shoulder tip: point on the top edge between HSP and cuff top farthest above the straight line
  const tip = (h, c, side) => {
    let bp = null, bd = -Infinity; const dx = c[0] - h[0], dy = c[1] - h[1], L = Math.hypot(dx, dy);
    B.forEach(p => { if (Math.sign(p[0]) !== side) return; const t = ((p[0] - h[0]) * dx + (p[1] - h[1]) * dy) / (L * L); if (t < 0.15 || t > 0.9) return; const d = ((p[0] - h[0]) * dy - (p[1] - h[1]) * dx) / L * side; if (p[1] > h[1] + (c[1] - h[1]) * t + 40) return; if (d > bd) { bd = d; bp = p; } });
    return { p: bp, bend: bd };
  };
  const tL = tip(hL, sL.top, -1), tR = tip(hR, sR.top, 1);
  // hem corners and bottom under the left high shoulder point
  const hemCorner = side => { let bp = null, bs = -Infinity; B.forEach(p => { if (p[1] < top + len * 0.7) return; const s = p[1] + side * p[0]; if (s > bs) { bs = s; bp = p; } }); return bp; };
  const hmL = hemCorner(-1), hmR = hemCorner(1);
  const bottomAt = u => { let m = -Infinity; B.forEach(p => { if (Math.abs(p[0] - u) < 2 && p[1] > m) m = p[1]; }); return m; };
  const hemUnderL = [hL[0], bottomAt(hL[0])];
  const chestV = (uL.p[1] + uR.p[1]) / 2 + 10;
  // body edges at a level: the boundary crossings closest to the centreline on each side (sleeves lie further out)
  const bodyEdges = v => { let l = -Infinity, r = Infinity; B.forEach(p => { if (Math.abs(p[1] - v) > 1.5) return; if (p[0] < 0 && p[0] > l) l = p[0]; if (p[0] > 0 && p[0] < r) r = p[0]; }); return Number.isFinite(l) && Number.isFinite(r) ? [l, r] : null; };
  const chestRow = bodyEdges(chestV) || rowAt(chestV);
  const flags = [];
  const sleeveLen = Math.hypot(sL.top[0] - (tL.p || hL)[0], sL.top[1] - (tL.p || hL)[1]);
  const bodyLen = hemUnderL[1] - hL[1];
  if (sleeveLen > bodyLen * 0.55) flags.push('long_sleeve_suspected');
  if (Math.abs(hmL[1] - hmR[1]) > 20) flags.push('uneven_hem');
  if (bottomAt(0) - (hmL[1] + hmR[1]) / 2 > 25) flags.push('curved_hem');
  if (!tL.p || !tR.p || tL.bend < 3 || tR.bend < 3) flags.push('shoulder_tip_unclear');
  const P = {
    hspL: hL, hspR: hR, neckL: nL, neckR: nR, tipL: tL.p, tipR: tR.p, cuffTopL: sL.top, cuffBotL: sL.bot, cuffTopR: sR.top, cuffBotR: sR.bot,
    underarmL: uL.p, underarmR: uR.p, hemL: hmL, hemR: hmR, hemUnderL, chestL: [chestRow[0], chestV], chestR: [chestRow[1], chestV]
  };
  // outline points are pixel centres, half a pixel inside the true edge: move edge points out by half a pixel
  const h2 = mm / 2, out = (p, du, dv) => (p ? [p[0] + du, p[1] + dv] : p);
  P.chestL = out(P.chestL, -h2, 0); P.chestR = out(P.chestR, h2, 0); P.hemL = out(P.hemL, -h2, h2); P.hemR = out(P.hemR, h2, h2);
  P.hspL = out(P.hspL, 0, -h2); P.hspR = out(P.hspR, 0, -h2); P.hemUnderL = out(P.hemUnderL, 0, h2);
  const metric = {}; for (const [k, v] of Object.entries(P)) metric[k] = v ? fromC([v[0] + mu, v[1]]) : null;
  return { problems, flags, metric, canonical: P, dbg: { bodyW, top, len, uL: uL.depth, uR: uR.depth, hull: hull.map(p => p.map(Math.round)) }, bodyEdges, symmetry: best, axis, bodyWidth: bodyW, toCanon: p => { const c = toC2(p); return [c[0] - mu, c[1]]; }, fromCanon: ([u, v]) => fromC([u + mu, v]) };
}

/** Full pipeline: returns measurement endpoints in image pixels with a status for each. */
export function detectGarment(img, cal, opts = {}) {
  const rect = rectify(img, cal, opts);
  const seg = segmentGarment(rect, cal);
  if (!seg.mask || seg.problems.includes('garment_not_found')) return { ok: false, problems: seg.problems, rect };
  const lm = findLandmarks(seg.mask, rect);
  const problems = [...seg.problems, ...(lm.problems || [])];
  if (!lm.metric) return { ok: false, problems, rect, mask: seg.mask };
  const toImg = p => (p ? apply(cal.Hinv, p) : null);
  const M = lm.metric, S = 'detected', G = 'suggested';
  const tipOK = !lm.flags.includes('shoulder_tip_unclear');
  const pairs = {
    flatChest: [M.chestL, M.chestR, S], length: [M.hspL, M.hemUnderL, S], shoulder: [M.tipL, M.tipR, G], sleeve: [M.tipL, M.cuffTopL, G],
    sleeveOpening: [M.cuffTopL, M.cuffBotL, G], hem: [M.hemL, M.hemR, lm.flags.includes('curved_hem') || lm.flags.includes('uneven_hem') ? G : S],
    neck: [M.neckL, M.neckR, G], armhole: [M.tipL, M.underarmL, G]
  };
  const points = {};
  for (const [k, [a, b, st]] of Object.entries(pairs)) points[k] = a && b ? { a: toImg(a), b: toImg(b), status: (k === 'shoulder' || k === 'sleeve' || k === 'armhole') && !tipOK ? 'suggested' : st, auto: true } : { status: 'unavailable' };
  points.waist = { status: 'unavailable' };
  const axisImg = [toImg(M.hspL), toImg(M.hemUnderL)];
  return { ok: true, canonical: lm.canonical, dbg: lm.dbg, problems, flags: lm.flags, points, axisImg, metric: M, rect, mask: seg.mask, symmetry: lm.symmetry, fromCanon: lm.fromCanon, toCanon: lm.toCanon, algorithm: GARMENT_ALGO };
}
