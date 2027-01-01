// Shop calibration mat: four coded ArUco markers (ARUCO_MIP_36h12, ids 0-3) at known positions around the tee.
// Detection uses js-aruco2 (MIT). A uniform print-scale error cannot be seen in a photo, so the shop measures
// the printed check line once with a tape and enters it; that factor is applied and recorded.
import { fitHomography, inv3, apply } from '../geometry/homography.js';

export const MATS = {
  A1: { id: 'A1', size: [594, 841], marker: 80, margin: 30, checkFrom: 0, checkTo: 1 },
  A3: { id: 'A3', size: [297, 420], marker: 40, margin: 15, checkFrom: 0, checkTo: 1 }
};

/** Corner positions (mm) of the black square of marker id, clockwise from its top-left. */
export function markerCorners(mat, id) {
  const [W, H] = mat.size, m = mat.marker, g = mat.margin;
  const tl = { 0: [g, g], 1: [W - g - m, g], 2: [W - g - m, H - g - m], 3: [g, H - g - m] }[id];
  if (!tl) return null;
  return [[tl[0], tl[1]], [tl[0] + m, tl[1]], [tl[0] + m, tl[1] + m], [tl[0], tl[1] + m]];
}

/** Nominal length of the printed check line: outer edge of marker 0 to outer edge of marker 1, along the top. */
export function checkLineMm(mat) { return mat.size[0] - 2 * mat.margin; }

/**
 * markers: [{ id, corners: [[x,y] x4] }] in image px (js-aruco2 order).
 * printScale: measured check line / nominal (1 when the shop confirmed 100 %).
 */
export function calibrateFromMarkers(markers, mat = MATS.A1, printScale = null) {
  const problems = [];
  const known = markers.filter(m => m.id >= 0 && m.id <= 3);
  const ids = known.map(m => m.id);
  if (markers.length > known.length) problems.push('unknown_marker');
  if (new Set(ids).size !== ids.length) { problems.push('marker_misidentified'); return { H: null, problems }; }
  if (known.length < 3) { problems.push('markers_missing'); return { H: null, problems, found: ids }; }
  const s = printScale ?? 1;
  const src = [], dst = [];
  known.forEach(m => { markerCorners(mat, m.id).forEach((p, k) => { src.push(m.corners[k]); dst.push([p[0] * s, p[1] * s]); }); });
  const fit = fitHomography(src, dst);
  const H = fit.H;
  const res = src.map((p, i) => { const q = apply(H, p); return Math.hypot(q[0] - dst[i][0], q[1] - dst[i][1]); });
  const rmsMm = Math.sqrt(res.reduce((a, b) => a + b * b, 0) / res.length);
  // hold-out: predict each marker from the others (needs four)
  let holdoutMm = null;
  if (known.length === 4) {
    holdoutMm = 0;
    for (const out of known) {
      const S = [], D = [];
      known.filter(m => m !== out).forEach(m => markerCorners(mat, m.id).forEach((p, k) => { S.push(m.corners[k]); D.push([p[0] * s, p[1] * s]); }));
      const h = fitHomography(S, D).H;
      markerCorners(mat, out.id).forEach((p, k) => { const q = apply(h, out.corners[k]); holdoutMm = Math.max(holdoutMm, Math.hypot(q[0] - p[0] * s, q[1] - p[1] * s)); });
    }
  }
  if (rmsMm > 1.5) problems.push('mat_inconsistent');
  if (holdoutMm !== null && holdoutMm > 3) problems.push('mat_geometry_unstable');
  if (known.length < 4) problems.push('only_three_markers');
  if (printScale === null) problems.push('print_scale_not_checked');
  const exclude = [0, 1, 2, 3].map(id => { const c = markerCorners(mat, id); return [c[0][0] * s, c[0][1] * s, c[2][0] * s, c[2][1] * s]; });
  return { H, Hinv: inv3(H), problems, rmsMm, holdoutMm, found: ids, matSize: [mat.size[0] * s, mat.size[1] * s], exclude, paper: 'mat', orientation: 'portrait', source: printScale === null ? 'mat_unchecked' : 'mat_tape_checked', printScale: s, mat: mat.id };
}

/** SVG for the mat, in millimetres, with a code for each marker, a ruler and the check line. */
export function matSVG(mat, codeBits) {
  const [W, H] = mat.size, m = mat.marker, u = m / 8;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Helvetica, Arial, sans-serif">`;
  s += `<rect width="${W}" height="${H}" fill="#fff"/>`;
  for (let id = 0; id < 4; id++) {
    const [tl] = markerCorners(mat, id), bits = codeBits[id];
    s += `<rect x="${tl[0]}" y="${tl[1]}" width="${m}" height="${m}" fill="#000"/>`;
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if (bits[y * 6 + x] === '1') s += `<rect x="${(tl[0] + (x + 1) * u).toFixed(3)}" y="${(tl[1] + (y + 1) * u).toFixed(3)}" width="${u.toFixed(3)}" height="${u.toFixed(3)}" fill="#fff"/>`;
    s += `<text x="${tl[0] + m / 2}" y="${id < 2 ? tl[1] + m + 8 : tl[1] - 4}" font-size="5" text-anchor="middle" fill="#555">Fit Scan marker ${id}</text>`;
  }
  // check line between the outer edges of markers 0 and 1, just below them
  const y = mat.margin + m + 18, x0 = mat.margin, x1 = W - mat.margin;
  s += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#000" stroke-width="0.4"/><line x1="${x0}" y1="${y - 4}" x2="${x0}" y2="${y + 4}" stroke="#000" stroke-width="0.4"/><line x1="${x1}" y1="${y - 4}" x2="${x1}" y2="${y + 4}" stroke="#000" stroke-width="0.4"/>`;
  s += `<text x="${W / 2}" y="${y - 2}" font-size="5" text-anchor="middle">Check line: should measure ${checkLineMm(mat)} mm. Enter what your tape shows in Fit Scan.</text>`;
  // 100 mm ruler with millimetre ticks near the bottom
  const ry = H - mat.margin - m - 14, rx = W / 2 - 50;
  for (let i = 0; i <= 100; i++) { const L = i % 10 === 0 ? 5 : i % 5 === 0 ? 3.5 : 2; s += `<line x1="${rx + i}" y1="${ry}" x2="${rx + i}" y2="${ry - L}" stroke="#000" stroke-width="0.2"/>`; if (i % 10 === 0) s += `<text x="${rx + i}" y="${ry + 4}" font-size="3" text-anchor="middle">${i / 10}</text>`; }
  s += `<text x="${W / 2}" y="${ry + 9}" font-size="4" text-anchor="middle">Ruler: 100 mm. Print at 100 % (Actual size, no fit to page). Lay the tee between the markers without covering them.</text>`;
  s += `<text x="${W / 2}" y="${H / 2}" font-size="8" text-anchor="middle" fill="#ddd">Place the T-shirt here</text>`;
  return s + '</svg>';
}
