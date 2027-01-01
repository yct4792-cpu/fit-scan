// Section 02 regression tests: each V1 finding is reproduced on a port of the V1 code, then checked against V2.
import test from 'node:test'; import assert from 'node:assert/strict';
import { v1Median, v1PhotoPm, v1ShopSource, v1SizeFor } from '../legacy/v1-logic.mjs';
import { robustMedian } from '../../src/geometry/stats.js';
import { analyzeView, combineViews } from '../../src/body/measure.js';
import { bodyView } from '../fixtures/body-synth.mjs';
import { rank } from '../../src/fit/rank.js';
import { emptyChart } from '../../src/core/contracts.js';
import * as S from '../../src/core/session.js';

test('V1 finding: two-photo median takes the lower value; V2 takes the middle', () => {
  assert.equal(v1Median([84, 80]), 80);          // V1 bug
  assert.equal(robustMedian([84, 80]).value, 82); // V2
});

test('V1 finding: fixed plus or minus 3 cm; V2 sensitivity follows the photos', () => {
  assert.deepEqual(v1PhotoPm(), { C: 3, W: 3, Hp: 3 });
  const view = (v, span) => analyzeView({ ...bodyView({ view: v, span, chestW: span / 5, chestD: span * 0.15 }), view: v });
  const near = combineViews(view('front', 1000), view('side', 1000), { heightMm: 1600 });
  const far = combineViews(view('front', 650), view('side', 650), { heightMm: 1600 });
  assert.ok(near.ok && far.ok, JSON.stringify([near.problems, far.problems]));
  assert.ok(far.sensitivityMm > near.sensitivityMm * 1.3, near.sensitivityMm + ' vs ' + far.sensitivityMm); // smaller person in frame, larger uncertainty
});

test('V1 finding: a typed shirt chest silently overrides the body session; V2 ranks only the target the person chose', () => {
  assert.equal(v1ShopSource(54, { C: 88 }), 'shirt'); // V1 ignores the body result without saying so
  const chart = emptyChart({ merchant: 'x', sku: 'y', sizes: [{ id: 'm', label: 'M', values: { flatChest: 500 } }, { id: 'l', label: 'L', values: { flatChest: 540 } }] });
  const body = rank({ mode: 'body', target: { chest: { valueMm: 880 }, ease: { minMm: 120, maxMm: 120, source: 'user' } }, chart, profile: 'demo' });
  const tee = rank({ mode: 'favourite', target: { flatChest: { valueMm: 540, definitionId: 'flat_chest.below_underarm_10mm' } }, chart, profile: 'demo' });
  assert.equal(body.best.label, 'M'); assert.equal(tee.best.label, 'L'); // each answer comes from its own named target
  // a body session has no chest until its own photos or tape value are accepted, so no earlier number can flow in (switching cases are in session.test.mjs T07)
  const st = S.createState(); S.newBody(st); S.bodySetHeight(st, 1280);
  assert.equal(S.bodyChest(st).value ?? null, null);
});

test('V1 finding: size and "Asian height label" inferred without any product chart; V2 refuses to invent a size', () => {
  assert.deepEqual(v1SizeFor(128, 67), { pick: 5, asia: 130 }); // V1 names a size from a generic boys' chart
  const d = rank({ mode: 'favourite', target: { flatChest: { valueMm: 340, definitionId: 'flat_chest.below_underarm_10mm' } }, chart: null, profile: 'demo' });
  assert.notEqual(d.status, 'closest'); assert.equal(d.best ?? null, null);
  assert.ok(d.reasons.some(r => /chart/.test(r)), JSON.stringify(d.reasons));
});
