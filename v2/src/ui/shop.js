// Shop Studio: product > cut and colour > sizes (scan, manual, CSV) > review > preview > export, link and QR.
import { h, clear, announce, download, svg as rawSvg } from './dom.js';
import { ctx, t, nav, fmtU, unitText } from './ctx.js';
import { emptyChart, validateChart, newId, SCHEMA_CHART } from '../core/contracts.js';
import { CUTS, GARMENT_DEFS } from '../garment/defs.js';
import { importCSV, exportCSV, templateCSV } from '../shop/csv.js';
import { encodeChart } from '../shop/share.js';
import { validateInput, fromMm } from '../core/units.js';
import { robustMedian } from '../geometry/stats.js';
import * as store from '../core/store.js';
import { newTee, KINDS } from '../core/session.js';
import qrcode from '../../vendor/qrcode/qrcode.mjs';

const FIELDS = ['flatChest', 'length', 'shoulder', 'sleeve', 'sleeveOpening', 'hem', 'neck', 'armhole', 'waist'];
let draft = null, moreFields = false, confirmedWarnings = false, shareOut = null;

export function shopScreen(render) {
  const sub = ctx.route.split('/')[1] || '';
  if (sub === 'edit') return edit(render);
  if (sub === 'share') return share(render);
  return list(render);
}

function list(render) {
  const el = h('div', {}, h('h1', {}, t('shopTitle')), h('p', { class: 'sub' }, t('shopSub')));
  const mine = ctx.charts.filter(c => !c.demo && c.source !== 'link');
  el.append(h('div', { class: 'stack' },
    h('button', { class: 'primary', style: { width: '100%' }, onclick: () => { draft = emptyChart({ id: newId('chart'), history: [] }); draft._new = true; confirmedWarnings = false; nav('shop/edit'); } }, t('newProduct')),
    h('label', { class: 'btn', style: { width: '100%' } }, t('importCSV'), h('input', { type: 'file', accept: '.csv,text/csv', class: 'visually-hidden', onchange: async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 512 * 1024) { alert(t('err_file_too_large')); return; }
      const r = importCSV(await f.text());
      if (r.errors.length) alert(t('importProblems') + '\n' + r.errors.slice(0, 15).map(x => t('rowBad', { n: x.row, f: x.column, e: t('ve_' + x.code) })).join('\n'));
      if (r.charts.length) { draft = { ...r.charts[0], id: newId('chart'), history: [] }; draft._new = true; confirmedWarnings = false; nav('shop/edit'); }
    } })),
    h('div', { class: 'row' }, h('button', { onclick: () => download('fitscan-chart-template.csv', templateCSV(), 'text/csv') }, t('downloadTemplate')), h('a', { class: 'btn', href: 'samples/demo-chart.json', download: '' }, t('exampleJSON'))),
    h('div', { class: 'row' }, h('a', { class: 'btn', href: 'mat/fitscan-mat-A3.svg', download: '' }, t('matA3')), h('a', { class: 'btn', href: 'mat/fitscan-mat-A1.svg', download: '' }, t('matA1')))));
  el.append(h('p', { class: 'small' }, t('matPrint')));
  // device storage for shop data, separate from shopper profiles
  if (store.storageAvailable()) el.append(h('div', { class: 'card', style: { marginTop: '12px' } }, h('div', { class: 'row' }, h('div', {}, h('b', {}, t('shopSave')), h('div', { class: 'small' }, t('shopSaveHelp'))), h('button', { style: { flex: '0 0 auto' }, onclick: () => { store.setShopSaveEnabled(!store.shopSaveEnabled()); if (store.shopSaveEnabled()) mine.forEach(c => store.saveChart(c)); render(); } }, store.shopSaveEnabled() ? t('turnOff') : t('turnOn')))));
  el.append(h('h2', {}, t('products')));
  if (!mine.length) el.append(h('p', { class: 'small' }, t('noProducts')));
  for (const c of mine.filter(c => !c.archived)) el.append(productCard(c, render));
  const arch = mine.filter(c => c.archived);
  if (arch.length) el.append(h('details', {}, h('summary', {}, t('archived', { n: arch.length })), arch.map(c => productCard(c, render))));
  return el;
}

function productCard(c, render) {
  return h('div', { class: 'card', style: { marginBottom: '10px' } },
    h('b', {}, [c.merchant, c.sku, c.colour].filter(Boolean).join(' · ')), h('div', { class: 'small' }, t('chartFacts', { n: c.sizes.length, type: t('ct_' + c.chartType), src: t('cs_' + c.source), rev: c.revision })),
    h('div', { class: 'row', style: { marginTop: '8px' } },
      h('button', { onclick: () => { draft = JSON.parse(JSON.stringify(c)); draft.history = draft.history || []; confirmedWarnings = false; nav('shop/edit'); } }, t('edit')),
      h('button', { onclick: () => { const d = JSON.parse(JSON.stringify(c)); d.id = newId('chart'); d.sku = d.sku + '-copy'; d.revision = 1; d.history = []; ctx.charts.push(d); persist(d); render(); } }, t('duplicate')),
      h('button', { onclick: () => { ctx.state.chartId = c.id; nav('compare'); } }, t('previewShopper')),
      h('button', { onclick: () => { shareOut = null; ctx.params = { id: c.id }; nav('shop/share', { id: c.id }); } }, t('share')),
      h('button', { onclick: () => { c.archived = !c.archived; persist(c); render(); } }, c.archived ? t('unarchive') : t('archive'))));
}

function persist(c) { if (store.shopSaveEnabled()) store.saveChart(c); }

function edit(render) {
  if (!draft) { if (ctx.shopScan) { draft = emptyChart({ id: newId('chart'), history: [] }); draft._new = true; } else return list(render); }
  // a size scanned in the T-shirt flow comes back here
  if (ctx.shopScan) {
    const r = ctx.shopScan; ctx.shopScan = null;
    const label = (r.sizeLabel || prompt(t('scanLabel')) || '').trim().slice(0, 24) || '?';
    const values = {}; FIELDS.forEach(f => { if (r[f]) values[f] = r[f].valueMm; });
    const existing = draft.sizes.find(s => s.label === label);
    if (existing && confirm(t('addUnit', { s: label }))) {
      existing._units = existing._units || [existing.values]; existing._units.push(values);
      const med = {}; FIELDS.forEach(f => { const m = robustMedian(existing._units.map(u => u[f]).filter(Number.isFinite)); if (m.value !== null) med[f] = m.value; });
      existing.values = med; existing.samples = { n: existing._units.length, spreadFlatChestMm: robustMedian(existing._units.map(u => u.flatChest).filter(Number.isFinite)).spread };
    } else draft.sizes.push({ id: newId('size'), label, values, scanned: { reference: r.reference, methods: Object.fromEntries(FIELDS.map(f => [f, r[f] ? r[f].method : null])) } });
    if (draft.source === 'manual' || !draft.sizes.length) draft.source = 'scan';
    confirmedWarnings = false;
  }
  const c = draft, v = validateChart(c);
  const el = h('div', {}, h('button', { class: 'ghost', onclick: () => { if (confirm(t('leaveEditConfirm'))) { draft = null; nav('shop', {}, { confirmLeave: false }); } } }, '‹ ' + t('back')), h('h1', {}, c._new ? t('newProduct') : t('editProduct')));
  const inp = (key, label, max = 60) => h('div', {}, h('label', { for: 'p_' + key }, label), h('input', { id: 'p_' + key, value: c[key] || '', maxlength: max, oninput: e => { c[key] = e.target.value; } }));
  el.append(h('div', { class: 'card' }, inp('merchant', t('merchant'), 80), inp('sku', t('sku')), inp('colour', t('colour'), 40),
    h('label', { for: 'p_cut' }, t('cut')), h('select', { id: 'p_cut', onchange: e => { c.cut = e.target.value; } }, Object.entries(CUTS).map(([id, x]) => h('option', { value: id, selected: c.cut === id ? true : null }, x[ctx.state.lang] || x.en))),
    h('label', { for: 'p_type' }, t('chartType')), h('select', { id: 'p_type', onchange: e => { if (c.sizes.length && !confirm(t('typeChangeConfirm'))) { e.target.value = c.chartType; return; } c.chartType = e.target.value; c.sizes = []; render(); } }, ['flat_garment', 'garment_circumference', 'body_range'].map(x => h('option', { value: x, selected: c.chartType === x ? true : null }, t('ct_' + x)))),
    h('label', { for: 'p_unit' }, t('originalUnit')), h('select', { id: 'p_unit', onchange: e => { c.originalUnit = e.target.value; } }, ['cm', 'in', 'mm'].map(x => h('option', { value: x, selected: c.originalUnit === x ? true : null }, x))),
    c.chartType !== 'body_range' ? [h('label', { for: 'p_cdef' }, t('chestDefinition')), h('select', { id: 'p_cdef', onchange: e => { c.conventions.flatChest = e.target.value; } }, Object.entries(GARMENT_DEFS).filter(([, d]) => d.field === 'flatChest').map(([id, d]) => h('option', { value: id, selected: c.conventions.flatChest === id ? true : null }, d[ctx.state.lang] || d.en))),
      h('label', { for: 'p_tc' }, t('tolChest') + ' (' + unitText() + ')'), h('input', { id: 'p_tc', inputmode: 'decimal', value: c.tolerance.flatChest ? +fromMm(c.tolerance.flatChest, ctx.state.unit).toFixed(2) : '', onchange: e => { const r = validateInput(e.target.value || 'x', ctx.state.unit, 'generic'); c.tolerance.flatChest = e.target.value.trim() ? (r.ok ? r.mm : null) : null; } }),
      h('label', { for: 'p_tl' }, t('tolLength') + ' (' + unitText() + ')'), h('input', { id: 'p_tl', inputmode: 'decimal', value: c.tolerance.length ? +fromMm(c.tolerance.length, ctx.state.unit).toFixed(2) : '', onchange: e => { const r = validateInput(e.target.value || 'x', ctx.state.unit, 'generic'); c.tolerance.length = e.target.value.trim() ? (r.ok ? r.mm : null) : null; } }),
      h('p', { class: 'small' }, t('tolHelp'))] : null));
  // sizes
  el.append(h('h2', {}, t('sizes')), h('p', { class: 'small' }, t('sizesHelp', { u: unitText() })));
  if (c.chartType !== 'body_range') el.append(h('button', { class: 'ghost', onclick: () => { moreFields = !moreFields; render(); } }, moreFields ? t('fewerFields') : t('moreFields')));
  const cols = c.chartType === 'body_range' ? ['chestMin', 'chestMax', 'heightMin', 'heightMax'] : (moreFields ? FIELDS : ['flatChest', 'length']);
  const tbl = h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, t('size')), cols.map(k => h('th', {}, t('f_' + k))), h('th', {}, ''))));
  const tb = h('tbody');
  c.sizes.forEach((s, i) => {
    const cell = k => {
      const get = () => (c.chartType === 'body_range' ? (s.ranges && s.ranges[k.startsWith('chest') ? 'chest' : 'height'] ? s.ranges[k.startsWith('chest') ? 'chest' : 'height'][k.endsWith('Min') ? 0 : 1] : null) : s.values && s.values[k]);
      const val = get();
      return h('td', {}, h('input', { inputmode: 'decimal', style: { minWidth: '64px' }, value: val === null || val === undefined ? '' : +fromMm(val, ctx.state.unit).toFixed(1), 'aria-label': s.label + ' ' + t('f_' + k), onchange: e => {
        const kind = c.chartType === 'body_range' ? (k.startsWith('chest') ? 'bodyCircumference' : 'height') : c.chartType === 'garment_circumference' && k === 'flatChest' ? 'garmentCircumference' : k === 'length' ? 'garmentLength' : k === 'sleeve' ? 'sleeve' : ['neck', 'armhole', 'sleeveOpening'].includes(k) ? 'smallGarment' : 'flatWidth';
        const txt = e.target.value.trim(); const r = txt ? validateInput(txt, ctx.state.unit, kind) : { ok: true, mm: null };
        e.target.setAttribute('aria-invalid', String(!r.ok)); if (!r.ok) { announce(t('err_' + r.code)); return; }
        if (c.chartType === 'body_range') { const f = k.startsWith('chest') ? 'chest' : 'height'; s.ranges = s.ranges || {}; s.ranges[f] = s.ranges[f] || [null, null]; s.ranges[f][k.endsWith('Min') ? 0 : 1] = r.mm; }
        else { s.values = s.values || {}; if (r.mm === null) delete s.values[k]; else s.values[k] = r.mm; }
        confirmedWarnings = false;
      } }));
    };
    tb.append(h('tr', {}, h('td', {}, h('input', { value: s.label, maxlength: 24, style: { minWidth: '56px' }, 'aria-label': t('size') + ' ' + (i + 1), onchange: e => { s.label = e.target.value.trim(); } }), s.samples ? h('div', { class: 'small' }, t('unitsMeasured', { n: s.samples.n, s: fmtU(s.samples.spreadFlatChestMm) })) : null, s.scanned ? h('div', { class: 'small' }, t('scannedSize')) : null),
      cols.map(cell),
      h('td', {}, h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '4px' } },
        h('button', { class: 'ghost', 'aria-label': t('moveUp'), disabled: i === 0, onclick: () => { [c.sizes[i - 1], c.sizes[i]] = [c.sizes[i], c.sizes[i - 1]]; render(); } }, '↑'),
        h('button', { class: 'ghost', 'aria-label': t('moveDown'), disabled: i === c.sizes.length - 1, onclick: () => { [c.sizes[i + 1], c.sizes[i]] = [c.sizes[i], c.sizes[i + 1]]; render(); } }, '↓'),
        h('button', { class: 'ghost', 'aria-label': t('duplicate'), onclick: () => { c.sizes.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(s)), id: newId('size'), label: s.label + '-2' }); render(); } }, '⧉'),
        h('button', { class: 'ghost', 'aria-label': t('remove'), onclick: () => { if (confirm(t('removeSizeConfirm', { s: s.label }))) { c.sizes.splice(i, 1); render(); } } }, '✕')))));
  });
  tbl.append(tb);
  el.append(h('div', { style: { overflowX: 'auto' } }, tbl));
  el.append(h('div', { class: 'row', style: { marginTop: '8px' } },
    h('button', { onclick: () => { c.sizes.push({ id: newId('size'), label: '', ...(c.chartType === 'body_range' ? { ranges: {} } : { values: {} }) }); render(); } }, t('addSizeManual')),
    c.chartType !== 'body_range' ? h('button', { onclick: () => { const lbl = prompt(t('scanLabel')); if (!lbl) return; ctx.state.tee = newTee(KINDS.SELLER); ctx.state.tee.cut = c.cut; ctx.state.tee.sizeLabel = lbl.trim().slice(0, 24); nav('tee'); } }, t('scanSize')) : null));
  // review
  if (v.errors.length) el.append(h('div', { class: 'note bad', role: 'alert' }, h('b', {}, t('fixBeforeSave')), h('ul', {}, v.errors.map(e => h('li', {}, e.path + ': ' + t('ve_' + e.code))))));
  if (v.warnings.length) {
    const cb = h('input', { type: 'checkbox', id: 'wok', checked: confirmedWarnings, onchange: e => { confirmedWarnings = e.target.checked; } });
    el.append(h('div', { class: 'note warn' }, h('b', {}, t('checkWarnings')), h('ul', {}, v.warnings.map(w => h('li', {}, t('cw_' + w.code.replace(/_(flatChest|length)$/, '')) + ' (' + w.path + ')'))), h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, cb, t('warningsChecked'))));
  }
  const vc = h('input', { type: 'checkbox', id: 'verified', checked: !!c.verifiedAt });
  el.append(h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center', minHeight: '44px' } }, vc, t('verifiedConfirm')));
  el.append(h('div', { class: 'stack' }, h('button', { class: 'primary', style: { width: '100%' }, onclick: () => {
    const v2 = validateChart(c);
    if (!v2.ok) { announce(t('fixBeforeSave')); render(); return; }
    if (v2.warnings.length && !confirmedWarnings) { alert(t('checkWarnings')); return; }
    const isNew = c._new; delete c._new;
    if (!isNew) { c.history = [...(c.history || []), { revision: c.revision, savedAt: new Date().toISOString(), sizes: c.sizes.length }]; c.revision++; }
    c.verifiedAt = vc.checked ? new Date().toISOString().slice(0, 10) : null;
    c.sizes.forEach(s => { delete s._units; });
    ctx.charts = [c, ...ctx.charts.filter(x => x.id !== c.id)]; persist(c);
    draft = null; announce(t('saved')); nav('shop', {}, { confirmLeave: false });
  } }, t('saveProduct'))));
  if (c.history && c.history.length) el.append(h('details', {}, h('summary', {}, t('revisionHistory')), h('ul', {}, c.history.map(x => h('li', {}, t('revLine', { r: x.revision, d: x.savedAt.slice(0, 10), n: x.sizes }))))));
  return el;
}

function share(render) {
  const c = ctx.charts.find(x => x.id === ctx.params.id);
  const el = h('div', {}, h('button', { class: 'ghost', onclick: () => nav('shop') }, '‹ ' + t('back')), h('h1', {}, t('shareTitle')));
  if (!c) return el;
  el.append(h('p', { class: 'sub' }, [c.merchant, c.sku, c.colour].filter(Boolean).join(' · ')));
  el.append(h('div', { class: 'note warn' }, h('b', {}, t('publicWarnTitle')), t('publicWarn')));
  el.append(h('div', { class: 'row' },
    h('button', { onclick: () => download(`fitscan-${safe(c.sku)}.csv`, exportCSV(c), 'text/csv') }, t('exportCSV')),
    h('button', { onclick: () => { const j = JSON.parse(JSON.stringify(c)); delete j.history; download(`fitscan-${safe(c.sku)}.json`, JSON.stringify(j, null, 1), 'application/json'); } }, t('exportJSON'))));
  const out = h('div', { style: { marginTop: '12px' } });
  el.append(h('button', { class: 'primary', style: { width: '100%', marginTop: '12px' }, onclick: async () => {
    clear(out);
    const r = await encodeChart(c);
    if (r.tooLarge) { out.append(h('div', { class: 'note warn' }, t('tooLargeForLink'))); return; }
    const url = location.origin + location.pathname + '#' + r.fragment;
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    const code = rawSvg(qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }));
    code.setAttribute('role', 'img'); code.setAttribute('aria-label', t('qrAria', { sku: c.sku }));
    out.append(h('div', { class: 'qr' }, code), h('label', { for: 'lnk' }, t('link')), h('input', { id: 'lnk', value: url, readonly: true, onfocus: e => e.target.select() }),
      h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { onclick: async () => { try { await navigator.clipboard.writeText(url); announce(t('copied')); } catch { document.getElementById('lnk').select(); } } }, t('copyLink')),
        h('button', { onclick: () => download(`fitscan-${safe(c.sku)}-qr.svg`, qr.createSvgTag({ cellSize: 8, margin: 4 }), 'image/svg+xml') }, t('downloadQR'))),
      h('p', { class: 'small' }, t('linkFacts', { n: r.length })));
  } }, t('makeLink')), out);
  return el;
}
const safe = s => String(s).replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40) || 'chart';
