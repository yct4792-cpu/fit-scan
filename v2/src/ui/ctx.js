// Shared app context: state, translation, formatting and navigation.
import { createState } from '../core/session.js';
import { formatMm, formatDelta, unitLabel } from '../core/units.js';
import { DICT, LANGS } from './i18n.js';

export const ctx = {
  state: createState(),
  charts: [],          // charts available in this session: imported links, files, saved shop charts, demo
  favourite: null,     // { flatChest:{valueMm, definitionId, method}, length:{...}, source, outlineMetric }
  bodyResult: null,    // { chestMm, method, exploratory, heightMm, ... }
  demo: false,
  route: 'home', params: {},
  dirty: false,        // unsaved capture work in progress
  onNav: null
};

export function t(key, vars) {
  const d = DICT[ctx.state.lang] || DICT.en;
  let s = d[key] ?? DICT.en[key];
  if (s === undefined) { if (globalThis.__FS2_MISSING) globalThis.__FS2_MISSING.add(key); s = key; }
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}
export const langs = LANGS;
export const u = () => ctx.state.unit;
export const fmt = mm => formatMm(mm, u());
export const fmtU = mm => (mm === null || mm === undefined || !Number.isFinite(mm) ? t('notMeasured') : formatMm(mm, u()) + ' ' + unitLabel(u()));
export const fmtD = mm => formatDelta(mm, u()) + ' ' + unitLabel(u());
export const unitText = () => unitLabel(u());

export function nav(route, params = {}, { confirmLeave = true } = {}) {
  if (confirmLeave && ctx.dirty && route !== ctx.route && !confirm(t('leaveConfirm'))) return false;
  if (route !== ctx.route) ctx.dirty = false;
  ctx.route = route; ctx.params = params;
  if (ctx.onNav) ctx.onNav();
  return true;
}
