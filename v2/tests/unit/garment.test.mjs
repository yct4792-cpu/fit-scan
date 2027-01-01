// Rendered synthetic flat-lay photos: automatic detection, and cases that must be refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderFlatLay } from '../../src/garment/synthetic.js';
import { detectPaper, paperProblems } from '../../src/garment/paper.js';
import { calibrateFromPaper } from '../../src/geometry/homography.js';
import { detectGarment } from '../../src/garment/detect.js';
import { measureAll, axisFrom } from '../../src/garment/measure.js';

const base = { width: 900, height: 1200, scale: 0.72, paperAt: [-560, 160], teeAt: [90, 0], print: true };
function run(o) {
  const r = renderFlatLay({ ...base, ...o });
  const cands = detectPaper(r.img);
  const c = cands[0];
  const pp = paperProblems(c, o.declared || 'A4');
  if (!c) return { r, pp };
  const cal = calibrateFromPaper(c.quad, { imgW: r.img.width, imgH: r.img.height, orientation: c.orientation, minSidePx: 80 });
  if (!cal.H) return { r, pp: [...pp, ...cal.problems], c };
  const g = detectGarment(r.img, cal);
  const m = g.ok ? measureAll(g.points, cal.H, axisFrom(cal.H, ...g.axisImg)) : null;
  return { r, c, pp, cal, g, m };
}
const EVIDENCE = [];
test.after(() => { console.log('GARMENT_EVIDENCE ' + JSON.stringify(EVIDENCE)); });

test('T05 rendered photo: sheet and tee found automatically; main dimensions within 6 mm', () => {
  const { r, c, pp, g, m } = run({});
  assert.deepEqual(pp, []);
  r.truthQuad.forEach((p, i) => assert.ok(Math.hypot(p[0] - c.quad[i][0], p[1] - c.quad[i][1]) < 1.5, 'corner ' + i));
  assert.ok(g.ok, JSON.stringify(g.problems)); assert.deepEqual(g.problems, []);
  const row = {};
  for (const k of ['flatChest', 'length', 'hem']) { row[k] = [m[k].valueMm, r.truth[k]]; assert.ok(Math.abs(m[k].valueMm - r.truth[k]) <= 6, k + ' ' + m[k].valueMm); assert.equal(m[k].method, 'automatic'); }
  for (const k of ['sleeve', 'sleeveOpening']) { row[k] = [m[k].valueMm, r.truth[k]]; assert.ok(Math.abs(m[k].valueMm - r.truth[k]) <= 15, k + ' ' + m[k].valueMm); }
  for (const k of ['shoulder', 'neck', 'armhole']) { row[k] = [m[k].valueMm, r.truth[k]]; assert.equal(g.points[k].status, 'suggested'); }
  EVIDENCE.push({ case: 'default', measured_vs_truth_mm: row });
});

test('T05 rotated camera and stronger tilt still recover chest and length', () => {
  const { r, m, g } = run({ rot: 0.45, tilt: 14, seed: 3 });
  assert.ok(g && g.ok, g && JSON.stringify(g.problems));
  for (const k of ['flatChest', 'length']) assert.ok(Math.abs(m[k].valueMm - r.truth[k]) <= 8, k + ' ' + m[k].valueMm);
  EVIDENCE.push({ case: 'rotated', flatChest: [m.flatChest.valueMm, r.truth.flatChest], length: [m.length.valueMm, r.truth.length] });
});

test('T05 refused: no sheet in the photo', () => {
  const { pp } = run({ paper: false });
  assert.ok(pp.includes('no_reference') || pp.length > 0);
});
test('T05 refused: tee cut off by the photo edge (hem not visible)', () => {
  const { g } = run({ teeAt: [90, 600] });
  assert.ok(g && !g.ok || (g && g.problems.includes('garment_cropped')), JSON.stringify(g && g.problems));
  assert.ok(g.problems.includes('garment_cropped'));
});
test('T05 refused: curled sheet edges', () => {
  const { pp } = run({ curl: 9 });
  assert.ok(['paper_edges_not_straight', 'paper_not_flat', 'paper_shape_mismatch'].some(c => pp.includes(c)), JSON.stringify(pp));
});
test('T05 refused: low contrast between tee and surface', () => {
  const { g } = run({ teeColour: [146, 118, 94], print: false });
  assert.ok(!g || !g.ok || g.problems.includes('low_contrast'), JSON.stringify(g && g.problems));
});
test('T05 refused: folded sleeve is not passed off as automatic', () => {
  const { g } = run({ tee: { foldLeftSleeve: true } });
  assert.ok(!g.ok || g.problems.length > 0 || g.flags.length > 0, JSON.stringify(g.problems));
});
test('T05 refused: Letter paper declared as A4', () => {
  const { pp } = run({ paperSize: [215.9, 279.4], rot: 0, tilt: 0 });
  assert.ok(pp.includes('looks_like_letter_not_a4'), JSON.stringify(pp));
});
