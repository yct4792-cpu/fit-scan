// Public chart links for a static host: the chart travels in the URL fragment (after #), which browsers do not
// send to the server. Only public garment data is included. A snapshot does not update when the seller edits.
import { validateChart, SCHEMA_CHART, newId } from '../core/contracts.js';

export const LINK_VERSION = 'c1';
export const MAX_FRAGMENT = 1800; // characters; longer charts are shared as a JSON file instead

const FIELD_CODES = ['flatChest', 'length', 'shoulder', 'sleeve', 'sleeveOpening', 'hem', 'neck', 'armhole', 'waist'];

/** The public part of a chart: no ids, no notes, no history, no people. Values rounded to 0.1 mm. */
export function publicChart(c) {
  const r = v => (v === null || v === undefined ? null : Math.round(v * 10) / 10);
  return {
    v: LINK_VERSION, m: c.merchant, k: c.sku, o: c.colour || '', u: c.cut, t: c.chartType, n: c.originalUnit, r: c.revision,
    d: c.verifiedAt || null, cv: c.conventions || {}, tl: { c: r(c.tolerance?.flatChest), l: r(c.tolerance?.length) },
    s: c.sizes.map(s => (c.chartType === 'body_range'
      ? [s.label, r(s.ranges?.chest?.[0]), r(s.ranges?.chest?.[1]), r(s.ranges?.height?.[0]), r(s.ranges?.height?.[1])]
      : [s.label, ...FIELD_CODES.map(f => r(s.values?.[f]))]))
  };
}

function b64urlEncode(bytes) { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64urlDecode(str) { if (!/^[A-Za-z0-9_-]*$/.test(str)) throw new Error('bad_characters'); const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); return Uint8Array.from(s, ch => ch.charCodeAt(0)); }

async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  const cs = new CompressionStream('deflate-raw'); const w = cs.writable.getWriter(); w.write(bytes); w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
async function inflate(bytes, limit = 64 * 1024) {
  const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(bytes); w.close();
  const reader = ds.readable.getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > limit) throw new Error('payload_too_large'); parts.push(value); }
  const out = new Uint8Array(n); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; }); return out;
}

/** Encode a chart for a link fragment. Returns { fragment, tooLarge }. */
export async function encodeChart(chart) {
  const json = new TextEncoder().encode(JSON.stringify(publicChart(chart)));
  const z = await deflate(json);
  const frag = z ? LINK_VERSION + '.z.' + b64urlEncode(z) : LINK_VERSION + '.j.' + b64urlEncode(json);
  return { fragment: 'chart=' + frag, tooLarge: frag.length > MAX_FRAGMENT, length: frag.length };
}

/** Decode and strictly validate. Throws Error(code) with a field-level code on anything unexpected. */
export async function decodeChart(fragment) {
  const f = String(fragment || '').replace(/^#/, '');
  const m = /^chart=([a-z0-9]+)\.([zj])\.([A-Za-z0-9_-]+)$/.exec(f);
  if (!m) throw new Error('not_a_chart_link');
  if (m[1] !== LINK_VERSION) throw new Error('unsupported_link_version');
  if (m[3].length > MAX_FRAGMENT * 2) throw new Error('payload_too_large');
  let bytes = b64urlDecode(m[3]);
  if (m[2] === 'z') bytes = await inflate(bytes);
  let p;
  try { p = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { throw new Error('not_json'); }
  const allowed = new Set(['v', 'm', 'k', 'o', 'u', 't', 'n', 'r', 'd', 'cv', 'tl', 's']);
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('not_an_object');
  for (const k of Object.keys(p)) if (!allowed.has(k)) throw new Error('unexpected_field:' + k);
  if (p.v !== LINK_VERSION) throw new Error('unsupported_link_version');
  const str = (x, n) => typeof x === 'string' && x.length <= n;
  if (!str(p.m, 80) || !str(p.k, 60) || !str(p.o, 40) || !str(p.u, 30) || !str(p.t, 30) || !str(p.n, 3)) throw new Error('bad_text_field');
  if (!Array.isArray(p.s) || p.s.length < 1 || p.s.length > 40) throw new Error('bad_sizes');
  const numOrNull = x => x === null || (typeof x === 'number' && Number.isFinite(x));
  const chart = {
    schema: SCHEMA_CHART, merchant: p.m, sku: p.k, colour: p.o, cut: p.u, chartType: p.t, originalUnit: p.n, revision: p.r, verifiedAt: p.d ?? null,
    source: 'link', demo: false, conventions: {}, tolerance: { flatChest: null, length: null }, sizes: []
  };
  if (p.cv && typeof p.cv === 'object') for (const [k, v] of Object.entries(p.cv)) { if (!str(v, 60)) throw new Error('bad_convention'); chart.conventions[k] = v; }
  if (p.tl) { if (!numOrNull(p.tl.c) || !numOrNull(p.tl.l)) throw new Error('bad_tolerance'); chart.tolerance = { flatChest: p.tl.c, length: p.tl.l }; }
  p.s.forEach((row, i) => {
    if (!Array.isArray(row) || !str(row[0], 24) || !row.slice(1).every(numOrNull)) throw new Error('bad_size_row:' + i);
    const s = { id: 'link-' + i, label: row[0] };
    if (p.t === 'body_range') { if (row.length !== 5) throw new Error('bad_size_row:' + i); s.ranges = {}; if (row[1] !== null || row[2] !== null) s.ranges.chest = [row[1], row[2]]; if (row[3] !== null || row[4] !== null) s.ranges.height = [row[3], row[4]]; }
    else { if (row.length !== FIELD_CODES.length + 1) throw new Error('bad_size_row:' + i); s.values = {}; FIELD_CODES.forEach((f, j) => { if (row[j + 1] !== null) s.values[f] = row[j + 1]; }); }
    chart.sizes.push(s);
  });
  const v = validateChart(chart);
  if (!v.ok) { const e = new Error('invalid_chart'); e.details = v.errors; throw e; }
  chart.id = newId('chart');
  return chart;
}
