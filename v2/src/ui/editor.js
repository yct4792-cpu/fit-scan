// Photo point editor: pinch or buttons to zoom, drag handles with a magnifier, keyboard nudges.
// Handles are stored in original image pixels through ImageView, so the display size never changes a value.
import { ImageView } from '../capture/coords.js';
import { h } from './dom.js';

const STYLE = {
  detected: { fill: '#c6f064', ring: '#1d2b00', dash: [] },
  corrected: { fill: '#c6f064', ring: '#ffffff', dash: [] },
  suggested: { fill: '#ffb547', ring: '#3d2400', dash: [5, 4] },
  manual: { fill: '#7fd6dc', ring: '#002a2d', dash: [] },
  corner: { fill: '#ffffff', ring: '#0d4a4d', dash: [] },
  level: { fill: '#c6f064', ring: '#1d2b00', dash: [8, 6] }
};

/**
 * opts: image (canvas), handles(): [{ id, p:[x,y], kind, label }], segments(): [{ a, b, kind, label }],
 * onMove(id, p), onEnd(id), onTap(p) for placing points, tapMode() true while placing (taps never grab a handle), overlay(ctx, view) extra drawing, ariaLabel
 */
export function createEditor(opts) {
  const stage = h('div', { class: 'stage', role: 'application', 'aria-label': opts.ariaLabel || 'Photo' });
  const canvas = h('canvas'); const loupeWrap = h('div', { class: 'loupe', hidden: true }); const loupe = h('canvas', { width: 248, height: 248 });
  loupeWrap.append(loupe); stage.append(canvas, loupeWrap);
  const img = opts.image;
  let view = null, selected = null, drag = null, pinch = null, raf = 0;
  const pointers = new Map();
  const dpr = () => Math.min(3, globalThis.devicePixelRatio || 1);
  function layout() {
    const r = stage.getBoundingClientRect(); if (!r.width) return;
    if (!view) view = new ImageView(img.width, img.height, r.width, r.height, dpr()); else { view.resize(r.width, r.height); view.dpr = dpr(); view.clamp(); }
    canvas.width = Math.round(r.width * view.dpr); canvas.height = Math.round(r.height * view.dpr);
    draw();
  }
  const ro = new ResizeObserver(layout); ro.observe(stage);
  function draw() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (!view) return;
      const c = canvas.getContext('2d'); const d = view.dpr;
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1d2b2c'; c.fillRect(0, 0, canvas.width, canvas.height);
      const tl = view.toBacking([0, 0]), s = view.scale * d;
      c.imageSmoothingQuality = 'high'; c.drawImage(img, tl[0], tl[1], img.width * s, img.height * s);
      if (opts.overlay) opts.overlay(c, view);
      for (const sg of (opts.segments ? opts.segments() : [])) {
        const a = view.toBacking(sg.a), b = view.toBacking(sg.b), st = STYLE[sg.kind] || STYLE.detected;
        c.lineWidth = 5 * d; c.strokeStyle = '#00000088'; c.setLineDash([]); line(c, a, b);
        c.lineWidth = 2.5 * d; c.strokeStyle = st.fill; c.setLineDash(st.dash.map(x => x * d)); line(c, a, b); c.setLineDash([]);
        if (sg.label) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; tag(c, m, sg.label, d); }
      }
      for (const hd of opts.handles()) {
        const p = view.toBacking(hd.p), st = STYLE[hd.kind] || STYLE.detected, r = (hd.id === selected ? 11 : 8) * d;
        c.beginPath(); c.arc(p[0], p[1], r + 3 * d, 0, 7); c.fillStyle = '#0009'; c.fill();
        if (hd.kind === 'manual') { c.fillStyle = st.fill; c.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); c.strokeStyle = st.ring; c.lineWidth = 2 * d; c.strokeRect(p[0] - r, p[1] - r, 2 * r, 2 * r); }
        else { c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = hd.kind === 'suggested' ? '#0000' : st.fill; c.fill(); c.lineWidth = (hd.kind === 'suggested' ? 3 : 2) * d; c.strokeStyle = hd.kind === 'suggested' ? st.fill : st.ring; c.setLineDash(st.dash.map(x => x * d)); c.stroke(); c.setLineDash([]); }
        if (hd.kind === 'corrected') { c.beginPath(); c.arc(p[0], p[1], 2.5 * d, 0, 7); c.fillStyle = '#1d2b00'; c.fill(); }
        if (hd.label) tag(c, [p[0] + r + 4 * d, p[1] - r - 4 * d], hd.label, d);
      }
      if (drag && drag.id) drawLoupe(drag.p);
    });
  }
  function line(c, a, b) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  function tag(c, p, text, d) { c.font = `${600} ${13 * d}px system-ui, sans-serif`; const w = c.measureText(text).width + 10 * d; c.fillStyle = '#0d1f20e6'; c.fillRect(p[0] - 2 * d, p[1] - 14 * d, w, 19 * d); c.fillStyle = '#fff'; c.fillText(text, p[0] + 3 * d, p[1]); }
  function drawLoupe(p) {
    const r = stage.getBoundingClientRect(), sp = view.toScreen(p), z = 3.5;
    loupeWrap.hidden = false;
    const lx = Math.min(r.width - 130, Math.max(6, sp[0] - 62)), ly = sp[1] > 160 ? sp[1] - 150 : sp[1] + 30;
    loupeWrap.style.left = lx + 'px'; loupeWrap.style.top = ly + 'px';
    const c = loupe.getContext('2d'), span = 248 / (view.scale * z * 2);
    c.fillStyle = '#000'; c.fillRect(0, 0, 248, 248);
    c.drawImage(img, p[0] - span, p[1] - span, span * 2, span * 2, 0, 0, 248, 248);
    c.strokeStyle = '#c6f064'; c.lineWidth = 2; c.beginPath(); c.moveTo(124, 100); c.lineTo(124, 148); c.moveTo(100, 124); c.lineTo(148, 124); c.stroke();
  }
  const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function hit(sp) {
    let best = null, bd = 30;
    for (const hd of opts.handles()) { const q = view.toScreen(hd.p), d = Math.hypot(q[0] - sp[0], q[1] - sp[1]); if (d < bd) { bd = d; best = hd; } }
    return best;
  }
  stage.addEventListener('pointerdown', e => {
    stage.setPointerCapture(e.pointerId); pointers.set(e.pointerId, local(e));
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: view.zoom, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; drag = null; return; }
    const sp = local(e), hd = opts.tapMode && opts.tapMode() ? null : hit(sp); // while placing new points a tap always places
    if (hd && !hd.fixed) { selected = hd.id; const ip = view.toImage(sp); drag = { id: hd.id, off: [hd.p[0] - ip[0], hd.p[1] - ip[1]], p: hd.p.slice(), moved: false }; }
    else drag = { id: null, last: sp, start: sp, moved: false };
    draw();
  });
  stage.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, local(e));
    if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()]; view.setZoom(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, pinch.mid); draw(); return; }
    if (!drag) return;
    const sp = local(e);
    if (drag.id) { const ip = view.toImage(sp); drag.p = clampImg([ip[0] + drag.off[0], ip[1] + drag.off[1]]); drag.moved = true; opts.onMove(drag.id, drag.p); draw(); }
    else { const dx = sp[0] - drag.last[0], dy = sp[1] - drag.last[1]; if (Math.hypot(sp[0] - drag.start[0], sp[1] - drag.start[1]) > 6) drag.moved = true; if (view.zoom > 1) view.pan(dx, dy); drag.last = sp; draw(); }
  });
  const end = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag) {
      if (drag.id && drag.moved) opts.onEnd && opts.onEnd(drag.id);
      if (!drag.id && !drag.moved && opts.onTap) opts.onTap(clampImg(view.toImage(local(e))));
    }
    drag = null; loupeWrap.hidden = true; draw();
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('wheel', e => { e.preventDefault(); view.setZoom(view.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), local(e)); draw(); }, { passive: false });
  function clampImg(p) { return [Math.max(0, Math.min(img.width, p[0])), Math.max(0, Math.min(img.height, p[1]))]; }
  // keyboard: Tab to the stage, arrow keys nudge the selected handle (Shift = 10 px), [ and ] choose handles
  stage.tabIndex = 0;
  stage.addEventListener('keydown', e => {
    const hs = opts.handles().filter(x => !x.fixed); if (!hs.length) return;
    if (e.key === ']' || e.key === '[' || (e.key === 'Tab' && selected === null)) {
      if (e.key === 'Tab') return; e.preventDefault();
      const i = Math.max(0, hs.findIndex(x => x.id === selected)); selected = hs[(i + (e.key === ']' ? 1 : hs.length - 1)) % hs.length].id; draw(); opts.onSelect && opts.onSelect(selected); return;
    }
    const step = e.shiftKey ? 10 : 1, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!mv) { if (e.key === '+' || e.key === '=') { view.setZoom(view.zoom * 1.25); draw(); } if (e.key === '-') { view.setZoom(view.zoom / 1.25); draw(); } return; }
    e.preventDefault();
    if (selected === null) selected = hs[0].id;
    const hd = hs.find(x => x.id === selected); if (!hd) return;
    const p = clampImg([hd.p[0] + mv[0], hd.p[1] + mv[1]]); opts.onMove(selected, p); opts.onEnd && opts.onEnd(selected); draw();
  });
  return {
    el: stage, redraw: draw, zoomIn: () => { view.setZoom(view.zoom * 1.5); draw(); }, zoomOut: () => { view.setZoom(view.zoom / 1.5); draw(); }, reset: () => { view.setZoom(1); draw(); },
    select: id => { selected = id; draw(); }, focusOn: p => { if (!view) return; view.cx = p[0]; view.cy = p[1]; if (view.zoom < 2.5) view.zoom = 2.5; view.clamp(); draw(); },
    destroy: () => { ro.disconnect(); cancelAnimationFrame(raf); canvas.width = 1; loupe.width = 1; }
  };
}
