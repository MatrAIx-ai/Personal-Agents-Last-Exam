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
