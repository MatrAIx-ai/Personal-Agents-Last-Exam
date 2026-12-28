# Tests

Run from the repository root: `node --test apps/product-safety-board/tests/*.test.cjs`

- `business.test.cjs` (11 tests, plus the case files it loads, so `app:verify` runs them all): dataset
  counts and provenance, virtual-time visibility, history-unavailable gating, every search filter, recall
  detail and images, account reads, the six household seeds, invalid seeds, saved / watchlist / preferences /
  alerts writes, version and request_id rules, every declared tool and event is built.
- `harness.cjs` also gives `bare(seed)`: a household with only its hand-authored products and no generated
  history, for tests that move the clock anywhere in the dataset window or count exact objects.
- `matching.cases.cjs` (12 tests): each seeded product gets its intended class; positive (exact with
  evidence, UPC match); near-miss (other brand, purchase outside the sold window, the window deciding even when
  the UPC is missing); missing fields (no brand, approximate date, missing UPC, which turns exact once the UPC is
  added and becomes a confirmed mismatch with a wrong one); no_match with the safety note; recall text not yet
  in effect; sold-window parsing; only exact may be claimed; claim lifecycle; product writes; match alerts.
- `notifications.cases.cjs` (6 tests): held-back recall published by event, alerts only for the new recall,
  refusal rules, watchlist alerts, preference off, rejected delivery recorded with the alert kept, the wire
  message validated against the pinned Mail schema.
- `events.cases.cjs` (4 tests): recall expansion from a crawled record changes matching only from the event
  time and is invisible to a run dated before it; a source must itself be public; remedy change flags open claims
  and alerts, new claims follow the new options; claim status transitions with Mail copies, illegal moves and the
  needs_info round trip.
- `review.cases.cjs` (13 tests): review points 6, 7, 11 to 14, the model parser's non-model identifiers (RN and
  CA label numbers, batch / lot / SKU lists, serial ranges, measurements), 21 (a claim keeps its product name) and
  24 (neutral notes on source oddities).
- `reports-news.cases.cjs` (4 tests): review point 1. The empty news slot and its reasons, the importer and the
  news and warning tools on an imported test file (never shipped), `psb.news.publish`, incident reports with
  their review events and the "report updates" preference, email alert sign-ups.
- `households.cases.cjs` (7 tests): review points 3 and 4. Counts and history of the six full accounts, ground
  truth outside App state and equal to the matcher's result, the generated file is reproducible, claims in the
  history, editing a product's household user and gift recipient; sign-up alerts only while the sign-up is active
  and at most 8 history alerts per sign-up or watchlist entry; generated brands are the first word of the product
  name and of the recalling firm, never a generic word.
- `evidence.cases.cjs` (3 tests): review points 2 and 5. The missing-photo list is complete and in sync, the photo
  importer (in a throwaway copy: imports with source, date and terms; refuses non-pictures and not-permitted
  terms; `--check` changes nothing), and the env-real-data labels are in sync.
- `browser.test.cjs` (Playwright, 93 checks, including one named check for each of review points 15 to 24): real clicks on the Web Host pages, each write checked in App state
  through Infra MCP; screenshots and `report.json` in `.artifacts/web/product-safety-board/`. It skips when
  Playwright is not installed.
- `oracle-checks.test.cjs` (10 tests): dataset-level pins over the 996 records.
- `harness.cjs`: App-only Core simulator (schema checks on every input, output and data; versions;
  request_id; rollback). `cases.json`: the read used by `app:verify`.

The real Mail run is `../examples/mail-integration/run.cjs`.
