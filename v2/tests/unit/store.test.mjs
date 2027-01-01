// Section 09 Saved tab: opt-in, device only, no photos, delete, export and restore, unavailable storage and quota errors.
import test from 'node:test'; import assert from 'node:assert/strict';
import { SCHEMA_PROFILE } from '../../src/core/contracts.js';
function fakeStorage({ quota = Infinity, broken = false } = {}) {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), removeItem: k => m.delete(k), get size() { return [...m.values()].join('').length; }, keys: () => [...m.keys()],
    setItem: (k, v) => { if (broken) throw new Error('SecurityError'); const total = [...m.entries()].filter(([x]) => x !== k).reduce((s, [, x]) => s + x.length, 0) + String(v).length; if (total > quota) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } m.set(k, String(v)); } };
}
const prof = (id, extra = {}) => ({ schema: SCHEMA_PROFILE, id, nickname: 'Kid ' + id, savedAt: '2027-01-01T00:00:00Z', chestMm: 672, ...extra });
const load = async () => import('../../src/core/store.js?' + Math.random());

test('T09-saved: nothing is kept until saving is turned on; photos are refused; delete one and all', async () => {
  globalThis.localStorage = fakeStorage(); const st = await load();
  assert.equal(st.saveProfile(prof('a')).ok, false);
  st.setSaveEnabled(true);
  assert.equal(st.saveProfile(prof('a')).ok, true); assert.equal(st.saveProfile(prof('b')).ok, true);
  const bad = st.saveProfile(prof('c', { photo: 'data:image/png;base64,AAAA' }));
  assert.equal(bad.ok, false); assert.ok(bad.errors.includes('photos_not_allowed'));
  assert.equal(st.listProfiles().length, 2);
  st.deleteProfile('a'); assert.deepEqual(st.listProfiles().map(p => p.id), ['b']);
  st.deleteAllProfiles(); assert.equal(st.listProfiles().length, 0);
  st.saveProfile(prof('d')); st.setSaveEnabled(false); assert.equal(st.listProfiles().length, 0, 'turning saving off deletes saved profiles');
});

test('T09-saved: export and restore validate the file and skip bad entries', async () => {
  globalThis.localStorage = fakeStorage(); const st = await load(); st.setSaveEnabled(true);
  st.saveProfile(prof('a')); const file = JSON.parse(st.exportProfiles());
  file.profiles.push(prof('x', { chestMm: -5 }), prof('y', { photo: 'x' }));
  st.deleteAllProfiles();
  const r = st.restoreProfiles(JSON.stringify(file));
  assert.equal(r.ok, true); assert.equal(r.restored, 1); assert.equal(r.skipped, 2);
  assert.equal(st.restoreProfiles('not json').code, 'not_json');
  assert.equal(st.restoreProfiles('{"schema":"other"}').code, 'wrong_file');
});

test('T09-saved: private mode and full storage fail with a code, not a crash', async () => {
  globalThis.localStorage = fakeStorage({ broken: true }); let st = await load();
  assert.equal(st.storageAvailable(), false);
  assert.doesNotThrow(() => st.setSaveEnabled(true));
  globalThis.localStorage = fakeStorage({ quota: 400 }); st = await load(); st.setSaveEnabled(true);
  let last; for (let i = 0; i < 20; i++) last = st.saveProfile(prof('p' + i));
  assert.equal(last.ok, false); assert.ok(/quota|storage/.test(last.code), JSON.stringify(last));
  delete globalThis.localStorage;
});
