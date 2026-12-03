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
