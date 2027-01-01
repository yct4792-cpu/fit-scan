import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { renderFlatLay } from '../../src/garment/synthetic.js';
import { MATS, markerCorners, calibrateFromMarkers, checkLineMm } from '../../src/garment/mat.js';
import { metricDistance, apply } from '../../src/geometry/homography.js';
const require = createRequire(import.meta.url);
const AR = require('../../vendor/js-aruco2/aruco.js').AR;
const { bits } = JSON.parse(fs.readFileSync(new URL('../../mat/marker-bits.json', import.meta.url)));

function matScene(mat, o = {}) {
  const markers = [0, 1, 2, 3].map(id => { const [tl] = markerCorners(mat, id); return { x: tl[0], y: tl[1], u: mat.marker / 8, bits: bits[id] }; });
  const at = [-mat.size[0] / 2, 150 - mat.size[1] / 2];
  const hide = o.hide ?? [];
  return renderFlatLay({ width: 1000, height: 1300, scale: 2.0, paper: false, tee: { flatChest: 200, length: 280, shoulder: 190, sleeve: 80, opening: 80, neck: 90, underarmY: 120, shoulderDrop: 20, neckDip: 10 }, teeAt: [0, 20],
    mat: { at, size: mat.size, markers: markers.filter((_, i) => !hide.includes(i)) }, camAt: [0, 150], tilt: o.tilt ?? 8, rot: o.rot ?? 0.1, print: false, noise: 4 });
}

test('Mat: four markers detected in a rendered photo, hold-out error small, tape check applied', () => {
  const mat = MATS.A3, r = matScene(mat);
  const det = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12', maxHammingDistance: 3 }).detect(r.img);
  assert.deepEqual(det.map(m => m.id).sort(), [0, 1, 2, 3]);
  const cal = calibrateFromMarkers(det.map(m => ({ id: m.id, corners: m.corners.map(c => [c.x, c.y]) })), mat, 1);
  assert.ok(cal.H, JSON.stringify(cal.problems));
  assert.ok(cal.rmsMm < 1.5, 'rms ' + cal.rmsMm); assert.ok(cal.holdoutMm < 3, 'holdout ' + cal.holdoutMm);
  assert.equal(cal.source, 'mat_tape_checked');
  // an independent known distance: the check line endpoints on the mat, measured through the fitted plane
  const Gi = r.G; const at = [-mat.size[0] / 2, 150 - mat.size[1] / 2];
  const p0 = apply(Gi, [at[0] + mat.margin, at[1] + 100]), p1 = apply(Gi, [at[0] + mat.size[0] - mat.margin, at[1] + 100]);
  assert.ok(Math.abs(metricDistance(cal.H, p0, p1) - checkLineMm(mat)) < 2, String(metricDistance(cal.H, p0, p1)));
  console.log('MAT_EVIDENCE ' + JSON.stringify({ rmsMm: cal.rmsMm, holdoutMm: cal.holdoutMm, checkLine: metricDistance(cal.H, p0, p1) }));
});

test('Mat: a missing or covered marker is reported; two markers are refused', () => {
  const mat = MATS.A3;
  let r = matScene(mat, { hide: [2] });
  let det = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12', maxHammingDistance: 3 }).detect(r.img).map(m => ({ id: m.id, corners: m.corners.map(c => [c.x, c.y]) }));
  let cal = calibrateFromMarkers(det, mat, 1);
  assert.ok(cal.problems.includes('only_three_markers'));
  cal = calibrateFromMarkers(det.slice(0, 2), mat, 1);
  assert.equal(cal.H, null); assert.ok(cal.problems.includes('markers_missing'));
  cal = calibrateFromMarkers([...det, det[0]], mat, 1);
  assert.ok(cal.problems.includes('marker_misidentified'));
  // unchecked print scale is flagged
  assert.ok(calibrateFromMarkers(det, mat).problems.includes('print_scale_not_checked'));
});

test('Mat: tee on the mat is measured automatically through the marker calibration', async () => {
  const { detectGarment } = await import('../../src/garment/detect.js');
  const { measureAll, axisFrom } = await import('../../src/garment/measure.js');
  const mat = MATS.A3, r = matScene(mat, { tilt: 5, rot: 0.05 });
  const det = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12', maxHammingDistance: 3 }).detect(r.img).map(m => ({ id: m.id, corners: m.corners.map(c => [c.x, c.y]) }));
  const cal = calibrateFromMarkers(det, mat, 1);
  const g = detectGarment(r.img, cal);
  assert.ok(g.ok, JSON.stringify(g.problems));
  const m = measureAll(g.points, cal.H, axisFrom(cal.H, ...g.axisImg));
  console.log('MAT_GARMENT ' + JSON.stringify({ flatChest: m.flatChest.valueMm, length: m.length.valueMm, truth: r.truth }));
  assert.ok(Math.abs(m.flatChest.valueMm - r.truth.flatChest) < 5); assert.ok(Math.abs(m.length.valueMm - r.truth.length) < 5);
});
