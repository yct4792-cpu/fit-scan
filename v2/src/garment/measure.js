// Turn endpoint pairs on the photo into millimetre measurements through the paper homography.
import { apply } from '../geometry/homography.js';

// mode: perp = across the tee (perpendicular to the centreline), parallel = along it, chord = straight line
export const MEASURES = [
  { key: 'flatChest', def: 'flat_chest.below_underarm_10mm', mode: 'perp' },
  { key: 'length', def: 'body_length.hsp_to_hem', mode: 'parallel' },
  { key: 'shoulder', def: 'shoulder.tip_to_tip', mode: 'chord' },
  { key: 'sleeve', def: 'sleeve.tip_to_cuff_chord', mode: 'chord' },
  { key: 'sleeveOpening', def: 'sleeve_opening.relaxed', mode: 'chord' },
  { key: 'hem', def: 'hem.side_to_side', mode: 'perp' },
  { key: 'neck', def: 'neck.inside_edges', mode: 'chord' },
  { key: 'armhole', def: 'armhole.straight', mode: 'chord' },
  { key: 'waist', def: 'waist.offset_from_hsp', mode: 'perp' }
];
export const ALGO_VERSION = 'fitscan-garment/2.0.0';

/** Unit vector of the centreline in metric space (points down the tee), from two image points. */
export function axisFrom(H, top, bottom) {
  const a = apply(H, top), b = apply(H, bottom);
  const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy);
  if (!(n > 1)) return [0, 1];
  return [dx / n, dy / n];
}

/**
 * points: { key: { a:[x,y], b:[x,y], status } } in image pixels.
 * status: detected | suggested | manual | corrected | unavailable
 * Returns { key: { valueMm, method, status, metricA, metricB } }
 */
export function measureAll(points, H, axis = [0, 1]) {
  const out = {};
  const perpAxis = [-axis[1], axis[0]];
  for (const m of MEASURES) {
    const p = points[m.key];
    if (!p || !p.a || !p.b || p.status === 'unavailable') { out[m.key] = { valueMm: null, method: null, status: 'unavailable' }; continue; }
    const A = apply(H, p.a), B = apply(H, p.b);
    const d = [B[0] - A[0], B[1] - A[1]];
    let v;
    if (m.mode === 'perp') v = Math.abs(d[0] * perpAxis[0] + d[1] * perpAxis[1]);
    else if (m.mode === 'parallel') v = Math.abs(d[0] * axis[0] + d[1] * axis[1]);
    else v = Math.hypot(d[0], d[1]);
    if (!Number.isFinite(v)) { out[m.key] = { valueMm: null, method: null, status: 'unavailable' }; continue; }
    // 'automatic_suggested': proposed by the finder from the outline alone (no seam visible) and accepted unchanged by the person.
    const method = p.status === 'detected' ? 'automatic' : p.status === 'suggested' ? 'automatic_suggested' : p.status === 'corrected' ? 'corrected' : 'manual_points';
    out[m.key] = { valueMm: v, method, status: p.status, metricA: A, metricB: B, def: m.def };
  }
  return out;
}
