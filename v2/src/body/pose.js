// Local MediaPipe Pose Landmarker (Apache 2.0) with person masks, and the selfie multiclass segmenter for hair.
// Loaded only when the body flow needs it. Nothing leaves the device.
const BASE = new URL('../../vendor/mediapipe/', import.meta.url).href;
let vision = null, landmarker = null, hairSeg = null, loading = null;

async function fileset() {
  if (!vision) vision = await import(BASE + 'vision_bundle.mjs');
  return vision.FilesetResolver.forVisionTasks(BASE + 'wasm');
}

export function loadPose() {
  if (landmarker) return Promise.resolve(landmarker);
  if (!loading) loading = (async () => {
    const fs = await fileset();
    landmarker = await vision.PoseLandmarker.createFromOptions(fs, {
      baseOptions: { modelAssetPath: BASE + 'pose_landmarker_full.task', delegate: 'CPU' },
      runningMode: 'IMAGE', numPoses: 2, outputSegmentationMasks: true, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5
    });
    return landmarker;
  })().catch(e => { loading = null; throw e; });
  return loading;
}

/** Run pose on a canvas. Returns { poses, lm (px, first person), mask {width,height,data Float32, float:true} } */
export async function detectPose(canvas) {
  const L = await loadPose();
  const r = L.detect(canvas);
  const poses = r.landmarks ? r.landmarks.length : 0;
  let mask = null, lm = null;
  if (poses) {
    const W = canvas.width, H = canvas.height;
    lm = r.landmarks[0].map(p => ({ x: p.x * W, y: p.y * H, z: p.z, visibility: p.visibility ?? 1 }));
    const m = r.segmentationMasks && r.segmentationMasks[0];
    if (m) { mask = { width: m.width, height: m.height, data: m.getAsFloat32Array().slice(), float: true }; }
    if (mask && (mask.width !== W || mask.height !== H)) { const sx = mask.width / W, sy = mask.height / H; lm = lm.map(p => ({ ...p, x: p.x * sx, y: p.y * sy })); }
  }
  (r.segmentationMasks || []).forEach(m => m.close && m.close());
  return { poses, lm, mask };
}

/** Hair pixels in a crop around the head, to show the person which part of the outline is hair. Never stored. */
export async function hairMask(canvas, lm) {
  if (!lm || !lm[0]) return null;
  if (!hairSeg) {
    const fs = await fileset();
    hairSeg = await vision.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: BASE + 'selfie_multiclass_256x256.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false });
  }
  const eye = (lm[2].y + lm[5].y) / 2, mouth = (lm[9].y + lm[10].y) / 2, em = Math.max(8, mouth - eye);
  const size = em * 6, x0 = lm[0].x - size / 2, y0 = eye - size * 0.55;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  c.getContext('2d').drawImage(canvas, x0, y0, size, size, 0, 0, 256, 256);
  const res = hairSeg.segment(c), cm = res.categoryMask, data = cm.getAsUint8Array().slice();
  cm.close && cm.close(); c.width = 1;
  return { data, w: 256, h: 256, box: { x0, y0, size } };
}

export function closeModels() { try { landmarker && landmarker.close(); } catch { /* ignore */ } try { hairSeg && hairSeg.close(); } catch { /* ignore */ } landmarker = null; hairSeg = null; loading = null; }
