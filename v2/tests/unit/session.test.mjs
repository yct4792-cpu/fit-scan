import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../../src/core/session.js';
import { calibrateFromPaper } from '../../src/geometry/homography.js';
import { measureAll } from '../../src/garment/measure.js';

const Q = [[30, 100], [240, 100], [240, 397], [30, 397]];
const recal = (q, paper, o) => calibrateFromPaper(q, { paper, orientation: o });

test('T07 delayed results from an older photo, person or revision are dropped', () => {
  const st = S.createState();
  S.teeSetPhoto(st, { w: 1000, h: 1200 });
  const tok = S.beginJob(st, 'tee');
  S.teeSetPhoto(st, { w: 1000, h: 1200 }); // new photo while detection was running
  assert.equal(S.teeSetDetection(st, tok, { points: { flatChest: { a: [0, 0], b: [1, 1], status: 'detected' } } }), false);
  assert.deepEqual(st.tee.points, {});
  const b = S.beginJob(st, 'body');
  S.bodySwitchSubject(st);
  assert.equal(S.bodyAcceptAnalysis(st, b, 'front', { ok: true }), false);
  assert.equal(st.body.views.front, null);
  // cancel: a job whose session was reset is ignored
  const c = S.beginJob(st, 'body'); S.bodySetHeight(st, 1700);
  assert.equal(S.isCurrent(st, c), false);
});

test('T07 replacing the side photo, changing height or switching person clears what depends on it', () => {
  const st = S.createState();
  S.bodySetHeight(st, 1600);
  S.bodySetView(st, 'front', { ok: true, widthPx: 200 }); S.bodySetView(st, 'side', { ok: true, widthPx: 150 });
  const rev = st.body.revision;
  S.bodySetView(st, 'side', null);
  assert.equal(st.body.views.side, null); assert.ok(st.body.revision > rev);
  S.bodyAddRepeat(st, 800); S.bodyAddRepeat(st, 840);
  assert.equal(S.bodyChest(st).value, 820);
  S.bodySwitchSubject(st, 'child');
  assert.equal(st.body.repeats.length, 0); assert.equal(st.body.heightMm, null); assert.equal(st.body.subject, 'child');
  S.bodyAddRepeat(st, 800); S.bodyAddRepeat(st, 810); S.bodyAddRepeat(st, 1200);
  const m = S.bodyChest(st); assert.equal(m.value, 810); assert.equal(m.warning, 'readings_disagree');
});

test('T07 switching from shirt to body target, language and units keep valid work', () => {
  const st = S.createState();
  S.teeSetPhoto(st, { w: 1, h: 1 }); S.setTarget(st, 'favourite');
  S.teeSetPhoto(st, { w: 1, h: 1 });
  assert.equal(st.target, null, 'a new photo drops the old favourite as the comparison target');
  S.bodySetHeight(st, 1600); S.setTarget(st, 'body');
  S.setLanguage(st, 'zh'); S.setUnit(st, 'in');
  assert.equal(st.body.heightMm, 1600); assert.equal(st.target, 'body');
});

test('T07 undo calibration and adjusting a landmark recompute the measurement', () => {
  const st = S.createState();
  S.teeSetPhoto(st, { w: 1000, h: 1200 });
  S.teeSetReference(st, Q, 'A4', 'portrait', recal(Q, 'A4', 'portrait'));
  S.teeSetPair(st, 'flatChest', [400, 500], [740, 500], 'detected');
  let m = measureAll(st.tee.points, st.tee.calibration.H);
  assert.ok(Math.abs(m.flatChest.valueMm - 340) < 1e-6);
  S.teeMovePoint(st, 'flatChest', 'b', [750, 500]);
  assert.equal(st.tee.points.flatChest.status, 'corrected');
  m = measureAll(st.tee.points, st.tee.calibration.H); assert.ok(Math.abs(m.flatChest.valueMm - 350) < 1e-6);
  const Q2 = Q.map(p => [p[0], p[1] * 1.1]);
  S.teeSetReference(st, Q2, 'A4', 'portrait', recal(Q2, 'A4', 'portrait'));
  S.teeUndo(st, recal);
  assert.deepEqual(st.tee.quad, Q);
  m = measureAll(st.tee.points, st.tee.calibration.H); assert.ok(Math.abs(m.flatChest.valueMm - 350) < 1e-6);
  // a detected point that is moved is counted as corrected, not automatic
  S.teeSetPair(st, 'length', [500, 250], [500, 710], 'detected'); S.teeMovePoint(st, 'length', 'a', [500, 251]);
  assert.equal(st.tee.points.length.status, 'corrected');
  assert.equal(measureAll(st.tee.points, st.tee.calibration.H).length.method, 'corrected');
});
