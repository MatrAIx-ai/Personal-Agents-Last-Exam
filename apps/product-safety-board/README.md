# Product Safety Board (work in progress, stage 1)

A fictional federal consumer product safety agency website that mimics cpsc.gov, for PALE. Approved proposal:
`proposals/environment/product-safety-board.md` (PR #422, plan-approved 2026-12-07). The agency name and seal
of cpsc.gov are not used anywhere; agency names and domains in record text are rewritten at build time.

**Status, honestly.** Work in progress, pushed early. Stage 1 runs on the shared runtime: the MCP service,
recall search and detail over the real dataset with virtual-time gating, account reads for one generated
consumer per run, saved recalls, watchlist, preferences and alert acknowledgement. 20 of the 39 declared tools
are implemented; the other 19 return `not_implemented` and say so in `tools.json` and `FUNCTIONS.md`. Matching
(exact / possible / unknown / confirmed mismatch), remedy claims, Mail notifications, the six scenario events
and the Web Host GUI are the next stages and are not built yet.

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
node apps/product-safety-board/scripts/build-contracts.cjs --check   # tools, schemas, seeds in sync
node apps/product-safety-board/scripts/coverage.cjs            # coverage report over the records
```

## Package map

| Path | Content |
| --- | --- |
| `dataset/` | Recall dataset (single source of truth), raw monthly pulls, image pool, household profiles, coverage |
| `src/` | `corpus.cjs` (time-gated recall reads), `operations.cjs` (tools), `model.cjs` (seed checks), `events.cjs` (declared events), `util.cjs` |
| `scripts/` | `build-dataset.py` (raw to normalized), `build-contracts.cjs` (tools, schemas, policies, seeds, counts; `--check`), `coverage.cjs` |
| `fixtures/` | Clock, binding, policies and the six household seeds (generated) |
| `tests/` | Business tests, dataset oracle checks, harness, MCP cases for `app:verify` |
| `examples/` | `run.cjs`, the standalone example `app:verify` runs |
| `gui/` | Still the standalone single-file frontend with its own embedded data copy; to be replaced by Web Host pages that read through the App tools |
| `FUNCTIONS.md`, `SPEC.md` | Tool table with status, behaviour rules |

Licence: MIT for code. Recall records are US government works, generally public domain; firm-supplied photos
are kept as served and their rights handling is to be agreed with maintainers before merge.
