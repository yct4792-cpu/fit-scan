// Faithful ports of small V1 functions (app.js at commit 42353e7), used only to show the V1 behaviour that V2 replaces.
// V1 two-photo median (app.js line 681): for an even count it takes the LOWER middle value.
export const v1Median = a => { const s = a.filter(v => v > 0).sort((p, q) => p - q); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
// V1 photo uncertainty (app.js line 684): a fixed plus or minus 3 cm whatever the photos show.
export const v1PhotoPm = () => ({ C: 3, W: 3, Hp: 3 });
// V1 shopCheck (app.js lines 455-457): a typed "his shirt" chest always wins over a body session.
export const v1ShopSource = (nowC, bodySummary) => (nowC > 15 ? 'shirt' : bodySummary ? 'body' : 'none');
// V1 sizeFor (app.js lines 200-223): one boys' chart plus a rounded "Asian height label", with no product chart.
const CHART = [[3, 98, 55, 53], [4, 104, 57, 54], [5, 110, 59, 55], [6, 116, 61, 57], [7, 122, 63, 58], [8, 128, 67, 60], [9, 134, 70, 62], [10, 140, 73, 64], [11, 146, 76, 66], [12, 152, 79, 68], [13, 158, 82, 70], [14, 164, 86, 72], [15, 170, 89, 74], [16, 176, 92, 76]];
export function v1SizeFor(hcm, ccm) {
  const iH = CHART.findIndex(r => r[1] >= hcm - 1); const iC = ccm ? CHART.findIndex(r => r[2] >= ccm - 0.5) : -2;
  const hi = iH < 0 ? CHART.length : iH, ci = iC === -2 ? -1 : (iC < 0 ? CHART.length : iC); const pick = Math.max(hi, ci);
  let eff = hcm;
  if (ccm) for (let i = 0; i + 1 < CHART.length; i++) { const a = CHART[i], b = CHART[i + 1]; if (ccm >= a[2] && ccm <= b[2]) { eff = Math.max(eff, a[1] + (ccm - a[2]) / (b[2] - a[2]) * (b[1] - a[1])); break; } if (ccm > CHART[CHART.length - 1][2]) eff = Math.max(eff, 180); }
  return { pick, asia: Math.max(90, Math.round(eff / 10) * 10) };
}
