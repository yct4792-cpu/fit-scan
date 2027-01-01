/* Fit Scan photo measuring.
   Takes two body outlines (front with arms out, side with arms down) as 0/1 masks
   and the child's real height, and works out chest, waist and hip like a tape:
   width from the front, depth from the side, an ellipse around both. */
(function (root) {
  'use strict';

  /* keep only the biggest blob (the child) */
  function biggest(m) {
    const { w, h, d } = m, lab = new Int32Array(w * h).fill(-1);
    let best = -1, bestN = 0;
    const stack = new Int32Array(w * h);
    for (let s = 0; s < w * h; s++) {
      if (!d[s] || lab[s] >= 0) continue;
      let top = 0, n = 0; stack[top++] = s; lab[s] = s;
      while (top) {
        const p = stack[--top]; n++;
        const x = p % w, y = (p - x) / w;
        if (x > 0 && d[p - 1] && lab[p - 1] < 0) { lab[p - 1] = s; stack[top++] = p - 1; }
        if (x < w - 1 && d[p + 1] && lab[p + 1] < 0) { lab[p + 1] = s; stack[top++] = p + 1; }
        if (y > 0 && d[p - w] && lab[p - w] < 0) { lab[p - w] = s; stack[top++] = p - w; }
        if (y < h - 1 && d[p + w] && lab[p + w] < 0) { lab[p + w] = s; stack[top++] = p + w; }
      }
      if (n > bestN) { bestN = n; best = s; }
    }
    const out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) out[i] = lab[i] === best ? 1 : 0;
    return { w, h, d: out, n: bestN, v: m.v, lm: m.lm };
  }

  /* runs of body pixels on one row; gaps of 1 to 2 px are closed */
  function runs(m, y) {
    const { w, d } = m, out = [];
    let x = 0;
    while (x < w) {
      while (x < w && !d[y * w + x]) x++;
      if (x >= w) break;
      let a = x;
      while (x < w && d[y * w + x]) x++;
      const last = out[out.length - 1];
      if (last && a - last[1] <= 2) last[1] = x; else out.push([a, x]);
    }
    return out;
  }

  function prep(mask) {
    const m = biggest(mask);
    if (m.n < 500) throw new Error('nobody');
    let top = -1, bot = -1;
    for (let y = 0; y < m.h && top < 0; y++) if (runs(m, y).length) top = y;
    for (let y = m.h - 1; y >= 0 && bot < 0; y--) if (runs(m, y).length) bot = y;
    const px = bot - top + 1;
    /* body axis from the belly rows */
    const xs = [];
    for (let f = 0.5; f <= 0.65; f += 0.01) {
      const y = Math.round(bot - f * px), rs = runs(m, y);
      let wide = null; for (const r of rs) if (!wide || r[1] - r[0] > wide[1] - wide[0]) wide = r;
      if (wide) xs.push((wide[0] + wide[1]) / 2);
    }
    xs.sort((a, b) => a - b);
    const ax = xs.length ? xs[Math.floor(xs.length / 2)] : m.w / 2;
    return { m, top, bot, px, ax };
  }

  /* at a fraction of height: the run around the axis, and runs left and right of it */
  function rowAt(P, f) {
    const y = Math.round(P.bot - f * P.px);
    if (y < 0 || y >= P.m.h) return null;
    const rs = runs(P.m, y);
    let c = null;
    for (const r of rs) if (P.ax >= r[0] && P.ax < r[1]) c = r;
    let L = 0, R = 0;
    for (const r of rs) if (r !== c && r[1] - r[0] >= 2) { if ((r[0] + r[1]) / 2 < P.ax) L++; else R++; }
    return { y, c, L, R, n: rs.length, rs };
  }

  /* width of a run to a fraction of a pixel, from the soft outline values where they cross half way */
  function wid(P, y, r) {
    const m = P.m, v = m.v;
    if (!v) return r[1] - r[0];
    const w = m.w, row = y * w;
    let L = r[0], R = r[1];
    if (r[0] > 0) { const v0 = v[row + r[0] - 1], v1 = v[row + r[0]]; if (v1 > v0) L = r[0] - 0.5 + Math.min(1, Math.max(0, (127.5 - v0) / (v1 - v0))); }
    if (r[1] < w) { const v1 = v[row + r[1] - 1], v0 = v[row + r[1]]; if (v1 > v0) R = r[1] - 0.5 + Math.min(1, Math.max(0, (v1 - 127.5) / (v1 - v0))); }
    return Math.max(0, R - L);
  }

  function ellipse(a, b) { return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))); }

  function analyze(frontMask, sideMask, heightCm) {
    const F = prep(frontMask), S = prep(sideMask);
    const H = heightCm, kf = H / F.px, ks = H / S.px; /* cm per pixel */
    const step = 0.5 / H; /* half a centimetre */
    const flags = [];
    /* crotch: lowest level where the belly axis sits inside one piece */
    let crotch = null, run = 0;
    for (let f = 0.28; f <= 0.62; f += step) {
      const r = rowAt(F, f);
      if (r && r.c) { run++; if (run >= 6) { crotch = f - 5 * step; break; } } else run = 0;
    }
    if (crotch === null || crotch < 0.34) { flags.push('legs'); crotch = 0.45; }
    /* armpit: highest level where the arms are still apart from the body on both sides */
    let aL = null, aR = null, rl = 0, rr = 0;
    for (let f = 0.55; f <= 0.9; f += step) {
      const r = rowAt(F, f);
      if (!r || !r.c) { rl = rr = 0; continue; }
      if (r.L) { rl++; if (rl >= 4) aL = f; } else rl = 0;
      if (r.R) { rr++; if (rr >= 4) aR = f; } else rr = 0;
    }
    let armpit;
    if (aL !== null && aR !== null) armpit = Math.min(aL, aR);
    else if (aL !== null || aR !== null) { armpit = aL !== null ? aL : aR; flags.push('onearm'); }
    else { armpit = 0.73; flags.push('arms'); }
    if (armpit < 0.6 || armpit > 0.86) { if (!flags.includes('arms')) flags.push('arms'); armpit = 0.73; }
    const wAt = f => { const r = rowAt(F, f); return r && r.c ? wid(F, r.y, r.c) * kf : 0; };
    const dAt = f => { const r = rowAt(S, f); return r && r.c ? wid(S, r.y, r.c) * ks : 0; };
    const girth = f => { const w = wAt(f), d = dAt(f); return w && d ? ellipse(w / 2, d / 2) : 0; };
    /* neck: narrowest front width above the shoulders, then down to where shoulders start */
    let neck = null, nw = Infinity;
    for (let f = Math.max(armpit + 4 / H, 0.76); f <= 0.93; f += step) { const w = wAt(f); if (w && w < nw) { nw = w; neck = f; } }
    if (neck === null) neck = 0.85;
    let neckBase = armpit + 0.6 * (neck - armpit);
    for (let f = neck; f > armpit + 3 / H; f -= step) if (wAt(f) > nw * 1.6) { neckBase = f + step; break; }
    const best = (a, b, more) => {
      let bf = null, bg = more ? -1 : Infinity;
      for (let f = a; f <= b + 1e-9; f += step) { const g = girth(f); if (!g) continue; if (more ? g > bg : g < bg) { bg = g; bf = f; } }
      return bf === null ? { f: (a + b) / 2, g: girth((a + b) / 2) } : { f: bf, g: bg };
    };
    const chest = best(armpit - 5 / H, armpit - 1.5 / H, true);
    const waist = best(crotch + 0.3 * (armpit - crotch), crotch + 0.72 * (armpit - crotch), false);
    const hip = best(crotch + 0.02, crotch + 0.3 * (armpit - crotch), true);
    const sideOk = S.px > 0 && Math.abs(S.px / S.m.h - F.px / F.m.h) < 0.5;
    if (!sideOk) flags.push('side');
    return {
      H, flags,
      C: chest.g, W: waist.g, Hp: hip.g,
      chestF: chest.f, waistF: waist.f, hipF: hip.f, crotchF: crotch, armpitF: armpit, neckBaseF: neckBase,
      torso: (neckBase - crotch) * H,
      chestW: wAt(chest.f), chestD: dAt(chest.f),
      rowF: f => Math.round(F.bot - f * F.px), rowS: f => Math.round(S.bot - f * S.px),
      front: F, side: S
    };
  }

  const api = { analyze, ellipse, prep, runs, rowAt, biggest, wid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FitPhoto = api;
})(typeof self !== 'undefined' ? self : this);
