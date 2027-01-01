/* A made-up 128 cm child scan for trying the page and for testing.
   Built from stacked ellipses, standing in an A-pose on a patch of floor. */
(function (root) {
  'use strict';

  /* torso rings: height (m), half width a, half depth b */
  const TORSO = [
    [0.55, 0.140, 0.095], [0.60, 0.150, 0.100], [0.64, 0.148, 0.098], [0.70, 0.130, 0.088],
    [0.74, 0.126, 0.086], [0.80, 0.130, 0.090], [0.86, 0.138, 0.094], [0.90, 0.140, 0.095],
    [0.95, 0.137, 0.090], [1.00, 0.150, 0.082], [1.04, 0.130, 0.072], [1.075, 0.065, 0.055]
  ];

  function torsoAt(h) {
    for (let i = 0; i + 1 < TORSO.length; i++) {
      const [h0, a0, b0] = TORSO[i], [h1, a1, b1] = TORSO[i + 1];
      if (h >= h0 && h <= h1) { const t = (h - h0) / (h1 - h0), k = h < 1.03 ? 0.92 : 1; return [(a0 + (a1 - a0) * t) * k, (b0 + (b1 - b0) * t) * k]; }
    }
    return null;
  }

  function polyPerim(a, b, seg) {
    let s = 0;
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg * 2 * Math.PI, t1 = (i + 1) / seg * 2 * Math.PI;
      s += Math.hypot(a * (Math.cos(t1) - Math.cos(t0)), b * (Math.sin(t1) - Math.sin(t0)));
    }
    return s;
  }

  function build(o) {
    o = o || {};
    const SEG = o.seg || 48, pos = [], idx = [];
    let rnd = 12345;
    const rand = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647 - 0.5; };
    const noise = o.noise === undefined ? 0.002 : o.noise;
    const add = (x, y, z) => { pos.push(x + rand() * noise, y + rand() * noise, z + rand() * noise); return pos.length / 3 - 1; };

    /* a tube from a list of rings: each ring = centre c, axis frame (u, v), radii ra, rb */
    function tube(rings, capEnds) {
      const base = pos.length / 3;
      for (const r of rings) for (let k = 0; k < SEG; k++) {
        const t = k / SEG * 2 * Math.PI, ca = Math.cos(t) * r.ra, sb = Math.sin(t) * r.rb;
        add(r.c[0] + r.u[0] * ca + r.v[0] * sb, r.c[1] + r.u[1] * ca + r.v[1] * sb, r.c[2] + r.u[2] * ca + r.v[2] * sb);
      }
      for (let j = 0; j + 1 < rings.length; j++) for (let k = 0; k < SEG; k++) {
        const a = base + j * SEG + k, b = base + j * SEG + (k + 1) % SEG, c = a + SEG, d = b + SEG;
        idx.push(a, b, d, a, d, c);
      }
      if (capEnds) {
        for (const j of [0, rings.length - 1]) {
          const r = rings[j], m = add(r.c[0], r.c[1], r.c[2]);
          for (let k = 0; k < SEG; k++) idx.push(m, base + j * SEG + k, base + j * SEG + (k + 1) % SEG);
        }
      }
    }
    const H = [1, 0, 0], D = [0, 0, 1];
    /* torso every 1 cm */
    const tr = [];
    for (let h = 0.55; h <= 1.075 + 1e-9; h += 0.01) { const [a, b] = torsoAt(Math.min(h, 1.075)); tr.push({ c: [0, h, 0], u: H, v: D, ra: a, rb: b }); }
    tube(tr, true);
    /* legs */
    for (const sx of [-1, 1]) {
      const lr = [];
      for (let h = 0.0; h <= 0.60 + 1e-9; h += 0.01) {
        const r = h < 0.06 ? 0.04 : h < 0.32 ? 0.034 + (h - 0.06) / 0.26 * 0.012 : 0.046 + (h - 0.32) / 0.28 * 0.019;
        lr.push({ c: [sx * 0.082, h, h < 0.06 ? 0.03 : 0], u: H, v: D, ra: r, rb: h < 0.06 ? 0.06 : r });
      }
      tube(lr, true);
    }
    /* neck */
    const nr = [];
    for (let h = 1.06; h <= 1.14; h += 0.01) nr.push({ c: [0, h, 0], u: H, v: D, ra: 0.046, rb: 0.046 });
    tube(nr, false);
    /* head: ellipsoid */
    const hr = [];
    for (let i = 1; i < 24; i++) {
      const ph = i / 24 * Math.PI, y = 1.19 - Math.cos(ph) * 0.09, s = Math.sin(ph);
      hr.push({ c: [0, y, 0.005], u: H, v: D, ra: 0.078 * s, rb: 0.092 * s });
    }
    tube(hr, true);
    /* optional hair: a cap over the top of the head */
    if (o.hair) {
      const cr = [], hh = o.hair;
      for (let i = 1; i < 12; i++) {
        const ph = i / 24 * Math.PI, y = 1.19 + Math.cos(ph) * (0.09 + hh), s2 = Math.sin(ph);
        cr.push({ c: [0, y, 0.0], u: H, v: D, ra: (0.078 + hh * 0.6) * s2, rb: (0.092 + hh * 0.6) * s2 });
      }
      tube(cr.reverse(), true);
    }
    /* optional pose: hands behind the head, elbows out */
    const seg = (a, b, r0, r1) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]);
      d[0] /= L; d[1] /= L; d[2] /= L;
      let u = [d[1] * 1 - d[2] * 0, d[2] * 0 - d[0] * 1, 0]; /* d x z */
      let ul = Math.hypot(u[0], u[1], u[2]); if (ul < 1e-3) { u = [1, 0, 0]; ul = 1; }
      u = u.map(x => x / ul);
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      const rs = [];
      for (let s = 0; s <= L + 1e-9; s += 0.01) { const r = r0 + (r1 - r0) * s / L; rs.push({ c: [a[0] + d[0] * s, a[1] + d[1] * s, a[2] + d[2] * s], u, v, ra: r, rb: r }); }
      tube(rs, true);
    };
    if (o.arms === 'behind') {
      for (const sx of [-1, 1]) {
        seg([sx * 0.125, 0.99, 0], [sx * 0.32, 1.10, -0.03], 0.042, 0.032);
        seg([sx * 0.32, 1.10, -0.03], [sx * 0.05, 1.16, -0.11], 0.03, 0.025);
      }
    }
    /* arms in an A-pose, 35 degrees out from the body */
    const ang = (o.armAngle === undefined ? 35 : o.armAngle) * Math.PI / 180;
    if (o.arms !== 'behind') for (const sx of [-1, 1]) {
      const dir = [sx * Math.sin(ang), -Math.cos(ang), 0];
      const u = [Math.cos(ang), sx * Math.sin(ang), 0]; /* perpendicular in the x-y plane */
      const ar = [];
      for (let s = 0; s <= 0.50 + 1e-9; s += 0.01) {
        const r = 0.042 - s * 0.022;
        ar.push({ c: [sx * 0.135 + dir[0] * s, 0.995 + dir[1] * s, 0], u, v: D, ra: r, rb: r });
      }
      tube(ar, true);
    }
    /* floor patch with a bit of noise */
    if (o.floor !== false) {
      const base = pos.length / 3, G = 28, S = 0.05;
      for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) add(-0.7 + i * S, 0, -0.7 + j * S);
      for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
        const a = base + i * (G + 1) + j, b = a + 1, c = a + G + 1, d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    /* optional wall behind, to test finding the body */
    if (o.wall) {
      const base = pos.length / 3, GX = 40, GY = 40;
      for (let i = 0; i <= GX; i++) for (let j = 0; j <= GY; j++) add(-1 + i * 0.05, j * 0.05, -0.55);
      for (let i = 0; i < GX; i++) for (let j = 0; j < GY; j++) {
        const a = base + i * (GY + 1) + j, b = a + 1, c = a + GY + 1, d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    /* turn and move it like a real scan */
    const yaw = (o.yaw || 0) * Math.PI / 180, cy = Math.cos(yaw), syw = Math.sin(yaw), off = o.offset || [0, 0, 0];
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], z = pos[i + 2];
      pos[i] = x * cy - z * syw + off[0]; pos[i + 1] += off[1]; pos[i + 2] = x * syw + z * cy + off[2];
    }
    return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
  }

  /* what a tape would read on the torso at height h (m) */
  function truthGirth(h) { const ab = torsoAt(h); return ab ? polyPerim(ab[0], ab[1], 48) : null; }

  const api = { build, truthGirth, height: 1.28 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FitSample = api;
})(typeof self !== 'undefined' ? self : this);
