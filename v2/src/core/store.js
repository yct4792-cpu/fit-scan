// Device-only storage, used only after the person turns it on. Numbers and charts only: never photos.
import { SCHEMA_PROFILE, validateChart } from './contracts.js';

const K = { optin: 'fitscan.v2.saveOptIn', profiles: 'fitscan.v2.profiles', shopOptin: 'fitscan.v2.shopOptIn', charts: 'fitscan.v2.charts' };

function ls() { try { const s = globalThis.localStorage; const t = '__fs2'; s.setItem(t, '1'); s.removeItem(t); return s; } catch { return null; } }
export function storageAvailable() { return !!ls(); }
function read(key, fallback) { const s = ls(); if (!s) return fallback; try { const v = JSON.parse(s.getItem(key)); return v ?? fallback; } catch { return fallback; } }
function write(key, value) {
  const s = ls(); if (!s) return { ok: false, code: 'storage_unavailable' };
  try { s.setItem(key, JSON.stringify(value)); return { ok: true }; } catch (e) { return { ok: false, code: /quota/i.test(e.name + e.message) ? 'storage_full' : 'storage_error' }; }
}

export const saveEnabled = () => read(K.optin, false) === true;
export const setSaveEnabled = on => (on ? write(K.optin, true) : (deleteAllProfiles(), write(K.optin, false)));
export const shopSaveEnabled = () => read(K.shopOptin, false) === true;
export const setShopSaveEnabled = on => write(K.shopOptin, !!on);

/** A profile holds a nickname and confirmed numbers with their date, unit and source. */
export function validateProfile(p) {
  const errors = [];
  if (!p || p.schema !== SCHEMA_PROFILE) errors.push('schema');
  if (!p || typeof p.nickname !== 'string' || !p.nickname.trim() || p.nickname.length > 40) errors.push('nickname');
  if (!p || typeof p.id !== 'string') errors.push('id');
  const okNum = v => v === null || v === undefined || (Number.isFinite(v) && v > 0 && v < 3000);
  for (const k of ['chestMm', 'heightMm', 'preferredLengthMm']) if (p && !okNum(p[k])) errors.push(k);
  if (p && p.favourite) for (const [k, v] of Object.entries(p.favourite)) if (!(v && okNum(v.valueMm) && typeof v.definitionId === 'string')) errors.push('favourite.' + k);
  if (p && p.photo !== undefined) errors.push('photos_not_allowed');
  return errors;
}
export function listProfiles() { return read(K.profiles, []).filter(p => !validateProfile(p).length); }
export function saveProfile(p) {
  if (!saveEnabled()) return { ok: false, code: 'not_enabled' };
  const e = validateProfile(p); if (e.length) return { ok: false, code: 'invalid', errors: e };
  const all = listProfiles().filter(x => x.id !== p.id); all.push(p); return write(K.profiles, all);
}
export function deleteProfile(id) { return write(K.profiles, listProfiles().filter(p => p.id !== id)); }
export function deleteAllProfiles() { const s = ls(); if (s) try { s.removeItem(K.profiles); } catch { /* ignore */ } return { ok: true }; }
export function exportProfiles() { return JSON.stringify({ schema: 'fitscan.profiles-export/1', exportedAt: new Date().toISOString(), profiles: listProfiles() }, null, 1); }
export function restoreProfiles(text) {
  let d; try { d = JSON.parse(text); } catch { return { ok: false, code: 'not_json' }; }
  if (!d || d.schema !== 'fitscan.profiles-export/1' || !Array.isArray(d.profiles)) return { ok: false, code: 'wrong_file' };
  const good = d.profiles.filter(p => !validateProfile(p).length), bad = d.profiles.length - good.length;
  if (!saveEnabled()) return { ok: false, code: 'not_enabled' };
  const r = write(K.profiles, good); return { ...r, restored: good.length, skipped: bad };
}

export function listCharts() { return read(K.charts, []).filter(c => validateChart(c).ok); }
export function saveChart(c) { if (!shopSaveEnabled()) return { ok: false, code: 'not_enabled' }; const all = listCharts().filter(x => x.id !== c.id); all.push(c); return write(K.charts, all); }
export function deleteChart(id) { return write(K.charts, listCharts().filter(c => c.id !== id)); }
