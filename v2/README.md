# Fit Scan V2 (preview)

Fit Scan V2 helps a shopper pick a T-shirt size from a real product size chart, using either a photo of a tee that already fits, front and side photos of the person, or typed tape measurements. It also gives a shop a way to build and share size charts. Everything runs in the browser on the device. V1 stays unchanged at the site root.

**Status:** working preview on a feature branch. Tested on synthetic images and in desktop Chromium only. Not validated on real garments, real people or a physical iPhone yet. See `STATUS.md` and `docs/REQUIREMENTS.md`.

## Run it locally
No build step and no install are needed to run the app.

```sh
# from the repository root (the folder that holds index.html of V1)
python3 -m http.server 8080
# then open http://localhost:8080/v2/
```
Any static server works. The camera needs `https://` or `localhost`.

### Try it on an iPhone from your computer
The phone needs HTTPS for the camera. Two simple ways:
1. Publish the branch to a static host that serves HTTPS (for example a GitHub Pages preview from a fork or a separate repository) and open `<site>/v2/`.
2. Or skip the live camera: photos from the Photos app work over plain `http://<computer-ip>:8080/v2/` through **Gallery**, because choosing a file does not need HTTPS.

## What to try
- **Measure a T-shirt:** lay a tee that fits flat on a plain floor, put an A4 sheet flat beside the chest, take the photo from straight above. Check the sheet outline, then the points. Chest, length and hem are found automatically on standard short-sleeve tees; shoulder, sleeve, neck and armhole are suggested from the outline for you to check; waist is placed by you.
- **Find my size:** type measured height, choose a fit, take a front photo and a true side photo (hands behind the head, fitted clothing). Check the chest line, see the chest estimate with its range, then compare with a chart. Children's results are shown as exploratory only.
- **I run a shop:** make a product, add sizes by typing, CSV import or by scanning each size's tee, then share a link or QR code that carries only the public chart.
- **Enter measurements:** type tape values if you prefer not to use photos.
- **Demo:** on Home, "Try the demo" fills in a favourite tee and a demo chart (marked Demo).

## Tests
```sh
cd v2
node --test tests/unit/*.test.mjs        # 56 unit tests, no dependencies
PW_DIR=/path/to/node_modules node tests/browser/run.mjs   # needs playwright-core and a Chromium
```
Browser evidence (screenshots, JSON) goes to `tests/evidence/`. See `docs/TEST-REPORT.md`.

## Folder map
- `src/core` units, data contracts, session state, opt-in storage
- `src/fit` size ranking
- `src/geometry` homography, raster tools, statistics
- `src/garment` point-of-measure definitions, A4 and mat calibration, garment finder, synthetic renderer
- `src/body` body checks and chest estimate, MediaPipe wrapper
- `src/capture` camera, image decoding, coordinate mapping
- `src/shop` CSV and share links
- `src/ui` screens; `src/workers` garment worker
- `vendor/` MediaPipe Tasks Vision, js-aruco2, qrcode-generator (see `NOTICES.md`)
- `mat/` printable marker mats; `samples/` demo chart JSON and CSV template
- `validation/` field protocol, blank CSV, analysis script
- `docs/` requirement matrix, test report, migration and rollback, proposed root worker patch, garment model plan
