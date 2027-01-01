# Field validation protocol (Fit Scan V2)

Nothing in V2 has been validated on real people or real garments yet. The numbers in the test report come from synthetic images with known answers. This protocol says how to collect real evidence. Targets below are goals for the study, not promises.

## What to compare
- **Garment (A4 or mat):** each of the nine points of measure against a steel tape or ruler on the same flat-laid shirt, read by a second person who has not seen the app's number.
- **Body:** chest girth from front and side photos against a soft tape at the same level, same clothing layer, breathing out normally.

## Set-up
- Garment: hard flat surface that contrasts with the shirt, shirt smoothed, sleeves out, A4 sheet flat on the same surface near the chest (or the printed mat, checked with its check line first). Photo from straight above, phone held level.
- Body: fitted clothing, arms as the app asks, whole body in frame, plain wall, phone at chest height about 2.5 m away, measured height (stadiometer or wall and book).
- Children: a parent or guardian present and consenting. Record age band only (no birth date, no names). Child results stay exploratory in the app.

## Sample (initial plan from the V2 specification)
- **Development pilot:** 30 tees and 20 consenting adults, only to tune guidance and thresholds.
- **Independent evaluation:** at least 100 unseen tees from five merchants and 100 new adult shoppers. Split by garment, subject and merchant so nothing used for tuning is reused.
- Vary cuts within scope, sizes, colours, prints, lighting, floor textures, skin tones and body shapes, and include hard cases the app should refuse.
- Devices: iPhone 14 Pro Max in Safari first, plus at least one older iPhone and one Android phone.
- Children only in a separate supervised study with guardian consent. Adult calibration is not reused for children.

## Reference measurement
Two trained measurers, each blind to the app's number, use a verified tape or steel ruler and the same landmark definitions as the app (see `src/garment/defs.js`). Each takes duplicate readings; disagreements over 5 mm are adjudicated and the agreed value recorded as `reference_mm`.

## Recording
Fill `measurements-template.csv`, one row per measurement per trial:
`session_id, subject_id (code), garment_id (code), device, operator, trial (1..3), target (e.g. garment.flatChest, body.chest), method (auto, corrected, manual, tape), app_mm (blank if the app refused), reference_mm, reference_tool, app_status (detected, suggested, corrected, manual, refused), corrected (yes/no), notes`.
No photos, names or faces go in the file.

## Analysis
`node validation/analyze.mjs your-file.csv` prints bias, mean and median absolute error, 95th percentile error, limits of agreement, repeatability, refusal rate (coverage), how often people corrected the points, share within 10 mm, and a 95% interval for the mean error that resamples whole subjects or garments. With an empty file it prints `No validation data`.

## Initial targets (goals for the study, not promises)
- Flat chest and tee length: each MAE at or under 7 mm and P95 at or under 15 mm.
- Shoulder span and sleeve length: each MAE at or under 10 mm.
- Body chest girth: MAE at or under 20 mm and P95 at or under 40 mm (adults, fitted clothing).
- Other fields: set and test separate limits before claiming any accuracy for them.
- Tighten the limits when a merchant's size steps are smaller than the error band. If the measured error band could change the winning size, the app must ask for confirmation or show both sizes (it already shows a comparison when sizes are close).

## Fit validation (does the recommended size fit?)
Shoppers try the available adjacent sizes in random order before seeing the recommendation and say which are acceptable (several, or none). Report acceptable first pick among decisive recommendations, the share of attempts that got a decisive recommendation, too-tight outcomes, completion, time and abandonment. Initial goal: at least 90% acceptable first picks at at least 80% coverage, compared against the shop's normal size chart.

## Retailer pilot (design only; the prototype has no tracking)
Compare the normal chart with Fit Scan on eligible product sessions: conversion, size-related exchanges per delivered order after the full returns window, staff minutes per SKU and margin after returns. Collect these from the shop's own order system with the shop's consent, not from the app. A free shopper experience with paid merchant tools is a hypothesis to test, not a plan.

Until such studies are run and published, the app keeps its wording about estimates and intervals, and shops must not advertise an accuracy figure.
