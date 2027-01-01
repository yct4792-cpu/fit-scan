// Synthetic flat-lay photos for tests and the clearly labelled Demo. Not a real photo, never a measurement of a real tee.
import { apply, inv3 } from '../geometry/homography.js';

/** Tee outline in mm, collar up, centre at x = 0, high shoulder point at y = 0. Returns { poly, truth, points }. */
export function teeOutline(p = {}) {
  const C = p.flatChest ?? 500, L = p.length ?? 700, S = p.shoulder ?? 460, Sl = p.sleeve ?? 200, O = p.opening ?? 170;
  const N = p.neck ?? 190, drop = p.shoulderDrop ?? 45, a = (p.sleeveAngle ?? 35) * Math.PI / 180, Hm = p.hem ?? C;
  const yU = p.underarmY ?? 250, nd = p.neckDip ?? 22;
  const T = [S / 2, drop], u = [Math.cos(a), Math.sin(a)], n = [-Math.sin(a), Math.cos(a)];
  const cT = [T[0] + Sl * u[0], T[1] + Sl * u[1]], cB = [cT[0] + O * n[0], cT[1] + O * n[1]], U = [C / 2, yU], Hr = [Hm / 2, L];
  const right = [[N / 2, 0], T, cT, cB, U, Hr];
  const mir = q => [-q[0], q[1]];
  // neck: from the left high shoulder point along the back-neck dip to the right one
  const neckLR = []; for (let i = 1; i < 12; i++) { const x = -N / 2 + i * N / 12; neckLR.push([x, nd * Math.cos(x / (N / 2) * Math.PI / 2)]); }
  const left = right.slice().reverse().map(mir);
  const poly2 = [...right, ...(p.foldLeftSleeve ? [left[0], left[1], left[4], left[5]] : left), ...neckLR];
  const yC = yU + 10;
  const sideX = y => U[0] + (Hr[0] - U[0]) * (y - yU) / (L - yU);
  const truth = { flatChest: 2 * sideX(yC), length: L, shoulder: S, sleeve: Sl, sleeveOpening: O, hem: Hm, neck: N, armhole: Math.hypot(U[0] - T[0], U[1] - T[1]) };
  return { poly: poly2, truth, yU, C, L };
}

function inPoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

/**
 * Render a flat-lay photo. G maps plane mm -> image px. Tee centred at teeAt (mm); paper top-left at paperAt (mm).
 * options: width, height, tee params, colours, paper (true/false), curl (paper warp), noise, crop.
 * Returns { img: {width,height,data}, truthQuad (px), truth (mm), G }.
 */
export function renderFlatLay(o = {}) {
  const W = o.width ?? 1200, Hh = o.height ?? 1600, tee = teeOutline(o.tee), G = o.G ?? defaultCamera(W, Hh, o.tilt, o.rot, o.scale, o.camAt);
  const Gi = inv3(G), rand = rng(o.seed ?? 7);
  const teeAt = o.teeAt ?? [0, 0], paperAt = o.paperAt ?? [-560, 150], pw = o.paperSize?.[0] ?? 210, ph = o.paperSize?.[1] ?? 297;
  const floor = o.floor ?? [150, 120, 95], teeCol = o.teeColour ?? [32, 52, 92], paperCol = [246, 246, 240];
  const poly = tee.poly.map(p => [p[0] + teeAt[0], p[1] + teeAt[1]]);
  const data = new Uint8ClampedArray(W * Hh * 4), noise = o.noise ?? 6;
  const ss = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (const [ox, oy] of ss) {
      const [X, Y] = apply(Gi, [x + ox, y + oy]);
      let col = floor;
      const wood = Math.sin(X * 0.05 + Math.sin(Y * 0.013) * 3) * 10;
      const bow = (o.curl || 0) * Math.sin(Math.PI * Math.max(0, Math.min(1, (Y - paperAt[1]) / ph)));
      const inPaper = o.paper !== false && X >= paperAt[0] + bow && X <= paperAt[0] + pw - bow && Y >= paperAt[1] && Y <= paperAt[1] + ph;
      if (inPaper) col = paperCol;
      else if (o.mat && X >= o.mat.at[0] && Y >= o.mat.at[1] && X <= o.mat.at[0] + o.mat.size[0] && Y <= o.mat.at[1] + o.mat.size[1]) {
        col = paperCol; const mx = X - o.mat.at[0], my = Y - o.mat.at[1];
        for (const mk of o.mat.markers) { const cx = (mx - mk.x) / mk.u, cy = (my - mk.y) / mk.u; if (cx >= 0 && cy >= 0 && cx < 8 && cy < 8) { const ix = Math.floor(cx), iy = Math.floor(cy); col = (ix >= 1 && iy >= 1 && ix <= 6 && iy <= 6 && mk.bits[(iy - 1) * 6 + ix - 1] === '1') ? paperCol : [15, 15, 15]; } }
        if (inPoly(poly, X, Y)) col = teeCol;
      }
      else if (inPoly(poly, X, Y)) { col = teeCol; if (o.print && Math.abs(X - teeAt[0]) < 80 && Y - teeAt[1] > 120 && Y - teeAt[1] < 260) col = [220, 200, 60]; }
      const k = col === floor ? wood : 0;
      r += col[0] + k; g += col[1] + k; b += col[2] + k;
    }
    const i = (y * W + x) * 4, nz = () => (rand() - 0.5) * 2 * noise;
    data[i] = r / 4 + nz(); data[i + 1] = g / 4 + nz(); data[i + 2] = b / 4 + nz(); data[i + 3] = 255;
  }
  const truthQuad = [[paperAt[0], paperAt[1]], [paperAt[0] + pw, paperAt[1]], [paperAt[0] + pw, paperAt[1] + ph], [paperAt[0], paperAt[1] + ph]].map(p => apply(G, p));
  return { img: { width: W, height: Hh, data }, truthQuad, truth: tee.truth, G, teeAt };
}

/**
 * Pinhole camera over the plane (square pixels, principal point at the image centre).
 * tiltDeg tips the camera away from straight down; rot turns it about its axis; scale ~ px per mm at the centre.
 * Plane point (X, Y) in mm maps to pixels through H = K [r1 r2 t].
 */
export function defaultCamera(W, H, tiltDeg = 6, rot = 0.05, scale = 1.05, at = [-40, 150]) {
  const f = 1.1 * Math.max(W, H), Z = f / scale, a = tiltDeg * Math.PI / 180;
  const Rz = [[Math.cos(rot), -Math.sin(rot), 0], [Math.sin(rot), Math.cos(rot), 0], [0, 0, 1]];
  const Rx = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
  const R = [0, 1, 2].map(i => [0, 1, 2].map(j => Rx[i][0] * Rz[0][j] + Rx[i][1] * Rz[1][j] + Rx[i][2] * Rz[2][j]));
  const C = [at[0], at[1], -Z]; // camera centre in plane mm (the scene sits around x 0, y 150)
  const t = [0, 1, 2].map(i => -(R[i][0] * C[0] + R[i][1] * C[1] + R[i][2] * C[2]));
  const M = [[R[0][0], R[0][1], t[0]], [R[1][0], R[1][1], t[1]], [R[2][0], R[2][1], t[2]]];
  const K = [[f, 0, W / 2], [0, f, H / 2], [0, 0, 1]];
  const G = K.map(r => [0, 1, 2].map(j => r[0] * M[0][j] + r[1] * M[1][j] + r[2] * M[2][j]));
  return G.map(r => r.map(v => v / G[2][2]));
}
