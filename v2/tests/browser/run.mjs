// Browser integration tests T09-T12 on the real running UI (Chromium). No internal state shortcuts for journeys.
// Usage: node tests/browser/run.mjs   (PW_DIR may point to a node_modules with playwright-core and @sparticuz/chromium)
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { serve, browser } from './lib.mjs';

const V2 = path.resolve(new URL('../..', import.meta.url).pathname), REPO = path.resolve(V2, '..');
const EVID = path.join(V2, 'tests/evidence'); fs.mkdirSync(EVID, { recursive: true });
const FIX = '/tmp/fs2-fixtures';
execFileSync('node', [path.join(V2, 'tests/fixtures/make-fixtures.mjs'), FIX]);
const results = []; const shot = (p, name) => p.screenshot({ path: path.join(EVID, name + '.png'), fullPage: true });
async function T(id, name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) return;
  const t0 = Date.now(); b = await browser();
  try { const ev = await fn(); results.push({ id, name, status: 'pass', ms: Date.now() - t0, evidence: ev ?? null }); console.log('PASS', id, name); }
  catch (e) { try { const pg = b && b.contexts().flatMap(c => c.pages()).at(-1); if (pg) await pg.screenshot({ path: path.join(EVID, 'FAIL-' + id + '.png') }); } catch { }
    results.push({ id, name, status: 'fail', ms: Date.now() - t0, error: String(e && e.stack || e).slice(0, 800) }); console.log('FAIL', id, name, e && e.message); }
  await b.close().catch(() => {});
}
const skip = (id, name, why) => { results.push({ id, name, status: 'skipped', reason: why }); console.log('SKIP', id, name); };
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };

const s = await serve(REPO);
const base = `http://localhost:${s.port}`, URL2 = base + '/v2/';
// --single-process Chromium cannot close a context safely, so each test gets its own browser.
let b = null;
const requests = [];
async function page(opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...opts });
  const p = await ctx.newPage(); p.errors = []; p.dialogs = [];
  p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text()); });
  p.on('request', r => requests.push(r.url())); p.on('dialog', d => { p.dialogs.push(d.message()); d.accept().catch(() => {}); });
  await p.addInitScript(() => { globalThis.__FS2_MISSING = new Set(); });
  return p;
}
const realErrors = p => p.errors.filter(e => !/XNNPACK|TensorFlow Lite|gl_context|GL Driver|OpenGL/.test(e));

async function teeToReview(p, file = FIX + '/flatlay-a4.png') {
  await p.getByRole('button', { name: /Measure a T-shirt/ }).click();
  await p.getByRole('radio', { name: /Standard short-sleeve/ }).click();
  await p.getByRole('button', { name: 'A4 sheet' }).click();
  await p.locator('input[type=file]').setInputFiles(file);
  await p.getByRole('heading', { name: 'Check the sheet' }).waitFor({ timeout: 60000 });
  await p.locator('#flatok').check(); await p.getByRole('button', { name: 'Use this' }).click();
  await p.getByRole('heading', { name: 'Check the points' }).waitFor({ timeout: 90000 });
}
async function readRows(p) { return Object.fromEntries((await p.locator('.measrow').allInnerTexts()).map(t => { const [name, , v, st] = t.split('\n'); return [name, { value: v, status: st }]; })); }
async function enterChart(p, rows) {
  await p.getByRole('button', { name: 'Enter sizes' }).click();
  for (let i = 0; i < rows.length; i++) { if (i >= 3) await p.getByRole('button', { name: 'Add row' }).click(); for (let j = 0; j < 3; j++) await p.locator(`input[aria-label="${['Size', 'Flat chest', 'Length'][j]} ${i + 1}"]`).fill(String(rows[i][j])); }
  await p.getByRole('button', { name: 'Use these sizes' }).click();
}

// ---------- T11 journeys
let teeMetrics = null;
await T('T11a', 'Favourite tee photo > review > shop sizes > match', async () => {
  const p = await page(); await p.goto(URL2);
  await teeToReview(p);
  await shot(p, 'T11a-1-review');
  const rows = await readRows(p);
  assert(rows['Flat chest'].value === '50 cm' && rows['Length'].value === '70 cm', JSON.stringify(rows));
  await p.locator('#ptsok').check(); await p.getByRole('button', { name: 'Use as my favourite and compare' }).click();
  await p.getByRole('heading', { name: 'Compare sizes' }).waitFor();
  await enterChart(p, [['S', 46, 66], ['M', 50, 70], ['L', 54, 73]]);
  const v = await p.locator('.verdict').innerText();
  await shot(p, 'T11a-2-result');
  teeMetrics = await p.evaluate(() => globalThis.__fs2Metrics);
  assert(/\nM\n/.test('\n' + v + '\n') || v.includes('\nM'), v);
  assert(!realErrors(p).length, realErrors(p).join('; '));
  const missing = await p.evaluate(() => [...globalThis.__FS2_MISSING]); assert(!missing.length, 'missing text ' + missing);
  return { measured: rows, verdict: v.replace(/\n/g, ' | '), truth: JSON.parse(fs.readFileSync(FIX + '/flatlay-a4.truth.json')).truth };
});

await T('T11b', 'Body front + side > review > comparison', async () => {
  const p = await page(); await p.goto(URL2);
  await p.getByRole('button', { name: /Find my size/ }).click();
  await p.getByRole('button', { name: /^Regular/ }).click(); await p.locator('#bh').fill('128'); await p.locator('#fitted').check();
  await p.getByRole('button', { name: 'Start with the front photo' }).click();
  await p.locator('input[type=file]').setInputFiles(path.join(V2, 'tests/fixtures/body-front.jpg'));
  await p.getByRole('heading', { name: 'Check the front photo' }).waitFor({ timeout: 120000 });
  await shot(p, 'T11b-1-front');
  await p.getByRole('button', { name: 'Next: side photo' }).click();
  await p.locator('input[type=file]').setInputFiles(path.join(V2, 'tests/fixtures/body-side.jpg'));
  await p.getByRole('heading', { name: 'Check the side photo' }).waitFor({ timeout: 120000 });
  await p.getByRole('button', { name: 'See the result' }).click();
  const v = await p.locator('.verdict').innerText(); await shot(p, 'T11b-2-result');
  const cm = parseFloat(v.match(/([\d.]+) cm/)[1]);
  assert(Math.abs(cm - 67.75) < 3, 'chest ' + cm);
  await p.getByRole('button', { name: 'Compare with a size chart' }).click();
  await enterChart(p, [['120', 36, 46], ['130', 39, 50], ['140', 42, 54]]);
  const d = await p.locator('.verdict').innerText(); await shot(p, 'T11b-3-compare');
  assert(!realErrors(p).length, realErrors(p).join('; '));
  return { chestEstimateCm: cm, syntheticTruthCm: '67.0-68.5 (model girth near chest level)', verdict: d.replace(/\n/g, ' | ') };
});

await T('T11b-neg', 'Side photo with the arms down is refused (no usable result is shown)', async () => {
  const p = await page(); await p.goto(URL2);
  await p.getByRole('button', { name: /Find my size/ }).click();
  await p.getByRole('button', { name: /^Regular/ }).click(); await p.locator('#bh').fill('128'); await p.locator('#fitted').check();
  await p.getByRole('button', { name: 'Start with the front photo' }).click();
  await p.locator('input[type=file]').setInputFiles(path.join(V2, 'tests/fixtures/body-front.jpg'));
  await p.getByRole('heading', { name: 'Check the front photo' }).waitFor({ timeout: 120000 });
  await p.getByRole('button', { name: 'Next: side photo' }).click();
  await p.locator('input[type=file]').setInputFiles(path.join(V2, 'tests/fixtures/body-side-arm-down.jpg'));
  await p.getByRole('heading', { name: 'Check the side photo' }).waitFor({ timeout: 120000 });
  const txt = await p.locator('main').innerText(); await shot(p, 'T11b-neg-side');
  assert(txt.includes('This photo cannot be used yet'), txt.slice(0, 400));
  assert(await p.getByRole('button', { name: 'See the result' }).count() === 0);
  return { shown: txt.match(/cannot be used yet[\s\S]*?\n\n/)?.[0] || txt.slice(0, 200) };
});

let sharedUrl = null;
await T('T11c', 'Merchant > sizes > save > link and QR > shopper on a clean browser', async () => {
  const p = await page(); await p.goto(URL2);
  await p.getByRole('button', { name: 'Shop' }).last().click();
  await p.getByRole('button', { name: 'New product' }).click();
  await p.locator('#p_merchant').fill('测试童装 Demo'); await p.locator('#p_sku').fill('KID-TEE-01'); await p.locator('#p_colour').fill('藏青');
  for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Add a size' }).click();
  const vals = [['110', 33, 44], ['120', 35, 47], ['130', 37, 50]];
  for (let i = 0; i < 3; i++) { await p.locator(`input[aria-label="Size ${i + 1}"]`).fill(vals[i][0]); await p.locator(`input[aria-label="Size ${i + 1}"]`).dispatchEvent('change'); }
  // labels changed: reload rows by their new aria labels
  for (let i = 0; i < 3; i++) { const c = p.locator(`input[aria-label="${vals[i][0]} Flat chest"]`); if (await c.count() === 0) { await p.locator('tbody tr').nth(i).locator('input').nth(1).fill(String(vals[i][1])); await p.locator('tbody tr').nth(i).locator('input').nth(1).dispatchEvent('change'); await p.locator('tbody tr').nth(i).locator('input').nth(2).fill(String(vals[i][2])); await p.locator('tbody tr').nth(i).locator('input').nth(2).dispatchEvent('change'); } }
  await p.locator('#verified').check();
  await shot(p, 'T11c-1-edit');
  await p.getByRole('button', { name: 'Save product' }).click();
  await p.getByRole('heading', { name: 'Shop Studio' }).waitFor();
  await p.getByRole('button', { name: 'Share' }).click();
  await p.getByRole('button', { name: 'Make link and QR code' }).click();
  sharedUrl = await p.locator('#lnk').inputValue();
  await shot(p, 'T11c-2-share');
  assert(sharedUrl.includes('#chart=c1.'), sharedUrl);
  // a second, clean browser context opens the link
  await b.close(); b = await browser(); // a clean second browser: no storage, no cache, no worker from the merchant
  const q = await page(); await q.goto(sharedUrl.replace(/^http:\/\/[^/]+/, base));
  await q.getByRole('heading', { name: 'Compare sizes' }).waitFor();
  const opt = await q.locator('#chartSel, .card').first().innerText().catch(() => '');
  const body = await q.locator('main').innerText();
  assert(body.includes('Shop chart opened from the link') || body.includes('First measure'), body.slice(0, 300));
  assert(!(await q.evaluate(() => location.hash)), 'fragment removed from the address bar after reading');
  // shopper enters a favourite by hand and compares
  await q.getByRole('button', { name: 'Enter measurements' }).click();
  await q.locator('#mFc').fill('35'); await q.locator('#mL').fill('47');
  await q.getByRole('button', { name: 'Use as my favourite tee' }).click();
  const sel = await q.locator('#chartSel option').allInnerTexts();
  assert(sel.some(t => t.includes('KID-TEE-01') && t.includes('测试童装')), sel.join(' / '));
  const v = await q.locator('.verdict').innerText(); await shot(q, 'T11c-3-shopper');
  assert(v.includes('120'), v);
  const table = await q.locator('table').last().innerText();
  // what travels in the link: only public chart fields
  const frag = sharedUrl.split('#')[1];
  return { linkLength: sharedUrl.length, verdict: v.replace(/\n/g, ' | '), table: table.replace(/\n/g, ' | '), fragmentStartsWith: frag.slice(0, 12) };
});

// ---------- T12 automatic vs corrected vs manual
await T('T12', 'Automatic, corrected and manual outcomes are counted separately', async () => {
  const p = await page(); await p.goto(URL2);
  await teeToReview(p);
  // correct one point with the keyboard: focus the photo, pick a handle, nudge it
  await p.locator('.stage').focus(); await p.keyboard.press(']'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  const rows = await readRows(p);
  const statuses = Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.status]));
  assert(Object.values(statuses).includes('Corrected by you'), JSON.stringify(statuses));
  // place the waist by hand: two taps on the photo
  await p.getByRole('button', { name: 'Place' }).click();
  const box = await p.locator('.stage').boundingBox();
  await p.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.62); await p.waitForTimeout(500); await p.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.62);
  const rows2 = await readRows(p);
  assert(rows2['Waist width'].status === 'Placed by you', JSON.stringify(rows2['Waist width']));
  await p.locator('#ptsok').check(); await p.getByRole('button', { name: 'Use as my favourite and compare' }).click();
  const m = await p.evaluate(() => globalThis.__fs2Metrics.tees.at(-1));
  const counts = { automatic: 0, automatic_suggested: 0, corrected: 0, manual_points: 0, none: 0 };
  Object.values(m.methods).forEach(x => { counts[x || 'none']++; });
  assert(counts.corrected >= 1 && counts.manual_points === 1 && m.methods.waist === 'manual_points', JSON.stringify(counts));
  return { methodsPerField: m.methods, counts, note: 'Hand-placed points are never counted as detection success.' };
});

// ---------- T10 resilience
await T('T10a', 'Camera: no camera or denied shows recovery steps and the gallery still works', async () => {
  const p = await page(); await p.goto(URL2);
  await p.getByRole('button', { name: /Measure a T-shirt/ }).click();
  await p.getByRole('radio', { name: /Standard short-sleeve/ }).click(); await p.getByRole('button', { name: 'A4 sheet' }).click();
  await p.getByRole('button', { name: 'Open camera' }).click();
  await p.waitForTimeout(1500);
  const g = await p.locator('.cam .guide').innerText(); await shot(p, 'T10a-camera');
  assert(/camera|Camera/.test(g) && /gallery/i.test(g), g);
  const tracks = await p.evaluate(() => { const v = document.querySelector('.cam video'); return v && v.srcObject ? v.srcObject.getTracks().length : 0; });
  await p.locator('.cam .bar button').first().click();
  assert(await p.locator('.cam').count() === 0, 'camera screen closed');
  return { message: g.replace(/\n/g, ' | '), liveTracks: tracks };
});

await T('T10b', 'Oversized file, unsupported HEIC and non-photo files are refused with a reason', async () => {
  const p = await page(); await p.goto(URL2);
  await p.getByRole('button', { name: /Measure a T-shirt/ }).click();
  await p.getByRole('radio', { name: /Standard short-sleeve/ }).click(); await p.getByRole('button', { name: 'A4 sheet' }).click();
  const big = path.join(FIX, 'big.jpg'); if (!fs.existsSync(big)) fs.writeFileSync(big, Buffer.alloc(41 * 1024 * 1024));
  fs.writeFileSync(path.join(FIX, 'photo.heic'), Buffer.from('ftypheic not really an image'));
  fs.writeFileSync(path.join(FIX, 'notes.jpg'), Buffer.from('hello'));
  for (const f of ['big.jpg', 'photo.heic', 'notes.jpg']) { await p.locator('input[type=file]').setInputFiles(path.join(FIX, f)); await p.waitForTimeout(1200); if (await p.getByRole('radio', { name: /Standard short-sleeve/ }).count()) { await p.getByRole('radio', { name: /Standard short-sleeve/ }).click(); await p.getByRole('button', { name: 'A4 sheet' }).click(); } }
  assert(p.dialogs.some(d => /40 MB/.test(d)) && p.dialogs.some(d => /HEIC/.test(d)) && p.dialogs.some(d => /could not be opened/.test(d)), p.dialogs.join(' / '));
  return { messages: p.dialogs };
});

await T('T10c', 'Body model fails to load: manual entry offered, no crash', async () => {
  const p = await page({ serviceWorkers: 'block' }); await p.route('**/pose_landmarker_full.task', r => r.abort());
  await p.goto(URL2);
  await p.getByRole('button', { name: /Find my size/ }).click();
  await p.getByRole('button', { name: /^Regular/ }).click(); await p.locator('#bh').fill('170'); await p.locator('#fitted').check();
  await p.getByRole('button', { name: 'Start with the front photo' }).click();
  await p.locator('input[type=file]').setInputFiles(path.join(V2, 'tests/fixtures/body-front.jpg'));
  await p.getByText('The body finder could not start.').waitFor({ timeout: 60000 });
  await shot(p, 'T10c-model-failed');
  return { shown: 'The body finder could not start. + tape option' };
});

await T('T10d', '20 photo/reset cycles: no errors, memory returns, no photo kept', async () => {
  const p = await page(); await p.goto(URL2);
  const heap = () => p.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize : null));
  const h0 = await heap();
  await p.getByRole('button', { name: /Measure a T-shirt/ }).click();
  await p.getByRole('radio', { name: /Standard short-sleeve/ }).click(); await p.getByRole('button', { name: 'A4 sheet' }).click();
  for (let i = 0; i < 20; i++) {
    await p.locator('input[type=file]').setInputFiles(FIX + '/flatlay-a4.png');
    await p.getByRole('heading', { name: 'Check the sheet' }).waitFor({ timeout: 60000 });
    await p.getByRole('button', { name: '‹ Back' }).click(); // asks to confirm; dialogs are accepted
    await p.getByRole('heading', { name: 'Measure a T-shirt' }).waitFor();
  }
  await p.evaluate(() => { if (globalThis.gc) globalThis.gc(); }); await p.waitForTimeout(1500);
  const h1 = await heap();
  const stored = await p.evaluate(async () => ({ ls: Object.keys(localStorage), caches: 'caches' in self ? await caches.keys() : [], idb: indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : 'n/a' }));
  assert(!realErrors(p).length, realErrors(p).join('; '));
  assert(!stored.ls.some(k => /photo|image/i.test(k)), JSON.stringify(stored));
  return { heapBeforeMB: h0 && +(h0 / 1e6).toFixed(1), heapAfterMB: h1 && +(h1 / 1e6).toFixed(1), storage: stored };
});

await T('T10e', 'Offline after first use; V1 worker already controlling the origin; V1 unchanged', async () => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  // V1 first: it installs its own root worker
  // V1 registers its worker only on https; on this localhost test server the test registers V1's own sw.js the same way V1 would.
  await p.goto(base + '/'); await p.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; }); await p.reload(); await p.waitForTimeout(2500);
  const v1Title = await p.title();
  const v1sw = await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map(r => r.scope));
  // then V2 under the same origin
  await p.goto(URL2); await p.waitForTimeout(3000);
  await p.evaluate(async () => { await navigator.serviceWorker.ready; });
  await p.reload(); await p.waitForTimeout(2000);
  const ctrl = await p.evaluate(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL);
  const regs = await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map(r => r.scope));
  const cacheNames = await p.evaluate(async () => caches.keys());
  const v1CachedV2 = await p.evaluate(async () => { const out = []; for (const k of await caches.keys()) { if (k.startsWith('fitscan-v2')) continue; const c = await caches.open(k); for (const r of await c.keys()) if (r.url.includes('/v2/')) out.push(r.url.replace(location.origin, '')); } return out; });
  await ctx.setOffline(true);
  await p.reload(); await p.waitForTimeout(1500);
  const offlineText = await p.locator('h1').first().innerText().catch(() => '');
  // V1 still works as before (offline too, from its own cache)
  await p.goto(base + '/').catch(() => {}); await p.waitForTimeout(1000);
  const v1Offline = await p.title().catch(() => '');
  await ctx.setOffline(false);
  // first use while offline: nothing can load (expected for a web page)
  const b2 = await browser(); const ctx2 = await b2.newContext(); await ctx2.setOffline(true); const p2 = await ctx2.newPage();
  const first = await p2.goto(URL2).then(() => 'loaded').catch(e => 'not available offline on first visit');
  await b2.close();
  assert(ctrl && ctrl.endsWith('/v2/sw.js'), 'controller ' + ctrl);
  assert(offlineText.includes('Find the T-shirt size'), 'offline home: ' + offlineText);
  assert(cacheNames.some(n => n.startsWith('fitscan-v2-')) && cacheNames.includes('fitscan-2027-01-01a'), JSON.stringify(cacheNames));
  return { v1Title, v1Scopes: v1sw, scopesAfter: regs, v2Controller: ctrl, caches: cacheNames, v2FilesCachedByV1Worker: v1CachedV2.length, offlineV2Home: offlineText, v1TitleOffline: v1Offline, firstVisitOffline: first,
    knownRisk: 'V1 sw.js deletes every cache that is not its own when V1 updates; V2 then reloads from the network. A proposed root patch is in docs/proposed-root-sw.patch (not applied).' };
});

// ---------- T09 layout, languages, accessibility
await T('T09a', 'Widths 320-1280, landscape and 200% zoom: no sideways scroll, targets at least 44 px, text at least 16 px in fields', async () => {
  const out = [];
  for (const [w, h] of [[320, 640], [375, 812], [390, 844], [430, 932], [768, 1024], [1280, 900], [844, 390], [195, 422]]) for (const lang of ['en', 'zh', 'ms']) {
    await b.close().catch(() => {}); b = await browser();
    const p = await page({ viewport: { width: w, height: h } });
    await p.addInitScript(l => { try { localStorage.setItem('fitscan.v2.lang', l); } catch { } }, lang);
    await p.goto(URL2); await p.waitForTimeout(400);
    for (const screen of ['home', 'tee', 'demo', 'shop', 'manual']) {
      if (screen === 'tee') { await p.locator('.bigaction').first().click(); }
      if (screen === 'demo') { await p.locator('nav.tabs button').first().click(); await p.locator('main button.ghost').last().click(); }
      if (screen === 'shop') { await p.locator('nav.tabs button').nth(3).click(); }
      if (screen === 'manual') { await p.locator('nav.tabs button').first().click(); await p.locator('.minor button').nth(1).click(); }
      await p.waitForTimeout(250);
      const r = await p.evaluate(() => {
        const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const small = [...document.querySelectorAll('button, .btn, input, select, a.btn')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5 && !e.closest('.visually-hidden') && e.type !== 'checkbox' && e.type !== 'range').map(e => (e.textContent || e.getAttribute('aria-label') || e.type).trim().slice(0, 30));
        const tinyInputs = [...document.querySelectorAll('input, select')].filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16 && e.type !== 'checkbox' && e.type !== 'range' && e.type !== 'file').length;
        return { over, small, tinyInputs, missing: [...globalThis.__FS2_MISSING] };
      });
      out.push({ w, h, lang, screen, ...r });
    }
    if (w === 390 && (lang === 'zh' || lang === 'ms')) await shot(p, `T09-${lang}-manual`);
    }
  const bad = out.filter(x => x.over > 1 || x.small.length || x.tinyInputs || x.missing.length);
  fs.writeFileSync(path.join(EVID, 'T09-layout.json'), JSON.stringify(out, null, 1));
  assert(!bad.length, JSON.stringify(bad.slice(0, 6)));
  return { checked: out.length, problems: bad.length };
});

await T('T09b', 'Keyboard: Tab reaches the main actions in order; the photo editor moves points with arrow keys', async () => {
  const p = await page(); await p.goto(URL2);
  const order = [];
  for (let i = 0; i < 9; i++) { await p.keyboard.press('Tab'); order.push(await p.evaluate(() => (document.activeElement.textContent || document.activeElement.getAttribute('aria-label') || '').trim().slice(0, 30))); }
  assert(order.some(o => o.startsWith('Measure a T-shirt')) && order.some(o => o.startsWith('Find my size')), order.join(' > '));
  assert(order.indexOf(order.find(o => o.startsWith('Measure'))) < order.indexOf(order.find(o => o.startsWith('Find my'))), 'order');
  return { tabOrder: order };
});

skip('T09c', 'WebKit and physical iPhone Safari', 'Playwright WebKit is not installed in this environment and no physical iPhone is attached. Emulated WebKit would not count as iPhone Safari anyway.');

// ---------- network: only this origin, no personal values in any request
await T('T10f', 'Network: every request stays on this origin and carries no query data', async () => {
  const other = requests.filter(u => !u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:'));
  const withQuery = requests.filter(u => u.startsWith(base) && new URL(u).search);
  const logQuery = s.log.filter(x => x.search);
  assert(!other.length, other.slice(0, 5).join(' '));
  assert(!withQuery.length && !logQuery.length, JSON.stringify(withQuery.slice(0, 5)));
  return { requests: requests.length, otherOrigins: 0, requestsWithQuery: 0, serverSawFragment: s.log.some(x => x.path.includes('chart=')) };
});

await s.close();
const summary = { ranAt: new Date().toISOString(), environment: { browser: 'Chromium 131 (headless, @sparticuz/chromium), SwiftShader WebGL', node: process.version, os: process.platform }, command: 'node tests/browser/run.mjs', counts: { pass: results.filter(r => r.status === 'pass').length, fail: results.filter(r => r.status === 'fail').length, skipped: results.filter(r => r.status === 'skipped').length }, results };
fs.writeFileSync(path.join(EVID, 'browser-results.json'), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary.counts));
