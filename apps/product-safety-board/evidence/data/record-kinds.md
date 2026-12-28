# Record kinds: Product Safety Board, mirroring the CPSC recall pages

Collected: 2026-12-14 (978 records) and 2026-12-27 America/New_York (18 records), from the CPSC Recall Retrieval
Web Service, one query per month by RecallDate. Seed files: `dataset/recalls.json` (the recall corpus every
household seed loads and pins by SHA-256) and `fixtures/households/hh-01.json` to `hh-06.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York (in both manifests).

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| recalls | yes | no | `cpsc-recalls-api-2026-12-14`, `cpsc-recalls-api-2026-12-27` (saferproducts.gov Recall Retrieval Web Service) | 996 | 996 | 996 / 0 / 0 / 0 | |
| recall photographs (picture field of recalls) | yes | no | the same sources; each photo URL is in its record | 13 files of 3,369 named | 13 shipped | 13 shipped files; 3,356 named but not downloaded | not synthetic: missing, see below |
| news releases and safety warnings | yes | no | none collected | 0 | 0 | none | not synthetic: missing, see below |
| people | no | no | | | 19 | 0 / 0 / 0 / 19 | household members and gift recipients of a fictional account |
| products | no | no | | | 240 | 0 / 0 / 0 / 240 | the account's own products; purchase, serial, order reference and owner are invented |
| watchlist | no | no | | | 24 | 0 / 0 / 0 / 24 | the account's own watchlist entries |
| saved | no | no | | | 28 | 0 / 0 / 0 / 28 | the recalls this account saved |
| reports | no | no | | | 8 | 0 / 0 / 0 / 8 | the account's own unsafe-product reports |
| claims | no | no | | | 9 | 0 / 0 / 0 / 9 | the account's own remedy claims |
| subscriptions | no | no | | | 7 | 0 / 0 / 0 / 7 | the account's own email alert sign-ups |
| alerts | no | no | | | 140 | 0 / 0 / 0 / 140 | alerts raised for this account |
| outbox | no | no | | | 0 | none in the seeds | mail copies sent to the account owner |

Local collection for recalls (also in `real-data.json`, written by `collect_stats.py`): 996 records, 24 raw files
(`dataset/raw/recalls-YYYY-MM.json`, committed verbatim), 3,560,761 bytes, raw file list SHA-256
`85bc477d6c3df8693df1056001826ddc58f88e51de8a400e78f3098f5d6b1927`; 978 records from the 2026-12-14 pull and 18
from the 2026-12-27 pull; every month from 2025-01 (25) to 2026-12 (39) has records.

How the seed was chosen: not chosen. `dataset/recalls.json` holds every record the queries returned, and each
household seed loads all of it. The household kinds are generated (`scripts/build-households.cjs`, replayed by
`scripts/build-contracts.cjs`); nothing was selected from a collection.

The product's own count for the same query: 996 records from the Recall Retrieval Web Service for RecallDate
2025-01-01 to 2026-12-27. The cpsc.gov search pages refused automated requests, so no count from those pages
was captured.

Labels: `node apps/product-safety-board/scripts/real-data.cjs` writes [labels.json](labels.json). A recall is
`real` with its source, pull time and the SHA-256 of its raw monthly file; an account record is `synthetic` with
its kind's reason.

## Check run

- Checker: `skills/env/skills/env-real-data/scripts/check_real_data.py` with `collect_stats.py`, `data_dates.py`
  and `report_html.py`, from upstream main at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` (latest change to the
  skill there: `bee10649a9adefc1de29aff8569aa24dfd859f14`, 2026-12-17). The scripts were taken with
  `git archive` into a scratch folder, unchanged. This branch does not carry them.
- The App has two manifests, because the checker requires every record path in every seed file and the recall
  corpus is a different file from the household seeds: [real-data.json](real-data.json) (recalls, seed
  `dataset/recalls.json`) and [real-data-households.json](real-data-households.json) (account kinds, the six
  household seeds). Both share `labels.json`.
- Commands, from the repository root (`<scripts>` is the checker folder):

```sh
node apps/product-safety-board/scripts/real-data.cjs --parsed <scratch>/parsed.jsonl
grep -v recall_photos <scratch>/parsed.jsonl > <scratch>/parsed-recalls.jsonl
python3 <scripts>/collect_stats.py --app apps/product-safety-board --raw apps/product-safety-board/dataset --parsed <scratch>/parsed-recalls.jsonl --write
python3 <scripts>/check_real_data.py --app apps/product-safety-board --html apps/product-safety-board/evidence/data/real-data-report.html > apps/product-safety-board/evidence/data/real-data-report.md
python3 <scripts>/check_real_data.py --app apps/product-safety-board --manifest evidence/data/real-data-households.json --html apps/product-safety-board/evidence/data/real-data-households-report.html > apps/product-safety-board/evidence/data/real-data-households-report.md
node apps/product-safety-board/scripts/real-data-examples.cjs 26-209 26-319 27-064
```

## Result

- Account kinds ([real-data-households-report.md](real-data-households-report.md), [html](real-data-households-report.html)):
  exit 0, evidence checks PASS. All 475 records are `synthetic` with a reason; the built-in scan of every seed
  string found no phone number, email address or link. (An earlier run flagged 23 generated order references in
  the `116-1234567-1234567` shape as phone numbers; the generator now writes them without the second dash.)
- Recalls ([real-data-report.md](real-data-report.md), [html](real-data-report.html)): exit 1, evidence checks
  FAIL, from the built-in leak scan only. Every recall is `real` (996 of 996, every month at 100%), the local
  collection matches the seed, and the three drawn examples have their pictures in [examples/](examples/). The
  scan's hits are all public agency data inside arrays, which a manifest cannot exempt ("declaring an object or
  array never exempts its contents"):

  | Hit | Where | What it is |
  | --- | --- | --- |
  | 3,369 links and 3,369 mentions of cpsc.gov | `recalls[].images[].sourceUrl` | the URL each recall photograph was served at |
  | 156 links | `recalls[].inconjunctions[]` | links to joint recalls in other countries, as published |
  | 7 phone numbers, 1 email address | `recalls[].images[].caption` | caption text as published (product labels and codes) |
  | 1 phone number | `recalls[].upcs[]` | a 10-digit UPC read as a phone number |
  | 1 mention of saferproducts.gov | `_provenance.source` | the file's own provenance note |

  None is personal data, and none can be removed without changing the real records. The decision on these is
  left to the reviewer; the counts above are what the check printed.

## Not collected (gaps, not synthetic data)

- **Recall photographs.** 13 of 3,369 are shipped (6 recalls). The other 3,356 (990 recalls) are listed one by
  one, with the URL each record gives and the file name to save it under, in
  [missing-photos.json](missing-photos.json) (`node scripts/import-images.cjs --list`). The cpsc.gov file host
  refused automated requests from the build environment. To fill the gap, the owner downloads the files by hand,
  then runs `node scripts/import-images.cjs --from <folder> --downloaded <date> --terms <status>`, which checks each
  file is a picture, copies it to `dataset/images/`, and records its recall, caption, source URL, SHA-256, download
  date and reuse status in `dataset/image-pool.json`. Reuse of firm-supplied photographs is `review_required` in
  `contribution/dataset.json` until the maintainers agree it. Until then the pages show "Photo not included". No
  picture was drawn or generated.
- **News releases and safety warnings.** None collected: the agency site refused automated requests.
  `dataset/news.json` is empty, and `scripts/import-news.cjs` fills it only from real pages. The checker cannot
  list a public kind with no records without an evidence error, so this kind is recorded here and not in the
  manifest.
- The full-window coverage and loading evidence stays in `../../dataset/coverage.json` and `scripts/coverage.cjs`.
