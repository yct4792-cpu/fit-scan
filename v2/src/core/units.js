// Units. Everything is stored unrounded in millimetres. Rounding happens only for display.
export const MM_PER_IN = 25.4;
export const MM_PER_CM = 10;

// Physically plausible limits per kind of measurement, in mm. Outside these an input is rejected.
export const LIMITS = {
  flatWidth: [100, 1200],        // garment laid flat, side to side
  garmentLength: [150, 1400],
  garmentCircumference: [200, 2400],
  sleeve: [20, 1000],
  smallGarment: [30, 700],       // neck width, sleeve opening, armhole
  bodyCircumference: [300, 2200],
  height: [450, 2500],
  ease: [-200, 800],             // total ease around the chest; can be negative for stretch tops
  hair: [0, 60],
  generic: [1, 3000]
};

/** Convert a number in the given unit to mm. Returns null for anything that is not a finite number. */
export function toMm(value, unit) {
  const v = typeof value === 'string' ? parseNumber(value) : value;
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  if (unit === 'mm') return v;
  if (unit === 'cm') return v * MM_PER_CM;
  if (unit === 'in') return v * MM_PER_IN;
  throw new Error('unknown unit ' + unit);
}

export function fromMm(mm, unit) {
  if (mm === null || mm === undefined || !Number.isFinite(mm)) return null;
  if (unit === 'mm') return mm;
  if (unit === 'cm') return mm / MM_PER_CM;
  if (unit === 'in') return mm / MM_PER_IN;
  throw new Error('unknown unit ' + unit);
}

/** Parse text typed by a person. Accepts "50", "50.5", "50,5", " 20 in" is NOT accepted (unit is chosen separately). */
export function parseNumber(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? text : null;
  if (typeof text !== 'string') return null;
  const s = text.trim().replace(/\s+/g, '');
  if (!s) return null;
  // one decimal comma is allowed when no dot is present
  const norm = /^[-+]?\d+,\d+$/.test(s) ? s.replace(',', '.') : s;
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(norm)) return null;
  const v = Number(norm);
  return Number.isFinite(v) ? v : null;
}

/**
 * Validate a typed measurement. Returns { ok, mm, code } where code explains a refusal.
 * zero, negative, NaN, Infinity and out-of-range values are refused.
 */
export function validateInput(text, unit, kind = 'generic') {
  const v = parseNumber(text);
  if (v === null) return { ok: false, mm: null, code: 'not_a_number' };
  const mm = toMm(v, unit);
  const [lo, hi] = LIMITS[kind] || LIMITS.generic;
  if (kind !== 'ease' && mm <= 0) return { ok: false, mm: null, code: 'not_positive' };
  if (mm < lo) return { ok: false, mm: null, code: 'too_small' };
  if (mm > hi) return { ok: false, mm: null, code: 'too_large' };
  return { ok: true, mm, code: null };
}

/** Format mm for display in the chosen unit. Stored value is never changed. */
export function formatMm(mm, unit, digits) {
  if (mm === null || mm === undefined || !Number.isFinite(mm)) return '—';
  const d = digits ?? (unit === 'in' ? 1 : unit === 'mm' ? 0 : 1);
  const v = fromMm(mm, unit);
  return trimZero(v.toFixed(d));
}
export function formatDelta(mm, unit) {
  if (mm === null || !Number.isFinite(mm)) return '—';
  const s = formatMm(Math.abs(mm), unit);
  if (s === '0') return '0';
  return (mm > 0 ? '+' : '−') + s;
}
function trimZero(s) { return s.includes('.') ? s.replace(/\.?0+$/, '') : s; }

export function unitLabel(unit) { return unit === 'in' ? 'in' : unit === 'mm' ? 'mm' : 'cm'; }
