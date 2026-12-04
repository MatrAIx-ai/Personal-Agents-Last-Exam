# Hertz evidence

Verification evidence for this package (run from the repository root and
from `apps/hertz/`):

- `npm run app:verify -- --app apps/hertz` — package contract verification.
- `npm test` in `apps/hertz/` — business tests
  (`node --test tests/business.test.cjs`), including an exactness sweep
  that reproduces every crawled Pay Now / Pay Later total in the
  snapshot (22 pickup dates x 11 classes) through the search tool.
- `npm run example` in `apps/hertz/` — end-to-end example over the
  fixtures (catalog, search, quote, booking, manage lookup, modify
  preview, cancel preview, cancel, points balances).
- Repository-level `npm test` from the repo root.

The exact pass counts from the submission run are recorded in the PR
description (`PR-DESCRIPTION.md` at the working-copy root).

## Layout comparison

Screenshot pairs comparing the reference product with the hosted
implementation, stored in `layout/`. The originals were captured from
the live reference site; the implemented screenshots were captured from
our hosted implementation and provided by the author on Dec 3, 2026.

Layout similarity scores are intentionally left blank for now and will
be produced with the gui-layout-compare tooling later.

### Pair 1: Home / search page

- Reference: `layout/original-home-1.png` through
  `layout/original-home-9.png`
- Implemented: `layout/implemented-home.png`
- Reference source: https://www.hertz.com
- Capture date: Dec 3, 2026
- Workflow illustrated: home / search page (rental search entry point).
- What matches: the implementation reproduces the reference search-first
  home layout, with the pickup location, dates and driver-age panel in
  the same position. The implemented client is the reference client of
  the standalone Hertz mirror (see `gui/README.md`); it is declared only
  in this package and is not wired to the repo reviewer bridge, which is
  a transport difference, not a layout one.

### Pair 2: Search results page

- Reference: `layout/original-results-1.png` through
  `layout/original-results-6.png`
- Implemented: `layout/implemented-results-wasx10-2026-12-09.png`
- Reference source: https://www.hertz.com
- Capture date: Dec 3, 2026
- Workflow illustrated: search results page, Washington DC Union Station
  (WASX10) pickup, Dec 9, 2026.
- What matches: the implementation shows the same vehicle-list layout,
  one card per class with Pay Now and Pay Later prices side by side.
  Intentional difference, also stated in `gui/README.md`: the reference
  client shows the standalone mirror's full catalog (5 locations,
  14 classes, generated prices), while the Core operations in this
  package ship only the real crawled WASX10 snapshot (1 location,
  11 classes).
