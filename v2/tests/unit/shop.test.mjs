import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, importCSV, exportCSV, csvCell, templateCSV } from '../../src/shop/csv.js';
import { encodeChart, decodeChart, publicChart } from '../../src/shop/share.js';
import { emptyChart } from '../../src/core/contracts.js';

const CN = '\ufeffmerchant,sku,colour,cut,chart_type,unit,size_label,flat_chest,length\r\n' +
  '"小鹿童装, 吉隆坡",T-001,藏青,set_in_short,flat_garment,cm,120,"34,5",46\r\n' +
  '"小鹿童装, 吉隆坡",T-001,藏青,set_in_short,flat_garment,cm,130,36,50\r\n' +
  '"小鹿童装, 吉隆坡",T-001,藏青,set_in_short,flat_garment,cm,"均码 ""free""",38,54\r\n';

test('T08 CSV: Chinese text, quoted commas, decimal comma, BOM, doubled quotes', () => {
  const r = importCSV(CN);
  assert.deepEqual(r.errors, []);
  assert.equal(r.charts.length, 1);
  const c = r.charts[0];
  assert.equal(c.merchant, '小鹿童装, 吉隆坡'); assert.equal(c.colour, '藏青');
  assert.deepEqual(c.sizes.map(s => s.label), ['120', '130', '均码 "free"']);
  assert.equal(c.sizes[0].values.flatChest, 345); assert.equal(c.sizes[2].values.length, 540);
  // round trip through export keeps the same chart
  const back = importCSV(exportCSV(c));
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.charts[0].sizes.map(s => [s.label, s.values.flatChest, s.values.length]), c.sizes.map(s => [s.label, s.values.flatChest, s.values.length]));
  assert.ok(importCSV(templateCSV()).charts.length === 1);
});

test('T08 CSV: field-level errors for malformed charts', () => {
  const bad = 'merchant,sku,chart_type,unit,size_label,flat_chest,length,colour\nShop,,flat_garment,cm,M,abc,46,\nShop,X,flat_garment,furlong,L,50,60,\nShop,Y,body_range,cm,S,,,\n';
  const r = importCSV(bad);
  assert.ok(r.errors.some(e => e.row === 2 && e.column === 'flat_chest' && e.code === 'not_a_number'));
  assert.ok(r.errors.some(e => e.row === 3 && e.column === 'unit'));
  assert.ok(r.errors.some(e => e.code === 'missing' && /sku/.test(e.column)));
  assert.ok(importCSV('a,b\n1,2').errors.some(e => e.code === 'missing_column'));
  assert.throws(() => parseCSV('"open'), /unclosed_quote/);
  assert.throws(() => parseCSV('x'.repeat(600 * 1024)), /file_too_large/);
});

test('T08 CSV export neutralises spreadsheet formulas', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('+1'), "'+1"); assert.equal(csvCell('-5'), '-5'); assert.equal(csvCell('@a'), "'@a");
});

test('T08 link round trip: exact confirmed chart, nothing private', async () => {
  const c = importCSV(CN).charts[0];
  c.notes = 'internal note'; c.owner = 'private person';
  const { fragment, tooLarge } = await encodeChart(c);
  assert.equal(tooLarge, false);
  const d = await decodeChart('#' + fragment);
  assert.equal(d.merchant, c.merchant); assert.equal(d.sku, c.sku);
  assert.deepEqual(d.sizes.map(s => [s.label, s.values.flatChest, s.values.length]), c.sizes.map(s => [s.label, s.values.flatChest, s.values.length]));
  const text = JSON.stringify(publicChart(c));
  assert.ok(!text.includes('internal note') && !text.includes('private person'));
  assert.equal(d.source, 'link');
});

test('T08 malformed links fail with a reason', async () => {
  await assert.rejects(decodeChart('#chart=c1.j.!!!!'), /not_a_chart_link|bad_characters/);
  await assert.rejects(decodeChart('#chart=c9.j.e30'), /unsupported_link_version/);
  await assert.rejects(decodeChart('#hello'), /not_a_chart_link/);
  const evil = btoa(JSON.stringify({ v: 'c1', m: 'x', k: 'y', o: '', u: 'set_in_short', t: 'flat_garment', n: 'cm', r: 1, s: [['<img src=x onerror=alert(1)>', 500, 700, null, null, null, null, null, null, null]], extra: 1 })).replace(/=+$/, '');
  await assert.rejects(decodeChart('#chart=c1.j.' + evil.replace(/\+/g, '-').replace(/\//g, '_')), /unexpected_field:extra/);
  const noSizes = btoa(JSON.stringify({ v: 'c1', m: 'x', k: 'y', o: '', u: 'a', t: 'flat_garment', n: 'cm', r: 1, s: [] })).replace(/=+$/, '');
  await assert.rejects(decodeChart('#chart=c1.j.' + noSizes), /bad_sizes/);
  const impossible = btoa(JSON.stringify({ v: 'c1', m: 'x', k: 'y', o: '', u: 'a', t: 'flat_garment', n: 'cm', r: 1, s: [['M', 5, 700, null, null, null, null, null, null, null]] })).replace(/=+$/, '');
  await assert.rejects(decodeChart('#chart=c1.j.' + impossible), /invalid_chart/);
});

test('T08 large charts are flagged for JSON transfer instead of a link', async () => {
  let seed = 9; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rnd = n => Array.from({ length: n }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(r() * 36)]).join('');
  const c = emptyChart({ merchant: 'M'.repeat(70), sku: 'S'.repeat(50), sizes: Array.from({ length: 40 }, (_, i) => ({ id: 'a' + i, label: rnd(20), values: { flatChest: 400 + r() * 300, length: 600 + r() * 300, shoulder: 400 + r() * 100, sleeve: 180 + r() * 50, hem: 410 + r() * 200, neck: 150 + r() * 50, armhole: 200 + r() * 50 } })) });
  const res = await encodeChart(c);
  assert.equal(res.tooLarge, true);
});
