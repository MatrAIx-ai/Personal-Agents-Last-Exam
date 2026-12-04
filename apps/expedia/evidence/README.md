# Expedia evidence

Verification evidence for this package (run from the repository root
and from `apps/expedia/`):

- `npm run app:verify -- --app apps/expedia` — package contract
  verification.
- `npm test` in `apps/expedia/` — business tests
  (`node --test tests/business.test.cjs`).
- `npm run example` in `apps/expedia/` — end-to-end example over the
  fixtures (catalog, search, booking, cancel preview, cancel,
  OneKeyCash balances).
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
  `layout/original-home-8.png`
- Implemented: `layout/implemented-home.png`
- Reference source: https://www.expedia.com
- Capture date: Dec 3, 2026
- Workflow illustrated: home / search page (stay search entry point).
- What matches: the implementation reproduces the reference search-first
  home layout, with the destination, dates and travellers panel in the
  same position. The implemented client is the reference client of the
  standalone Expedia mirror (see `gui/README.md`); it is declared only
  in this package and is not wired to the repo reviewer bridge, which is
  a transport difference, not a layout one.

### Pair 2: Search state and search results page

- Reference: `layout/original-results-1.png` through
  `layout/original-results-9.png`
- Implemented: `layout/implemented-search-dc-2026-12-09.png` (search
  state) and `layout/implemented-results-dc-2026-12-09.png` (results)
- Reference source: https://www.expedia.com
- Capture date: Dec 3, 2026
- Workflow illustrated: search results page, Washington, DC, check-in
  Dec 9, 2026, 2 travellers, 1 room.
- What matches: the implementation shows the same property-list layout,
  one card per property with photo, name, rating and per-night price
  plus total. Intentional difference, also stated in `gui/README.md`:
  the reference client's photographs show the standalone mirror's
  generated properties, while this package's bookable dataset is the
  five real crawled anchor properties; the photos are reference-client
  dressing, not dataset content.
