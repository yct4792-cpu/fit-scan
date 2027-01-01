// Camera lifecycle and live quality signals measured from real frames (never from a timer).
export class CameraError extends Error { constructor(code) { super(code); this.code = code; } }

export async function openCamera(video) {
  if (!globalThis.isSecureContext) throw new CameraError('needs_https');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new CameraError('camera_unsupported');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
  } catch (e) {
    const n = e && e.name;
    throw new CameraError(n === 'NotAllowedError' || n === 'SecurityError' ? 'camera_denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'no_camera' : n === 'NotReadableError' ? 'camera_busy' : 'camera_unsupported');
  }
  video.setAttribute('playsinline', ''); video.muted = true; video.srcObject = stream;
  try { await video.play(); } catch { /* autoplay may need a tap; frames still arrive */ }
  const track = stream.getVideoTracks()[0];
  const settings = track && track.getSettings ? track.getSettings() : {};
  // front cameras are mirrored in preview; we never mirror the captured pixels
  return { stream, track, facing: settings.facingMode || 'unknown', stop: () => { stream.getTracks().forEach(t => t.stop()); video.srcObject = null; } };
}

/** Grab the current frame at full video resolution into a canvas. */
export function grabFrame(video) {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) throw new CameraError('no_frame');
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(video, 0, 0, w, h);
  return c;
}

/**
 * Measure a small frame: brightness, clipped highlights, sharpness (variance of the Laplacian) and motion.
 * Returns the signals and the grey frame for the next motion comparison.
 */
export function frameSignals(imgData, prevGray) {
  const { width: w, height: h, data } = imgData, g = new Float32Array(w * h);
  let sum = 0, clip = 0, dark = 0;
  for (let i = 0, j = 0; i < g.length; i++, j += 4) { const v = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2]; g[i] = v; sum += v; if (v > 250) clip++; if (v < 12) dark++; }
  const mean = sum / g.length;
  let lap = 0, lap2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; lap += v; lap2 += v * v; n++; }
  const sharp = lap2 / n - (lap / n) ** 2;
  let motion = null;
  if (prevGray && prevGray.length === g.length) { let d = 0; for (let i = 0; i < g.length; i++) d += Math.abs(g[i] - prevGray[i]); motion = d / g.length; }
  return { mean, clipped: clip / g.length, dark: dark / g.length, sharp, motion, gray: g };
}

/** Judge signals. Returns reason codes for anything not good; an empty list means this frame is good. */
export function judge(sig, { needPaper = false, paperFound = false } = {}) {
  const r = [];
  if (sig.mean < 55) r.push('too_dark'); else if (sig.mean > 225) r.push('too_bright');
  if (sig.clipped > 0.08) r.push('glare');
  if (sig.sharp < 18) r.push('blurry');
  if (sig.motion !== null && sig.motion > 6) r.push('moving');
  if (needPaper && !paperFound) r.push('sheet_not_found');
  return r;
}
