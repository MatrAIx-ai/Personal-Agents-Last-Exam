# Delta evidence

Verification evidence for this package (run from the repository root and
from `apps/delta/`):

- `npm run app:verify -- --app apps/delta` — package contract verification.
- `npm test` in `apps/delta/` — business tests
  (`node --test tests/business.test.cjs`).
- `npm run example` in `apps/delta/` — end-to-end example over the
  fixtures (catalog, search both directions, round-trip booking, cancel
  preview, cancel, wallet balances).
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
  `layout/original-home-6.png`
- Implemented: `layout/implemented-home.png`
- Reference source: https://www.delta.com
- Capture date: Dec 3, 2026
- Workflow illustrated: home / search page (flight search entry point).
- What matches: the implementation reproduces the reference search-first
  home layout and booking panel structure. The implemented client is
  the reference client of the standalone Delta mirror (see
  `gui/README.md`); it is declared only in this package and is not wired
  to the repo reviewer bridge, which is a transport difference, not a
  layout one.

### Pair 2: Search results page

- Reference: `layout/original-results-1.png` through
  `layout/original-results-5.png`
- Implemented: `layout/implemented-results-atl-jfk-2026-12-09.png`
- Reference source: https://www.delta.com
- Capture date: Dec 3, 2026
- Workflow illustrated: search results page, Atlanta (ATL) to New York
  JFK, departing Dec 9, 2026.
- What matches: the implementation shows the same results-list layout,
  one row per flight option with times, stops and per-cabin fares, over
  the real snapshot flights for that date. Intentional difference: the
  implemented results cover only the snapshot routes and dates in this
  package's dataset.
