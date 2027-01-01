// Static line illustrations (trusted markup written here, never user text).
const S = (vb, body) => `<svg viewBox="${vb}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const TEE = 'M30 18 L46 12 Q56 22 66 12 L82 18 L100 38 L88 50 L80 42 L80 96 L32 96 L32 42 L24 50 L12 38 Z';
export const art = {
  tee: S('0 0 112 112', `<rect x="4" y="4" width="104" height="104" rx="22" fill="#e9f0e4"/><path d="${TEE}" fill="#0d4a4d"/><path d="M34 52 H78" stroke="#c6f064" stroke-width="3" stroke-linecap="round"/><circle cx="34" cy="52" r="3.5" fill="#c6f064"/><circle cx="78" cy="52" r="3.5" fill="#c6f064"/><rect x="84" y="62" width="18" height="26" rx="1.5" fill="#fff" stroke="#0d4a4d" stroke-width="1.5"/>`),
  body: S('0 0 112 112', `<rect x="4" y="4" width="104" height="104" rx="22" fill="#eef0ea"/><circle cx="56" cy="24" r="9" fill="#0d4a4d"/><path d="M42 38 Q56 34 70 38 L80 66 L74 68 L67 50 L68 98 L59 98 L56 70 L53 98 L44 98 L45 50 L38 68 L32 66 Z" fill="#0d4a4d"/><path d="M40 50 H72" stroke="#c6f064" stroke-width="3" stroke-linecap="round"/><path d="M92 18 V98" stroke="#0d4a4d" stroke-width="2" stroke-dasharray="3 3"/>`),
  shop: S('0 0 64 64', `<path d="M10 24 L14 12 H50 L54 24 Z" fill="#0d4a4d"/><rect x="12" y="24" width="40" height="28" rx="3" fill="none" stroke="#0d4a4d" stroke-width="3"/><rect x="26" y="36" width="12" height="16" fill="#c6f064"/>`),
  tape: S('0 0 64 64', `<circle cx="26" cy="32" r="16" fill="none" stroke="#0d4a4d" stroke-width="4"/><circle cx="26" cy="32" r="4" fill="#0d4a4d"/><path d="M26 48 H56 V40 H40" fill="none" stroke="#0d4a4d" stroke-width="4"/><path d="M44 44 v4 M50 44 v4" stroke="#c6f064" stroke-width="2"/>`),
  flatGood: S('0 0 160 110', `<rect x="2" y="2" width="156" height="106" rx="8" fill="#a8896b"/><path d="${TEE}" transform="translate(40 6)" fill="#0d4a4d"/><rect x="10" y="40" width="26" height="37" fill="#fff"/><rect x="4" y="4" width="152" height="102" rx="6" fill="none" stroke="#c6f064" stroke-width="3"/>`),
  flatCrop: S('0 0 160 110', `<rect x="2" y="2" width="156" height="106" rx="8" fill="#a8896b"/><path d="${TEE}" transform="translate(44 30) scale(1.2)" fill="#0d4a4d"/><rect x="8" y="40" width="26" height="37" fill="#fff"/><path d="M4 106 H156" stroke="#ffb547" stroke-width="6"/>`),
  flatNoSheet: S('0 0 160 110', `<rect x="2" y="2" width="156" height="106" rx="8" fill="#a8896b"/><path d="${TEE}" transform="translate(24 6)" fill="#0d4a4d"/><path d="M118 40 l24 24 M142 40 l-24 24" stroke="#ffb547" stroke-width="5"/>`),
  flatAngle: S('0 0 160 110', `<rect x="2" y="2" width="156" height="106" rx="8" fill="#a8896b"/><g transform="matrix(1 0 0.55 0.7 10 30)"><path d="${TEE}" fill="#0d4a4d"/><rect x="-30" y="40" width="26" height="37" fill="#fff"/></g>`),
  bodyFront: S('0 0 90 150', `<circle cx="45" cy="18" r="10" fill="#0d4a4d"/><path d="M28 34 Q45 29 62 34 L74 76 L67 78 L58 50 L59 140 L49 140 L45 92 L41 140 L31 140 L32 50 L23 78 L16 76 Z" fill="#0d4a4d"/><path d="M4 146 H86" stroke="#0d4a4d" stroke-width="2"/>`),
  bodySide: S('0 0 90 150', `<circle cx="45" cy="18" r="10" fill="#0d4a4d"/><path d="M38 34 Q46 31 54 34 L56 86 L52 140 L42 140 L40 90 L37 52 Z" fill="#0d4a4d"/><path d="M50 40 L80 46 L80 52 L50 50 Z" fill="#0d4a4d"/><path d="M4 146 H86" stroke="#0d4a4d" stroke-width="2"/>`),
  tabs: {
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 L12 4 L21 11 V20 H14 V14 H10 V20 H3 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    compare: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7 H20 M4 7 L8 3 M4 7 L8 11 M20 17 H4 M20 17 L16 13 M20 17 L16 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    saved: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3 H18 V21 L12 16 L6 21 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    shop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 L6 4 H18 L20 9 Z M5 9 V20 H19 V9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  }
};
