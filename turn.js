/* Fit Scan turn-around video measuring.
   The child turns slowly once with hands behind the head. Each video frame gives the
   width of the body at every height from one direction. For a body slice, the
   tape-measure length around it equals pi times its average width over all
   directions (Cauchy's formula), so no guess about the body's shape is needed.
   Extra checks: edges read to a fraction of a pixel, odd frames dropped, hair on top
   of the head estimated from the face, and the two half-turns measured separately. */
(function (root) {
  'use strict';
  const FP = root.FitPhoto || (typeof require === 'function' ? require('./photo.js') : null);

  function median(a) { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function smooth(a, r) { return a.map((_, i) => { let s = 0, n = 0; for (let k = i - r; k <= i + r; k++) if (k >= 0 && k < a.length) { s += a[k]; n++; } return s / n; }); }

  /* Hair: where the top of the skull should be, from the eyes and mouth.
     In children the top of the head sits about 2 eye-to-mouth distances above the eyes. */
  const SKULL_K = 2.0;
  function hairPx(P, lm) {
    if (!lm || lm.length < 11) return null;
    const ok = i => lm[i] && lm[i].v > 0.6;
    if (!ok(2) || !ok(5) || !ok(9) || !ok(10) || !ok(0)) return null;
    const eye = (lm[2].y + lm[5].y) / 2, mouth = (lm[9].y + lm[10].y) / 2, em = mouth - eye;
    if (em <= 0 || em > P.px * 0.08) return null;
    const eyeSpan = Math.abs(lm[2].x - lm[5].x);
    if (eyeSpan < em * 0.6) return null; /* face not turned to the camera */
    const skull = eye - SKULL_K * em;
    return skull - P.top; /* pixels of hair above the skull */
  }

  /* frames: [{mask:{w,h,d,v,lm}, t}] in time order; H in cm (real height, hair flat) */
  function analyze(frames, H, opt) {
    opt = opt || {};
    const step = 0.5 / H, F0 = 0.02, F1 = 0.99, NL = Math.round((F1 - F0) / step) + 1;
    const lev = j => F0 + j * step;
    let rows = [];
    for (const fr of frames) {
      let P;
      try { P = FP.prep(fr.mask); } catch (e) { continue; }
      if (P.px < fr.mask.h * 0.3) continue;
      if (P.top <= 1 || P.bot >= fr.mask.h - 2) continue; /* head or feet cut off */
      const w = new Float32Array(NL);
      for (let j = 0; j < NL; j++) { const r = FP.rowAt(P, lev(j)); w[j] = r && r.c ? FP.wid(P, r.y, r.c) / P.px : 0; } /* as a share of body height */
      rows.push({ t: fr.t, P, w, hp: hairPx(P, fr.mask.lm) });
    }
    if (rows.length < 12) throw new Error('frames');
    /* drop frames whose outline height jumps (a bend, a hand up, a blur) */
    const mpx = median(rows.map(r => r.P.px));
    const dropped = rows.length;
    rows = rows.filter(r => Math.abs(r.P.px - mpx) < mpx * 0.03);
    const droppedN = dropped - rows.length;
    if (rows.length < 12) throw new Error('frames');
    const flags = [];
    const J = f => Math.max(0, Math.min(NL - 1, Math.round((f - F0) / step)));
    /* turning signal: belly width */
    const sig = smooth(rows.map(r => { const a = []; for (let j = J(0.58); j <= J(0.68); j++) if (r.w[j]) a.push(r.w[j]); return median(a); }), Math.max(1, Math.round(rows.length / 40)));
    const lo = Math.min(...sig), hi = Math.max(...sig), prom = 0.25 * (hi - lo);
    const ext = [];
    let dir = 0, cand = 0;
    for (let i = 1; i < sig.length; i++) {
      if (dir >= 0) {
        if (sig[i] > sig[cand]) cand = i;
        else if (sig[cand] - sig[i] > prom) { ext.push({ i: cand, peak: true }); dir = -1; cand = i; }
      }
      if (dir < 0) {
        if (sig[i] < sig[cand]) cand = i;
        else if (sig[i] - sig[cand] > prom) { ext.push({ i: cand, peak: false }); dir = 1; cand = i; }
      }
    }
    if (ext.length && ext[0].peak) {
      let mi = 0; for (let i = 0; i < ext[0].i; i++) if (sig[i] < sig[mi]) mi = i;
      if (sig[ext[0].i] - sig[mi] > prom && mi < ext[0].i) ext.unshift({ i: mi, peak: false });
    }
    /* the last stretch after the final turning point */
    if (ext.length) {
      const last = ext[ext.length - 1]; let best = last.i;
      for (let i = last.i + 1; i < sig.length; i++) if (last.peak ? sig[i] < sig[best] : sig[i] > sig[best]) best = i;
      if (best !== last.i && Math.abs(sig[best] - sig[last.i]) > prom) ext.push({ i: best, peak: !last.peak });
    }
    if (ext.length < 3 || (hi - lo) / hi < 0.08) { const er = new Error('turn'); er.debug = { n: rows.length }; throw er; }
    const th = new Float32Array(rows.length).fill(NaN);
    const a0 = ext[0].peak ? 0 : 90;
    for (let e = 0; e + 1 < ext.length; e++) {
      const i0 = ext[e].i, i1 = ext[e + 1].i, A = a0 + 90 * e;
      for (let i = i0; i <= i1; i++) th[i] = A + 90 * (rows[i].t - rows[i0].t) / Math.max(1e-6, rows[i1].t - rows[i0].t);
    }
    const turned = 90 * (ext.length - 1);

    /* hair: median over frames that face the camera */
    const hps = rows.filter(r => r.hp !== null).map(r => r.hp / r.P.px);
    let hairShare = hps.length >= 3 ? median(hps) : 0; /* share of outline height that is hair */
    hairShare = Math.max(0, Math.min(0.05, hairShare));
    const hairAuto = hairShare * H / (1 - hairShare); /* cm */

    /* girth at a level from a set of frames, in shares of outline height */
    const NB = 12;
    const binsAt = (j, pick) => {
      const bins = Array.from({ length: NB }, () => []);
      for (let i = 0; i < rows.length; i++) {
        if (isNaN(th[i]) || !rows[i].w[j] || (pick && !pick(th[i]))) continue;
        const a = ((th[i] % 180) + 180) % 180;
        bins[Math.min(NB - 1, Math.floor(a / 180 * NB))].push(rows[i].w[j]);
      }
      const m = bins.map(b => b.length ? median(b) : NaN);
      const have = m.filter(x => !isNaN(x)).length;
      if (have < NB * 0.75) return null;
      for (let b = 0; b < NB; b++) if (isNaN(m[b])) {
        let l = 1, r = 1; while (isNaN(m[(b - l + NB) % NB])) l++; while (isNaN(m[(b + r) % NB])) r++;
        m[b] = (m[(b - l + NB) % NB] * r + m[(b + r) % NB] * l) / (l + r);
      }
      return m;
    };
    const per = m => { let s = 0; for (const x of m) s += x; return s * Math.PI / NB; };
    const perAt = (j, pick) => { const m = binsAt(j, pick); return m ? per(m) : 0; };

    /* levels from the frame that faces the camera most squarely */
    let fi = ext.find(e => e.peak).i; for (const e of ext) if (e.peak && sig[e.i] > sig[fi]) fi = e.i;
    const FR = rows[fi];
    let crotch = null, run = 0;
    for (let f = 0.28; f <= 0.62; f += step) {
      const r = FP.rowAt(FR.P, f);
      if (r && r.c) { run++; if (run >= 6) { crotch = f - 5 * step; break; } } else run = 0;
    }
    if (crotch === null || crotch < 0.34) { flags.push('legs'); crotch = 0.45; }
    let armpit = null;
    for (let f = 0.6; f <= 0.86; f += step) {
      const a = FR.w[J(f)], b = FR.w[J(f + 2 / H)];
      if (a && b > a * 1.25) { armpit = f; break; }
    }
    let sideArms = 0;
    for (let f = 0.55; f <= 0.75; f += step) { const r = FP.rowAt(FR.P, f); if (r && r.c && (r.L || r.R)) sideArms++; }
    if (sideArms > 6 / (step * H)) flags.push('armsOut');
    if (armpit === null) { armpit = 0.73; flags.push('armpit'); }
    const pickBest = (a, b, more) => {
      let best = null;
      for (let f = a; f <= b + 1e-9; f += step) { const g = perAt(J(f)); if (g && (!best || (more ? g > best.g : g < best.g))) best = { f, g }; }
      return best;
    };
    const chest = pickBest(armpit - 5 / H, armpit - 1.5 / H, true);
    const waist = pickBest(crotch + 0.3 * (armpit - crotch), crotch + 0.72 * (armpit - crotch), false);
    const hip = pickBest(crotch + 0.02, crotch + 0.3 * (armpit - crotch), true);
    if (!chest || !waist) throw new Error('cover');
    if (turned < 270) flags.push('halfTurn');

    /* check: each half of the turn on its own */
    const tMin = Math.min(...Array.from(th).filter(x => !isNaN(x)));
    const half = (f, which) => perAt(J(f), a => which ? a - tMin >= 180 : a - tMin < 180);
    const spread = f => { const g1 = half(f, 0), g2 = half(f, 1); return g1 && g2 ? Math.abs(g1 - g2) / 2 : null; };

    /* model for the 3D drawing: every 1 cm, pieces in the front frame, torso shape from the bins */
    const model = [];
    for (let f = 0.005; f < 1; f += 1 / H) {
      const r = FP.rowAt(FR.P, f);
      if (!r) continue;
      const pieces = r.rs.filter(q => q[1] - q[0] >= 2).map(q => ({ x: ((q[0] + q[1]) / 2 - FR.P.ax) / FR.P.px, a: (q[1] - q[0]) / 2 / FR.P.px, c: q === r.c }));
      const m = binsAt(J(f));
      model.push({ f, pieces, bins: m ? Array.from(m) : null });
    }

    return {
      H, flags, frames: rows.length, dropped: droppedN, turned, hairAuto, hairFaces: hps.length,
      /* girths as shares of outline height: cm = share * (H + hair) */
      raw: { C: chest.g, W: waist.g, Hp: hip ? hip.g : 0 },
      spread: { C: spread(chest.f), W: spread(waist.f), Hp: hip ? spread(hip.f) : null },
      chestF: chest.f, waistF: waist.f, hipF: hip ? hip.f : 0, crotchF: crotch, armpitF: armpit, neckF: 0.835,
      front: FR, model,
      /* measurements for a given hair allowance in cm */
      at(hairCm) {
        const S = H + hairCm;
        return { C: chest.g * S, W: waist.g * S, Hp: hip ? hip.g * S : 0, torso: (0.835 * H / S + 0 - crotch) * S, scale: S };
      }
    };
  }

  const api = { analyze, SKULL_K, hairPx };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FitTurn = api;
})(typeof self !== 'undefined' ? self : this);
