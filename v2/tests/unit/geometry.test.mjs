import test from 'node:test';
import assert from 'node:assert/strict';
import { calibrateFromPaper, checkQuad, apply, fitHomography, cornerSensitivity, extrapolation, metricDistance } from '../../src/geometry/homography.js';
import { measureAll, axisFrom } from '../../src/garment/measure.js';
import { ellipsePerimeter, robustMedian } from '../../src/geometry/stats.js';

const Q = [[30, 100], [240, 100], [240, 397], [30, 397]];
const chest = [[400, 500], [740, 500]], len = [[500, 250], [500, 710]];

test('T05 fixture: A4 corners give 340 mm chest and 460 mm length', () => {
  const c = calibrateFromPaper(Q, { imgW: 1000, imgH: 1200 });
  assert.deepEqual(c.problems, []);
  assert.ok(Math.abs(metricDistance(c.H, ...chest) - 340) < 1e-6);
  assert.ok(Math.abs(metricDistance(c.H, ...len) - 460) < 1e-6);
  const m = measureAll({ flatChest: { a: chest[0], b: chest[1], status: 'manual' }, length: { a: len[0], b: len[1], status: 'manual' } }, c.H, axisFrom(c.H, len[0], len[1]));
  assert.ok(Math.abs(m.flatChest.valueMm - 340) < 1e-6); assert.ok(Math.abs(m.length.valueMm - 460) < 1e-6);
  assert.equal(m.flatChest.method, 'manual_points'); assert.equal(m.shoulder.valueMm, null);
});

test('T05 the same lengths are recovered after perspective, rotation and rescaling of every point', () => {
  const G0 = [[0.9, 0.25, 40], [-0.2, 1.1, 60], [0.00012, -0.00008, 1]];
  const rot = a => [[Math.cos(a) * 1.7, -Math.sin(a) * 1.7, 300], [Math.sin(a) * 1.7, Math.cos(a) * 1.7, 20], [0, 0, 1]];
  for (const G of [G0, rot(0.6), rot(-1.2), [[0.5, 0, 0], [0, 0.5, 0], [0, 0, 1]]]) {
    const q = Q.map(p => apply(G, p));
    const c = calibrateFromPaper(q, { minSidePx: 50 });
    assert.deepEqual(c.problems, [], JSON.stringify(G));
    assert.ok(Math.abs(metricDistance(c.H, apply(G, chest[0]), apply(G, chest[1])) - 340) < 1e-6);
    assert.ok(Math.abs(metricDistance(c.H, apply(G, len[0]), apply(G, len[1])) - 460) < 1e-6);
  }
});

test('T05 bad references are refused', () => {
  assert.ok(checkQuad([Q[1], Q[0], Q[3], Q[2]], 1000, 1200).includes('wrong_corner_order'));
  assert.ok(checkQuad([Q[0], Q[2], Q[1], Q[3]], 1000, 1200).some(p => p === 'not_convex'));
  assert.ok(checkQuad([[0, 0], [100, 0], [200, 0], [50, 300]], 1000, 1200).includes('collinear_points'));
  assert.ok(checkQuad([[0, 100], [240, 100], [240, 397], [0, 397]], 1000, 1200).includes('reference_cropped'));
  assert.ok(checkQuad([Q[0], Q[0], Q[2], Q[3]], 1000, 1200).includes('duplicate_points'));
  assert.ok(checkQuad([[30, 100], [60, 100], [60, 140], [30, 140]], 1000, 1200).includes('reference_too_small'));
  assert.ok(checkQuad([[30, 100], [240, 100], [400, 397], [-100, 397]], 2000, 2000).length > 0);
  assert.deepEqual(checkQuad(null), ['need_four_points']);
  assert.equal(calibrateFromPaper([[30, 100], [240, 100]], {}).H, null);
  // landscape chosen for a portrait sheet is flagged
  assert.ok(calibrateFromPaper(Q, { orientation: 'landscape' }).warnings.includes('orientation_looks_swapped'));
});

test('T05 noisy taps: 2 px corner nudges move the chest by a few mm and far points more', () => {
  const s = cornerSensitivity(Q, [chest, len], {}, 2);
  assert.ok(s[0] > 0.5 && s[0] < 20, String(s[0]));
  const c = calibrateFromPaper(Q, {});
  assert.ok(extrapolation(c.H, [740, 500]) > extrapolation(c.H, [135, 250]));
});

test('T06 arithmetic: 160 cm over 1000 px, 200 px by 150 px gives 32 x 24 cm and about 88.4 cm', () => {
  const scale = 1600 / 1000; const W = 200 * scale, D = 150 * scale;
  assert.equal(W, 320); assert.equal(D, 240);
  const p = ellipsePerimeter(W / 2, D / 2);
  assert.ok(Math.abs(p - 884) < 1, String(p));
  assert.ok(Math.abs(ellipsePerimeter(100, 100) - Math.PI * 200) < 1e-9);
});

test('T07 repeats: [80,84] -> 82; [80,81,120] -> 81 with a warning', () => {
  assert.equal(robustMedian([800, 840], 30).value, 820);
  const r = robustMedian([800, 810, 1200], 30);
  assert.equal(r.value, 810); assert.equal(r.warning, 'readings_disagree');
});

test('Homography with more than four points is a least-squares fit', () => {
  const H0 = [[1.2, 0.1, 5], [0.05, 0.9, -3], [0.0001, 0.0002, 1]];
  const src = [[0, 0], [100, 0], [100, 100], [0, 100], [50, 50], [20, 80]];
  const f = fitHomography(src, src.map(p => apply(H0, p)));
  src.forEach(p => { const a = apply(f.H, p), b = apply(H0, p); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6); });
});
