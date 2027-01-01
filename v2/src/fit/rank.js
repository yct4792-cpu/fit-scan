// Recommendation engine. Eligibility first, score second. Pure function: same input, same output,
// whatever the order of the chart rows.
import { makeDecision } from '../core/contracts.js';
import { RULE_VERSION, PROFILES } from './config.js';

const EPS = 1e-9;
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * @param {object} input
 *  mode: 'favourite' | 'body'
 *  target (favourite): { flatChest: {valueMm, definitionId, intervalMm?}, length?: {...} }
 *  target (body): { chest: {valueMm, intervalMm?}, height?: {valueMm}, preferredLength?: {valueMm, definitionId}, ease?: {minMm, maxMm, source} }
 *  adjust (favourite only): { flatChestMm, lengthMm } room the shopper chose on top of the favourite
 *  chart, profile (object or id), exploratory
 */
export function rank(input) {
  const profile = typeof input.profile === 'string' ? PROFILES[input.profile] : (input.profile || PROFILES.standard);
  const chart = input.chart;
  const base = { ruleVersion: RULE_VERSION, profile: profile.id, exploratory: !!input.exploratory };
  if (!chart || !Array.isArray(chart.sizes) || !chart.sizes.length) return makeDecision({ ...base, status: 'more_info', reasons: ['no_chart'] });
  if (!chart.sku) return makeDecision({ ...base, status: 'more_info', reasons: ['missing_sku'] });
  if (input.mode === 'favourite') {
    if (chart.chartType === 'body_range') return makeDecision({ ...base, status: 'unsupported', reasons: ['body_chart_needs_body_measurements'] });
    return rankGarment(input, chart, profile, base, 'favourite');
  }
  if (input.mode === 'body') {
    if (chart.chartType === 'body_range') return rankBodyRange(input, chart, profile, base);
    return rankGarment(input, chart, profile, base, 'body');
  }
  return makeDecision({ ...base, status: 'unsupported', reasons: ['unknown_mode'] });
}

function tolerances(profile, chart) {
  const t = { ...profile.tolerance };
  const merchant = [];
  if (profile.useMerchantTolerance && chart.tolerance) for (const [k, v] of Object.entries(chart.tolerance)) if (Number.isFinite(v)) { t[k] = v; merchant.push(k); }
  return { t, merchant };
}

/** garment value normalised to flat width where needed */
function chartFlat(chart, size, field) {
  const v = size.values ? size.values[field] : undefined;
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  if (field === 'flatChest' && chart.chartType === 'garment_circumference') return v / 2;
  return v;
}

function rankGarment(input, chart, profile, base, mode) {
  const reasons = [], assumptions = [], missing = [];
  const { t: tol, merchant } = tolerances(profile, chart);
  if (profile.assumption) assumptions.push('tolerances_are_assumptions:' + profile.id);
  if (merchant.length) reasons.push('merchant_tolerance:' + merchant.join(','));
  if (chart.chartType === 'garment_circumference') reasons.push('converted_garment_circumference_to_flat');
  const conv = chart.conventions || {};
  const tg = input.target || {};
  // what we want each field to be (flat, mm)
  const want = {}; let basis;
  if (mode === 'favourite') {
    const fc = tg.flatChest;
    if (!fc || !Number.isFinite(fc.valueMm)) return makeDecision({ ...base, status: 'more_info', reasons: ['need_flat_chest'], missing: ['flatChest'] });
    if (conv.flatChest && fc.definitionId && fc.definitionId !== conv.flatChest) return makeDecision({ ...base, status: 'unsupported', reasons: ['incompatible_convention:flatChest'] });
    const adj = input.adjust || {};
    want.flatChest = fc.valueMm + (adj.flatChestMm || 0);
    if (adj.flatChestMm) reasons.push('user_room_flat:' + adj.flatChestMm);
    const L = tg.length;
    if (L && Number.isFinite(L.valueMm)) {
      if (conv.length && L.definitionId && L.definitionId !== conv.length) reasons.push('incompatible_convention:length');
      else { want.length = L.valueMm + (adj.lengthMm || 0); if (adj.lengthMm) reasons.push('user_room_length:' + adj.lengthMm); }
    }
    basis = 'favourite_tee';
  } else {
    const ch = tg.chest;
    if (!ch || !Number.isFinite(ch.valueMm)) return makeDecision({ ...base, status: 'more_info', reasons: ['need_body_chest'], missing: ['chest'] });
    const ease = tg.ease;
    if (!ease || !Number.isFinite(ease.minMm) || !Number.isFinite(ease.maxMm) || ease.minMm > ease.maxMm) return makeDecision({ ...base, status: 'more_info', reasons: ['need_ease_range'], missing: ['ease'] });
    // Target flat width = (body chest + requested total ease) / 2. Ease applied once.
    const centre = (ease.minMm + ease.maxMm) / 2;
    want.flatChest = (ch.valueMm + centre) / 2;
    tol.flatChest = (ease.maxMm - ease.minMm) / 4; // half the ease range, expressed as flat width
    assumptions.push('ease_range:' + ease.minMm + '-' + ease.maxMm + ':' + (ease.source || 'assumed'));
    const L = tg.preferredLength;
    if (L && Number.isFinite(L.valueMm)) {
      if (conv.length && L.definitionId && L.definitionId !== conv.length) reasons.push('incompatible_convention:length');
      else want.length = L.valueMm;
    }
    basis = 'body_measurement';
  }
  const fields = Object.keys(want);
  if (!('length' in want)) { reasons.push('chest_only'); missing.push('length'); }
  const eligible = [], rejected = [];
  for (const s of chart.sizes) {
    const deltas = {}, why = [];
    for (const f of fields) {
      const v = chartFlat(chart, s, f);
      if (v === null) { why.push('missing_' + f); deltas[f] = null; continue; }
      const d = v - want[f];
      deltas[f] = d;
      if (Math.abs(d) > tol[f] + EPS) why.push((d > 0 ? 'too_big_' : 'too_small_') + f);
    }
    const extra = {};
    if (mode === 'body' && deltas.flatChest !== null) extra.totalEaseMm = 2 * chartFlat(chart, s, 'flatChest') - tg.chest.valueMm;
    const row = { id: s.id, label: s.label, deltas, around: deltas.flatChest === null ? null : 2 * deltas.flatChest, ...extra };
    if (why.length) rejected.push({ ...row, reasons: why });
    else { row.score = fields.reduce((a, f) => a + profile.weight[f] * Math.abs(deltas[f]) / (profile.normalise === 'tolerance' ? tol[f] : 1), 0); eligible.push(row); }
  }
  eligible.sort((a, b) => a.score - b.score || byId(a, b));
  rejected.sort(byId);
  return finish({ base, eligible, rejected, reasons, assumptions, missing, profile, basis, input, chart, want, tol, fields, mode });
}

function finish(o) {
  const { base, eligible, rejected, reasons, assumptions, missing, profile, basis } = o;
  if (!eligible.length) return makeDecision({ ...base, status: 'no_match', eligible, rejected, reasons: [...reasons, 'no_size_within_limits'], assumptions, missing, basis });
  const best = eligible[0];
  const near = eligible.filter(e => e.score - best.score <= profile.compareWithin + EPS);
  near.forEach(e => { e.tie = Math.abs(e.score - best.score) < EPS; });
  let status = near.length > 1 ? 'compare' : 'closest';
  if (near.length > 1) reasons.push(near.some((e, i) => i && e.tie) ? 'tie' : 'near_tie');
  // stability under measurement uncertainty, where intervals are known
  if (o.mode === 'favourite' || o.mode === 'body') {
    const st = stability(o);
    if (st === 'unknown') assumptions.push('uncertainty_unknown');
    else if (st && st.changes) { status = 'compare'; reasons.push('winner_unstable_under_uncertainty'); reasons.push('check_with_tape:' + st.field); st.alternatives.forEach(id => { const e = eligible.find(x => x.id === id); if (e && !near.includes(e)) near.push(e); }); }
  }
  return makeDecision({ ...base, status, best, compare: status === 'compare' ? near : [], eligible, rejected, reasons, assumptions, missing, basis });
}

/** Re-rank at the corners of the measurement interval; report whether the winner changes. */
function stability(o) {
  const tg = o.input.target || {};
  const main = o.mode === 'favourite' ? tg.flatChest : tg.chest;
  const ivals = {};
  if (main && main.intervalMm) ivals[o.mode === 'favourite' ? 'flatChest' : 'chest'] = main.intervalMm;
  const lenT = o.mode === 'favourite' ? tg.length : tg.preferredLength;
  if (lenT && lenT.intervalMm && o.fields.includes('length')) ivals.length = lenT.intervalMm;
  if (!Object.keys(ivals).length) return 'unknown';
  const keys = Object.keys(ivals), winners = new Set(); let field = keys[0], maxShift = -1;
  const corners = 1 << keys.length;
  for (let m = 0; m < corners; m++) {
    const t2 = JSON.parse(JSON.stringify(tg));
    keys.forEach((k, i) => {
      const obj = k === 'length' ? (o.mode === 'favourite' ? t2.length : t2.preferredLength) : t2[k];
      obj.valueMm = ivals[k][(m >> i) & 1]; delete obj.intervalMm;
    });
    const r = rank({ ...o.input, target: t2 });
    if (r.best) winners.add(r.best.id); else winners.add('none');
  }
  // the field whose interval is widest relative to its tolerance is the one to check with a tape
  for (const k of keys) { const w = (ivals[k][1] - ivals[k][0]) / ((k === 'chest' ? o.tol.flatChest * 2 : o.tol[k]) || 1); if (w > maxShift) { maxShift = w; field = k; } }
  const changes = winners.size > 1;
  return { changes, field, alternatives: [...winners].filter(x => x !== 'none') };
}

function rankBodyRange(input, chart, profile, base) {
  const tg = input.target || {}, reasons = [], missing = [];
  const have = {};
  if (tg.chest && Number.isFinite(tg.chest.valueMm)) have.chest = tg.chest.valueMm;
  if (tg.height && Number.isFinite(tg.height.valueMm)) have.height = tg.height.valueMm;
  if (tg.waist && Number.isFinite(tg.waist.valueMm)) have.waist = tg.waist.valueMm;
  const chartFields = new Set(); chart.sizes.forEach(s => Object.keys(s.ranges || {}).forEach(k => chartFields.add(k)));
  const used = [...chartFields].filter(k => k in have);
  [...chartFields].filter(k => !(k in have)).forEach(k => missing.push(k));
  if (!used.length) return makeDecision({ ...base, status: 'more_info', reasons: ['need_' + [...chartFields].join('_or_')], missing });
  if (chartFields.has('chest') && !('chest' in have)) reasons.push('chest_not_measured');
  // No doubling, no ease: body values are compared with the merchant's body ranges directly.
  const inside = (r, v) => r && (r[0] === null || v >= r[0] - EPS) && (r[1] === null || v <= r[1] + EPS);
  const eligible = [], rejected = [], perField = {};
  used.forEach(k => { perField[k] = []; });
  for (const s of chart.sizes) {
    const R = s.ranges || {}, why = [], deltas = {};
    let score = 0;
    for (const k of used) {
      const r = R[k];
      if (!r) { why.push('missing_' + k); continue; }
      const v = have[k];
      if (inside(r, v)) perField[k].push(s.id);
      else why.push((r[1] !== null && v > r[1] ? 'above_range_' : 'below_range_') + k);
      const lo = r[0] ?? r[1], hi = r[1] ?? r[0];
      const c = (lo + hi) / 2, half = Math.max((hi - lo) / 2, 1);
      deltas[k] = v - c; score += Math.abs(v - c) / half;
    }
    const row = { id: s.id, label: s.label, deltas, score };
    if (why.length) rejected.push({ ...row, reasons: why }); else eligible.push(row);
  }
  eligible.sort((a, b) => a.score - b.score || byId(a, b)); rejected.sort(byId);
  if (!eligible.length) {
    // each field points somewhere, but no size satisfies all of them: explain the trade-off
    if (used.length > 1 && used.every(k => perField[k].length)) {
      const pick = k => chart.sizes.filter(s => perField[k].includes(s.id)).map(s => rejected.find(r => r.id === s.id)).sort((a, b) => Math.abs(a.deltas[k]) - Math.abs(b.deltas[k]))[0];
      const compare = used.map(k => ({ ...pick(k), because: k }));
      return makeDecision({ ...base, status: 'compare', best: null, compare, eligible, rejected, reasons: [...reasons, 'fields_point_to_different_sizes:' + used.join(',')], missing, basis: 'body_range_chart' });
    }
    return makeDecision({ ...base, status: 'no_match', eligible, rejected, reasons: [...reasons, 'outside_all_ranges'], missing, basis: 'body_range_chart' });
  }
  const status = eligible.length > 1 ? 'compare' : 'closest';
  if (eligible.length > 1) reasons.push('overlapping_ranges');
  return makeDecision({ ...base, status, best: eligible[0], compare: status === 'compare' ? eligible : [], eligible, rejected, reasons, missing, basis: 'body_range_chart' });
}
