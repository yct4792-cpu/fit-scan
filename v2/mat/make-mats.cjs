// node mat/make-mats.cjs  -> writes the printable mats into mat/
const path = require('path'), fs = require('fs');
const AR = require('../vendor/js-aruco2/aruco.js').AR;
(async () => {
  const { MATS, matSVG } = await import('../src/garment/mat.js');
  const d = new AR.Dictionary('ARUCO_MIP_36h12');
  const bits = [0, 1, 2, 3].map(i => d.codeList[i]);
  for (const k of Object.keys(MATS)) fs.writeFileSync(path.join(__dirname, `fitscan-mat-${k}.svg`), matSVG(MATS[k], bits));
  fs.writeFileSync(path.join(__dirname, 'marker-bits.json'), JSON.stringify({ dictionary: 'ARUCO_MIP_36h12', bits }, null, 1));
  console.log('written', Object.keys(MATS));
})();
