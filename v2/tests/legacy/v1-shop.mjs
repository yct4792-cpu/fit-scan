// Faithful port of V1 app.js shopByShirt (commit 42353e7, lines 485-506), used only to show the V1 bug.
// Values in cm. Returns the index V1 marks as best, or -1.
export function v1ShopByShirt(fc, fl, rows) {
  let best = -1;
  rows.forEach(([, c, l], i) => {
    if (!(c > 0)) return;
    const d = c - fc;
    let ok = false;
    if (d < -1) ok = false; else if (d <= 0.5) ok = true; else if (d <= 2.5) ok = true;
    let okL = true;
    if (l > 0 && fl) { if (l < fl - 1) okL = false; /* too long still counts as okL in V1 */ }
    if (ok && okL && best < 0) best = i;
  });
  return best;
}
