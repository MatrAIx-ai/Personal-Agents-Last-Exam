# Product Safety Board

A fictional federal consumer product safety agency website that mimics cpsc.gov, for PALE. Approved proposal:
`proposals/environment/product-safety-board.md` (PR #422, plan-approved 2026-12-07). The agency name and seal
of cpsc.gov are not used anywhere; agency names and domains in record text are rewritten at build time.

**Status, honestly.** The package runs end to end on the shared runtime:
- recall search and detail over the real dataset, gated by virtual time
- one generated consumer per run, with My Products, registration cards and stop-use
- recall matching: exact / possible / unknown (insufficient data) / confirmed mismatch, with per-field evidence
- remedy claims, labelled App-modeled; only an exact match may be claimed
- saved recalls, watchlist, preferences and alerts
- the events `psb.recall.publish`, `psb.recall.update` (from a crawled source record), `psb.recall.remedy_change`
  (labelled origin scenario), `psb.claim.status_change` and `psb.notification.delivery_recorded`
- Mail copies delivered through Messaging to the real Mail App, with the delivery outcome written back into App state
- Web Host pages (`gui/`) that read and write only through the App tools; the recall dataset has no second copy

30 of the 39 declared tools are implemented. The other 9 (news, warnings, incident reports, subscriptions)
return `not_implemented` and say so in `tools.json` and `FUNCTIONS.md`; so do `psb.report.status_change` and
`psb.news.publish`. Evidence with commands and results: `evidence/README.md`.

## Data

- `dataset/recalls.json`: **996 real recall records** from the CPSC Recall Retrieval Web Service, RecallDate
  2025-01-02 to 2026-12-17, queried month by month through 2026-12-27 (December 2026 in two pulls). Raw
  responses are kept verbatim in `dataset/raw/`. This is the single copy of the recall data the App reads.
- Gap: recalls dated 2026-12-28 to 2026-12-31 are not collected (future at the last pull).
- 13 firm-supplied photos in `dataset/images/` (indexed by `dataset/image-pool.json`); all other photos are
  metadata only and shown as unavailable.
- No news releases or product safety warnings were collected; those tools return `not_implemented`.
- Six **generated** households (`dataset/households.seed.json`), turned into one seed per household in
  `fixtures/households/` by `scripts/build-contracts.cjs`. One active consumer per run.

See `dataset/README.md` for coverage, labeling and the build steps.

## Run it

From the repository root (Node 18+, no install needed):

```sh
node --test apps/product-safety-board/tests/*.test.cjs        # business tests + dataset oracle checks
npm run app:verify -- --app apps/product-safety-board          # public runtime verification
node apps/product-safety-board/examples/run.cjs                # search and save one recall
node apps/product-safety-board/examples/mail-integration/run.cjs   # 7 cases with the real Mail App
npm run app:verify -- --app apps/product-safety-board --with examples/apps/mail
node apps/product-safety-board/scripts/build-contracts.cjs --check   # tools, schemas, seeds in sync
node apps/product-safety-board/scripts/coverage.cjs            # coverage report over the records
```

## Package map

| Path | Content |
| --- | --- |
| `dataset/` | Recall dataset (single source of truth), raw monthly pulls, image pool, household profiles, coverage |
| `src/` | `corpus.cjs` (time-gated recall reads), `matching.cjs` (exact / possible / unknown / mismatch), `operations.cjs` (tools, claims), `notify.cjs` (alerts and Mail copies), `publisher.cjs` (Messaging to Mail), `events.cjs`, `model.cjs` (seed checks), `util.cjs` |
| `scripts/` | `build-dataset.py` (raw to normalized), `build-contracts.cjs` (tools, schemas, policies, seeds, counts; `--check`), `coverage.cjs` |
| `fixtures/` | Clock, binding, policies and the six household seeds (generated) |
| `tests/` | Business tests (with matching and notification cases), dataset oracle checks, harness, MCP cases for `app:verify` |
| `examples/` | `run.cjs` and `scenario.json` (used by `app:verify`), `mail-integration/run.cjs` (real Mail demonstration) |
| `gui/` | Web Host pages (`index.html`, `src/app.js`, `src/style.css`); MCP tools only, no embedded data. See `gui/README.md` |
| `evidence/` | Evidence index, Mail demonstration output, layout measurement (`layout/`) |
| `FUNCTIONS.md`, `SPEC.md` | Tool table with status, behaviour rules |

Licence: MIT for code. Recall records are US government works, generally public domain; firm-supplied photos
are kept as served and their rights handling is to be agreed with maintainers before merge.
