// Data contracts: measurements, charts and decisions. Pure functions only.
import { LIMITS } from './units.js';
import { GARMENT_DEFS, BODY_DEFS } from '../garment/defs.js';

export const SCHEMA_CHART = 'fitscan.chart/1';
export const SCHEMA_PROFILE = 'fitscan.profile/1';
export const METHODS = ['tape', 'manual_points', 'automatic', 'automatic_suggested', 'corrected', 'derived'];
export const VIEWS = ['flat_front', 'flat_back', 'body_front', 'body_side', 'none'];
export const CHART_TYPES = ['body_range', 'flat_garment', 'garment_circumference'];
export const SOURCES = ['scan', 'manual', 'csv', 'json', 'ocr', 'demo', 'link'];

const ALL_DEFS = { ...GARMENT_DEFS, ...BODY_DEFS };

/** Build a Measurement record. Throws on an impossible value so nothing bad is stored. */
export function makeMeasurement({ field, valueMm, definitionId, view = 'none', method, captureId = null,
  qualityFlags = [], validationStatus = 'unvalidated', intervalMm = null, algorithmVersion = null }) {
  if (!ALL_DEFS[definitionId]) throw new Error('unknown definition ' + definitionId);
  if (ALL_DEFS[definitionId].field !== field) throw new Error('definition does not match field');
  if (!METHODS.includes(method)) throw new Error('unknown method ' + method);
  if (valueMm !== null) {
    if (typeof valueMm !== 'number' || !Number.isFinite(valueMm)) throw new Error('value must be finite');
    const [lo, hi] = LIMITS[ALL_DEFS[definitionId].kind] || LIMITS.generic;
    if (valueMm < lo || valueMm > hi) throw new Error('value outside physical limits');
  }
  if (intervalMm !== null && !(Array.isArray(intervalMm) && intervalMm.length === 2 && intervalMm.every(Number.isFinite) && intervalMm[0] <= intervalMm[1])) throw new Error('bad interval');
  return Object.freeze({ field, valueMm, definitionId, view, method, captureId, qualityFlags: [...qualityFlags], validationStatus, intervalMm, algorithmVersion });
}

let idCounter = 0;
export function newId(prefix) {
  const r = (globalThis.crypto && crypto.getRandomValues) ? [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('') : Math.random().toString(16).slice(2, 14);
  return prefix + '_' + r + (++idCounter).toString(36);
}

/** A new, empty chart. */
export function emptyChart(overrides = {}) {
  return {
    schema: SCHEMA_CHART, merchant: '', sku: '', colour: '', cut: 'set_in_short', revision: 1, source: 'manual',
    originalUnit: 'cm', chartType: 'flat_garment', demo: false,
    conventions: { flatChest: 'flat_chest.below_underarm_10mm', length: 'body_length.hsp_to_hem' },
    tolerance: { flatChest: null, length: null }, verifiedAt: null, sizes: [], ...overrides
  };
}

const FIELD_KIND = { flatChest: 'flatWidth', length: 'garmentLength', shoulder: 'flatWidth', sleeve: 'sleeve', sleeveOpening: 'smallGarment', hem: 'flatWidth', neck: 'smallGarment', armhole: 'smallGarment', waist: 'flatWidth', chestAround: 'garmentCircumference' };
const RANGE_KIND = { chest: 'bodyCircumference', height: 'height', waist: 'bodyCircumference' };

/**
 * Validate a chart. errors block use; warnings ask for confirmation.
 * Each entry: { path, code }.
 */
export function validateChart(c) {
  const errors = [], warnings = [];
  const E = (path, code) => errors.push({ path, code }), W = (path, code) => warnings.push({ path, code });
  if (!c || typeof c !== 'object') return { ok: false, errors: [{ path: '', code: 'not_an_object' }], warnings };
  if (c.schema !== SCHEMA_CHART) E('schema', 'unknown_schema');
  if (!str(c.merchant)) E('merchant', 'missing');
  if (!str(c.sku)) E('sku', 'missing');
  if (!CHART_TYPES.includes(c.chartType)) E('chartType', 'unknown');
  if (!['cm', 'in', 'mm'].includes(c.originalUnit)) E('originalUnit', 'unknown_unit');
  if (!Number.isInteger(c.revision) || c.revision < 1) E('revision', 'invalid');
  if (c.source && !SOURCES.includes(c.source)) E('source', 'unknown');
  if (!Array.isArray(c.sizes) || !c.sizes.length) { E('sizes', 'empty'); return { ok: !errors.length, errors, warnings }; }
  if (c.sizes.length > 60) E('sizes', 'too_many');
  const ids = new Set(), labels = new Set();
  const conv = c.conventions || {};
  c.sizes.forEach((s, i) => {
    const p = `sizes[${i}]`;
    if (!str(s.id)) E(p + '.id', 'missing'); else if (ids.has(s.id)) E(p + '.id', 'duplicate'); else ids.add(s.id);
    if (!str(s.label)) E(p + '.label', 'missing'); else if (labels.has(s.label)) W(p + '.label', 'duplicate_label'); else labels.add(s.label);
    if (typeof s.label === 'string' && s.label.length > 24) E(p + '.label', 'too_long');
    if (c.chartType === 'body_range') {
      const r = s.ranges || {};
      if (s.values && Object.keys(s.values).length) E(p, 'mixed_chart_types');
      if (!Object.keys(r).length) E(p + '.ranges', 'missing');
      for (const [k, v] of Object.entries(r)) {
        if (!RANGE_KIND[k]) { E(p + '.ranges.' + k, 'unknown_field'); continue; }
        if (!Array.isArray(v) || v.length !== 2 || !v.every(x => x === null || Number.isFinite(x))) { E(p + '.ranges.' + k, 'invalid'); continue; }
        if (v[0] !== null && v[1] !== null && v[0] > v[1]) E(p + '.ranges.' + k, 'reversed_range');
        const [lo, hi] = LIMITS[RANGE_KIND[k]];
        v.forEach(x => { if (x !== null && (x < lo || x > hi)) E(p + '.ranges.' + k, 'out_of_limits'); });
      }
    } else {
      const v = s.values || {};
      if (s.ranges && Object.keys(s.ranges).length) E(p, 'mixed_chart_types');
      if (!Object.keys(v).length) E(p + '.values', 'missing');
      for (const [k, x] of Object.entries(v)) {
        if (x === null) continue;
        const kind = c.chartType === 'garment_circumference' && k === 'flatChest' ? 'garmentCircumference' : FIELD_KIND[k];
        if (!kind) { E(p + '.values.' + k, 'unknown_field'); continue; }
        if (!Number.isFinite(x)) { E(p + '.values.' + k, 'not_a_number'); continue; }
        const [lo, hi] = LIMITS[kind];
        if (x < lo || x > hi) E(p + '.values.' + k, 'out_of_limits');
        if (k !== 'chestAround' && !conv[k]) W('conventions.' + k, 'missing_definition');
      }
    }
  });
  // big jumps between neighbouring sizes of the same field
  if (c.chartType !== 'body_range') {
    for (const f of ['flatChest', 'length']) {
      const vals = c.sizes.map(s => s.values && s.values[f]).filter(Number.isFinite).sort((a, b) => a - b);
      for (let i = 1; i < vals.length; i++) if (vals[i - 1] > 0 && (vals[i] - vals[i - 1]) / vals[i - 1] > 0.35) { W('sizes', 'unrealistic_jump_' + f); break; }
      for (let i = 1; i < vals.length; i++) if (vals[i] === vals[i - 1]) { W('sizes', 'duplicate_values_' + f); break; }
    }
  }
  for (const [k, d] of Object.entries(conv)) if (d && !GARMENT_DEFS[d]) E('conventions.' + k, 'unknown_definition');
  for (const [k, t] of Object.entries(c.tolerance || {})) if (t !== null && !(Number.isFinite(t) && t >= 0 && t <= 200)) E('tolerance.' + k, 'invalid');
  return { ok: !errors.length, errors, warnings };
}

function str(s) { return typeof s === 'string' && s.trim().length > 0; }

/** Decision record (result of ranking). */
export function makeDecision(o) {
  return {
    status: o.status, // closest | compare | no_match | more_info | unsupported
    best: o.best ?? null, compare: o.compare ?? [], eligible: o.eligible ?? [], rejected: o.rejected ?? [],
    missing: o.missing ?? [], reasons: o.reasons ?? [], assumptions: o.assumptions ?? [], basis: o.basis ?? null,
    exploratory: !!o.exploratory, ruleVersion: o.ruleVersion, profile: o.profile
  };
}
