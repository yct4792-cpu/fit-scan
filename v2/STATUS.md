# STATUS (Fit Scan V2)

- **Base:** `main` at `42353e7` (V1). Work is on branch `feat/fit-scan-v2`; only `v2/` is added. Not merged, not published.
- **State:** all increments 1 to 5 of the specification are built. 56 unit tests and 13 browser tests pass; WebKit / physical iPhone Safari skipped (not available). Details: `docs/TEST-REPORT.md`, matrix: `docs/REQUIREMENTS.md`.
- **Evidence:** `tests/evidence/` (unit TAP log, browser JSON, screenshots, layout JSON, V1 worker update JSON).

## Known limits
- Accuracy is unknown in the real world. All tests use synthetic photos. See `validation/PROTOCOL.md`.
- Never run on a physical iPhone or with a live camera feed.
- Garment points that need seams (shoulder tips, sleeve, opening, neck, armhole) are suggested from the outline, not detected. Waist is placed by hand.
- Left and right sleeve openings are not stored separately; centre-back length is defined but not measured; no back-view capture.
- No screenshot OCR for size charts (no verified local OCR assets). Editable table and CSV import instead.
- Chest is the only body measurement. Child results are exploratory.
- Malay text needs a native review; Chinese text has not had one either.
- V1's root worker deletes V2's cache when V1 updates. A patch is proposed in `docs/proposed-root-sw.patch` and tested in T10g, not applied.
- A second tap within about half a second while placing a point pair was sometimes missed in the browser test.

## Next exact actions
1. Open `/v2/` on an iPhone over HTTPS and try the three camera flows (see README).
2. Run the field protocol on a few tees and people, fill `validation/measurements-template.csv`, run `node validation/analyze.mjs`.
3. Decide whether to merge the branch (publishes V2 at `/fit-scan/v2/`), and whether to apply the root worker patch.

## Commands used
`node --test tests/unit/*.test.mjs`, `node tests/browser/run.mjs`, `node tests/browser/root-sw.mjs`, `node validation/analyze.mjs`, `python3 tools/make-i18n.py`, `node mat/make-mats.cjs`.
