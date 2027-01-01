// Feature B: measured height plus a front and a true side photo -> chest estimate (ellipse baseline).
import { h, svg, clear, announce } from './dom.js';
import { ctx, t, nav, fmtU, unitText } from './ctx.js';
import { art } from './art.js';
import * as S from '../core/session.js';
import { analyzeView, combineViews, thumb, CHEST_FRACTION } from '../body/measure.js';
import { decodeFile, fromSource, releaseImage } from '../capture/image.js';
import { createEditor } from './editor.js';
import { openCaptureScreen } from './camera-screen.js';
import { EASE_PRESETS } from '../fit/config.js';
import { check } from './app.js';
import { speak } from './speech.js';
import { toGray, downsample } from '../geometry/raster.js';
import { robustMedian } from '../geometry/stats.js';

const shots = { front: null, side: null }; // { img, pose, analysis, hash, hair } memory only
let editor = null;

function release() { for (const k of ['front', 'side']) { if (shots[k]) releaseImage(shots[k].img); shots[k] = null; } if (editor) { editor.destroy(); editor = null; } }
const back = fn => h('button', { class: 'ghost', onclick: fn }, '‹ ' + t('back'));

export function bodyScreen(render) {
  if (editor) { editor.destroy(); editor = null; }
  const step = ctx.params.step || 'setup';
  if ((step === 'review' || step === 'result') && !shots.front) return setup(render);
  if (step === 'front' || step === 'side') return capture(render, step);
  if (step === 'review') return reviewView(render, ctx.params.view);
  if (step === 'result') return result(render);
  return setup(render);
}

function setup(render) {
  const b = ctx.state.body;
  const el = h('div', {}, back(() => nav('home')), h('h1', {}, t('bodyTitle')), h('p', { class: 'sub' }, t('bodySub')));
  el.append(h('h2', {}, t('whoMeasured')), h('div', { class: 'seg', role: 'group' }, [['adult', t('adult')], ['child', t('childGuardian')]].map(([v, l]) => h('button', { 'aria-pressed': String(b.subject === v), onclick: () => { if (b.subject !== v) { release(); S.bodySwitchSubject(ctx.state, v); } render(); } }, l))));
  if (b.subject === 'child') el.append(h('div', { class: 'note warn' }, h('b', {}, t('childNoteTitle')), t('childNote'), h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { onclick: () => nav('tee') }, t('actTee')), h('button', { onclick: () => nav('manual') }, t('actManual')))));
  el.append(h('label', { for: 'bh' }, t('heightLabel')), h('div', { class: 'inputunit' }, h('input', { id: 'bh', inputmode: 'decimal', value: b.heightText ?? (b.heightMm ? +(b.heightMm / (ctx.state.unit === 'in' ? 25.4 : 10)).toFixed(1) : ''), oninput: e => { b.heightText = e.target.value; } }), h('span', {}, unitText())), h('div', { id: 'bh-err', class: 'small', role: 'alert' }), h('p', { class: 'small' }, t('heightHelp')));
  el.append(h('h2', {}, t('fitWanted')), h('p', { class: 'small' }, t('easeAssumption')));
  const fits = h('div', { class: 'stack' });
  for (const k of Object.keys(EASE_PRESETS)) { if (k === 'growing' && b.subject !== 'child') continue; fits.append(h('button', { 'aria-pressed': String(b.fit === k), class: b.fit === k ? 'primary' : '', style: { width: '100%', justifyContent: 'space-between' }, onclick: () => { b.fit = k; b.revision++; render(); } }, h('span', {}, t('fit_' + k)), h('span', { class: 'small', style: { color: 'inherit' } }, t('easeRange', { a: fmtU(EASE_PRESETS[k].minMm), b: fmtU(EASE_PRESETS[k].maxMm) })))); }
  el.append(fits);
  el.append(h('label', { for: 'bpl' }, t('b_prefLen') + ' ' + t('optional')), h('div', { class: 'inputunit' }, h('input', { id: 'bpl', inputmode: 'decimal', value: b.prefText ?? (b.preferredLengthMm ? +(b.preferredLengthMm / (ctx.state.unit === 'in' ? 25.4 : 10)).toFixed(1) : ''), oninput: e => { b.prefText = e.target.value; } }), h('span', {}, unitText())), h('div', { id: 'bpl-err', class: 'small', role: 'alert' }), h('p', { class: 'small' }, t('prefLenHelp')));
  const fitted = h('input', { type: 'checkbox', id: 'fitted', checked: b.fitted === true || b.fittedDraft === true, onchange: e => { b.fittedDraft = e.target.checked; } });
  el.append(h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center', minHeight: '44px' } }, fitted, t('fittedConfirm')));
  el.append(h('h2', {}, t('howToBody')), h('ol', {}, ['btip1', 'btip2', 'btip3', 'btip4', 'btip5'].map(k => h('li', {}, t(k)))));
  el.append(h('button', { class: 'primary', style: { width: '100%', marginTop: '12px' }, onclick: () => {
    const hh = check('bh', 'height'); if (!hh) return;
    const pl = check('bpl', 'garmentLength', true); if (pl === false) return;
    if (!b.fit) { alert(t('chooseFit')); return; }
    if (!fitted.checked) { alert(t('fittedNeeded')); fitted.focus(); return; }
    if (hh !== b.heightMm) S.bodySetHeight(ctx.state, hh);
    b.preferredLengthMm = pl; b.fitted = true; ctx.dirty = true;
    nav('body', { step: 'front' });
  } }, t('startFront')));
  el.append(h('p', { class: 'small' }, t('photoPrivacy')));
  return el;
}

function capture(render, view) {
  const el = h('div', {}, back(() => nav('body', { step: view === 'side' ? 'review' : 'setup', view: 'front' }, { confirmLeave: false })), h('h1', {}, t(view === 'front' ? 'frontTitle' : 'sideTitle')));
  el.append(svg(view === 'front' ? art.bodyFront : art.bodySide));
  el.querySelector('svg').classList.add('illo'); el.querySelector('svg').style.maxWidth = '140px';
  el.append(h('p', { class: 'sub' }, t(view === 'front' ? 'frontHow' : 'sideHow')));
  const fileIn = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await analyse(view, await decodeFile(f), render); } catch (err) { alert(t('img_' + (err.code || 'cannot_decode'))); } } });
  el.append(h('div', { class: 'stack' },
    h('button', { class: 'primary', style: { width: '100%' }, onclick: () => openCaptureScreen({ mode: 'body', guide: t(view === 'front' ? 'camGuideFront' : 'camGuideSide'), onCapture: async c => { try { await analyse(view, fromSource(c, c.width, c.height), render); } catch (err) { alert(t('img_' + (err.code || 'cannot_decode'))); } }, onGallery: () => fileIn.click(), onHelp: () => alert(t(view === 'front' ? 'frontHow' : 'sideHow')) }) }, t('openCamera')),
    h('label', { class: 'btn', style: { width: '100%' } }, t('choosePhoto'), fileIn),
    h('button', { style: { width: '100%' }, onclick: () => nav('manual') }, t('useTapeInstead'))));
  speak(t(view === 'front' ? 'frontHow' : 'sideHow'));
  return el;
}

async function analyse(view, img, render) {
  const root = document.getElementById('app'); clear(root);
  const status = h('div', { class: 'busy', role: 'status', style: { padding: '40px 0' } }, h('div', { class: 'spin' }), t('loadingBodyModel'));
  root.append(status);
  const tok = S.beginJob(ctx.state, 'body');
  let pose;
  try {
    const { detectPose } = await import('../body/pose.js');
    pose = await detectPose(img.canvas);
  } catch (e) { console.error(e); clear(root); root.append(h('div', { class: 'note bad', role: 'alert' }, h('b', {}, t('modelFailed')), t('modelFailedFix')), h('button', { onclick: () => nav('manual', {}, { confirmLeave: false }) }, t('useTapeInstead'))); return; }
  if (!S.isCurrent(ctx.state, tok)) return; // person or session changed while the model ran
  const level = ctx.state.body.level ?? CHEST_FRACTION;
  const analysis = pose.mask ? analyzeView({ mask: pose.mask, lm: pose.lm, poses: pose.poses, view, level }) : { ok: false, problems: [pose.poses ? 'no_mask' : 'no_person'] };
  const g = toGray(downsample(img.data, 64).img);
  let hair = null;
  if (view === 'front' && pose.lm) { try { const { hairMask } = await import('../body/pose.js'); hair = await hairMask(img.canvas, pose.lm); } catch { hair = null; } }
  if (!S.isCurrent(ctx.state, tok)) return;
  if (shots[view]) releaseImage(shots[view].img);
  shots[view] = { img, pose, analysis, hash: thumb(g), hair };
  S.bodyAcceptAnalysis(ctx.state, tok, view, { ok: analysis.ok, problems: analysis.problems });
  nav('body', { step: 'review', view }, { confirmLeave: false });
}

function outlineOverlay(shot) {
  return (c, v) => {
    const m = shot.pose.mask; if (!m) return;
    if (!shot._edge) { // edge pixels of the person mask, computed once
      const pts = []; const W = m.width, H = m.height, d = m.data;
      for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) { const a = d[y * W + x] > 0.5; if (a && (d[y * W + x - 2] <= 0.5 || d[y * W + x + 2] <= 0.5 || d[(y - 2) * W + x] <= 0.5 || d[(y + 2) * W + x] <= 0.5)) pts.push([x, y]); }
      shot._edge = pts;
    }
    c.fillStyle = '#c6f064';
    const r = Math.max(1, v.scale * v.dpr);
    for (const p of shot._edge) { const s = v.toBacking(p); c.fillRect(s[0] - r / 2, s[1] - r / 2, r, r); }
    if (shot.hair && shot.hair.data) { // hair pixels in purple: shown so you can judge the hair allowance
      const hm = shot.hair, k = hm.box.size / hm.w; c.fillStyle = '#bf5af288';
      for (let y = 0; y < hm.h; y += 2) for (let x = 0; x < hm.w; x += 2) if (hm.data[y * hm.w + x] === 1) { const s = v.toBacking([hm.box.x0 + x * k, hm.box.y0 + y * k]); c.fillRect(s[0], s[1], Math.max(1, 2 * k * v.scale * v.dpr), Math.max(1, 2 * k * v.scale * v.dpr)); }
    }
  };
}

function levelY(a, frac) { const lm = a.lm; const sh = (lm[11].y + lm[12].y) / 2, hp = (lm[23].y + lm[24].y) / 2; return sh + frac * (hp - sh); }

function reviewView(render, view) {
  const shot = shots[view], a = shot.analysis;
  const el = h('div', {}, back(() => nav('body', { step: view }, { confirmLeave: false })), h('h1', {}, t(view === 'front' ? 'frontCheck' : 'sideCheck')));
  const lm = shot.pose.lm;
  const frac = ctx.state.body.level ?? CHEST_FRACTION;
  if (lm && a.chestY !== undefined) {
    let y = levelY({ lm }, frac);
    editor = createEditor({
      image: shot.img.canvas, ariaLabel: t('chestLine'),
      handles: () => [{ id: 'lvl', p: [a.midX, y], kind: 'level', label: t('chestLine') }],
      segments: () => [{ a: [a.midX - a.widthPx / 2 - 40, y], b: [a.midX + a.widthPx / 2 + 40, y], kind: 'detected' }],
      onMove: (id, p) => { y = p[1]; },
      onEnd: () => { const sh = (lm[11].y + lm[12].y) / 2, hp = (lm[23].y + lm[24].y) / 2; const f = Math.max(0.1, Math.min(0.7, (y - sh) / (hp - sh))); ctx.state.body.level = f; reanalyse(); render(); },
      overlay: outlineOverlay(shot)
    });
    el.append(editor.el, h('p', { class: 'small' }, t('chestLineHelp')));
  }
  if (a.problems && a.problems.length) el.append(h('div', { class: 'note bad', role: 'alert' }, h('b', {}, t('viewProblems')), h('ul', {}, a.problems.map(p => h('li', {}, t('p_' + p))))));
  else el.append(h('div', { class: 'note good' }, t('viewLooksGood')));
  if (a.flags && a.flags.length) el.append(h('div', { class: 'note warn' }, h('ul', {}, a.flags.map(p => h('li', {}, t('p_' + p))))));
  el.append(h('div', { class: 'stack' },
    a.ok ? h('button', { class: 'primary', style: { width: '100%' }, onclick: () => nav('body', { step: view === 'front' ? 'side' : 'result' }, { confirmLeave: false }) }, view === 'front' ? t('nextSide') : t('seeResult')) : null,
    h('button', { style: { width: '100%' }, onclick: () => { releaseImage(shot.img); shots[view] = null; S.bodySetView(ctx.state, view, null); nav('body', { step: view }, { confirmLeave: false }); } }, t('retake')),
    h('button', { style: { width: '100%' }, onclick: () => nav('manual') }, t('useTapeInstead'))));
  return el;
}

function reanalyse() {
  const level = ctx.state.body.level ?? CHEST_FRACTION;
  for (const k of ['front', 'side']) { const s = shots[k]; if (s && s.pose.mask) s.analysis = analyzeView({ mask: s.pose.mask, lm: s.pose.lm, poses: s.pose.poses, view: k, level }); }
  ctx.state.body.revision++;
}

function result(render) {
  const b = ctx.state.body;
  if (!shots.side) return capture(render, 'side');
  reanalyse();
  const c = combineViews(shots.front.analysis, shots.side.analysis, { heightMm: b.heightMm, hairMm: b.hairMm, fittedClothing: b.fitted, subject: b.subject, hashes: { front: shots.front.hash, side: shots.side.hash } });
  const el = h('div', {}, back(() => nav('body', { step: 'review', view: 'side' }, { confirmLeave: false })), h('h1', {}, t('bodyResult')));
  if (!c.ok) {
    el.append(h('div', { class: 'verdict check' }, h('div', { class: 'lbl' }, t('needOneCheck')), h('div', { class: 'size' }, t('cannotMeasure'))), h('div', { class: 'note bad' }, h('ul', {}, c.problems.map(p => h('li', {}, t('p_' + p.replace(/^(front|side):/, '')) + (p.includes(':') ? ' (' + t(p.split(':')[0]) + ')' : ''))))));
    el.append(h('div', { class: 'stack' }, h('button', { class: 'primary', onclick: () => { release(); S.bodySetView(ctx.state, 'front', null); S.bodySetView(ctx.state, 'side', null); nav('body', { step: 'front' }, { confirmLeave: false }); } }, t('retakeBoth')), h('button', { onclick: () => nav('manual') }, t('useTapeInstead'))));
    return el;
  }
  const rep = b.repeats.length ? robustMedian([...b.repeats, c.chestMm], 30) : null;
  const chest = rep ? rep.value : c.chestMm;
  el.append(h('div', { class: 'verdict' }, h('div', { class: 'lbl' }, t('chestEstimate') + (b.subject === 'child' ? ' · ' + t('exploratory') : '')), h('div', { class: 'size' }, fmtU(chest)), h('p', {}, t('chestHow', { w: fmtU(c.widthMm), d: fmtU(c.depthMm) }))));
  if (rep) el.append(h('div', { class: 'note' + (rep.warning ? ' warn' : '') }, t('repeatMedian', { n: rep.n }), rep.warning ? h('div', {}, t('repeatsDisagree')) : null));
  el.append(h('div', { class: 'note' }, t('bodyUncertainty', { s: fmtU(c.sensitivityMm) })));
  // explicit hair allowance
  el.append(h('h2', {}, t('hairTitle')), h('p', { class: 'small' }, t('hairHelp')),
    h('div', { class: 'row' }, h('button', { 'aria-label': t('less'), onclick: () => { S.bodySetHair(ctx.state, Math.max(0, b.hairMm - 5)); render(); } }, '−'), h('div', { style: { textAlign: 'center', fontWeight: 700, fontSize: '20px' }, 'aria-live': 'polite' }, fmtU(b.hairMm)), h('button', { 'aria-label': t('more'), onclick: () => { S.bodySetHair(ctx.state, Math.min(60, b.hairMm + 5)); render(); } }, '+')));
  editor = createEditor({ image: shots.front.img.canvas, ariaLabel: t('frontCheck'), handles: () => [], segments: () => [{ a: [shots.front.analysis.midX - shots.front.analysis.widthPx / 2, shots.front.analysis.chestY], b: [shots.front.analysis.midX + shots.front.analysis.widthPx / 2, shots.front.analysis.chestY], kind: 'detected', label: fmtU(c.widthMm) }], overlay: outlineOverlay(shots.front) });
  el.append(editor.el);
  // tape override
  el.append(h('h2', {}, t('tapeOverride')), h('label', { for: 'tape' }, t('b_chest')), h('div', { class: 'inputunit' }, h('input', { id: 'tape', inputmode: 'decimal' }), h('span', {}, unitText())), h('div', { id: 'tape-err', class: 'small', role: 'alert' }));
  el.append(h('div', { class: 'stack', style: { marginTop: '12px' } },
    h('button', { class: 'primary', style: { width: '100%' }, onclick: () => {
      const tape = check('tape', 'bodyCircumference', true); if (tape === false) return;
      ctx.bodyResult = tape ? { chestMm: tape, method: 'tape', photoChestMm: chest, source: 'tape' } : { chestMm: chest, method: 'automatic', widthMm: c.widthMm, depthMm: c.depthMm, exploratory: b.subject === 'child', repeats: rep ? rep.n : 1, warning: rep && rep.warning, source: 'photos' };
      Object.assign(ctx.bodyResult, { heightMm: b.heightMm, preferredLengthMm: b.preferredLengthMm, ease: EASE_PRESETS[b.fit] && { ...EASE_PRESETS[b.fit], source: 'preset_' + b.fit }, subject: b.subject });
      ctx.state.target = 'body'; ctx.dirty = false; nav('compare', {}, { confirmLeave: false });
    } }, t('compareSizes')),
    h('button', { style: { width: '100%' }, onclick: () => { S.bodyAddRepeat(ctx.state, c.chestMm); release(); nav('body', { step: 'front' }, { confirmLeave: false }); announce(t('repeatAdded')); } }, t('takeAnotherPair')),
    h('button', { style: { width: '100%' }, onclick: () => { if (confirm(t('retakeConfirm'))) { release(); S.bodySwitchSubject(ctx.state, b.subject); nav('body', {}, { confirmLeave: false }); } } }, t('startOver'))));
  el.append(h('p', { class: 'small' }, t('bodyBias')));
  return el;
}

export function releaseBody() { release(); }
