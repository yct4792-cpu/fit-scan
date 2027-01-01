# Requirement matrix (V2 specification sections 01 to 13)

Status words: **Done** = built and covered by the tests named; **Done, device untested** = built and tested in desktop Chromium only; **Partial** = some of it built, gap named; **Not done** = not built, reason named. Nothing here has field validation yet.

| § | Requirement | Files | Tests | Status | Known gaps |
|---|---|---|---|---|---|
| 01 | Favourite-tee journey from a shop link to the closest size, with reasons | `src/ui/tee.js`, `src/ui/compare.js`, `src/fit/rank.js` | T01–T04, T11a, T11c | Done, device untested | |
| 01 | Body journey (front + side + height) | `src/ui/body.js`, `src/body/*` | T06, T11b | Done, device untested | Chest only |
| 01 | Shop assistant journey | `src/ui/shop.js` | T11c | Done, device untested | |
| 01 | Automatic garment support limited to standard short-sleeve set-in tees; other cuts manual or unsupported | `src/garment/defs.js` (CUTS) | T12, garment tests | Done | |
| 01 | No size run from one shirt; children gated | `src/fit/rank.js`, `src/body/measure.js` | T06 child test | Done | |
| 02 | Feature branch, isolated `/v2/`, V1 unchanged, relative paths, no build, no secrets | whole `v2/` | `git diff main -- . ':!v2'` is empty; T10e | Done | |
| 02 | Regression tests for V1 findings | `tests/legacy/*`, `tests/unit/legacy.test.mjs`, `rank.test.mjs` | T01, legacy tests | Done | Video (turn.js), file import and pClear paths stay in V1 only and were not re-tested; V2 does not use V1 results |
| 02 | Legacy tools reachable | V1 link on Home | T09b (link in tab order) | Done | |
| 02 | Service worker namespaced, never deletes other caches; V1 worker coexistence | `sw.js`, `sw-register.js`, `docs/proposed-root-sw.patch` | T10e, T10g | Partial | Root patch proposed, not applied |
| 03 | Visual design, Home with four actions, bottom bar, capture bar | `app.css`, `src/ui/app.js`, `src/ui/camera-screen.js`, `src/ui/art.js` | T09a screenshots, T10a | Done, device untested | |
| 03 | English and Simplified Chinese complete, Malay with review status | `tools/*.py`, `src/ui/i18n.js` | i18n tests, T09a (no missing text in any language) | Done | Malay needs a native reviewer; Chinese wording not reviewed by a native speaker either |
| 03 | cm / in without changing stored values | `src/core/units.js`, settings | T03 units | Done | |
| 03 | 44 px targets, 16 px fields, keyboard, no sideways scroll, 200% zoom | `app.css` | T09a, T09b | Done | Notches and dark/bright real backgrounds not tested |
| 03 | Optional speech | `src/ui/speech.js` | — | Done, untested | Not tested on iOS voices |
| 03 | Result order and wording ("wider laid flat" vs "more around") | `src/ui/compare.js` | T04, T11 | Done | |
| 04 | Modules per area, pure geometry and ranking | `src/*` | all unit tests | Done | |
| 04 | mm internally, null for unknown, invalid input refused | `src/core/units.js`, `contracts.js` | T03 | Done | |
| 04 | Measurement, Chart, Decision contracts; session IDs; stale results dropped | `src/core/contracts.js`, `session.js` | T07 | Done | |
| 05 | Rear camera, upload, HEIC and size errors, EXIF once, one coordinate pipeline | `src/capture/*` | T09 coords, T10a, T10b | Done, device untested | Live rear-camera frames never tested (no camera here) |
| 05 | Real quality signals, stable frames before the timer, pause when hidden | `src/capture/camera.js`, `camera-screen.js` | — | Partial | Logic present; not tested with real video |
| 05 | Movable handles, magnifier, zoom, undo/redo, keyboard nudges | `src/ui/editor.js` | T12, T09b, T07 | Done | |
| 05 | Release camera and memory | `camera-screen.js`, `pose.js` | T10a, T10d | Done | |
| 06 | A4: automatic sheet outline, manual corners TL/TR/BR/BL, homography, checks, sensitivity, extrapolation warning, Letter refused | `src/garment/paper.js`, `src/geometry/homography.js`, `src/ui/tee.js` | T05 | Done | |
| 06 | Shop mat with four coded markers, 100% print and check line | `src/garment/mat.js`, `mat/*.svg` | mat tests | Done | Tiled printing: check line covers total scale only, no per-tile check |
| 06 | Automatic garment pipeline, paper and markers excluded | `src/garment/detect.js`, `src/workers/garment.worker.js` | T05, T11a | Done (geometric baseline) | No learned model (see `GARMENT-MODEL-PLAN.md`); seams cannot be seen, so shoulder, sleeve, opening, neck and armhole are suggested only |
| 06 | Nine points of measure with definitions | `src/garment/defs.js`, `measure.js` | T05, T12 | Partial | Left and right sleeve openings not stored separately; centre-back length defined but not measured; no back-view shoulder capture |
| 06 | Export only confirmed measurements; favourite, add to shop, compare | `src/ui/tee.js` | T11a, T11c | Done | |
| 07 | Height, fit, optional preferred length | `src/ui/body.js` | T11b | Done | |
| 07 | Local pose and mask, view checks, duplicate check, ellipse, hair allowance, tape override, repeats | `src/body/*` | T06, T07, T11b, T11b-neg | Done, device untested | Arm-down side photo was refused as "no person found", not by the arm check |
| 07 | Children exploratory | `src/body/measure.js`, `rank.js` | child test | Done | |
| 08 | Eligibility then score; demo profile ±20/±40 mm, score 2|dW|+|dL|, compare within 10 | `src/fit/rank.js`, `config.js` | T01–T04 | Done | |
| 08 | Body ranges, flat garment, circumference; ease shown as assumption | `src/fit/rank.js` | T03 | Done | Ease presets are uncalibrated assumptions |
| 08 | Overlay slider and accessible table | `src/ui/compare.js` | T11 screenshots | Done | Outline is a labelled schematic from chart values, not a measured outline of the shop's garment |
| 09 | Products, sizes by scan / typing / CSV, review warnings, preview, revision history, duplicate, archive, reorder | `src/ui/shop.js`, `src/shop/csv.js` | T08, T11c | Done, device untested | |
| 09 | CSV template and JSON sample marked Demo | `samples/` | T08 | Done | |
| 09 | Screenshot import by local OCR | — | — | Not done | No verified local OCR assets with clear licences; editable table and CSV instead |
| 09 | Public chart link and QR, size limit, strict decoding, clean-browser round trip | `src/shop/share.js`, `vendor/qrcode` | T08, T11c | Done | QR scanned by a real phone camera not tested |
| 09 | Opt-in Saved profiles, delete, export, restore | `src/core/store.js`, `src/ui/app.js` | `store.test.mjs`, T10d | Done | |
| 10 | Local processing, no uploads, no trackers, CSP | `index.html`, `PRIVACY.md` | T10f | Done | |
| 10 | Load camera and models only when chosen; worker for garment finder | `src/body/pose.js`, `src/ui/work.js` | T10c | Done | No memory-pressure test |
| 10 | Dependency versions, licences, sizes, checksums | `NOTICES.md` | — | Done | |
| 11 | T01–T12 | `tests/` | see `TEST-REPORT.md` | Done except T09c | WebKit and physical iPhone not available |
| 12 | Field protocol, blank CSV, analysis script, "No validation data" | `validation/` | validation tests | Done | No real data collected |
| 13 | Increments, STATUS, migration and rollback, evidence | `STATUS.md`, `docs/*`, `tests/evidence/` | — | Done | |
