// Session state. Every photo, reference, height, cut, chart revision or person change invalidates what depends
// on it. Slow work carries a token; results for an older capture, person or revision are dropped.
import { newId } from './contracts.js';
import { robustMedian } from '../geometry/stats.js';

export const KINDS = { BODY: 'BODY', FAVOURITE_TEE: 'FAVOURITE_TEE', SELLER: 'SELLER', DEMO: 'DEMO' };

export function newTee(kind = KINDS.FAVOURITE_TEE) {
  return { kind, id: newId('tee'), revision: 0, captureId: null, image: null, paper: 'A4', orientation: null, quad: null, calibration: null,
    cut: null, detection: null, points: {}, history: [], future: [], waistOffsetMm: null, confirmed: false };
}
export function newBody(kind = KINDS.BODY) {
  return { kind, id: newId('body'), subjectId: newId('subj'), subject: 'adult', revision: 0, heightMm: null, hairMm: 0, fitted: null,
    preferredLengthMm: null, ease: null, views: { front: null, side: null }, level: null, repeats: [], tapeChestMm: null };
}

export function createState() {
  return { lang: 'en', unit: 'cm', muted: true, tee: newTee(), body: newBody(), target: null, chartId: null, chartRevision: null, jobs: 0 };
}

// ---- jobs: reject delayed results
export function beginJob(state, scope) {
  const s = scope === 'tee' ? state.tee : state.body;
  return { scope, sessionId: s.id, subjectId: s.subjectId, captureId: scope === 'tee' ? s.captureId : null, revision: s.revision, n: ++state.jobs };
}
export function isCurrent(state, token) {
  const s = token.scope === 'tee' ? state.tee : state.body;
  return s.id === token.sessionId && s.revision === token.revision && (token.scope !== 'tee' || s.captureId === token.captureId) && (token.scope !== 'body' || s.subjectId === token.subjectId);
}

// ---- T-shirt
export function teeSetPhoto(state, meta) {
  const kind = state.tee.kind;
  state.tee = { ...newTee(kind), captureId: newId('cap'), image: meta, revision: state.tee.revision + 1 };
  if (state.target === 'favourite') state.target = null;
}
export function teeSetCut(state, cut) { state.tee.cut = cut; state.tee.detection = null; state.tee.points = {}; state.tee.revision++; }
export function teeSetReference(state, quad, paper, orientation, calibration) {
  snapshot(state.tee);
  Object.assign(state.tee, { quad: quad && quad.map(p => p.slice()), paper, orientation, calibration, confirmed: false });
  state.tee.revision++;
}
export function teeSetDetection(state, token, detection) {
  if (!isCurrent(state, token)) return false;
  state.tee.detection = detection; state.tee.points = JSON.parse(JSON.stringify(detection.points || {})); state.tee.revision++;
  return true;
}
/** Move one endpoint. A detected point that is moved becomes corrected; a point added by hand is manual. */
export function teeMovePoint(state, key, which, xy) {
  snapshot(state.tee);
  const p = state.tee.points[key] || { status: 'manual' };
  const np = { ...p, [which]: xy.slice() };
  if (p.status === 'detected' || p.status === 'suggested' || p.status === 'corrected') np.status = 'corrected';
  else np.status = np.a && np.b ? 'manual' : 'unavailable';
  state.tee.points = { ...state.tee.points, [key]: np };
  state.tee.confirmed = false; state.tee.revision++;
}
export function teeSetPair(state, key, a, b, status = 'manual') { snapshot(state.tee); state.tee.points = { ...state.tee.points, [key]: { a: a.slice(), b: b.slice(), status } }; state.tee.confirmed = false; state.tee.revision++; }
export function teeRemovePair(state, key) { snapshot(state.tee); const p = { ...state.tee.points }; p[key] = { status: 'unavailable' }; state.tee.points = p; state.tee.revision++; }
function snapshot(t) { t.history.push(JSON.stringify({ points: t.points, quad: t.quad, paper: t.paper, orientation: t.orientation })); if (t.history.length > 60) t.history.shift(); t.future = []; }
export function teeUndo(state, recalibrate) {
  const t = state.tee; if (!t.history.length) return false;
  t.future.push(JSON.stringify({ points: t.points, quad: t.quad, paper: t.paper, orientation: t.orientation }));
  const s = JSON.parse(t.history.pop()); t.points = s.points; t.quad = s.quad; t.paper = s.paper; t.orientation = s.orientation;
  t.calibration = s.quad && recalibrate ? recalibrate(s.quad, s.paper, s.orientation) : null; t.revision++; t.confirmed = false; return true;
}
export function teeRedo(state, recalibrate) {
  const t = state.tee; if (!t.future.length) return false;
  t.history.push(JSON.stringify({ points: t.points, quad: t.quad, paper: t.paper, orientation: t.orientation }));
  const s = JSON.parse(t.future.pop()); t.points = s.points; t.quad = s.quad; t.paper = s.paper; t.orientation = s.orientation;
  t.calibration = s.quad && recalibrate ? recalibrate(s.quad, s.paper, s.orientation) : null; t.revision++; t.confirmed = false; return true;
}

// ---- body
export function bodySwitchSubject(state, subject = 'adult') { const kind = state.body.kind; state.body = { ...newBody(kind), subject, revision: state.body.revision + 1 }; if (state.target === 'body') state.target = null; }
export function bodySetHeight(state, mm) { state.body.heightMm = mm; state.body.revision++; }
export function bodySetHair(state, mm) { state.body.hairMm = mm; state.body.revision++; }
export function bodySetView(state, view, record) { state.body.views = { ...state.body.views, [view]: record }; state.body.revision++; }
export function bodyAcceptAnalysis(state, token, view, record) { if (!isCurrent(state, token)) return false; bodySetView(state, view, record); return true; }
export function bodyAddRepeat(state, chestMm) { state.body.repeats = [...state.body.repeats, chestMm]; state.body.views = { front: null, side: null }; state.body.revision++; }
export function bodyChest(state, limit = 30) { return robustMedian(state.body.repeats, limit); }

// ---- comparison target
export function setTarget(state, t) { state.target = t; }
export function setLanguage(state, lang) { state.lang = lang; }
export function setUnit(state, unit) { state.unit = unit; }
