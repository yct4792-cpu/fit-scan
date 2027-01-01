// T10g: what happens to V2's offline copy when V1's root worker updates, with V1's current worker and with the proposed patch.
// Runs on a temporary copy of the repository, so the real root sw.js is never changed.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { serve, browser } from './lib.mjs';
const V2 = path.resolve(new URL('../..', import.meta.url).pathname), REPO = path.resolve(V2, '..');
const out = {};
for (const variant of ['current', 'patched']) {
  const root = fs.mkdtempSync('/tmp/fsroot-');
  execFileSync('bash', ['-c', `cd "${REPO}" && git ls-files -co --exclude-standard | grep -v '^v2/tests/evidence' | tar -cf - -T - | tar -xf - -C "${root}"`]);
  const s = await serve(root); const b = await browser();
  const ctx = await b.newContext(); const p = await ctx.newPage();
  const base = `http://localhost:${s.port}`;
  await p.goto(base + '/'); await p.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
  await p.goto(base + '/v2/'); await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await p.waitForTimeout(2000);
  const before = await p.evaluate(() => caches.keys());
  // release a new V1: new cache name (as V1's own comment asks), and for "patched" the proposed change
  let sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  if (variant === 'patched') { execFileSync('patch', ['-p1', '-d', root, '-i', path.join(V2, 'docs/proposed-root-sw.patch')]); sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'); }
  else fs.writeFileSync(path.join(root, 'sw.js'), sw.replace("fitscan-2027-01-01a", "fitscan-2027-01-01b"));
  await p.goto(base + '/'); await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); await r.update(); await new Promise(res => setTimeout(res, 2500)); });
  const after = await p.evaluate(() => caches.keys());
  await ctx.setOffline(true);
  await p.goto(base + '/v2/').catch(() => {}); await p.waitForTimeout(1500);
  const v2Offline = await p.locator('h1').first().innerText().catch(() => 'did not open');
  out[variant] = { cachesBefore: before, cachesAfterV1Update: after, v2OpensOfflineAfterV1Update: v2Offline };
  await b.close(); await s.close(); fs.rmSync(root, { recursive: true, force: true });
}
fs.writeFileSync(path.join(V2, 'tests/evidence/T10g-root-worker.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
