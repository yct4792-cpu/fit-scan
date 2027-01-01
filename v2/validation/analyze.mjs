// node validation/analyze.mjs [file.csv]  -> accuracy report from real field measurements.
// Reports only what is in the file. An empty file prints "No validation data". Nothing here is a promise of accuracy.
import fs from 'node:fs';
import { parseCSV } from '../src/shop/csv.js';
const file = process.argv[2] || new URL('./measurements-template.csv', import.meta.url).pathname;
const rows = parseCSV(fs.readFileSync(file, 'utf8'));
const head = rows.shift() || []; const ix = k => head.indexOf(k);
const recs = rows.filter(r => r.some(c => String(c).trim())).map(r => Object.fromEntries(head.map((k, i) => [k, r[i]])));
if (!recs.length) { console.log('No validation data'); process.exit(0); }
const num = v => (v === '' || v == null ? null : Number(v));
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
// cluster bootstrap by subject (or garment) for a 95% interval on the mean absolute error
function bootMAE(list, key, n = 2000) {
  const groups = {}; for (const r of list) (groups[r[key] || r.session_id] ||= []).push(Math.abs(r.err));
  const g = Object.values(groups); if (g.length < 3) return null;
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const out = []; for (let b = 0; b < n; b++) { let s = 0, c = 0; for (let i = 0; i < g.length; i++) { const k = g[Math.floor(rnd() * g.length)]; for (const e of k) { s += e; c++; } } out.push(s / c); }
  return [q(out, 0.025), q(out, 0.975)];
}
const report = {};
for (const target of [...new Set(recs.map(r => r.target))]) for (const method of [...new Set(recs.filter(r => r.target === target).map(r => r.method))]) {
  const all = recs.filter(r => r.target === target && r.method === method);
  const measured = all.filter(r => num(r.app_mm) != null && num(r.reference_mm) != null).map(r => ({ ...r, err: num(r.app_mm) - num(r.reference_mm) }));
  const refused = all.filter(r => num(r.app_mm) == null).length;
  const corrected = measured.filter(r => String(r.corrected).toLowerCase() === 'yes' || r.corrected === '1').length;
  const e = measured.map(r => r.err), ae = e.map(Math.abs);
  // repeatability: SD of repeated trials of the same subject and garment
  const reps = {}; for (const r of measured) (reps[(r.subject_id || '') + '|' + (r.garment_id || '')] ||= []).push(num(r.app_mm));
  const within = Object.values(reps).filter(v => v.length > 1).map(sd);
  report[target + ' / ' + method] = measured.length ? {
    n: measured.length, refused, coverage: +(measured.length / all.length).toFixed(3), correctedShare: +(corrected / measured.length).toFixed(3),
    bias_mm: +mean(e).toFixed(1), mae_mm: +mean(ae).toFixed(1), medianAE_mm: +q(ae, 0.5).toFixed(1), p95AE_mm: +q(ae, 0.95).toFixed(1),
    limitsOfAgreement_mm: e.length > 2 ? [+(mean(e) - 1.96 * sd(e)).toFixed(1), +(mean(e) + 1.96 * sd(e)).toFixed(1)] : null,
    repeatabilitySD_mm: within.length ? +mean(within).toFixed(1) : null,
    maeCI95_bySubject: bootMAE(measured, target.startsWith('body') ? 'subject_id' : 'garment_id'),
    within10mm: +(ae.filter(x => x <= 10).length / ae.length).toFixed(3),
  } : { n: 0, refused, note: 'Every attempt was refused or not measured.' };
}
console.log(JSON.stringify({ file, records: recs.length, report, caution: 'Field results from this file only. Small samples give wide intervals.' }, null, 2));
