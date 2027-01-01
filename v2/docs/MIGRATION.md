# Migration and rollback (V1 to V2)

## What this branch changes
- Adds the folder `v2/` only. No file outside `v2/` is changed (check with `git diff --stat main -- . ':!v2'`, which prints nothing).
- V1 keeps its address (`/fit-scan/`), its files, its service worker (`sw.js`, cache `fitscan-2027-01-01a`) and its behaviour.
- V1 links to V2 nowhere yet. V2 links back to V1 ("Open the original Fit Scan").

## How V2 and V1 share one site
- V2 registers its own worker at `v2/sw.js` with scope `v2/`, caches only under names starting `fitscan-v2-`, and never deletes other caches.
- Tested in T10e: with V1's worker installed first, V2 installs its own worker, takes control of `/v2/`, works offline after the first visit, and V1 still opens offline.
- **Known risk, not fixed on this branch:** V1's worker deletes every cache that is not its own whenever V1 itself updates, and it answers the very first request to `/v2/` before V2's worker exists (it may store copies of V2 files in its own cache). V2 still works, but its offline copy is lost after a V1 update until the next online visit. The fix is a three-line change to the root `sw.js`, kept as a separate proposal in `docs/proposed-root-sw.patch` (not applied, not yet tested in the browser suite). Apply it only with a new V1 cache name and after testing the upgrade with V1 installed.

## Publishing V2 (your decision)
1. Review the pull request from `feat/fit-scan-v2` into `main` (none is opened automatically).
2. Merge. GitHub Pages then serves V2 at `https://yct4792-cpu.github.io/fit-scan/v2/` and V1 stays at the root.
3. Open `/v2/` on the iPhone, once online, then in flight mode, to confirm the offline copy.
4. Optional later: apply the root worker patch, and add a link from V1 to V2.

Do not call the preview production-ready until the upgrade behaviour has been checked on real phones that had V1 installed.

## Rollback
- Before merge: nothing to undo; delete the branch if not wanted.
- After merge: `git revert <merge commit>` on `main` removes `v2/` and leaves V1 as it was. Phones that opened V2 keep V2's worker for `/v2/` until it fails to fetch; to clear it sooner, ship `v2/sw.js` as a worker that deletes caches starting with `fitscan-v2-` and unregisters itself, then remove it in a later release.
- V1's base commit for this work is `42353e7`.
