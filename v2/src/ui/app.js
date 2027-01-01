// Fit Scan V2 entry: tab bar, home, settings, manual entry, saved profiles and routing.
import { h, svg, clear, announce, download } from './dom.js';
import { ctx, t, nav, fmtU, unitText, langs } from './ctx.js';
import { art } from './art.js';
import { setLanguage, setUnit, bodySwitchSubject, newTee, KINDS } from '../core/session.js';
import { validateInput, fromMm } from '../core/units.js';
import { decodeChart } from '../shop/share.js';
import * as store from '../core/store.js';
import { SCHEMA_PROFILE, newId } from '../core/contracts.js';
import { teeScreen } from './tee.js';
import { bodyScreen } from './body.js';
import { compareScreen, demoChart } from './compare.js';
import { shopScreen } from './shop.js';
import { speak, setMuted } from './speech.js';

const root = document.getElementById('app');
const tabsEl = document.getElementById('tabs');

const TABS = [['home', 'tabHome'], ['compare', 'tabCompare'], ['saved', 'tabSaved'], ['shop', 'tabShop']];
function renderTabs() {
  clear(tabsEl);
  const wrap = h('div');
  const cur = ctx.route.split('/')[0];
  for (const [r, k] of TABS) {
    const b = h('button', { 'aria-current': cur === r ? 'page' : null, onclick: () => nav(r) }, svg(art.tabs[r]), t(k));
    wrap.append(b);
  }
  tabsEl.append(wrap);
  tabsEl.hidden = !!ctx.params.capture;
}

export function render() {
  document.documentElement.lang = ctx.state.lang === 'zh' ? 'zh-Hans' : ctx.state.lang;
  clear(root);
  const r = ctx.route;
  let view;
  try {
    if (r === 'home') view = home();
    else if (r.startsWith('tee')) view = teeScreen(render);
    else if (r.startsWith('body')) view = bodyScreen(render);
    else if (r === 'compare') view = compareScreen(render);
    else if (r.startsWith('shop')) view = shopScreen(render);
    else if (r === 'saved') view = saved();
    else if (r === 'manual') view = manual();
    else view = home();
  } catch (e) { console.error(e); view = h('div', {}, h('div', { class: 'note bad' }, h('b', {}, t('errGeneric')), String(e.message || e)), h('button', { class: 'primary', onclick: () => nav('home', {}, { confirmLeave: false }) }, t('goHome'))); }
  root.append(view);
  renderTabs();
  const hd = root.querySelector('h1'); if (hd) { hd.tabIndex = -1; hd.focus({ preventScroll: true }); }
  window.scrollTo(0, 0);
}
ctx.onNav = render;

function topbar() {
  return h('div', { class: 'topbar' },
    h('div', { class: 'brand' }, h('i'), 'Fit Scan', h('span', { class: 'chip' }, 'V2 preview')),
    h('button', { class: 'ghost', 'aria-label': t('settings'), onclick: settings }, t('settings')));
}

function home() {
  const el = h('div', {}, topbar());
  if (ctx.demo) el.append(h('div', { class: 'demo-banner', role: 'status' }, t('demoBanner'), ' ', h('button', { class: 'ghost', style: { color: '#fff' }, onclick: endDemo }, t('demoEnd'))));
  el.append(h('h1', {}, t('homeTitle')), h('p', { class: 'sub' }, t('homeSub')));
  const big = (key, sub, pic, go) => h('button', { class: 'bigaction', onclick: go }, svg(pic), h('div', {}, h('b', {}, t(key)), h('span', {}, t(sub))));
  el.append(h('div', { class: 'stack' },
    big('actTee', 'actTeeSub', art.tee, () => { ctx.state.tee = newTee(ctx.demo ? KINDS.DEMO : KINDS.FAVOURITE_TEE); nav('tee'); }),
    big('actBody', 'actBodySub', art.body, () => nav('body'))));
  el.append(h('div', { class: 'minor' },
    h('button', { onclick: () => nav('shop') }, svg(art.shop), t('actShop')),
    h('button', { onclick: () => nav('manual') }, svg(art.tape), t('actManual'))));
  el.append(h('p', { class: 'small', style: { marginTop: '18px' } }, t('homePrivacy')));
  if (!ctx.demo) el.append(h('button', { class: 'ghost', onclick: startDemo }, t('demoStart')));
  el.append(h('p', { class: 'small' }, h('a', { href: '../', onclick: e => { if (ctx.dirty && !confirm(t('leaveConfirm'))) e.preventDefault(); } }, t('v1Link'))));
  return el;
}

function startDemo() {
  ctx.demo = true;
  ctx.favourite = { flatChest: { valueMm: 340, definitionId: 'flat_chest.below_underarm_10mm', method: 'manual_points' }, length: { valueMm: 460, definitionId: 'body_length.hsp_to_hem', method: 'manual_points' }, source: 'demo' };
  ctx.charts = [demoChart(), ...ctx.charts.filter(c => !c.demo)];
  ctx.state.target = 'favourite'; ctx.state.chartId = ctx.charts[0].id;
  announce(t('demoBanner')); nav('compare', {}, { confirmLeave: false });
}
function endDemo() { ctx.demo = false; ctx.charts = ctx.charts.filter(c => !c.demo); ctx.favourite = null; ctx.state.target = null; ctx.state.chartId = null; nav('home', {}, { confirmLeave: false }); }

function settings() {
  const back = h('div', { class: 'sheet-backdrop', onclick: e => { if (e.target === back) close(); } });
  const close = () => { back.remove(); render(); };
  const seg = (items, cur, set) => h('div', { class: 'seg', role: 'group' }, items.map(([v, label]) => h('button', { 'aria-pressed': String(v === cur), onclick: () => { set(v); back.remove(); settings(); render(); } }, label)));
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('settings') },
    h('h2', {}, t('settings')),
    h('label', {}, t('language')), seg(langs.map(l => [l.id, l.name]), ctx.state.lang, v => { setLanguage(ctx.state, v); rememberLang(); }),
    ctx.state.lang === 'ms' ? h('p', { class: 'note warn' }, t('msReview')) : null,
    h('label', {}, t('units')), seg([['cm', 'cm'], ['in', 'in']], ctx.state.unit, v => setUnit(ctx.state, v)),
    h('label', {}, t('spoken')), seg([[false, t('on')], [true, t('off')]], ctx.state.muted, v => { ctx.state.muted = v; setMuted(v); if (!v) speak(t('spokenOn')); }),
    h('p', { class: 'small' }, t('spokenNote')),
    h('button', { class: 'primary', style: { width: '100%', marginTop: '14px' }, onclick: close }, t('done')));
  back.append(sheet); document.body.querySelector('.fs2').append(back);
  sheet.querySelector('button').focus();
  back.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}

// ---- manual entry: favourite tee or body
function manual() {
  const el = h('div', {}, h('button', { class: 'ghost', onclick: () => nav('home') }, '‹ ' + t('back')), h('h1', {}, t('manualTitle')), h('p', { class: 'sub' }, t('manualSub')));
  const field = (id, label, kind, val) => h('div', {}, h('label', { for: id }, label), h('div', { class: 'inputunit' }, h('input', { id, inputmode: 'decimal', autocomplete: 'off', value: val ?? '', 'aria-describedby': id + '-err' }), h('span', {}, unitText())), h('div', { id: id + '-err', class: 'small', role: 'alert' }));
  const cur = k => (ctx.favourite && ctx.favourite[k] ? +fromMm(ctx.favourite[k].valueMm, ctx.state.unit).toFixed(1) : '');
  const tee = h('div', { class: 'card' }, h('h2', {}, t('manualTee')), h('p', { class: 'small' }, t('manualTeeHelp')),
    field('mFc', t('f_flatChest'), 'flatWidth', cur('flatChest')), field('mL', t('f_length'), 'garmentLength', cur('length')),
    h('button', { class: 'primary', style: { marginTop: '12px', width: '100%' }, onclick: () => {
      const c = check('mFc', 'flatWidth'), l = check('mL', 'garmentLength', true);
      if (!c || l === false) return;
      ctx.favourite = { flatChest: { valueMm: c, definitionId: 'flat_chest.below_underarm_10mm', method: 'tape' }, ...(l ? { length: { valueMm: l, definitionId: 'body_length.hsp_to_hem', method: 'tape' } } : {}), source: 'tape' };
      ctx.state.target = 'favourite'; nav('compare');
    } }, t('useAsFavourite')));
  const body = h('div', { class: 'card', style: { marginTop: '14px' } }, h('h2', {}, t('manualBody')), h('p', { class: 'small' }, t('manualBodyHelp')),
    field('mC', t('b_chest'), 'bodyCircumference', ''), field('mPL', t('b_prefLen'), 'garmentLength', ''),
    h('button', { class: 'primary', style: { marginTop: '12px', width: '100%' }, onclick: () => {
      const c = check('mC', 'bodyCircumference'), l = check('mPL', 'garmentLength', true);
      if (!c || l === false) return;
      ctx.bodyResult = { chestMm: c, method: 'tape', exploratory: false, preferredLengthMm: l || null, source: 'tape' };
      ctx.state.target = 'body'; nav('compare');
    } }, t('useBody')));
  el.append(tee, body);
  return el;
}
export function check(id, kind, optional = false) {
  const input = document.getElementById(id), err = document.getElementById(id + '-err');
  if (optional && !input.value.trim()) { err.textContent = ''; return null; }
  const r = validateInput(input.value, ctx.state.unit, kind);
  err.textContent = r.ok ? '' : t('err_' + r.code);
  input.setAttribute('aria-invalid', String(!r.ok));
  if (!r.ok) input.focus();
  return r.ok ? r.mm : false;
}

// ---- saved: opt-in, device only
function saved() {
  const el = h('div', {}, h('h1', {}, t('savedTitle')), h('p', { class: 'sub' }, t('savedSub')));
  if (!store.storageAvailable()) { el.append(h('div', { class: 'note warn' }, t('storageUnavailable'))); return el; }
  const on = store.saveEnabled();
  el.append(h('div', { class: 'card' }, h('div', { class: 'row' }, h('div', {}, h('b', {}, t('saveOnDevice')), h('div', { class: 'small' }, t('saveOnDeviceHelp'))),
    h('button', { class: on ? '' : 'primary', style: { flex: '0 0 auto' }, onclick: () => { if (on && !confirm(t('saveOffConfirm'))) return; store.setSaveEnabled(!on); render(); } }, on ? t('turnOff') : t('turnOn')))));
  if (!on) return el;
  const list = store.listProfiles();
  const canSave = ctx.favourite || ctx.bodyResult;
  if (canSave) el.append(h('div', { class: 'card', style: { marginTop: '12px' } }, h('label', { for: 'nick' }, t('nickname')), h('input', { id: 'nick', maxlength: 40, placeholder: t('nicknameEg') }),
    h('button', { class: 'primary', style: { marginTop: '10px', width: '100%' }, onclick: () => {
      const n = document.getElementById('nick').value.trim(); if (!n) { document.getElementById('nick').focus(); return; }
      const p = { schema: SCHEMA_PROFILE, id: newId('prof'), nickname: n, savedAt: new Date().toISOString(), unitShown: ctx.state.unit,
        favourite: ctx.favourite ? Object.fromEntries(Object.entries(ctx.favourite).filter(([k]) => ['flatChest', 'length'].includes(k)).map(([k, v]) => [k, { valueMm: v.valueMm, definitionId: v.definitionId, method: v.method }])) : undefined,
        chestMm: ctx.bodyResult ? ctx.bodyResult.chestMm : null, chestMethod: ctx.bodyResult ? ctx.bodyResult.method : null };
      const r = store.saveProfile(p); announce(r.ok ? t('savedOk') : t('err_' + r.code)); render();
    } }, t('saveCurrent'))));
  el.append(h('h2', {}, t('profiles')));
  if (!list.length) el.append(h('p', { class: 'small' }, t('noProfiles')));
  for (const p of list) el.append(h('div', { class: 'card', style: { marginBottom: '10px' } },
    h('b', {}, p.nickname), h('div', { class: 'small' }, new Date(p.savedAt).toLocaleDateString(ctx.state.lang)),
    p.favourite && p.favourite.flatChest ? h('div', {}, t('f_flatChest') + ': ' + fmtU(p.favourite.flatChest.valueMm) + (p.favourite.length ? ' · ' + t('f_length') + ': ' + fmtU(p.favourite.length.valueMm) : '') + ' (' + t('m_' + p.favourite.flatChest.method) + ')') : null,
    p.chestMm ? h('div', {}, t('b_chest') + ': ' + fmtU(p.chestMm) + ' (' + t('m_' + (p.chestMethod || 'tape')) + ')') : null,
    h('div', { class: 'row', style: { marginTop: '8px' } },
      h('button', { onclick: () => { if (p.favourite) { ctx.favourite = { ...p.favourite, source: 'saved' }; ctx.state.target = 'favourite'; } else if (p.chestMm) { ctx.bodyResult = { chestMm: p.chestMm, method: p.chestMethod || 'tape', source: 'saved' }; ctx.state.target = 'body'; } nav('compare'); } }, t('useThis')),
      h('button', { class: 'danger', onclick: () => { if (confirm(t('deleteConfirm'))) { store.deleteProfile(p.id); render(); } } }, t('delete')))));
  el.append(h('div', { class: 'row', style: { marginTop: '12px' } },
    h('button', { onclick: () => download('fitscan-profiles.json', store.exportProfiles(), 'application/json') }, t('export')),
    h('label', { class: 'btn', style: { margin: 0 } }, t('restore'), h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', onchange: async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 1e6) { alert(t('err_file_too_large')); return; } const r = store.restoreProfiles(await f.text()); alert(r.ok ? t('restored', { n: r.restored, s: r.skipped }) : t('err_' + r.code)); render(); } })),
    h('button', { class: 'danger', onclick: () => { if (confirm(t('deleteAllConfirm'))) { store.deleteAllProfiles(); render(); } } }, t('deleteAll'))));
  el.append(h('p', { class: 'small' }, t('savedPhotosNote')));
  return el;
}

// ---- boot: optional shared chart in the link fragment
async function boot() {
  const saved = (() => { try { return localStorage.getItem('fitscan.v2.lang'); } catch { return null; } })();
  const pref = (navigator.language || 'en').toLowerCase();
  setLanguage(ctx.state, saved || (pref.startsWith('zh') ? 'zh' : pref.startsWith('ms') ? 'ms' : 'en'));
  if (store.shopSaveEnabled()) ctx.charts.push(...store.listCharts());
  if (location.hash.startsWith('#chart=')) {
    try {
      const c = await decodeChart(location.hash);
      ctx.charts = [c, ...ctx.charts]; ctx.state.chartId = c.id; ctx.route = 'compare'; ctx.params = { fromLink: true };
    } catch (e) { ctx.route = 'compare'; ctx.params = { linkError: e.message }; }
    history.replaceState(null, '', location.pathname + location.search); // keep the chart out of later shares and history
  }
  render();
  document.getElementById('startup')?.remove();
  window.addEventListener('beforeunload', e => { if (ctx.dirty) { e.preventDefault(); e.returnValue = ''; } });
}
function rememberLang() { try { localStorage.setItem('fitscan.v2.lang', ctx.state.lang); } catch { /* private mode */ } }
boot();
