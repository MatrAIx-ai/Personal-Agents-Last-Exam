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
