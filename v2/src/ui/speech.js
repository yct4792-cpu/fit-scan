// Optional spoken instructions. Off by default; the same words are always on screen.
let muted = true;
export function setMuted(m) { muted = m; if (m && globalThis.speechSynthesis) speechSynthesis.cancel(); }
export function speak(text, lang) {
  if (muted || !globalThis.speechSynthesis || !text) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); if (lang) u.lang = lang; speechSynthesis.speak(u); } catch { /* unsupported */ }
}
