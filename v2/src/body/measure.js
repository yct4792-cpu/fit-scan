// Body front and side views: quality checks and the explainable ellipse baseline.
// Input comes from a person mask and pose landmarks (MediaPipe Pose Landmarker, run locally).
import { ellipsePerimeter, robustMedian } from '../geometry/stats.js';

export const BODY_ALGO = 'fitscan-body-ellipse/2.0.0';
export const CHEST_FRACTION = 0.34; // share of the way from shoulder line to hip line; reviewable per view

const LM = { nose: 0, lEye: 2, rEye: 5, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lHip: 23, rHip: 24, lAnk: 27, rAnk: 28, lHeel: 29, rHeel: 30, lFoot: 31, rFoot: 32 };

function maskAt(m, x, y) { return m.data[y * m.width + x]; }
function maskVal(m, x, y) { const v = maskAt(m, x, y); return m.float ? v : v / 255; }

/** Runs of mask > 0.5 on a row, with sub-pixel ends from the soft mask. */
export function rowRuns(m, y) {
  const w = m.width, runs = []; let s = -1;
  const v = x => maskVal(m, x, y);
  for (let x = 0; x <= w; x++) {
    const on = x < w && v(x) > 0.5;
    if (on && s < 0) s = x;
    if (!on && s >= 0) {
      const e = x - 1;
      const l = s > 0 ? s - (v(s) - 0.5) / Math.max(1e-6, v(s) - v(s - 1)) + 0.5 : s;
      const r = e < w - 1 ? e + (v(e) - 0.5) / Math.max(1e-6, v(e) - v(e + 1)) + 0.5 : e + 1;
      runs.push([Math.max(0, l), Math.min(w, r)]); s = -1;
    }
  }
  return runs;
}

/**
 * Analyse one view. lm: 33 landmarks in pixels {x, y, visibility}. poses: how many people the model saw.
 * level: optional override of the chest fraction for this view (person moved the line).
 */
export function analyzeView({ mask, lm, poses = 1, view, level = CHEST_FRACTION, arms = true }) {
  const problems = [], flags = [];
  const W = mask.width, H = mask.height;
  if (!poses || !lm) return { ok: false, problems: ['no_person'] };
  if (poses > 1) problems.push('extra_person');
  const vis = i => (lm[i] && (lm[i].visibility ?? 1) > 0.5);
  for (const i of [LM.lSh, LM.rSh, LM.lHip, LM.rHip]) if (!vis(i)) { problems.push('landmarks_unclear'); break; }
  // top of head and bottom of feet from the mask
  let top = -1, bottom = -1;
  const colLo = Math.floor(W * 0.02), colHi = Math.ceil(W * 0.98);
  for (let y = 0; y < H && top < 0; y++) for (let x = colLo; x < colHi; x++) if (maskVal(mask, x, y) > 0.5) { top = y; break; }
  for (let y = H - 1; y >= 0 && bottom < 0; y--) for (let x = colLo; x < colHi; x++) if (maskVal(mask, x, y) > 0.5) { bottom = y; break; }
  if (top < 0) return { ok: false, problems: ['no_person'] };
  if (top <= 1) problems.push('head_cropped');
  if (bottom >= H - 2) problems.push('feet_missing');
  const feetVisible = [LM.lAnk, LM.rAnk, LM.lHeel, LM.rHeel].some(vis);
  if (!feetVisible && !problems.includes('feet_missing')) problems.push('feet_missing');
  // sub-pixel top and bottom along the body's middle column
  const midX = Math.round((lm[LM.lSh].x + lm[LM.rSh].x + lm[LM.lHip].x + lm[LM.rHip].x) / 4);
  const span = bottom - top + 1;
  if (span < H * 0.5) problems.push('person_too_small');
  const sh = [(lm[LM.lSh].x + lm[LM.rSh].x) / 2, (lm[LM.lSh].y + lm[LM.rSh].y) / 2];
  const hp = [(lm[LM.lHip].x + lm[LM.rHip].x) / 2, (lm[LM.lHip].y + lm[LM.rHip].y) / 2];
  const torsoLen = hp[1] - sh[1];
  if (!(torsoLen > span * 0.15)) problems.push('posture_unclear');
  const shoulderDx = Math.abs(lm[LM.lSh].x - lm[LM.rSh].x), ratio = shoulderDx / Math.max(1, torsoLen);
  // orientation: a front view shows both shoulders wide apart; a true side view shows them nearly on top of each other
  if (view === 'front' && ratio < 0.55) problems.push('not_front_view');
  if (view === 'side' && ratio > 0.35) problems.push('not_side_view');
  if (view === 'front' && Math.abs(lm[LM.lSh].y - lm[LM.rSh].y) > span * 0.03) flags.push('shoulders_not_level');
  const chestY = sh[1] + level * torsoLen;
  // torso run at the chest band: the run that contains the body's middle
  const band = [], y0 = Math.round(chestY - span * 0.012), y1 = Math.round(chestY + span * 0.012);
  let armHit = false, merged = false;
  const armPts = [LM.lEl, LM.rEl, LM.lWr, LM.rWr].filter(vis).map(i => lm[i]);
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) {
    const runs = rowRuns(mask, y);
    const cx = midX;
    const run = runs.find(r => r[0] <= cx && r[1] >= cx);
    if (!run) continue;
    band.push(run[1] - run[0]);
    if (view === 'front' && run[1] - run[0] > shoulderDx * 1.2) merged = true;
    for (const p of armPts) if (Math.abs(p.y - y) < span * 0.03 && p.x > run[0] + 2 && p.x < run[1] - 2) armHit = true;
  }
  if (!band.length) return { ok: false, problems: [...problems, 'torso_not_found'] };
  if (arms && armHit) problems.push(view === 'front' ? 'arm_on_chest' : 'arm_covers_side');
  if (arms && merged) problems.push('arms_touching_torso');
  const med = robustMedian(band);
  if (med.spread > med.value * 0.06) flags.push('uneven_outline');
  return { ok: !problems.length, problems, flags, view, topPx: top, bottomPx: bottom + 1, spanPx: span, chestY, level, widthPx: med.value, widthSpreadPx: med.spread, shoulderRatio: ratio, midX };
}

/** 64-bit difference hash of a grey image, for spotting the same photo used twice. */
export function dHash(gray) {
  const { width: w, height: h, data } = gray, bits = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const at = (xx, yy) => data[Math.min(h - 1, Math.floor(yy * h / 8)) * w + Math.min(w - 1, Math.floor(xx * w / 9))];
    bits.push(at(x, y + 0.5) > at(x + 1, y + 0.5) ? 1 : 0);
  }
  return bits;
}
/** Same photo used twice (also after re-saving): tiny grey thumbnails differ by under 3 levels on average.
    Two different photos of one person against the same wall differ far more. */
export function thumb(gray) { const { width: w, height: h, data } = gray, n = 24, out = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[y * n + x] = data[Math.floor((y + 0.5) * h / n) * w + Math.floor((x + 0.5) * w / n)]; return out; }
export function nearlySame(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length < 3; }
export function hamming(a, b) { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d; }

/**
 * Combine a front and a side view. heightMm: measured standing height. hairMm: explicit, reviewable allowance (0-60).
 * Returns chest circumference (mm) with its provenance, or the problems that stop it.
 */
export function combineViews(front, side, { heightMm, hairMm = 0, fittedClothing = true, subject = 'adult', hashes } = {}) {
  const problems = [...new Set([...(front?.problems || []).map(p => 'front:' + p), ...(side?.problems || []).map(p => 'side:' + p)])];
  if (!(heightMm >= 450 && heightMm <= 2500)) problems.push('height_missing');
  if (!(hairMm >= 0 && hairMm <= 60)) problems.push('hair_out_of_range');
  if (!fittedClothing) problems.push('loose_clothing');
  if (hashes && hashes.front && hashes.side && nearlySame(hashes.front, hashes.side)) problems.push('duplicate_photo');
  if (front && side && Math.abs(front.level - side.level) > 1e-6) problems.push('inconsistent_level');
  if (problems.length || !front?.ok || !side?.ok) return { ok: false, problems };
  const eff = heightMm + hairMm; // the outline includes hair; the measured height does not
  const sF = eff / front.spanPx, sS = eff / side.spanPx;
  const W = front.widthPx * sF, D = side.widthPx * sS;
  const C = ellipsePerimeter(W / 2, D / 2);
  const out = { ok: true, problems: [], widthMm: W, depthMm: D, chestMm: C, scaleFront: sF, scaleSide: sS, assumptions: ['ellipse_cross_section', 'fitted_clothing', 'camera_level_mid_body'], algorithm: BODY_ALGO };
  const r = D / W;
  if (r < 0.45 || r > 1.0) { out.ok = false; out.problems.push('implausible_depth_to_width'); }
  if (subject === 'child') out.exploratory = true;
  // how much the answer moves for a 1 px edge error in each view: capture sensitivity, not accuracy
  out.sensitivityMm = Math.abs(ellipsePerimeter((W + sF) / 2, (D + sS) / 2) - C);
  return out;
}
