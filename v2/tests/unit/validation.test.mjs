import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const script = new URL('../../validation/analyze.mjs', import.meta.url).pathname;
test('validation: empty template prints "No validation data"', () => {
  assert.equal(execFileSync('node', [script]).toString().trim(), 'No validation data');
});
test('validation: statistics come only from the rows given', () => {
  const f = '/tmp/fs2-val-test.csv';
  fs.writeFileSync(f, fs.readFileSync(new URL('../../validation/measurements-template.csv', import.meta.url)) + 'a,p,g,d,o,1,garment.length,auto,705,700,ruler,detected,no,\na,p,g,d,o,2,garment.length,auto,,700,ruler,refused,no,\n');
  const r = JSON.parse(execFileSync('node', [script, f]).toString()).report['garment.length / auto'];
  assert.equal(r.n, 1); assert.equal(r.refused, 1); assert.equal(r.bias_mm, 5); assert.equal(r.coverage, 0.5);
});
