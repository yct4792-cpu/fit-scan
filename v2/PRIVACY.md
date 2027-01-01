# Privacy notes (Fit Scan V2)

- Photos and video frames are processed in memory on the device. They are never uploaded, never stored, never put in links, logs, service worker caches, localStorage, IndexedDB or exports.
- No analytics, advertising, session replay, crash reporting, fonts or scripts from other sites. The page's Content Security Policy allows only its own origin (`default-src 'self'`, plus `blob:`/`data:` images and `wasm-unsafe-eval` for the on-device model).
- No face recognition, identity, age or gender inference. The pose model finds body landmarks and a person mask only; the hair allowance uses the hair class of the segmentation mask.
- Saving is off until the person turns it on. Saved profiles hold a nickname, typed or confirmed measurements, dates, units and source, on this device only. Shop charts are stored separately. Delete one, delete all, export and restore are in Saved. Nothing syncs between devices.
- Share links and QR codes carry only the public garment chart (shop name, product code, colour, cut, sizes and their garment measurements). The chart is in the part of the link after `#`, which browsers do not send to the server. The app removes it from the address bar after reading it. Customer measurements, names and photos are never added to a link.
- The service worker caches only V2's own static files and model files, under cache names that start with `fitscan-v2-`, and never deletes other caches.
- Browser tests check that every request stays on the page's own origin and carries no query data (T10f).
