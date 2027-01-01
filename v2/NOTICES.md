# Third-party notices

| Component | Version | Source | Licence | Files in `vendor/` | SHA-256 |
|---|---|---|---|---|---|
| MediaPipe Tasks Vision (runtime) | 1.5.0 (npm `@mediapipe/tasks-vision`) | github.com/google-ai-edge/mediapipe | Apache-2.0 (`vendor/mediapipe/LICENSE`) | `vision_bundle.mjs` | 841243fae6e875aabc14ee1578edb8ca3eb718aaa2914685dedb9ad198a5e43e |
| | | | | `wasm/vision_wasm_internal.js` | 67b4ad679449712b3711f2979a580f893980e05e6ccec74c89149094387ed8b4 |
| | | | | `wasm/vision_wasm_internal.wasm` (13.8 MB) | 19a52123f13011bc106556d5c40f5deda922e01220ebb9acca9b2c7292bd0122 |
| Pose Landmarker (full, float16) model | as published on storage.googleapis.com/mediapipe-models | MediaPipe model card "BlazePose GHUM 3D" | Apache-2.0 per model card | `pose_landmarker_full.task` (9.4 MB) | 4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad |
| Selfie Multiclass Segmentation 256×256 model | as published on storage.googleapis.com/mediapipe-models | MediaPipe model card "Multiclass Segmentation" | Apache-2.0 per model card | `selfie_multiclass_256x256.tflite` (16 MB) | c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0 |
| js-aruco2 | 2.0.0 | github.com/damianofalcioni/js-aruco2 | MIT (`vendor/js-aruco2/LICENSE.txt`) | `aruco.js`, `cv.js` | 5fbd6344b8152de381cbe2ff64aa9c285999f15e8492cb092027542fe11d7d54, 1cb9e470388b32fbd132dc74d16ade42703126b805b044985418039b9ea8182b |
| qrcode-generator | 2.0.4 | github.com/kazuhikoarase/qrcode-generator | MIT (header in `qrcode.mjs`, © 2009 Kazuhiko Arase) | `qrcode.mjs` | ea91d7118a5395289170da848b7c6758b996163bfbccf312591ab65a4911b7c0 |

Notes
- A library licence does not by itself cover model weights or training data. The two MediaPipe models are used under the Apache-2.0 terms stated on their model cards. Their training data is Google's and is not redistributed here.
- Offline behaviour: the runtime and models load only when a body photo is analysed, and are cached by V2's worker after first use. If they cannot load, the app offers tape entry.
- Not used: teesize (GPL research reference, no code, data or weights copied), GarmentIQ (design reference only), OpenCV.js (ArUco detection is done with js-aruco2 instead, tested in `tests/unit/mat.test.mjs`), ONNX Runtime Web (no garment model with clear commercial rights was found; see `docs/GARMENT-MODEL-PLAN.md`).
- MIT licence text (applies to js-aruco2 and qrcode-generator): Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
