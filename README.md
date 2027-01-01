# Fit Scan

Free t-shirt size finder for a child, in English and Chinese. Everything runs in the browser; nothing is uploaded.

Ways to measure:
- **Turn-around video** (most exact): the child turns slowly once with hands behind the head. Chest, waist and hip come from the body's width at every angle (pi times the average width), so no body shape is assumed. Hair on top is estimated from the face and can be adjusted.
- **Two photos**: front and side; girth from width and depth.
- **His own t-shirt**: compare a shirt that fits now with the shop's size chart.
- **More ways**: LiDAR scan files (OBJ, GLB, STL, PLY) from a scanning app, Apple's Measure app helper, or tape-measure numbers.

Result: a 3D outline with the tape rings, the size to buy (NEXT boys chart and the Asian height label), each measurement with a plus or minus, and a photo showing where the tape went.

Files: `index.html` (page), `wiz.js` (easy step-by-step mode), `app.js` (results, shop check, tools), `turn.js` (video), `photo.js` (photos), `measure.js` (3D scan files), `sample.js` (made-up test body), `lib/` (three.js, MediaPipe Pose, Apache 2.0).

Tested on a made-up body only: about 1 cm on chest, waist and hip. Not yet checked on a real child.
