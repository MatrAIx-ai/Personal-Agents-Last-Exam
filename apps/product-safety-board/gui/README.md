# GUI

`index.html` is the real standalone frontend as handed over: a single-file,
hash-routed React app (809,463 bytes), debranded at render time
(agency name/domains rewritten to Product Safety Board / PSB / psb.example),
with the 6-record sample dataset and its 13 photos embedded. It makes zero
network requests and runs by opening the file in a browser.

Refactor still owed before this is the PR GUI (see `../../GAP-REPORT.md`
items 4 and 8):
- Read from `../dataset/` as the single source of truth instead of the
  embedded copy, so the full pull drops in without a rebuild; serve photos
  from the image pool by poolKey.
- Split into `gui/index.html` + `gui/src/app.js` on the shared Web Host
  (`pale.web` extension, declared in `../contribution/gui.json`), connected
  to the same Agent MCP process so GUI and tools share state.
- Add the missing account pages (My Products, matching, claims, watchlist,
  saved, alert history, preferences) and deterministic form reference ids
  (today they derive from `Date.now()`).
- Reference captures and `gui-layout-compare` evidence do not exist yet
  (see `../evidence/layout/README.md`).
