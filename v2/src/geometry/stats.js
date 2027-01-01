// Small numeric helpers used by the measurement code.

/** Ramanujan's ellipse perimeter: pi [3(a+b) - sqrt((3a+b)(a+3b))]. An approximation of a torso section. */
export function ellipsePerimeter(a, b) {
  if (!(a > 0 && b > 0)) return null;
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

/** Median of repeated readings, with a discrepancy warning when readings disagree by more than limit. */
export function robustMedian(values, limit) {
  const v = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!v.length) return { value: null, n: 0, spread: null, warning: null };
  const n = v.length, m = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  const spread = v[n - 1] - v[0];
  let warning = null;
  if (limit !== undefined && spread > limit) warning = 'readings_disagree';
  const outliers = limit === undefined ? [] : v.filter(x => Math.abs(x - m) > limit);
  return { value: m, n, spread, warning, outliers };
}

export function median(a) { return robustMedian(a).value; }
