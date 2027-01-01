import test from 'node:test';
import assert from 'node:assert/strict';
import { rank } from '../../src/fit/rank.js';
import { emptyChart, validateChart, makeMeasurement } from '../../src/core/contracts.js';
import { toMm, validateInput, formatMm, fromMm } from '../../src/core/units.js';
import { v1ShopByShirt } from '../legacy/v1-shop.mjs';

const DEF_C = 'flat_chest.below_underarm_10mm', DEF_L = 'body_length.hsp_to_hem';
const cm = v => v * 10;
function chart(rows, over = {}) {
  return emptyChart({ merchant: 'Demo shop', sku: 'TEE-1', source: 'demo', demo: true,
    sizes: rows.map(([label, c, l]) => ({ id: 'id-' + label, label, values: { flatChest: c === null ? null : cm(c), ...(l === undefined ? {} : { length: l === null ? null : cm(l) }) } })), ...over });
}
const fav = (c, l) => ({ flatChest: { valueMm: cm(c), definitionId: DEF_C }, ...(l ? { length: { valueMm: cm(l), definitionId: DEF_L } } : {}) });
function perms(a) { if (a.length < 2) return [a]; return a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p])); }

test('T01 favourite 34x46: M wins in all six row orders, L rejected for length', () => {
  const rows = [['L', 36, 60], ['M', 34, 46], ['S', 32, 44]];
  const all = perms(rows);
  assert.equal(all.length, 6);
  for (const p of all) {
    const d = rank({ mode: 'favourite', target: fav(34, 46), chart: chart(p), profile: 'demo' });
    assert.equal(d.status, 'closest', JSON.stringify(p));
    assert.equal(d.best.label, 'M');
    const L = d.rejected.find(r => r.label === 'L');
    assert.ok(L && L.reasons.includes('too_big_length'));
  }
});

test('T01 original V1 first-acceptable behaviour fails (picks L when L is listed first)', () => {
  const rows = [['L', 36, 60], ['M', 34, 46], ['S', 32, 44]];
  assert.equal(rows[v1ShopByShirt(34, 46, rows)][0], 'L'); // the bug being fixed
  const d = rank({ mode: 'favourite', target: fav(34, 46), chart: chart(rows), profile: 'demo' });
  assert.notEqual(d.best.label, rows[v1ShopByShirt(34, 46, rows)][0]);
});

test('T02 only L available gives no_match; M and N compared; ties; missing length cannot win', () => {
  let d = rank({ mode: 'favourite', target: fav(34, 46), chart: chart([['L', 36, 60]]), profile: 'demo' });
  assert.equal(d.status, 'no_match'); assert.equal(d.best, null);
  d = rank({ mode: 'favourite', target: fav(34, 46), chart: chart([['M', 34, 46], ['N', 34.5, 46]]), profile: 'demo' });
  assert.equal(d.status, 'compare'); assert.deepEqual(d.compare.map(e => e.label).sort(), ['M', 'N']);
  assert.equal(d.compare.find(e => e.label === 'N').score, 10);
  d = rank({ mode: 'favourite', target: fav(34, 46), chart: chart([['A', 35, 46], ['B', 33, 46]]), profile: 'demo' });
  assert.equal(d.status, 'compare'); assert.ok(d.reasons.includes('tie')); assert.ok(d.compare.every(e => e.tie));
  d = rank({ mode: 'favourite', target: fav(34, 46), chart: chart([['X', 34, null], ['S', 32, 44]]), profile: 'demo' });
  assert.equal(d.best.label, 'S');
  assert.ok(d.rejected.find(r => r.label === 'X').reasons.includes('missing_length'));
});

test('T03 body 88 cm + 12 cm ease -> flat 50; circumference 100 agrees; body range 86-90 accepts 88 directly', () => {
  const target = { chest: { valueMm: 880 }, ease: { minMm: 120, maxMm: 120, source: 'user' } };
  const flat = rank({ mode: 'body', target, chart: chart([['M', 50]]), profile: 'demo' });
  assert.equal(flat.status, 'closest'); assert.equal(flat.best.deltas.flatChest, 0); assert.equal(flat.best.totalEaseMm, 120);
  const circ = rank({ mode: 'body', target, chart: chart([['M', 100]], { chartType: 'garment_circumference' }), profile: 'demo' });
  assert.equal(circ.best.deltas.flatChest, 0); assert.ok(circ.reasons.includes('converted_garment_circumference_to_flat'));
  const body = emptyChart({ merchant: 'Shop', sku: 'B', chartType: 'body_range', conventions: {}, sizes: [
    { id: 'm', label: 'M', ranges: { chest: [860, 900] } }, { id: 'l', label: 'L', ranges: { chest: [900.5, 960] } }] });
  const br = rank({ mode: 'body', target: { chest: { valueMm: 880 } }, chart: body });
  assert.equal(br.status, 'closest'); assert.equal(br.best.label, 'M'); assert.equal(br.best.deltas.chest, 0);
  const edge = rank({ mode: 'body', target: { chest: { valueMm: 860 } }, chart: body });
  assert.equal(edge.best.label, 'M', 'endpoint inclusive');
});

test('T03 units and invalid input', () => {
  assert.equal(toMm(20, 'in'), 508); assert.equal(fromMm(508, 'cm'), 50.8);
  let mm = 508; for (let i = 0; i < 50; i++) { const shown = formatMm(mm, i % 2 ? 'in' : 'cm'); assert.ok(shown); } assert.equal(mm, 508);
  for (const bad of ['0', 'NaN', '-5', '1e9', '', 'abc', 'Infinity']) assert.equal(validateInput(bad, 'cm', 'flatWidth').ok, false, bad);
  assert.equal(validateInput('50.5', 'cm', 'flatWidth').mm, 505);
  assert.equal(validateInput('50,5', 'cm', 'flatWidth').mm, 505);
  assert.equal(validateInput('19.75', 'in', 'flatWidth').mm, 501.65);
  const v = validateChart(emptyChart({ merchant: 'x', sku: 'y', chartType: 'body_range', sizes: [{ id: 'a', label: 'A', ranges: { chest: [900, 860] } }] }));
  assert.ok(v.errors.some(e => e.code === 'reversed_range'));
  assert.throws(() => makeMeasurement({ field: 'flatChest', valueMm: 0, definitionId: DEF_C, method: 'tape' }));
  assert.throws(() => makeMeasurement({ field: 'flatChest', valueMm: NaN, definitionId: DEF_C, method: 'tape' }));
  assert.equal(makeMeasurement({ field: 'flatChest', valueMm: null, definitionId: DEF_C, method: 'tape' }).valueMm, null);
});

test('T04 favourite 34 vs shop 35: +1 cm flat, +2 cm around; missing SKU; conventions; chest-only; merchant tolerance', () => {
  let d = rank({ mode: 'favourite', target: fav(34), chart: chart([['M', 35]]), profile: 'demo' });
  assert.equal(d.best.deltas.flatChest, 10); assert.equal(d.best.around, 20);
  assert.ok(d.reasons.includes('chest_only')); assert.ok(d.missing.includes('length'));
  d = rank({ mode: 'favourite', target: fav(34), chart: chart([['M', 35]], { sku: '' }), profile: 'demo' });
  assert.equal(d.status, 'more_info'); assert.ok(d.reasons.includes('missing_sku'));
  d = rank({ mode: 'favourite', target: fav(34), chart: chart([['M', 35]], { conventions: { flatChest: 'flat_chest.pit_to_pit', length: DEF_L } }), profile: 'demo' });
  assert.equal(d.status, 'unsupported'); assert.ok(d.reasons.includes('incompatible_convention:flatChest'));
  const tight = chart([['M', 35, 46]], { tolerance: { flatChest: 5, length: 40 } });
  d = rank({ mode: 'favourite', target: fav(34, 46), chart: tight, profile: 'standard' });
  assert.equal(d.status, 'no_match'); assert.ok(d.reasons.some(r => r.startsWith('merchant_tolerance')));
});

test('Uncertainty: a wide interval that changes the winner asks for a tape check', () => {
  const c = chart([['M', 34, 46], ['L', 36, 48]]);
  const t = fav(35, 47); t.flatChest.intervalMm = [330, 370];
  const d = rank({ mode: 'favourite', target: t, chart: c, profile: 'demo' });
  assert.equal(d.status, 'compare'); assert.ok(d.reasons.includes('winner_unstable_under_uncertainty'));
  const d2 = rank({ mode: 'favourite', target: fav(34, 46), chart: c, profile: 'demo' });
  assert.ok(d2.assumptions.includes('uncertainty_unknown'));
});

test('Body range: chest and height disagree -> explain both', () => {
  const body = emptyChart({ merchant: 'Shop', sku: 'B', chartType: 'body_range', conventions: {}, sizes: [
    { id: 'a', label: '120', ranges: { height: [1150, 1250], chest: [580, 620] } },
    { id: 'b', label: '130', ranges: { height: [1250.5, 1350], chest: [620.5, 660] } }] });
  const d = rank({ mode: 'body', target: { chest: { valueMm: 640 }, height: { valueMm: 1200 } }, chart: body });
  assert.equal(d.status, 'compare'); assert.ok(d.reasons.some(r => r.startsWith('fields_point_to_different_sizes')));
  assert.deepEqual(d.compare.map(c => c.label).sort(), ['120', '130']);
});

test('Favourite against a body-range chart is refused, not guessed', () => {
  const body = emptyChart({ merchant: 'Shop', sku: 'B', chartType: 'body_range', sizes: [{ id: 'a', label: 'M', ranges: { chest: [860, 900] } }] });
  assert.equal(rank({ mode: 'favourite', target: fav(34, 46), chart: body }).status, 'unsupported');
});
