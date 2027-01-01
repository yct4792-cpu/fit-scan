import test from 'node:test';
import assert from 'node:assert/strict';
import { ImageView, toAnalysis, fromAnalysis, rotatePoint90 } from '../../src/capture/coords.js';

const close = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;

test('T09 canvas-to-image registration at corners, with letterboxing, zoom, pan and DPR', () => {
  for (const [iw, ih, bw, bh, dpr] of [[4032, 3024, 390, 520, 3], [3024, 4032, 390, 520, 3], [1000, 1200, 768, 700, 2], [800, 600, 320, 480, 1]]) {
    const v = new ImageView(iw, ih, bw, bh, dpr);
    for (const p of [[0, 0], [iw, 0], [iw, ih], [0, ih], [iw / 3, ih / 7]]) assert.ok(close(v.toImage(v.toScreen(p)), p));
    // letterbox: the image is centred, one axis touches the box
    const tl = v.toScreen([0, 0]), br = v.toScreen([iw, ih]);
    assert.ok(Math.abs((tl[0] + br[0]) / 2 - bw / 2) < 1e-9 && Math.abs((tl[1] + br[1]) / 2 - bh / 2) < 1e-9);
    assert.ok(Math.abs(br[0] - tl[0] - bw) < 1e-9 || Math.abs(br[1] - tl[1] - bh) < 1e-9);
    v.setZoom(4, [bw * 0.8, bh * 0.2]); v.pan(30, -12);
    for (const p of [[iw * 0.9, ih * 0.1], [iw / 2, ih / 2]]) assert.ok(close(v.toImage(v.toScreen(p)), p));
    const anchor = v.toImage([100, 100]); v.setZoom(6, [100, 100]); assert.ok(close(v.toImage([100, 100]), anchor));
    assert.deepEqual(v.toBacking([iw / 2, ih / 2]).map(x => +x.toFixed(6)), v.toScreen([iw / 2, ih / 2]).map(x => +(x * dpr).toFixed(6)));
  }
});

test('T09 analysis downsample and rotation are reversible', () => {
  const p = [1234.5, 987.25]; assert.ok(close(fromAnalysis(toAnalysis(p, 0.37), 0.37), p));
  let q = p, w = 4032, h = 3024; for (let i = 0; i < 4; i++) { q = rotatePoint90(q, w, h); [w, h] = [h, w]; }
  assert.ok(close(q, p));
});
