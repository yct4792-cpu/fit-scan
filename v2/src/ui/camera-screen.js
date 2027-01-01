// Full-screen capture: live guidance from measured frame signals, shutter, gallery, help, optional timer.
import { h, clear } from './dom.js';
import { t } from './ctx.js';
import { openCamera, grabFrame, frameSignals, judge } from '../capture/camera.js';
import { detectPaper } from '../garment/paper.js';
import { speak } from './speech.js';

/**
 * mode: 'tee' | 'body'. onCapture(canvas) gets a full-resolution frame. onGallery() opens the file picker.
 * Returns a close() function. The camera stops on close, on leaving the page and when the app is hidden.
 */
export function openCaptureScreen({ mode, guide, onCapture, onCancel, onGallery, onHelp }) {
  const video = h('video', { playsinline: true, muted: true, 'aria-label': t('camPreview') });
  const guideEl = h('div', { class: 'guide', role: 'status', 'aria-live': 'polite' }, h('div', {}, guide), h('div', { class: 'signals' }));
  const shutter = h('button', { class: 'shutter', 'aria-label': t('takePhoto'), disabled: true });
  const timerBtn = mode === 'body' ? h('button', { 'aria-pressed': 'false' }, t('timer10')) : null;
  const bar = h('div', { class: 'bar' },
    h('div', { class: 'row', style: { justifyContent: 'flex-start' } }, h('button', { onclick: () => close(true) }, '‹ ' + t('back')), h('button', { onclick: () => { onHelp && onHelp(); } , 'aria-label': t('help') }, '?')),
    shutter,
    h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, timerBtn, h('button', { onclick: () => { close(false); onGallery(); } }, t('gallery'))));
  const el = h('div', { class: 'cam', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('camera') }, video, guideEl, bar);
  document.querySelector('.fs2').append(el);
  document.getElementById('tabs').hidden = true;
  let cam = null, loop = 0, prev = null, good = 0, lastPaper = 0, paperFound = false, closed = false, timer = false, countdown = 0;
  const small = document.createElement('canvas'), sctx = small.getContext('2d', { willReadFrequently: true });
  const chips = el.querySelector('.signals');
  function showSignals(reasons) {
    clear(chips);
    const all = mode === 'tee' ? ['light', 'steady', 'sharp', 'sheet'] : ['light', 'steady', 'sharp'];
    const bad = { light: reasons.some(r => ['too_dark', 'too_bright', 'glare'].includes(r)), steady: reasons.includes('moving'), sharp: reasons.includes('blurry'), sheet: reasons.includes('sheet_not_found') };
    for (const k of all) chips.append(h('span', { class: 'chip' + (bad[k] ? '' : ' good') }, (bad[k] ? '• ' : '✓ ') + t('sig_' + k + (bad[k] ? '_bad' : '_ok'))));
  }
  async function start() {
    try { cam = await openCamera(video); }
    catch (e) { fail(e.code || 'camera_unsupported'); return; }
    shutter.disabled = false;
    loop = setInterval(tick, 250);
  }
  function tick() {
    if (!video.videoWidth) return;
    const s = 160 / Math.max(video.videoWidth, video.videoHeight);
    small.width = Math.round(video.videoWidth * s); small.height = Math.round(video.videoHeight * s);
    sctx.drawImage(video, 0, 0, small.width, small.height);
    const sig = frameSignals(sctx.getImageData(0, 0, small.width, small.height), prev); prev = sig.gray;
    if (mode === 'tee' && performance.now() - lastPaper > 800) {
      lastPaper = performance.now();
      const c = document.createElement('canvas'), k = 480 / Math.max(video.videoWidth, video.videoHeight);
      c.width = Math.round(video.videoWidth * k); c.height = Math.round(video.videoHeight * k);
      const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(video, 0, 0, c.width, c.height);
      const found = detectPaper(cx.getImageData(0, 0, c.width, c.height), { maxSide: 480 });
      paperFound = !!(found[0] && !found[0].touchesBorder && found[0].rectangularity > 0.9);
    }
    const reasons = judge(sig, { needPaper: mode === 'tee', paperFound });
    good = reasons.length ? 0 : good + 1;
    showSignals(reasons);
    shutter.setAttribute('aria-label', good >= 4 ? t('takePhotoReady') : t('takePhoto'));
    shutter.style.borderColor = good >= 4 ? '#c6f064' : '';
    if (timer && countdown > 0 && reasons.includes('moving') && countdown > 1) { countdown = 0; guideEl.firstChild.textContent = t('timerCancelled'); }
  }
  function fail(code) {
    clearInterval(loop);
    clear(guideEl); guideEl.append(h('b', {}, t('cam_' + code)), h('div', {}, t('cam_' + code + '_fix')));
    shutter.disabled = true;
  }
  async function shoot() {
    if (timer) {
      countdown = 10; shutter.disabled = true;
      while (countdown > 0 && !closed) { guideEl.firstChild.textContent = t('timerLeft', { n: countdown }); if (countdown <= 3) speak(String(countdown)); await new Promise(r => setTimeout(r, 1000)); if (countdown === 0) { shutter.disabled = false; return; } countdown--; }
      if (closed) return;
    }
    try { const frame = grabFrame(video); close(false); onCapture(frame); }
    catch (e) { fail(e.code || 'no_frame'); }
  }
  shutter.onclick = shoot;
  if (timerBtn) timerBtn.onclick = () => { timer = !timer; timerBtn.setAttribute('aria-pressed', String(timer)); timerBtn.style.background = timer ? '#c6f06455' : ''; };
  function onVis() { if (document.hidden && cam) { cam.stop(); cam = null; clearInterval(loop); clear(guideEl); guideEl.append(h('b', {}, t('camPaused')), h('button', { onclick: () => { clear(guideEl); guideEl.append(h('div', {}, guide), chips); start(); } }, t('camResume'))); } }
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', () => close(false), { once: true });
  function close(cancelled) {
    if (closed) return; closed = true;
    clearInterval(loop); if (cam) cam.stop(); cam = null; video.srcObject = null;
    document.removeEventListener('visibilitychange', onVis);
    el.remove(); document.getElementById('tabs').hidden = false; small.width = 1;
    if (cancelled && onCancel) onCancel();
  }
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(true); });
  speak(guide);
  start();
  setTimeout(() => shutter.focus(), 50);
  return close;
}
