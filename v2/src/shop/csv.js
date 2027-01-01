// CSV import and export for size charts. Seller text is data: it is never executed or rendered as HTML.
import { toMm } from '../core/units.js';
import { emptyChart, validateChart, newId, SCHEMA_CHART } from '../core/contracts.js';

export const MAX_CSV_BYTES = 512 * 1024;
export const COLUMNS = ['merchant', 'sku', 'colour', 'cut', 'chart_type', 'unit', 'size_label', 'flat_chest', 'length', 'shoulder', 'sleeve', 'sleeve_opening', 'hem', 'neck', 'armhole', 'waist',
  'chest_min', 'chest_max', 'height_min', 'height_max', 'tolerance_flat_chest', 'tolerance_length', 'chest_definition', 'length_definition', 'samples', 'spread_flat_chest'];
const VALUE_COLS = { flat_chest: 'flatChest', length: 'length', shoulder: 'shoulder', sleeve: 'sleeve', sleeve_opening: 'sleeveOpening', hem: 'hem', neck: 'neck', armhole: 'armhole', waist: 'waist' };

/** RFC 4180 parser: quoted fields, doubled quotes, commas and newlines inside quotes, CRLF, UTF-8 BOM. */
export function parseCSV(text) {
  if (typeof text !== 'string') throw new Error('not_text');
  if (text.length > MAX_CSV_BYTES) throw new Error('file_too_large');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"' && f === '') { q = true; continue; }
    if (c === ',') { row.push(f); f = ''; continue; }
    if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; continue; }
    f += c;
  }
  if (q) throw new Error('unclosed_quote');
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ''));
}

/** Quote for CSV and neutralise spreadsheet formulas (=, +, -, @, tab, CR at the start). */
export function csvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function num(s) {
  if (s === undefined || s === null) return { v: null };
  let t = String(s).trim();
  if (!t) return { v: null };
  t = t.replace(/(cm|mm|in|"|″)$/i, '').trim().replace(/^(\d+),(\d+)$/, '$1.$2');
  if (!/^\d+(\.\d+)?$/.test(t)) return { err: 'not_a_number' };
  return { v: Number(t) };
}

/**
 * Turn CSV text into charts. Returns { charts, errors: [{row, column, code}] }.
 * One chart per merchant + SKU + colour. Values become mm.
 */
export function importCSV(text) {
  const errors = [];
  let rows;
  try { rows = parseCSV(text); } catch (e) { return { charts: [], errors: [{ row: 0, column: '', code: e.message }] }; }
  if (!rows.length) return { charts: [], errors: [{ row: 0, column: '', code: 'empty' }] };
  const head = rows[0].map(h => h.trim().toLowerCase());
  const unknown = head.filter(h => h && !COLUMNS.includes(h));
  unknown.forEach(h => errors.push({ row: 1, column: h, code: 'unknown_column' }));
  for (const need of ['merchant', 'sku', 'chart_type', 'unit', 'size_label']) if (!head.includes(need)) errors.push({ row: 1, column: need, code: 'missing_column' });
  if (errors.some(e => e.code === 'missing_column')) return { charts: [], errors };
  const col = n => head.indexOf(n);
  const get = (r, n) => (col(n) >= 0 ? (r[col(n)] ?? '').trim() : '');
  const charts = new Map();
  rows.slice(1).forEach((r, i) => {
    const rowNo = i + 2;
    if (r.length > head.length) errors.push({ row: rowNo, column: '', code: 'too_many_cells' });
    const unit = get(r, 'unit').toLowerCase();
    if (!['cm', 'mm', 'in'].includes(unit)) { errors.push({ row: rowNo, column: 'unit', code: 'unknown_unit' }); return; }
    const type = get(r, 'chart_type');
    if (!['body_range', 'flat_garment', 'garment_circumference'].includes(type)) { errors.push({ row: rowNo, column: 'chart_type', code: 'unknown' }); return; }
    const key = [get(r, 'merchant'), get(r, 'sku'), get(r, 'colour')].join('\u0001');
    let c = charts.get(key);
    if (!c) {
      c = emptyChart({ merchant: get(r, 'merchant'), sku: get(r, 'sku'), colour: get(r, 'colour'), cut: get(r, 'cut') || 'set_in_short', chartType: type, originalUnit: unit, source: 'csv',
        conventions: type === 'body_range' ? {} : { flatChest: get(r, 'chest_definition') || 'flat_chest.below_underarm_10mm', length: get(r, 'length_definition') || 'body_length.hsp_to_hem' }, tolerance: { flatChest: null, length: null } });
      c._rows = [];
      charts.set(key, c);
    } else {
      if (c.chartType !== type) errors.push({ row: rowNo, column: 'chart_type', code: 'mixed_chart_types' });
      if (c.originalUnit !== unit) errors.push({ row: rowNo, column: 'unit', code: 'mixed_units' });
    }
    const size = { id: newId('size'), label: get(r, 'size_label') };
    if (!size.label) { errors.push({ row: rowNo, column: 'size_label', code: 'missing' }); return; }
    if (type === 'body_range') {
      size.ranges = {};
      for (const f of ['chest', 'height']) {
        const lo = num(get(r, f + '_min')), hi = num(get(r, f + '_max'));
        if (lo.err) errors.push({ row: rowNo, column: f + '_min', code: lo.err });
        if (hi.err) errors.push({ row: rowNo, column: f + '_max', code: hi.err });
        if (lo.v !== null || hi.v !== null) size.ranges[f] = [lo.v === null ? null : toMm(lo.v, unit), hi.v === null ? null : toMm(hi.v, unit)];
      }
    } else {
      size.values = {};
      for (const [cname, field] of Object.entries(VALUE_COLS)) { const n = num(get(r, cname)); if (n.err) errors.push({ row: rowNo, column: cname, code: n.err }); else if (n.v !== null) size.values[field] = toMm(n.v, unit); }
      const sn = num(get(r, 'samples')), sp = num(get(r, 'spread_flat_chest'));
      if (sn.v !== null) size.samples = { n: sn.v, spreadFlatChestMm: sp.v === null ? null : toMm(sp.v, unit) };
    }
    for (const [cname, field] of [['tolerance_flat_chest', 'flatChest'], ['tolerance_length', 'length']]) { const n = num(get(r, cname)); if (n.v !== null) c.tolerance[field] = toMm(n.v, unit); }
    c.sizes.push(size); c._rows.push(rowNo);
  });
  const out = [];
  for (const c of charts.values()) {
    const rowsOf = c._rows; delete c._rows;
    const v = validateChart(c);
    v.errors.forEach(e => { const m = /^sizes\[(\d+)\]/.exec(e.path); errors.push({ row: m ? rowsOf[+m[1]] : 0, column: e.path, code: e.code, sku: c.sku }); });
    c._warnings = v.warnings;
    out.push(c);
  }
  return { charts: out, errors };
}

/** Export one chart as CSV in its original unit. */
export function exportCSV(chart) {
  const u = chart.originalUnit, f = mm => (mm === null || mm === undefined ? '' : +(u === 'mm' ? mm : u === 'in' ? mm / 25.4 : mm / 10).toFixed(u === 'in' ? 3 : 2));
  const lines = [COLUMNS.map(csvCell).join(',')];
  for (const s of chart.sizes) {
    const row = { merchant: chart.merchant, sku: chart.sku, colour: chart.colour, cut: chart.cut, chart_type: chart.chartType, unit: u, size_label: s.label,
      tolerance_flat_chest: f(chart.tolerance?.flatChest), tolerance_length: f(chart.tolerance?.length), chest_definition: chart.conventions?.flatChest || '', length_definition: chart.conventions?.length || '' };
    for (const [c, field] of Object.entries(VALUE_COLS)) row[c] = f(s.values?.[field]);
    if (s.ranges) { row.chest_min = f(s.ranges.chest?.[0]); row.chest_max = f(s.ranges.chest?.[1]); row.height_min = f(s.ranges.height?.[0]); row.height_max = f(s.ranges.height?.[1]); }
    if (s.samples) { row.samples = s.samples.n; row.spread_flat_chest = f(s.samples.spreadFlatChestMm); }
    lines.push(COLUMNS.map(k => csvCell(row[k] ?? '')).join(','));
  }
  return '\ufeff' + lines.join('\r\n') + '\r\n';
}

export function templateCSV() {
  return '\ufeff' + COLUMNS.join(',') + '\r\n' +
    'Demo shop (example),DEMO-TEE,Navy,set_in_short,flat_garment,cm,S,46,66,,,,,,,,,,,,1,2,flat_chest.below_underarm_10mm,body_length.hsp_to_hem,,\r\n' +
    'Demo shop (example),DEMO-TEE,Navy,set_in_short,flat_garment,cm,M,50,70,,,,,,,,,,,,1,2,flat_chest.below_underarm_10mm,body_length.hsp_to_hem,,\r\n';
}

export const CHART_SCHEMA = SCHEMA_CHART;
