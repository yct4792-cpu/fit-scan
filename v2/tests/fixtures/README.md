# Test fixtures (all synthetic)

No real person or real garment is pictured anywhere in this folder.

- `body-front.jpg`, `body-side.jpg`: renders of the V1 synthetic 128 cm body (`sample.js`, hands behind the head), made with `render-body.html` and three.js. Chest girth of the model at chest level is about 67 to 68.5 cm.
- `body-side-arm-down.jpg`: the same body with arms down in the side view. V2 must refuse it (the arm covers the chest outline).
- Flat-lay photos are generated at test time by `make-fixtures.mjs` from `src/garment/synthetic.js` (pinhole camera over a plane, A4 sheet, polygon tee with known dimensions), so the truth is exact.
- `body-synth.mjs`: mask-and-landmark fixtures for the body checks (no image).
