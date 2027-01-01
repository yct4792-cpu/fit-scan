// Compare: a favourite tee or a body measurement against a product's own size chart.
import { h, clear, announce } from './dom.js';
import { ctx, t, nav, fmtU, fmtD, unitText } from './ctx.js';
import { rank } from '../fit/rank.js';
import { EASE_PRESETS } from '../fit/config.js';
import { emptyChart, validateChart, newId } from '../core/contracts.js';
import { validateInput, fromMm } from '../core/units.js';
import { importCSV } from '../shop/csv.js';

export function demoChart() {
  return emptyChart({ id: 'demo-chart', merchant: 'Demo shop', sku: 'DEMO-TEE', colour: 'Sample', source: 'demo', demo: true, verifiedAt: null,
    sizes: [{ id: 'demo-L', label: 'L', values: { flatChest: 360, length: 600 } }, { id: 'demo-M', label: 'M', values: { flatChest: 340, length: 460 } }, { id: 'demo-S', label: 'S', values: { flatChest: 320, length: 440 } }] });
}

let roomChoice = 'same';
let manualRows = null;

export function compareScreen(render) {
  const el = h('div', {}, h('h1', {}, t('compareTitle')));
  if (ctx.demo) el.append(h('div', { class: 'demo-banner', role: 'status' }, t('demoBanner')));
  if (ctx.params.linkError) el.append(h('div', { class: 'note bad', role: 'alert' }, h('b', {}, t('linkBad')), t('le_' + ctx.params.linkError.split(':')[0])));
  if (ctx.params.fromLink) el.append(h('div', { class: 'note good' }, t('linkOpened')));
  // 1. what we compare with
  const fav = ctx.favourite, body = ctx.bodyResult;
  el.append(h('h2', {}, t('compareWith')));
  const choices = [];
  if (fav) choices.push(['favourite', t('favTee')]);
  if (body) choices.push(['body', t('bodyMeas')]);
  if (!choices.length) {
    el.append(h('div', { class: 'card' }, h('p', {}, t('needTarget')), h('div', { class: 'stack' },
      h('button', { class: 'primary', style: { width: '100%' }, onclick: () => nav('tee') }, t('actTee')), h('button', { style: { width: '100%' }, onclick: () => nav('body') }, t('actBody')), h('button', { style: { width: '100%' }, onclick: () => nav('manual') }, t('actManual')))));
    return el;
  }
  if (!ctx.state.target || !choices.some(c => c[0] === ctx.state.target)) ctx.state.target = choices[0][0];
  if (choices.length > 1) el.append(h('div', { class: 'seg', role: 'group' }, choices.map(([v, l]) => h('button', { 'aria-pressed': String(ctx.state.target === v), onclick: () => { ctx.state.target = v; render(); } }, l))));
  const mode = ctx.state.target;
  el.append(targetCard(mode, render));
  // 2. which chart
  el.append(h('h2', {}, t('whichChart')));
  const charts = ctx.charts.filter(c => (ctx.demo ? true : !c.demo));
  if (charts.length) {
    if (!charts.some(c => c.id === ctx.state.chartId)) ctx.state.chartId = charts[0].id;
    el.append(h('label', { for: 'chartSel', class: 'visually-hidden' }, t('whichChart')), h('select', { id: 'chartSel', onchange: e => { ctx.state.chartId = e.target.value; render(); } },
      charts.map(c => h('option', { value: c.id, selected: c.id === ctx.state.chartId ? true : null }, [c.merchant, c.sku, c.colour].filter(Boolean).join(' · ') + (c.demo ? ' (' + t('demo') + ')' : '') + ' — ' + t('ct_' + c.chartType)))));
  } else el.append(h('p', { class: 'small' }, t('noChart')));
  el.append(h('div', { class: 'row', style: { marginTop: '8px' } },
    h('button', { onclick: () => { manualRows = manualRows || [['', '', ''], ['', '', ''], ['', '', '']]; render(); } }, t('enterSizes')),
    h('label', { class: 'btn', style: { margin: 0 } }, t('importChart'), h('input', { type: 'file', accept: '.csv,.json,text/csv,application/json', class: 'visually-hidden', onchange: e => importFile(e, render) }))));
  if (manualRows) el.append(manualEditor(render, mode));
  const chart = charts.find(c => c.id === ctx.state.chartId);
  if (!chart) return el;
  el.append(chartInfo(chart));
  // 3. the decision
  const input = buildInput(mode, chart);
  if (!input) return el;
  const d = rank(input);
  el.append(resultView(d, chart, mode, render, input));
  return el;
}

function targetCard(mode, render) {
  const c = h('div', { class: 'card' });
  if (mode === 'favourite') {
    const f = ctx.favourite;
    c.append(h('div', {}, h('b', {}, t('f_flatChest') + ': '), fmtU(f.flatChest.valueMm), ' · ', h('b', {}, t('f_length') + ': '), f.length ? fmtU(f.length.valueMm) : t('notMeasured')),
      h('div', { class: 'small' }, t('sourceIs', { s: t('src_' + (f.source || 'photo')) + ' · ' + t('m_' + f.flatChest.method) })));
    c.append(h('h3', {}, t('roomQ')), h('div', { class: 'stack', role: 'radiogroup' }, [['same', 'roomSame'], ['bit', 'roomBit'], ['grow', 'roomGrow']].map(([v, k]) => h('button', { role: 'radio', 'aria-checked': String(roomChoice === v), class: roomChoice === v ? 'primary' : '', style: { width: '100%', justifyContent: 'flex-start' }, onclick: () => { roomChoice = v; render(); } }, t(k)))));
    c.append(h('p', { class: 'small' }, t('roomNote')));
  } else {
    const b = ctx.bodyResult;
    c.append(h('div', {}, h('b', {}, t('b_chest') + ': '), fmtU(b.chestMm), ' ', h('span', { class: 'chip' + (b.method === 'tape' ? ' man' : ' sug') }, t('m_' + b.method))));
    if (b.exploratory) c.append(h('div', { class: 'note warn' }, t('childExploratory')));
    if (!b.ease) {
      c.append(h('h3', {}, t('fitWanted')), h('div', { class: 'stack' }, Object.keys(EASE_PRESETS).map(k => h('button', { style: { width: '100%', justifyContent: 'space-between' }, onclick: () => { b.ease = { ...EASE_PRESETS[k], source: 'preset_' + k }; render(); } }, h('span', {}, t('fit_' + k)), h('span', { class: 'small' }, t('easeRange', { a: fmtU(EASE_PRESETS[k].minMm), b: fmtU(EASE_PRESETS[k].maxMm) }))))));
      if (ctx.favourite) c.append(h('button', { style: { width: '100%', marginTop: '8px' }, onclick: () => { const e = 2 * ctx.favourite.flatChest.valueMm - b.chestMm; b.ease = { minMm: e - 20, maxMm: e + 20, source: 'favourite_tee' }; render(); } }, t('easeFromFavourite')));
    } else c.append(h('div', { class: 'small' }, t('easeIs', { a: fmtU(b.ease.minMm), b: fmtU(b.ease.maxMm), s: t('es_' + b.ease.source.replace(/^preset_.*/, 'preset')) }), ' ', h('button', { class: 'ghost', onclick: () => { b.ease = null; render(); } }, t('change'))));
  }
  return c;
}

function chartInfo(chart) {
  const v = validateChart(chart);
  return h('div', { class: 'small', style: { margin: '6px 0' } },
    t('chartFacts', { n: chart.sizes.length, type: t('ct_' + chart.chartType), src: t('cs_' + chart.source), rev: chart.revision }),
    chart.verifiedAt ? ' ' + t('verifiedAt', { d: chart.verifiedAt }) : ' ' + t('notVerified'),
    v.warnings.length ? h('div', { class: 'note warn' }, t('chartWarnings'), h('ul', {}, v.warnings.map(w => h('li', {}, t('cw_' + w.code.replace(/_(flatChest|length)$/, '')) + (w.path ? ' (' + w.path + ')' : ''))))) : null);
}

function buildInput(mode, chart) {
  if (mode === 'favourite') {
    const f = ctx.favourite;
    const adjust = roomChoice === 'bit' ? { flatChestMm: 10, lengthMm: 0 } : roomChoice === 'grow' ? { flatChestMm: 20, lengthMm: 40 } : {};
    return { mode, target: { flatChest: f.flatChest, ...(f.length ? { length: f.length } : {}) }, adjust, chart, profile: chart.demo ? 'demo' : 'standard' };
  }
  const b = ctx.bodyResult;
  if (chart.chartType !== 'body_range' && !b.ease) return null;
  return { mode, target: { chest: { valueMm: b.chestMm }, height: b.heightMm ? { valueMm: b.heightMm } : undefined, preferredLength: b.preferredLengthMm ? { valueMm: b.preferredLengthMm, definitionId: 'body_length.hsp_to_hem' } : undefined, ease: b.ease }, chart, profile: chart.demo ? 'demo' : 'standard', exploratory: !!b.exploratory };
}

/** Plain-language reason. Flat differences say "laid flat"; doubled ones say "around the chest". */
export function explain(d, mode) {
  const lines = [];
  const dl = (e, against) => {
    const parts = [];
    if (e.deltas.flatChest !== undefined && e.deltas.flatChest !== null) { const v = e.deltas.flatChest; if (Math.abs(v) < 0.5) parts.push(t('sameWidth')); else parts.push(t(v > 0 ? 'widerFlat' : 'narrowerFlat', { v: fmtU(Math.abs(v)) })); }
    if (e.deltas.length !== undefined && e.deltas.length !== null) { const v = e.deltas.length; if (Math.abs(v) < 0.5) parts.push(t('sameLength')); else parts.push(t(v > 0 ? 'longer' : 'shorter', { v: fmtU(Math.abs(v)) })); }
    return parts.join(t('and'));
  };
  if (d.basis === 'body_range_chart') {
    if (d.status === 'closest') lines.push(t('rangeFits', { s: d.best.label }));
    else if (d.status === 'compare' && d.compare.length) d.compare.forEach(c => lines.push(t(c.because ? 'rangeBecause' : 'rangeAlso', { s: c.label, f: c.because ? t('rf_' + c.because) : '' })));
    return lines;
  }
  const againstKey = mode === 'favourite' ? 'vsFav' : 'vsTarget';
  if (d.status === 'closest') {
    const b = d.best;
    lines.push(mode === 'favourite' ? (Math.abs(b.deltas.flatChest) < 0.5 && (b.deltas.length === undefined || Math.abs(b.deltas.length) < 0.5) ? t('matchesFav', { s: b.label }) : t('closestFav', { s: b.label, d: dl(b) })) : t('bodyRoom', { s: b.label, r: fmtU(b.totalEaseMm) }));
  } else if (d.status === 'compare') lines.push(t('twoClose', { list: d.compare.map(c => c.label).join(t('and')) }));
  else if (d.status === 'no_match') lines.push(t('noneWithin'));
  for (const e of [...d.eligible, ...d.rejected]) {
    if (d.best && e.id === d.best.id && d.status === 'closest') continue;
    const txt = dl(e);
    if (txt) lines.push(t(againstKey, { s: e.label, d: txt }) + (e.reasons ? ' ' + t('outsideLimits') : ''));
  }
  if (d.reasons.includes('chest_only')) lines.push(t('chestOnly'));
  return lines;
}

function resultView(d, chart, mode, render, input) {
  const wrap = h('section', { 'aria-live': 'polite' });
  const exploratory = d.exploratory;
  const v = (cls, lbl, size, why) => h('div', { class: 'verdict' + (cls ? ' ' + cls : '') }, h('div', { class: 'lbl' }, lbl), h('div', { class: 'size' }, size), why ? h('p', {}, why) : null);
  const reasons = explain(d, mode);
  if (exploratory && d.best) wrap.append(v('check', t('exploratory'), t('needOneCheck'), t('exploratoryWhy', { s: d.best.label })));
  else if (d.status === 'closest') wrap.append(v('', t('bestChoice'), d.best.label, reasons[0]));
  else if (d.status === 'compare') wrap.append(v('check', t('needOneCheck'), d.compare.map(c => c.label).join(' / '), d.reasons.includes('winner_unstable_under_uncertainty') ? t('unstable', { f: t('f_' + (d.reasons.find(r => r.startsWith('check_with_tape:')) || ':flatChest').split(':')[1]) }) : reasons[0]));
  else if (d.status === 'no_match') wrap.append(v('check', t('noMatchLbl'), t('noMatch'), t('noMatchWhy')));
  else wrap.append(v('check', t('needOneCheck'), t('s_' + d.status), d.reasons.map(r => t('r_' + r.split(':')[0])).join(' ')));
  if (reasons.length > 1) wrap.append(h('ul', {}, reasons.slice(1).map(r => h('li', {}, r))));
  // key dimensions and their source
  wrap.append(h('h2', {}, t('keyDims')));
  if (mode === 'favourite') {
    const f = ctx.favourite;
    wrap.append(h('p', { class: 'small' }, t('yourTee') + ': ' + t('f_flatChest') + ' ' + fmtU(f.flatChest.valueMm) + (f.length ? ', ' + t('f_length') + ' ' + fmtU(f.length.valueMm) : '') + ' (' + t('m_' + f.flatChest.method) + ')' + (input.adjust && input.adjust.flatChestMm ? ' · ' + t('plusRoom', { c: fmtU(input.adjust.flatChestMm), l: fmtU(input.adjust.lengthMm || 0) }) : '')));
  } else {
    wrap.append(h('p', { class: 'small' }, t('b_chest') + ' ' + fmtU(ctx.bodyResult.chestMm) + ' (' + t('m_' + ctx.bodyResult.method) + ')' + (input.target.ease ? ' · ' + t('easeIs', { a: fmtU(input.target.ease.minMm), b: fmtU(input.target.ease.maxMm), s: '' }) : '')));
  }
  // every size, in the chart's own order, with per-field differences
  const all = chart.sizes.map(s => [...d.eligible, ...d.rejected].find(e => e.id === s.id) || { id: s.id, label: s.label, deltas: {} });
  const tbl = h('table', {}, h('caption', { class: 'visually-hidden' }, t('allSizes')),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('size')), d.basis === 'body_range_chart' ? h('th', { scope: 'col' }, t('range')) : [h('th', { scope: 'col' }, t('flatDiff')), h('th', { scope: 'col' }, t('aroundDiff')), h('th', { scope: 'col' }, t('lengthDiff'))], h('th', { scope: 'col' }, t('status')))),
    h('tbody', {}, all.map(e => {
      const s = chart.sizes.find(x => x.id === e.id), ok = d.eligible.some(x => x.id === e.id);
      const mark = d.best && e.id === d.best.id && d.status === 'closest' ? t('best') : ok ? t('within') : (e.reasons || []).map(r => t('rr_' + r.replace(/_(flatChest|length|chest|height)$/, '') , { f: t('f_' + (r.match(/(flatChest|length|chest|height)$/) || ['', 'flatChest'])[1]) })).join(', ');
      return h('tr', {}, h('th', { scope: 'row' }, e.label),
        d.basis === 'body_range_chart' ? h('td', { class: 'num' }, s.ranges && s.ranges.chest ? fmtU(s.ranges.chest[0]) + '–' + fmtU(s.ranges.chest[1]) : '—')
          : [h('td', { class: 'num' }, e.deltas.flatChest === null || e.deltas.flatChest === undefined ? '—' : fmtD(e.deltas.flatChest)), h('td', { class: 'num' }, e.deltas.flatChest === null || e.deltas.flatChest === undefined ? '—' : fmtD(2 * e.deltas.flatChest)), h('td', { class: 'num' }, e.deltas.length === null || e.deltas.length === undefined ? '—' : fmtD(e.deltas.length))],
        h('td', {}, mark));
    })));
  wrap.append(h('div', { style: { overflowX: 'auto' } }, tbl));
  wrap.append(h('p', { class: 'small' }, t('diffNote')));
  if (d.basis !== 'body_range_chart') wrap.append(overlay(chart, d, mode, input));
  wrap.append(h('p', { class: 'small' }, t('ruleNote', { v: d.ruleVersion, p: t('prof_' + d.profile) }) + ' ' + d.assumptions.map(a => t('as_' + a.split(':')[0])).join(' ')));
  wrap.append(h('div', { class: 'row', style: { marginTop: '10px' } },
    h('button', { onclick: () => nav(mode === 'favourite' ? 'tee' : 'body') }, t('retakeEdit')),
    h('button', { onclick: () => nav('saved') }, t('saveOptional'))));
  return wrap;
}

/** Schematic overlay drawn at real scale from numbers, aligned at the high shoulder point and the centreline. */
function overlay(chart, d, mode, input) {
  const fig = h('figure', { style: { margin: '14px 0' } });
  const sizes = chart.sizes.filter(s => s.values && Number.isFinite(s.values.flatChest));
  if (!sizes.length) return fig;
  let idx = Math.max(0, sizes.findIndex(s => d.best && s.id === d.best.id));
  const flat = s => (chart.chartType === 'garment_circumference' ? s.values.flatChest / 2 : s.values.flatChest);
  const ref = mode === 'favourite' ? { c: input.target.flatChest.valueMm, l: input.target.length ? input.target.length.valueMm : null } : { c: (ctx.bodyResult.chestMm + (input.target.ease.minMm + input.target.ease.maxMm) / 2) / 2, l: input.target.preferredLength ? input.target.preferredLength.valueMm : null };
  const maxC = Math.max(ref.c, ...sizes.map(flat)), maxL = Math.max(ref.l || 0, ...sizes.map(s => s.values.length || 0), 400);
  const W = maxC * 1.9 + 40, H = maxL + 80;
  const shape = (c, l) => { const L = l || c * 1.3, sh = c * 0.45, sl = c * 0.36; return `M ${-c * 0.19} 0 L ${-sh} ${c * 0.08} L ${-sh - sl * 0.8} ${c * 0.32} L ${-sh - sl * 0.45} ${c * 0.55} L ${-c / 2} ${c * 0.45} L ${-c / 2} ${L} L ${c / 2} ${L} L ${c / 2} ${c * 0.45} L ${sh + sl * 0.45} ${c * 0.55} L ${sh + sl * 0.8} ${c * 0.32} L ${sh} ${c * 0.08} L ${c * 0.19} 0 Q 0 ${c * 0.06} ${-c * 0.19} 0 Z`; };
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `${-W / 2} -30 ${W} ${H}`); s.setAttribute('class', 'overlay-svg'); s.setAttribute('role', 'img');
  const path = (dd, fill, stroke, dash) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', dd); p.setAttribute('fill', fill); p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', '3'); if (dash) p.setAttribute('stroke-dasharray', dash); p.setAttribute('vector-effect', 'non-scaling-stroke'); return p; };
  const text = (x, y, str, col = '#0f3336') => { const e = document.createElementNS(NS, 'text'); e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('font-size', String(Math.max(14, W / 30))); e.setAttribute('fill', col); e.setAttribute('text-anchor', 'middle'); e.textContent = str; return e; };
  const cand = document.createElementNS(NS, 'g'), favG = document.createElementNS(NS, 'g');
  favG.append(path(shape(ref.c, ref.l), 'none', '#0d4a4d', '10 8'));
  s.append(cand, favG);
  const caption = h('figcaption', { class: 'small' });
  const slider = h('input', { type: 'range', min: 0, max: sizes.length - 1, step: 1, value: idx, class: 'slider', 'aria-label': t('chooseSizeToSee') });
  const labels = h('div', { class: 'row', style: { justifyContent: 'space-between' } }, sizes.map((z, i) => h('button', { class: 'ghost', onclick: () => { slider.value = i; draw(); } }, z.label)));
  function draw() {
    idx = +slider.value; const z = sizes[idx];
    while (cand.firstChild) cand.firstChild.remove();
    cand.append(path(shape(flat(z), z.values.length), '#c6f06499', '#4d6b00'));
    const y = flat(z) * 0.45 + 30;
    cand.append(text(0, y, `${z.label}: ${fmtD(flat(z) - ref.c)} ${t('flatShort')}` + (ref.l && z.values.length ? ` · ${fmtD(z.values.length - ref.l)} ${t('lengthShort')}` : '')));
    s.setAttribute('aria-label', t('overlayAria', { s: z.label }));
    caption.textContent = t('overlayCaption', { s: z.label });
  }
  slider.oninput = draw; draw();
  fig.append(h('h2', {}, t('seeDifference')), s, slider, labels, caption);
  return fig;
}

function manualEditor(render, mode) {
  const box = h('div', { class: 'card', style: { marginTop: '10px' } }, h('h3', {}, t('enterSizes')), h('p', { class: 'small' }, t('enterSizesHelp', { u: unitText() })));
  const tbl = h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, t('size')), h('th', {}, t('f_flatChest')), h('th', {}, t('f_length')))));
  const body = h('tbody');
  manualRows.forEach((r, i) => body.append(h('tr', {}, [0, 1, 2].map(j => h('td', {}, h('input', { value: r[j], 'aria-label': [t('size'), t('f_flatChest'), t('f_length')][j] + ' ' + (i + 1), inputmode: j ? 'decimal' : 'text', oninput: e => { manualRows[i][j] = e.target.value; } }))))));
  tbl.append(body); box.append(tbl);
  const err = h('div', { class: 'small', role: 'alert' });
  box.append(err, h('div', { class: 'row' }, h('button', { onclick: () => { manualRows.push(['', '', '']); render(); } }, t('addRow')), h('button', { class: 'primary', onclick: () => {
    const sizes = [], msgs = [];
    manualRows.forEach((r, i) => {
      if (!r[0].trim() && !r[1].trim() && !r[2].trim()) return;
      const c = validateInput(r[1], ctx.state.unit, 'flatWidth'), l = r[2].trim() ? validateInput(r[2], ctx.state.unit, 'garmentLength') : { ok: true, mm: null };
      if (!r[0].trim()) msgs.push(t('rowNeedsLabel', { n: i + 1 }));
      if (!c.ok) msgs.push(t('rowBad', { n: i + 1, f: t('f_flatChest'), e: t('err_' + c.code) }));
      if (!l.ok) msgs.push(t('rowBad', { n: i + 1, f: t('f_length'), e: t('err_' + l.code) }));
      if (r[0].trim() && c.ok && l.ok) sizes.push({ id: newId('size'), label: r[0].trim().slice(0, 24), values: { flatChest: c.mm, ...(l.mm ? { length: l.mm } : {}) } });
    });
    if (msgs.length || !sizes.length) { err.textContent = msgs.join(' ') || t('noRows'); return; }
    const ch = emptyChart({ id: newId('chart'), merchant: t('myEntry'), sku: 'manual-' + new Date().toISOString().slice(0, 10), source: 'manual', originalUnit: ctx.state.unit, sizes });
    ctx.charts = [ch, ...ctx.charts]; ctx.state.chartId = ch.id; manualRows = null; announce(t('chartAdded')); render();
  } }, t('useTheseSizes'))));
  return box;
}

async function importFile(e, render) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 512 * 1024) { alert(t('err_file_too_large')); return; }
  const text = await f.text();
  let charts = [], errors = [];
  if (/\.json$/i.test(f.name) || text.trim().startsWith('{')) {
    try { const j = JSON.parse(text); const list = Array.isArray(j.charts) ? j.charts : [j]; for (const c of list) { const v = validateChart(c); if (v.ok) charts.push({ ...c, id: newId('chart'), source: 'json', demo: !!c.demo }); else errors.push(...v.errors.map(x => x.path + ': ' + t('ve_' + x.code))); } }
    catch { errors.push(t('err_not_json')); }
  } else { const r = importCSV(text); charts = r.charts.filter(c => validateChart(c).ok); errors = r.errors.map(x => t('rowBad', { n: x.row, f: x.column, e: t('ve_' + x.code) })); }
  if (errors.length) alert(t('importProblems') + '\n' + errors.slice(0, 12).join('\n'));
  if (charts.length) { ctx.charts = [...charts, ...ctx.charts]; ctx.state.chartId = charts[0].id; announce(t('chartAdded')); }
  render();
}
