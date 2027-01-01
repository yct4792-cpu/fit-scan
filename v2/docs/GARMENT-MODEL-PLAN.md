# Plan for a learned garment keypoint model (not built)

V2's garment finder is geometric: it segments the tee from a contrasting surface after rectifying the photo, then finds points from the outline (symmetry, convex hull defects, edge direction). It cannot see seams, so the shoulder seam tips, the neck and the armhole are only ever suggested for the person to check.

A learned model could add seam-aware points. None is shipped because no garment keypoint model with clear commercial-use rights for its weights and training data was found:
- **teesize** (GPL research code): treated as a reference only. No code, data or weights were copied.
- **GarmentIQ**: design reference for segmentation and keypoints. Its weights and dataset rights would need a separate review before any use.
- DeepFashion2 and similar datasets carry non-commercial terms, so models trained on them are not suitable.

## Interface already in place
`src/garment/detect.js` returns `{ ok, points: { key: { a, b, status } }, problems, algorithm }` in image pixels. A model would plug in after rectification and return the same point names with `status: 'detected'` only where it has been validated, otherwise `'suggested'`. The review screen, measurements and T12 method counts need no change.

## Annotation schema for owned data
One JSON per photo: `{ photoId, device, surface, reference: 'A4'|'mat-A1'|'mat-A3', cut, size, points: { hsp_l, hsp_r, neck_l, neck_r, shoulder_l, shoulder_r, underarm_l, underarm_r, cuff_top_l, cuff_bottom_l, cuff_top_r, cuff_bottom_r, hem_l, hem_r, cb_neck, cb_hem }, tape: { flatChest, length, ... } }`, with points in rectified millimetres. Two annotators per photo; disagreements over 3 mm adjudicated.

## Evaluation before use
Train only on photos the owner has rights to (shop's own products, consenting households). Split by garment and merchant. Report per-point error in mm and per-measurement MAE and P95 against tape, with and without the model, on the same held-out garments, using `validation/analyze.mjs`. Ship only fields that beat the geometric baseline, and keep the rest as suggested.
