# Test report (Fit Scan V2 preview)

Run on 2027-01-01 in a cloud Linux container: Node 22.24.0, headless Chromium (from `@sparticuz/chromium`, SwiftShader WebGL), no GPU, no camera, no physical phone.
All images are synthetic (rendered with known answers). **No real garment, real person or real iPhone was used.** These results show the code does what it is meant to do on test images; they say nothing yet about real-world accuracy (see `validation/PROTOCOL.md`).

## Commands
```sh
cd v2
node --test tests/unit/*.test.mjs            # unit tests  -> tests/evidence/unit-tests.tap
node tests/browser/run.mjs                   # browser T09-T12 -> tests/evidence/browser-results.json + screenshots
node tests/browser/root-sw.mjs               # T10g V1 worker update -> tests/evidence/T10g-root-worker.json
node validation/analyze.mjs                  # prints "No validation data"
```

## Summary
| Group | Where | Result |
|---|---|---|
| T01 ranking order, V1 first-acceptable bug | unit `rank.test.mjs` | pass |
| T02 no match, ties, missing length | unit | pass |
| T03 ease, circumference, body ranges, units, invalid input | unit | pass |
| T04 +1 cm flat / +2 cm around, SKU, conventions, chest-only, tolerances | unit | pass |
| T05 A4 fixture maths (340 mm, 460 mm), perspective invariance, bad quads, sensitivity, rendered detection, 6 refusals | unit `geometry`, `garment` | pass |
| T05 mat: 4 markers, hold-out error, check line, covered marker, tee on mat | unit `mat.test.mjs` | pass |
| T06 body arithmetic (about 88.4 cm), checks, hair, children, duplicate photo | unit `body.test.mjs` | pass |
| T07 repeats, stale results, subject switch, undo, landmark edit | unit `session`, `geometry` | pass |
| T08 Chinese CSV, JSON, link round trip, malformed charts, formula injection, large charts | unit `shop.test.mjs` | pass |
| T09 registration, translations | unit `coords`, `i18n` | pass |
| V1 findings (median, fixed ±3, shirt overriding body, size without chart) | unit `legacy.test.mjs` | pass |
| Validation script | unit `validation.test.mjs` | pass |
| Saved profiles: opt-in, no photos, export and restore, private mode, full storage | unit `store.test.mjs` | pass |
| **Unit total** | | **56 pass, 0 fail** |
| T11a favourite tee photo > review > chart > M | browser | pass |
| T11b body front + side > 67.2 cm (model about 67 to 68.5 cm) > comparison | browser | pass |
| T11b-neg side photo with arms down is refused | browser | pass (reason shown: "No person was found", not the arm check) |
| T11c merchant > sizes > save > link + QR > clean second browser opens the exact chart | browser | pass |
| T12 automatic / suggested / corrected / manual counted apart | browser | pass |
| T10a no camera: recovery text, gallery, camera closed | browser | pass |
| T10b 41 MB file, HEIC, non-image | browser | pass |
| T10c body model fails to load: tape offered | browser | pass |
| T10d 20 photo/reset cycles: no errors, heap steady, no photo stored | browser | pass |
| T10e V1 worker first, then V2; offline after first use; V1 still offline | browser | pass |
| T10f all requests same-origin, no query strings, fragment never sent | browser | pass |
| T10g V1 worker update with current vs proposed root worker | browser `root-sw.mjs` | recorded (see below) |
| T09a 8 sizes incl. 320, 375, 390, 430, 768, 1280, landscape, 200% zoom × 3 languages × 5 screens: no sideways scroll, targets ≥ 44 px, fields ≥ 16 px, no missing text | browser | pass (120 checks) |
| T09b keyboard order, arrow-key point moves | browser (and T12) | pass |
| T09c WebKit / physical iPhone Safari | — | **skipped**: not available here |
| **Browser total** | | **13 pass, 0 fail, 1 skipped** |

## Numbers from the synthetic tests
- Flat-lay photo (truth 500 × 700 mm tee, A4 beside it, tilted pinhole camera): chest 500, length 700, hem 500 detected; shoulder 462, sleeve 200, opening 164, neck 192, armhole 213 suggested (truth 460, 200, 170, 190, 206). A 2 px corner nudge changes chest by up to 26 mm far from the sheet, which the app reports as a warning.
- Mat (A1, four ArUco markers): marker fit 0.30 mm RMS, hold-out 1.31 mm, printed check line 267.01 mm vs 267.
- Body (rendered 128 cm child model): chest 67.2 cm from width 25.4 cm and depth 17.0 cm; the model's true girth near chest level is about 67 to 68.5 cm. Child results are labelled exploratory.

## T10g: V1 releases a new version while V2 is installed
| | V2 cache after V1 update | V2 opened offline afterwards |
|---|---|---|
| V1's current `sw.js` (new cache name only) | deleted | yes, but only from the browser's own HTTP cache in this test |
| with `docs/proposed-root-sw.patch` | kept | yes |
The patch is not applied on this branch.

## Not covered
Physical iPhone Safari, live rear camera frames, memory pressure, background/resume on a phone, dark and bright real backgrounds, notched-screen safe areas, speech read-out on iOS, real garments, real people. Known issue: in the browser test, a second tap within about half a second of the first while placing a point pair was sometimes missed; the test now waits half a second between taps.
