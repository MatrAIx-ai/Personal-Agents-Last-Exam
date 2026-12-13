# America Daily dataset (skeleton)

Single source of truth shape for the PR package. No article bodies or images are
copied into this skeleton: full-text/image distribution must be agreed with
maintainers before merge, and the local snapshot is not the proposed archive.

## Partitions (planned convention from the approved proposal)
- `dataset/articles/YYYY-MM/<section>.jsonl` (monthly, by section)
- `dataset/live/YYYY-MM.jsonl`, `dataset/videos/YYYY-MM.jsonl`
- `dataset/puzzles/YYYY-MM.jsonl`, `dataset/newsletters.json`, `dataset/plans.json`
- `dataset/readers/seeds.json` (synthetic readers, generated, labeled)
- `dataset/coverage.json` + `dataset/coverage.md` (monthly real/generated counts, gaps)

## Record keys and merge rules for the future crawl
- Article primary key: `ad-art-<hash of canonical URL>`; dedupe by canonical URL.
- Every real record: `source_url`, `crawl_date`, `sha256`, `provenance: "real"`.
- Every generated record: `provenance: "generated"`, generator name/version/seed,
  method noted here, in the data layer, and in the coverage report.
- Revisions are append-only: `revisions[]` with `available_from`, `kind`
  (update/correction), `note`, and `body_status` (`captured`, `unavailable`,
  `excluded`). Never serve a later corrected body under an earlier timestamp.
- Merge is idempotent by primary key + revision `available_from`; a re-crawl
  adds new revisions, never rewrites history in place.

## Current local snapshot (not yet loaded)
Real Dec 6, 2026 snapshot held outside this package: 8 full articles,
94 homepage items, section-front headline lists, 3 subscription plans,
archive sitemap method. See ../../INVENTORY.md.
