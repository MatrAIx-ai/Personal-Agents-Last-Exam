# Tests

Run from the repository root: `node --test apps/product-safety-board/tests/*.test.cjs`

- `business.test.cjs` (12 tests, plus the two case files it loads, so `app:verify` runs them all): dataset
  counts and provenance, virtual-time visibility, history-unavailable gating, every search filter, recall
  detail and images, account reads, the six household seeds, invalid seeds, saved / watchlist / preferences /
  alerts writes, version and request_id rules, not-implemented tools and events change nothing.
- `matching.cases.cjs` (12 tests): each seeded product gets its intended class; positive (exact with
  evidence, UPC match); near-miss (other brand, purchase outside the sold window, the window deciding even when
  the UPC is missing); missing fields (no brand, approximate date, missing UPC, which turns exact once the UPC is
  added and becomes a confirmed mismatch with a wrong one); no_match with the safety note; recall text not yet
  in effect; sold-window parsing; only exact may be claimed; claim lifecycle; product writes; match alerts.
- `notifications.cases.cjs` (6 tests): held-back recall published by event, alerts only for the new recall,
  refusal rules, watchlist alerts, preference off, rejected delivery recorded with the alert kept, the wire
  message validated against the pinned Mail schema.
- `oracle-checks.test.cjs` (10 tests): dataset-level pins over the 996 records.
- `harness.cjs`: App-only Core simulator (schema checks on every input, output and data; versions;
  request_id; rollback). `cases.json`: the read used by `app:verify`.

The real Mail run is `../examples/mail-integration/run.cjs`. Still to add: the remaining events, browser test.
