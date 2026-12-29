# MeepleTable delivery evidence

- GUI screenshots (all five views, shared Web Host, full seed):
  `validation/shots/` — library, game detail, reserve, waitlist, session
  (2026-12-26 round, before the latest GUI changes).
- Layout: [layout 0.70 -> pass](layout/report/index.html) —
  library 0.71, reserve 0.70; N/A detail/waitlist/session (no public
  Snakes & Lattes page).
  See `layout/README.md` for the embedded-library reference note.
- Ordered workflow demonstration: `validation/control-sweep.json` —
  browse/filter/search, detail, incident, hold, reserve, waitlist, check in,
  extend, end, reload/back/forward/direct links, GUI<->MCP writes
  (2026-12-26 round, not run again since: no browser was available).
- Dataset: `dataset/README.md` + `node scripts/coverage.cjs` (games mixed
  with invented fields named, fabricated private records with reason,
  real/mixed/synthetic shares by kind/month, dates fitted to the clock).
- Pictures: `captures/README.md`, `assets/pictures-manifest.json`
  (3 openly licensed cafe photos and 116 openly licensed same-game
  photos of 300 games, CC0/CC BY/CC BY-SA, credited on the page;
  featured page, seeded visible records and 44 of the 50 most popular
  games pictured, per-title search log for the other 184 games in
  `assets/picture-search-log.json`; unlicensed box art removed
  2026-12-15, no drawn placeholders, see `assets/README.md`).
- Dependencies/Mail: `dependencies/README.md`.
- Validation summary: `validation/README.md`.
