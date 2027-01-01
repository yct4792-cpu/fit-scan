// Feature A: photograph a T-shirt beside an A4 sheet (or on the shop mat), confirm points, get nine measurements.
import { h, svg, clear, announce } from './dom.js';
import { ctx, t, nav, fmtU } from './ctx.js';
import { art } from './art.js';
import { CUTS, GARMENT_DEFS } from '../garment/defs.js';
import { MEASURES, measureAll, axisFrom } from '../garment/measure.js';
import { calibrateFromPaper, cornerSensitivity, extrapolation, apply } from '../geometry/homography.js';
import { decodeFile, fromSource, releaseImage } from '../capture/image.js';
import * as S from '../core/session.js';
import { createEditor } from './editor.js';
import { openCaptureScreen } from './camera-screen.js';
import { run as work } from './work.js';
import { speak } from './speech.js';

let image = null;      // decoded photo for the current capture (memory only)
let editor = null;
let proposals = [];
let placing = null;    // { key, pts: [] } while placing a pair by hand
let selectedKey = 'flatChest';
export const metrics = globalThis.__fs2Metrics = globalThis.__fs2Metrics || { tees: [] };

function steps(n) { return h('div', { class: 'steps', 'aria-label': t('stepOf', { n, m: 3 }) }, [1, 2, 3].map(i => h('i', { class: i <= n ? 'on' : '' }))); }
function back(to) { return h('button', { class: 'ghost', onclick: () => to() }, '‹ ' + t('back')); }
function resetPhoto() { if (editor) { editor.destroy(); editor = null; } releaseImage(image); image = null; proposals = []; placing = null; }

export function teeScreen(render) {
  const st = ctx.state.tee, step = ctx.params.step || 'guide';
  if (editor) { editor.destroy(); editor = null; }
  if (step !== 'guide' && !image) return guide(render); // the photo lives in memory only
  if (step === 'reference') return reference(render);
  if (step === 'review') return review(render);
  return guide(render);
}

function guide(render) {
  const st = ctx.state.tee;
  const el = h('div', {}, back(() => nav(st.kind === S.KINDS.SELLER ? 'shop' : 'home')), steps(1), h('h1', {}, t('teeTitle')));
  if (ctx.demo) el.append(h('div', { class: 'demo-banner' }, t('demoBanner')));
  if (st.kind === S.KINDS.SELLER) el.append(h('div', { class: 'note' }, t('teeForShop', { label: st.sizeLabel || '' })));
  el.append(h('h2', {}, t('whichCut')));
  const cuts = h('div', { class: 'stack', role: 'radiogroup', 'aria-label': t('whichCut') });
  for (const [id, c] of Object.entries(CUTS)) cuts.append(h('button', { role: 'radio', 'aria-checked': String(st.cut === id), class: st.cut === id ? 'primary' : '', style: { width: '100%', justifyContent: 'flex-start' }, onclick: () => { S.teeSetCut(ctx.state, id); render(); } }, c[ctx.state.lang] || c.en));
  el.append(cuts);
  if (st.cut && !CUTS[st.cut].auto) el.append(h('div', { class: 'note warn' }, t('cutManualOnly')));
  el.append(h('h2', {}, t('whichPaper')));
  el.append(h('div', { class: 'seg', role: 'group', 'aria-label': t('whichPaper') }, [['A4', t('paperA4')], ['Letter', t('paperLetter')], ['mat', t('paperMat')]].map(([v, l]) => h('button', { 'aria-pressed': String(st.paper === v && st.paperChosen), onclick: () => { st.paper = v; st.paperChosen = true; render(); } }, l))));
  if (st.paper === 'mat' && st.paperChosen) el.append(h('div', { class: 'note' }, t('matHelp'), ' ', h('a', { href: 'mat/fitscan-mat-A3.svg', download: '' }, 'A3'), ' · ', h('a', { href: 'mat/fitscan-mat-A1.svg', download: '' }, 'A1')));
  el.append(h('h2', {}, t('howToPhoto')), h('ol', {}, ['tip1', 'tip2', 'tip3', 'tip4'].map(k => h('li', {}, t(k)))));
  el.append(h('div', { class: 'ba' },
    h('figure', {}, svg(art.flatGood), h('figcaption', {}, '✓ ' + t('exGood'))),
    h('figure', {}, svg(art.flatCrop), h('figcaption', {}, '✕ ' + t('exCrop'))),
    h('figure', {}, svg(art.flatNoSheet), h('figcaption', {}, '✕ ' + t('exNoSheet'))),
    h('figure', {}, svg(art.flatAngle), h('figcaption', {}, '✕ ' + t('exAngle')))));
  const ready = st.cut && st.paperChosen;
  const fileIn = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromFile(f, render); } });
  el.append(h('div', { class: 'stack', style: { marginTop: '16px' } },
    !ready ? h('p', { class: 'small', role: 'status' }, t('chooseCutPaperFirst')) : null,
    h('button', { class: 'primary', style: { width: '100%' }, disabled: !ready, onclick: () => openCaptureScreen({ mode: 'tee', guide: t('camGuideTee'), onCapture: c => fromCanvas(c, render), onGallery: () => fileIn.click(), onHelp: () => alert(t('tip1') + '\n' + t('tip2') + '\n' + t('tip3')) }) }, t('openCamera')),
    h('label', { class: 'btn', style: { width: '100%', opacity: ready ? 1 : 0.45, pointerEvents: ready ? 'auto' : 'none' } }, t('choosePhoto'), fileIn),
    h('button', { style: { width: '100%' }, onclick: () => nav('manual') }, t('typeInstead'))));
  el.append(h('p', { class: 'small' }, t('photoPrivacy')));
  return el;
}

async function fromFile(f, render) {
  busy(t('readingPhoto'));
  try { const img = await decodeFile(f); await accept(img, render); }
  catch (e) { nav('tee', { step: 'guide', error: e.code || 'cannot_decode' }, { confirmLeave: false }); alert(t('img_' + (e.code || 'cannot_decode'))); }
}
async function fromCanvas(c, render) { busy(t('readingPhoto')); try { const img = fromSource(c, c.width, c.height); c.width = 1; await accept(img, render); } catch (e) { alert(t('img_' + (e.code || 'cannot_decode'))); nav('tee', {}, { confirmLeave: false }); } }

function busy(text) { const root = document.getElementById('app'); clear(root); root.append(h('div', { class: 'busy', role: 'status', style: { padding: '40px 0' } }, h('div', { class: 'spin' }), text)); }

async function accept(img, render) {
  resetPhoto(); image = img;
  const st = ctx.state.tee, kind = st.kind, cut = st.cut, paper = st.paper, sizeLabel = st.sizeLabel, matScale = st.matScale;
  S.teeSetPhoto(ctx.state, { width: img.width, height: img.height }); Object.assign(ctx.state.tee, { kind, cut, paper, paperChosen: true, sizeLabel, matScale });
  ctx.dirty = true;
  const tok = S.beginJob(ctx.state, 'tee');
  busy(t('findingSheet'));
  let cands = [];
  if (paper === 'mat') cands = await findMat(img);
  else { try { cands = await work({ op: 'paper', img: img.data, paper }); } catch { cands = []; } }
  if (!S.isCurrent(ctx.state, tok)) return; // a newer photo arrived
  proposals = cands;
  const c = cands[0];
  if (c) { const q = c.quad, o = c.orientation || 'portrait'; S.teeSetReference(ctx.state, q, paper === 'mat' ? 'mat' : paper, o, paper === 'mat' ? c.cal : calibrateFromPaper(q, { paper, orientation: o, imgW: img.width, imgH: img.height, minSidePx: 60 })); ctx.state.tee.refSource = paper === 'mat' ? 'mat' : 'auto'; ctx.state.tee.refProblems = c.problems || []; }
  else { ctx.state.tee.quad = null; ctx.state.tee.refSource = 'manual'; ctx.state.tee.refProblems = ['no_reference']; }
  nav('tee', { step: 'reference' }, { confirmLeave: false });
}

async function findMat(img) {
  await loadAruco();
  const { MATS, calibrateFromMarkers } = await import('../garment/mat.js');
  const det = new globalThis.AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12', maxHammingDistance: 3 }).detect(img.data);
  const markers = det.map(m => ({ id: m.id, corners: m.corners.map(c => [c.x, c.y]) }));
  const printScale = ctx.state.tee.matScale ?? null;
  for (const mat of [MATS.A1, MATS.A3]) {
    const cal = calibrateFromMarkers(markers, mat, printScale);
    if (cal.H) return [{ quad: null, cal: { ...cal, paper: 'mat', orientation: 'portrait' }, problems: cal.problems, markers }];
  }
  return [];
}
function loadAruco() {
  if (globalThis.AR) return Promise.resolve();
  const add = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); });
  return add(new URL('../../vendor/js-aruco2/cv.js', import.meta.url).href).then(() => add(new URL('../../vendor/js-aruco2/aruco.js', import.meta.url).href));
}

const CORNER_LABELS = ['cornerTL', 'cornerTR', 'cornerBR', 'cornerBL'];
function calib(q, paper, o) { return calibrateFromPaper(q, { paper, orientation: o, imgW: image.width, imgH: image.height, minSidePx: 60 }); }

function reference(render) {
  const st = ctx.state.tee;
  const el = h('div', {}, back(() => { if (confirm(t('retakeConfirm'))) { resetPhoto(); ctx.dirty = false; nav('tee', {}, { confirmLeave: false }); } }), steps(2), h('h1', {}, st.paper === 'mat' ? t('refTitleMat') : t('refTitle')));
  if (st.paper === 'mat') return matReference(el, render);
  const manual = !st.quad;
  el.append(h('p', { class: 'sub', role: 'status' }, manual ? t('refManual', { c: t(CORNER_LABELS[(st.manualCorners || []).length] || 'cornerTL') }) : t('refCheck')));
  const handles = () => (st.quad || st.manualCorners || []).map((p, i) => ({ id: 'c' + i, p, kind: 'corner', label: String(i + 1) }));
  editor = createEditor({
    image: image.canvas, ariaLabel: t('refTitle'), handles,
    segments: () => { const q = st.quad || st.manualCorners || []; return q.map((p, i) => (i + 1 < q.length || q.length === 4 ? { a: p, b: q[(i + 1) % q.length], kind: 'detected' } : null)).filter(Boolean); },
    onMove: (id, p) => { const q = (st.quad || st.manualCorners).map(x => x.slice()); q[+id.slice(1)] = p; if (st.quad) { st.quad = q; } else st.manualCorners = q; },
    onEnd: () => { if (st.quad) { S.teeSetReference(ctx.state, st.quad, st.paper, st.orientation, calib(st.quad, st.paper, st.orientation)); st.refSource = st.refSource === 'auto' ? 'auto_corrected' : st.refSource; render(); } },
    onTap: p => { if (st.quad) return; st.manualCorners = [...(st.manualCorners || []), p]; if (st.manualCorners.length === 4) { const q = st.manualCorners; st.manualCorners = null; S.teeSetReference(ctx.state, q, st.paper, 'portrait', calib(q, st.paper, 'portrait')); st.refSource = 'manual'; } render(); }
  });
  el.append(editor.el, tools(render, true));
  if (st.quad) {
    const cal = st.calibration || { problems: ['need_four_points'] };
    const probs = [...new Set([...(cal.problems || []), ...(st.refSource === 'auto' ? st.refProblems || [] : []), ...(cal.warnings || [])])];
    el.append(h('h2', {}, t('orientation')), h('div', { class: 'seg', role: 'group' }, [['portrait', t('portrait')], ['landscape', t('landscape')]].map(([v, l]) => h('button', { 'aria-pressed': String(st.orientation === v), onclick: () => { S.teeSetReference(ctx.state, st.quad, st.paper, v, calib(st.quad, st.paper, v)); render(); } }, l))));
    el.append(h('p', { class: 'small' }, t('orientationHelp')));
    if (probs.length) el.append(h('div', { class: 'note ' + (cal.H ? 'warn' : 'bad'), role: 'alert' }, h('b', {}, cal.H ? t('refCheckThese') : t('refCannotUse')), h('ul', {}, probs.map(p => h('li', {}, t('p_' + p))))));
    else el.append(h('div', { class: 'note good' }, t('refLooksGood', { src: t('src_' + st.refSource) })));
    if (proposals.length > 1) el.append(h('button', { onclick: () => { proposals.push(proposals.shift()); const c = proposals[0]; S.teeSetReference(ctx.state, c.quad, st.paper, c.orientation, calib(c.quad, st.paper, c.orientation)); st.refProblems = c.problems; st.refSource = 'auto'; render(); } }, t('nextProposal')));
    const flat = h('input', { type: 'checkbox', id: 'flatok' });
    el.append(h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center', minHeight: '44px' } }, flat, t('sheetConfirm', { paper: st.paper === 'Letter' ? t('paperLetter') : t('paperA4') })));
    el.append(h('div', { class: 'row', style: { marginTop: '8px' } },
      h('button', { onclick: () => { S.teeSetReference(ctx.state, null, st.paper, st.orientation, null); st.quad = null; st.manualCorners = []; st.refSource = 'manual'; render(); } }, t('placeCornersMyself')),
      h('button', { class: 'primary', disabled: !cal.H, onclick: () => { if (!flat.checked) { flat.focus(); announce(t('sheetConfirmNeeded')); alert(t('sheetConfirmNeeded')); return; } startGarment(render); } }, t('useSheet'))));
  }
  return el;
}

function matReference(el, render) {
  const st = ctx.state.tee, cal = st.calibration;
  const scaleIn = h('input', { id: 'matcheck', inputmode: 'decimal', value: st.matMeasured || '' });
  el.append(h('p', { class: 'sub' }, t('matCheckHelp')));
  if (cal) el.append(h('div', { class: 'note ' + (cal.problems.some(p => p !== 'print_scale_not_checked') ? 'warn' : 'good') },
    h('b', {}, t('matFound', { n: cal.found.length })), t('matHoldout', { rms: cal.rmsMm.toFixed(1), hold: cal.holdoutMm === null ? '—' : cal.holdoutMm.toFixed(1) }), cal.problems.length ? h('ul', {}, cal.problems.map(p => h('li', {}, t('p_' + p)))) : null));
  else el.append(h('div', { class: 'note bad' }, t('p_markers_missing')));
  el.append(h('label', { for: 'matcheck' }, t('matCheckLabel')), h('div', { class: 'inputunit' }, scaleIn, h('span', {}, 'mm')),
    h('div', { class: 'row', style: { marginTop: '10px' } },
      h('button', { onclick: async () => { const v = parseFloat(scaleIn.value); if (!(v > 100 && v < 1000)) { alert(t('err_not_a_number')); return; } const { MATS, checkLineMm } = await import('../garment/mat.js'); const mat = MATS[cal ? cal.mat : 'A3']; st.matMeasured = v; st.matScale = v / checkLineMm(mat); const c = await findMat(image); if (c[0]) { st.calibration = c[0].cal; st.revision++; } render(); } }, t('applyCheck')),
      h('button', { class: 'primary', disabled: !cal || !cal.H, onclick: () => startGarment(render) }, t('useSheet'))));
  return el;
}

async function startGarment(render) {
  const st = ctx.state.tee;
  if (!CUTS[st.cut].auto || st.paper === 'mat') {
    // mat photos and unsupported cuts: guided points
    if (st.paper === 'mat' && CUTS[st.cut].auto) { busy(t('findingPoints')); await detect(render, true); return; }
    st.points = {}; st.detection = { ok: false, problems: ['cut_not_automatic'], flags: [] };
    nav('tee', { step: 'review' }, { confirmLeave: false }); return;
  }
  busy(t('findingPoints'));
  await detect(render, false);
}

async function detect(render, mat) {
  const st = ctx.state.tee, tok = S.beginJob(ctx.state, 'tee');
  let det;
  try {
    if (mat) {
      const { detectGarment } = await import('../garment/detect.js');
      const g = detectGarment(image.data, st.calibration);
      det = { ok: g.ok, problems: g.problems, flags: g.flags || [], points: g.points || {}, axisImg: g.axisImg };
    } else det = await work({ op: 'garment', img: image.data, quad: st.quad, paper: st.paper, orientation: st.orientation });
  } catch (e) { det = { ok: false, problems: ['detection_failed'], flags: [], points: {} }; }
  if (!S.teeSetDetection(ctx.state, tok, det)) return;
  if (!det.ok) ctx.state.tee.points = {};
  speak(det.ok ? t('pointsFound') : t('pointsNotFound'));
  nav('tee', { step: 'review' }, { confirmLeave: false });
}

function tools(render, refOnly) {
  return h('div', { class: 'tools' },
    h('button', { 'aria-label': t('zoomIn'), onclick: () => editor.zoomIn() }, '+'),
    h('button', { 'aria-label': t('zoomOut'), onclick: () => editor.zoomOut() }, '−'),
    h('button', { onclick: () => editor.reset() }, t('fit')),
    refOnly ? null : h('button', { onclick: () => { if (S.teeUndo(ctx.state, calib)) render(); } , disabled: !ctx.state.tee.history.length }, t('undo')),
    refOnly ? null : h('button', { onclick: () => { if (S.teeRedo(ctx.state, calib)) render(); }, disabled: !ctx.state.tee.future.length }, t('redo')));
}

function statusChip(s) { const m = { detected: ['det', 'st_detected'], suggested: ['sug', 'st_suggested'], manual: ['man', 'st_manual'], corrected: ['cor', 'st_corrected'], unavailable: ['na', 'st_unavailable'] }[s] || ['na', 'st_unavailable']; return h('span', { class: 'chip ' + m[0] }, t(m[1])); }

function review(render) {
  const st = ctx.state.tee, cal = st.calibration, det = st.detection || { problems: [], flags: [] };
  const H = cal && cal.H;
  const axis = det.axisImg && H ? axisFrom(H, det.axisImg[0], det.axisImg[1]) : (st.points.length && st.points.length.a && H ? axisFrom(H, st.points.length.a, st.points.length.b) : [0, 1]);
  const m = H ? measureAll(st.points, H, axis) : {};
  const el = h('div', {}, back(() => nav('tee', { step: 'reference' }, { confirmLeave: false })), steps(3), h('h1', {}, t('reviewTitle')));
  if (ctx.demo) el.append(h('div', { class: 'demo-banner' }, t('demoBanner')));
  if (placing) el.append(h('div', { class: 'note', role: 'status' }, t('placeHint', { what: t('f_' + placing.key), n: placing.pts.length + 1 })));
  else el.append(h('p', { class: 'sub' }, det.ok ? t('reviewHelp') : t('reviewManual')));
  const handles = () => {
    const out = [];
    for (const [k, p] of Object.entries(st.points)) { if (!p || p.status === 'unavailable' || !p.a) continue; out.push({ id: k + ':a', p: p.a, kind: p.status }); out.push({ id: k + ':b', p: p.b, kind: p.status }); }
    if (placing) placing.pts.forEach((p, i) => out.push({ id: 'new' + i, p, kind: 'manual', fixed: true }));
    return out;
  };
  editor = createEditor({
    image: image.canvas, ariaLabel: t('reviewTitle'), handles,
    segments: () => Object.entries(st.points).filter(([, p]) => p && p.a && p.b && p.status !== 'unavailable').map(([k, p]) => ({ a: p.a, b: p.b, kind: k === selectedKey ? 'detected' : p.status === 'suggested' ? 'suggested' : 'manual', label: k === selectedKey ? t('f_' + k) : null })),
    onMove: (id, p) => { const [k, w] = id.split(':'); const cur = st.points[k]; if (!cur) return; cur[w] = p; selectedKey = k; },
    onEnd: id => { const [k, w] = id.split(':'); const p = st.points[k]; const val = p[w]; p[w] = p['_' + w] || val; S.teeMovePoint(ctx.state, k, w, val); render(); },
    tapMode: () => !!placing,
    onTap: p => { if (!placing) return; placing.pts.push(p); if (placing.pts.length === 2) { S.teeSetPair(ctx.state, placing.key, placing.pts[0], placing.pts[1], 'manual'); selectedKey = placing.key; placing = null; } render(); },
    overlay: (c, view) => { if (!H) return; const q = st.quad; if (!q) return; c.strokeStyle = '#ffffff88'; c.lineWidth = 1.5 * view.dpr; c.setLineDash([4 * view.dpr, 4 * view.dpr]); c.beginPath(); q.forEach((p, i) => { const s = view.toBacking(p); i ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1]); }); c.closePath(); c.stroke(); c.setLineDash([]); }
  });
  // remember the position before a drag so a cancelled drag can be undone through history
  for (const p of Object.values(st.points)) if (p && p.a) { p._a = p.a.slice(); p._b = p.b.slice(); }
  el.append(editor.el, tools(render, false));
  // quality and provenance
  const flags = [...(det.problems || []), ...(det.flags || [])];
  if (flags.length) el.append(h('div', { class: 'note warn', role: 'alert' }, h('b', {}, t('checkThese')), h('ul', {}, flags.map(f => h('li', {}, t('p_' + f))))));
  if (H && st.paper !== 'mat' && m.flatChest && m.flatChest.valueMm && m.length && m.length.valueMm) {
    const sens = cornerSensitivity(st.quad, [[st.points.flatChest.a, st.points.flatChest.b], [st.points.length.a, st.points.length.b]], { paper: st.paper, orientation: st.orientation, minSidePx: 30 }, 2);
    const far = Math.max(...['a', 'b'].map(w => extrapolation(H, st.points.flatChest[w], st.paper, st.orientation)), ...['a', 'b'].map(w => extrapolation(H, st.points.length[w], st.paper, st.orientation)));
    el.append(h('div', { class: 'note' + (sens && Math.max(...sens) > 8 ? ' warn' : '') }, t('sensitivity', { c: sens ? sens[0].toFixed(1) : '—', l: sens ? sens[1].toFixed(1) : '—' }), far > 4 ? h('div', {}, t('farFromSheet')) : null));
  }
  // measurement list
  const list = h('div', { role: 'list', 'aria-label': t('measurements') });
  for (const mm of MEASURES) {
    const p = st.points[mm.key] || { status: 'unavailable' }, v = m[mm.key];
    const row = h('div', { role: 'listitem', class: 'measrow', 'aria-current': String(mm.key === selectedKey) },
      h('div', {}, h('div', { style: { fontWeight: 650 } }, t('f_' + mm.key)), h('div', { class: 'small' }, (GARMENT_DEFS[mm.def][ctx.state.lang] || GARMENT_DEFS[mm.def].en))),
      h('div', { class: 'v' }, v && v.valueMm ? fmtU(v.valueMm) : '—'),
      h('div', { class: 'row', style: { gridColumn: '1 / -1' } }, statusChip(p.status),
        p.status !== 'unavailable' ? h('button', { class: 'ghost', onclick: () => { selectedKey = mm.key; editor.focusOn(p.a); render(); } }, t('show')) : null,
        h('button', { class: 'ghost', onclick: () => { placing = { key: mm.key, pts: [] }; selectedKey = mm.key; render(); } }, p.status === 'unavailable' ? t('place') : t('replace')),
        p.status !== 'unavailable' ? h('button', { class: 'ghost', onclick: () => { S.teeRemovePair(ctx.state, mm.key); render(); } }, t('remove')) : null));
    list.append(row);
  }
  el.append(h('h2', {}, t('measurements')), list);
  el.append(h('p', { class: 'small' }, t('legend')));
  el.append(h('p', { class: 'small' }, t('neverInfer')));
  // confirm and use
  const ok = h('input', { type: 'checkbox', id: 'ptsok' });
  const haveChest = m.flatChest && m.flatChest.valueMm;
  el.append(h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center', minHeight: '44px' } }, ok, t('pointsConfirm')));
  const confirmed = () => { if (!ok.checked) { alert(t('pointsConfirmNeeded')); ok.focus(); return null; } return collect(m); };
  el.append(h('div', { class: 'stack' },
    st.kind === S.KINDS.SELLER ? h('button', { class: 'primary', disabled: !haveChest, onclick: () => { const r = confirmed(); if (!r) return; ctx.shopScan = r; ctx.dirty = false; nav('shop/edit', { fromScan: true }, { confirmLeave: false }); } }, t('addToChart'))
      : h('button', { class: 'primary', disabled: !haveChest, onclick: () => { const r = confirmed(); if (!r) return; ctx.favourite = r; ctx.state.target = 'favourite'; ctx.dirty = false; nav('compare', {}, { confirmLeave: false }); } }, t('useAsFavouriteCompare')),
    st.kind !== S.KINDS.SELLER ? h('button', { disabled: !haveChest, onclick: () => { const r = confirmed(); if (!r) return; ctx.shopScan = r; ctx.dirty = false; nav('shop/edit', { fromScan: true }, { confirmLeave: false }); } }, t('addToChart')) : null,
    h('button', { onclick: () => { if (confirm(t('retakeConfirm'))) { resetPhoto(); ctx.dirty = false; nav('tee', {}, { confirmLeave: false }); } } }, t('retake'))));
  return el;
}

/** Confirmed measurements only, with provenance. Records automatic vs corrected vs manual counts (T12). */
function collect(m) {
  const st = ctx.state.tee, out = { sizeLabel: st.sizeLabel || null, source: 'photo', captureId: st.captureId, reference: st.paper === 'mat' ? (st.calibration.source) : st.paper + ':' + st.refSource, cut: st.cut };
  for (const mm of MEASURES) { const v = m[mm.key]; if (v && v.valueMm) out[mm.key] = { valueMm: v.valueMm, definitionId: mm.def, method: v.method, captureId: st.captureId, algorithmVersion: st.detection && st.detection.algorithm || null }; }
  metrics.tees.push({ at: Date.now(), auto: st.detection && st.detection.ok, methods: Object.fromEntries(MEASURES.map(x => [x.key, out[x.key] ? out[x.key].method : null])) });
  return out;
}
