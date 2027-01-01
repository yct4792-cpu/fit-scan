// Raster helpers on plain { width, height, data } images (RGBA Uint8ClampedArray) and
// single-channel masks { width, height, data: Uint8Array }. No DOM, so everything runs in a worker or in Node.

export function toGray(img) {
  const { width: w, height: h, data } = img, g = new Float32Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
  return { width: w, height: h, data: g };
}

/** Area-average downsample so the longer side is at most maxSide. Returns { img, scale } (scale = new/old). */
export function downsample(img, maxSide) {
  const { width: w, height: h } = img, s = Math.min(1, maxSide / Math.max(w, h));
  if (s === 1) return { img, scale: 1 };
  const W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s)), out = new Uint8ClampedArray(W * H * 4);
  const fx = w / W, fy = h / H;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * fy), y1 = Math.min(h, Math.max(y0 + 1, Math.floor((y + 1) * fy)));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * fx), x1 = Math.min(w, Math.max(x0 + 1, Math.floor((x + 1) * fx)));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const k = (yy * w + xx) * 4; r += img.data[k]; g += img.data[k + 1]; b += img.data[k + 2]; n++; }
      const o = (y * W + x) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return { img: { width: W, height: H, data: out }, scale: W / w };
}

/** Otsu threshold of a Float32/Uint8 channel. Returns { t, separation } with separation in 0..1. */
export function otsu(ch, lo, hi, mask) {
  const bins = 256, hist = new Float64Array(bins);
  let min = lo, max = hi;
  if (min === undefined) { min = Infinity; max = -Infinity; for (let i = 0; i < ch.length; i++) { if (mask && !mask[i]) continue; const v = ch[i]; if (v < min) min = v; if (v > max) max = v; } }
  const span = max - min || 1;
  let n = 0;
  for (let i = 0; i < ch.length; i++) { if (mask && !mask[i]) continue; hist[Math.min(bins - 1, Math.max(0, Math.floor((ch[i] - min) / span * (bins - 1))))]++; n++; }
  let sum = 0; for (let i = 0; i < bins; i++) sum += i * hist[i];
  let wB = 0, sB = 0, best = 0, bi = 0, total = 0;
  const mean = sum / n; for (let i = 0; i < bins; i++) total += hist[i] * (i - mean) ** 2;
  for (let i = 0; i < bins; i++) {
    wB += hist[i]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, between = wB * wF * (mB - mF) ** 2 / n;
    if (between > best) { best = between; bi = i; }
  }
  return { t: min + (bi + 0.5) / (bins - 1) * span, separation: total > 0 ? best / total : 0 };
}

/** Connected components (4-neighbour) of a binary mask. Returns { labels, comps:[{id, area, minX, minY, maxX, maxY, sx, sy}] }. */
export function components(mask) {
  const { width: w, height: h, data } = mask, labels = new Int32Array(w * h), comps = [];
  const stack = new Int32Array(w * h);
  let id = 0;
  for (let i = 0; i < w * h; i++) {
    if (!data[i] || labels[i]) continue;
    id++; let sp = 0; stack[sp++] = i; labels[i] = id;
    const c = { id, area: 0, minX: w, minY: h, maxX: 0, maxY: 0, sx: 0, sy: 0, touchesBorder: false };
    while (sp) {
      const p = stack[--sp], x = p % w, y = (p - x) / w;
      c.area++; c.sx += x; c.sy += y;
      if (x < c.minX) c.minX = x; if (x > c.maxX) c.maxX = x; if (y < c.minY) c.minY = y; if (y > c.maxY) c.maxY = y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) c.touchesBorder = true;
      if (x > 0 && data[p - 1] && !labels[p - 1]) { labels[p - 1] = id; stack[sp++] = p - 1; }
      if (x < w - 1 && data[p + 1] && !labels[p + 1]) { labels[p + 1] = id; stack[sp++] = p + 1; }
      if (y > 0 && data[p - w] && !labels[p - w]) { labels[p - w] = id; stack[sp++] = p - w; }
      if (y < h - 1 && data[p + w] && !labels[p + w]) { labels[p + w] = id; stack[sp++] = p + w; }
    }
    comps.push(c);
  }
  return { labels, comps };
}

export function keepLabel(labels, id, w, h) { const d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = labels[i] === id ? 1 : 0; return { width: w, height: h, data: d }; }

/** Binary erosion/dilation with a square of radius r (separable running max/min). */
export function morph(mask, r, op) {
  const { width: w, height: h } = mask; let src = mask.data;
  const pass = (inp, horiz) => {
    const out = new Uint8Array(w * h), n = horiz ? w : h, m = horiz ? h : w;
    for (let j = 0; j < m; j++) {
      // prefix sums along the line
      const pre = new Int32Array(n + 1);
      for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + inp[horiz ? j * w + i : i * w + j];
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - r), b = Math.min(n - 1, i + r), s = pre[b + 1] - pre[a];
        out[horiz ? j * w + i : i * w + j] = op === 'dilate' ? (s > 0 ? 1 : 0) : (s === b - a + 1 ? 1 : 0);
      }
    }
    return out;
  };
  src = pass(pass(src, true), false);
  return { width: w, height: h, data: src };
}
export const openMask = (m, r) => morph(morph(m, r, 'erode'), r, 'dilate');
export const closeMask = (m, r) => morph(morph(m, r, 'dilate'), r, 'erode');

/** Fill holes: background not connected to the border becomes foreground. */
export function fillHoles(mask) {
  const { width: w, height: h, data } = mask, inv = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) inv[i] = data[i] ? 0 : 1;
  const { labels, comps } = components({ width: w, height: h, data: inv });
  const outside = new Set(comps.filter(c => c.touchesBorder).map(c => c.id));
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = data[i] || (labels[i] && !outside.has(labels[i])) ? 1 : 0;
  return { width: w, height: h, data: out };
}

/** Outer boundary of the first component in raster order (Moore neighbour tracing). Returns [[x,y],...]. */
export function traceBoundary(mask) {
  const { width: w, height: h, data } = mask;
  let s = -1; for (let i = 0; i < w * h; i++) if (data[i]) { s = i; break; }
  if (s < 0) return [];
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[y * w + x] > 0;
  const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; // clockwise with y down
  const dirOf = (dx, dy) => D.findIndex(d => d[0] === dx && d[1] === dy);
  const sx = s % w, sy = (s - sx) / w, pts = [[sx, sy]];
  let cx = sx, cy = sy, bx = sx - 1, by = sy, guard = 0;
  while (guard++ < 8 * w * h) {
    const db = dirOf(bx - cx, by - cy);
    let found = -1;
    for (let k = 1; k <= 8; k++) { const d = (db + k) % 8; if (at(cx + D[d][0], cy + D[d][1])) { found = d; break; } }
    if (found < 0) break; // single pixel
    const pd = (found + 7) % 8; bx = cx + D[pd][0]; by = cy + D[pd][1];
    cx += D[found][0]; cy += D[found][1];
    if (cx === sx && cy === sy) break;
    pts.push([cx, cy]);
  }
  return pts;
}

export function convexHull(points) {
  const p = points.map(q => q.slice()).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  upper.pop(); lower.pop();
  return lower.concat(upper);
}

/** Douglas-Peucker on a closed polygon. Returns indices into pts. */
export function simplifyClosed(pts, eps) {
  if (pts.length < 4) return pts.map((_, i) => i);
  // split at the two farthest-apart points
  let a = 0, b = 0, best = -1;
  for (let i = 0; i < pts.length; i += Math.max(1, Math.floor(pts.length / 200))) for (let j = i + 1; j < pts.length; j += Math.max(1, Math.floor(pts.length / 200))) { const d = (pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2; if (d > best) { best = d; a = i; b = j; } }
  const keep = new Set([a, b]);
  const rec = (i, j) => { // indices along the loop from i to j
    const n = pts.length, len = (j - i + n) % n; if (len < 2) return;
    const A = pts[i], B = pts[j], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1;
    let m = -1, md = -1;
    for (let k = 1; k < len; k++) { const p = pts[(i + k) % n], dd = Math.abs((p[0] - A[0]) * dy - (p[1] - A[1]) * dx) / L; if (dd > md) { md = dd; m = (i + k) % n; } }
    if (md > eps) { keep.add(m); rec(i, m); rec(m, j); }
  };
  rec(a, b); rec(b, a);
  return [...keep].sort((x, y) => x - y);
}

/** Bilinear sample of an RGBA image. */
export function sampleRGB(img, x, y, out) {
  const { width: w, height: h, data } = img;
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return false;
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), fx = x - x0, fy = y - y0;
  for (let c = 0; c < 3; c++) {
    const a = data[(y0 * w + x0) * 4 + c], b = data[(y0 * w + x1) * 4 + c], d = data[(y1 * w + x0) * 4 + c], e = data[(y1 * w + x1) * 4 + c];
    out[c] = (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
  }
  return true;
}
