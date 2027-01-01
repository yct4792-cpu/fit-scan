import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeView, combineViews } from '../../src/body/measure.js';
import { bodyView } from '../fixtures/body-synth.mjs';

const ok = (v, o) => analyzeView({ ...bodyView({ view: v, ...o }), view: v });

test('T06 synthetic masks: 160 cm, 1000 px span, 200 x 150 px -> 32 x 24 cm, about 88.4 cm', () => {
  const f = ok('front'), s = ok('side');
  assert.ok(f.ok, JSON.stringify(f.problems)); assert.ok(s.ok, JSON.stringify(s.problems));
  assert.equal(f.spanPx, 1000); assert.ok(Math.abs(f.widthPx - 201) <= 1.5, String(f.widthPx)); // run of 201 px (inclusive edges)
  const c = combineViews(f, s, { heightMm: 1600 });
  assert.ok(c.ok, JSON.stringify(c.problems));
  assert.ok(Math.abs(c.widthMm - 320) < 3 && Math.abs(c.depthMm - 240) < 3, c.widthMm + ' ' + c.depthMm);
  assert.ok(Math.abs(c.chestMm - 884) < 6, String(c.chestMm));
});

test('T06 problems route to correction or refusal', () => {
  assert.ok(ok('front', { top: 0 }).problems.includes('head_cropped'));
  assert.ok(ok('front', { span: 1060 }).problems.includes('feet_missing'));
  assert.ok(ok('front', { second: true }).problems.includes('extra_person'));
  assert.ok(ok('front', { armsOnChest: true }).problems.includes('arm_on_chest'));
  assert.ok(ok('front', { armsDown: true }).problems.includes('arms_touching_torso'));
  assert.ok(ok('side', { offAngle: true }).problems.includes('not_side_view'));
  assert.ok(ok('side', { armsDown: true }).problems.includes('arm_covers_side'));
  // a front photo used as the side photo
  const f = ok('front');
  assert.ok(analyzeView({ ...bodyView({ view: 'front' }), view: 'side' }).problems.includes('not_side_view'));
  const hash = Array(64).fill(0).map((_, i) => i % 2);
  assert.ok(combineViews(f, ok('side'), { heightMm: 1600, hashes: { front: hash, side: hash } }).problems.includes('duplicate_photo'));
  assert.ok(combineViews(f, ok('side'), { heightMm: 1600, fittedClothing: false }).problems.includes('loose_clothing'));
  const s2 = analyzeView({ ...bodyView({ view: 'side' }), view: 'side', level: 0.4 });
  assert.ok(combineViews(f, s2, { heightMm: 1600 }).problems.includes('inconsistent_level'));
  assert.ok(combineViews(f, ok('side'), { heightMm: NaN }).problems.includes('height_missing'));
  assert.ok(combineViews(f, ok('side'), { heightMm: 1600, hairMm: 90 }).problems.includes('hair_out_of_range'));
});

test('T06 hair allowance is explicit and changes the scale by (H + hair) / H', () => {
  const f = ok('front'), s = ok('side');
  const a = combineViews(f, s, { heightMm: 1600 }), b = combineViews(f, s, { heightMm: 1600, hairMm: 20 });
  assert.ok(Math.abs(b.chestMm / a.chestMm - 1620 / 1600) < 1e-9);
});

test('Child results are marked exploratory', () => {
  assert.equal(combineViews(ok('front'), ok('side'), { heightMm: 1300, subject: 'child' }).exploratory, true);
});

test('T06 duplicate check: the same photo twice is caught, two different photos of one scene are not', async () => {
  const { thumb, nearlySame } = await import('../../src/body/measure.js');
  const img = (shift) => { const w = 64, h = 64, d = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = 200 - (Math.abs(x - 32 - shift) < 8 && y > 10 ? 150 : 0); return { width: w, height: h, data: d }; };
  assert.equal(nearlySame(thumb(img(0)), thumb(img(0))), true);
  const noisy = img(0); noisy.data = noisy.data.map(v => v + (Math.random() - 0.5) * 4);
  assert.equal(nearlySame(thumb(img(0)), thumb(noisy)), true);
  assert.equal(nearlySame(thumb(img(0)), thumb(img(5))), false);
});
