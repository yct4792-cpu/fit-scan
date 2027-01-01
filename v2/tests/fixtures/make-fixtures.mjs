// node tests/fixtures/make-fixtures.mjs <outdir>  -> synthetic photos for browser tests (not real garments)
import { renderFlatLay } from '../../src/garment/synthetic.js';
import { writePNG } from './png.mjs';
import fs from 'node:fs';
const out = process.argv[2] || '/tmp/fs2-fixtures'; fs.mkdirSync(out, { recursive: true });
const base = { width: 900, height: 1200, scale: 0.72, paperAt: [-560, 160], teeAt: [90, 0], print: true, noise: 3 };
const a = renderFlatLay(base); writePNG(out + '/flatlay-a4.png', a.img); fs.writeFileSync(out + '/flatlay-a4.truth.json', JSON.stringify({ truth: a.truth, quad: a.truthQuad }));
const b = renderFlatLay({ ...base, tee: { flatChest: 470, length: 660 }, seed: 11 }); writePNG(out + '/flatlay-a4-small.png', b.img); fs.writeFileSync(out + '/flatlay-a4-small.truth.json', JSON.stringify({ truth: b.truth }));
const c = renderFlatLay({ ...base, paper: false }); writePNG(out + '/flatlay-nosheet.png', c.img);
console.log('fixtures in', out);
