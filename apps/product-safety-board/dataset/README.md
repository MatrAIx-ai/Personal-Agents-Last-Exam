# Product Safety Board dataset

Single structured dataset for the Product Safety Board environment (PALE PR #422), extracted
2026-12-13 from the Dute handoff package (`index.html` and `data/recalls.json` in `pale-sites-pkg/product-safety-board/`).
Form follows the Earthbnb alignment template: one dataset as the single source of truth,
provenance on every record, sampled image pool referenced by key, sample/full split with
live counts in `coverage.json`.

## Files

| File | Contents |
|---|---|
| `raw/recalls-YYYY-MM.json` | Verbatim CPSC API records, one file per RecallDate month (24 files, 2025-01..2026-12), each with its own `_provenance` block (`pulls[]` when a month holds more than one pull, as December 2026 does). Raw layer is never edited or debranded. |
| `recalls.json` | Normalized full dataset the app reads (996 records). Field-for-field the transform the current frontend applies at load time, made explicit as data (debranding included), plus `products[]`/`revisions[]`/`historyUnavailable`. Sorted date-desc, id-desc. Regenerate with `scripts/build-dataset.py`; never hand-edit. |
| `recalls.sample.json` | Frozen sample split: the original 6 development-sample records (RecallIDs 11080-11085), for quick runs and oracle-pin comparability. |
| `image-pool.json` + `images/` | Sampled image pool index and the 13 extracted JPEGs. Records reference `poolKey` (`"<RecallID>-<n>"`); unsampled images carry `placeholder: true` with reason and metadata. Images are never embedded per record. |
| `households.seed.json` | Six seeded household profiles (generated, labeled), regenerated against the full data. One active consumer per run. |
| `coverage.json` | Machine-readable coverage accounting: window, per-month real/generated counts, gaps, sample/full status. |

## Current coverage (exact, from the records)

- **996 real records**, 996 unique RecallIDs, `RecallDate` **2025-01-02..2026-12-17**
  (2025: 420; 2026: 576). Label `REAL` on every record.
- Source: CPSC Recall Retrieval Web Service (`saferproducts.gov/RestWebServices/Recall`),
  monthly RecallDate pulls. Two pulls make up December 2026:
  - Pull 1, crawled 2026-12-14T08:19-08:22Z: monthly queries 2025-01-01..2026-12-14,
    978 records (December: 21, dated Dec 3 and Dec 10).
  - Pull 2, pulled 2026-12-27 (America/New_York, crawl time 2026-12-28T04:36:00Z), done on the
    maintainer side because the build container cannot reach saferproducts.gov:
    `RecallDateStart=2026-12-11&RecallDateEnd=2026-12-27`, 18 records, all RecallDate 2026-12-17,
    RecallIDs 11101..11118. Appended verbatim to `raw/recalls-2026-12.json`; that file's
    `_provenance.pulls[]` lists both pulls (query URL, crawl time, record count, RecallIDs) and each
    normalized record carries the query and crawl time of the pull that returned it. A full
    2026-12-01..2026-12-27 query returned 39 records = 21 + 18, no ID overlap; no recalls are
    dated 2026-12-18..2026-12-27.
- **Complete through 2026-12-27. Remaining gap: 2026-12-28..2026-12-31 not yet collected**
  (future at the last pull); re-pull December 2026 after month end before final acceptance.
- 13 pooled photos sampled across the Dec 2026 sample's 6 product types; the other
  3,356 image entries are metadata-only placeholders (files not downloaded).
- Field presence: every record has exactly 1 product (`products[]` still keeps all products);
  `Products[].Type`/`CategoryID` are empty for all 420 records from 2025 and present for part
  of 2026 (106 distinct types overall); 28 records carry UPCs; **no record carries a model
  number** (`Products[].Model` empty in all 996); two records (RecallNumbers 25326, 26162) carry
  no hazard text in the source and are kept as served; remedy options are kept verbatim
  (Refund, Repair, Replace plus a few one-off values); 349 records have `LastPublishDate` after
  `RecallDate` and are marked `historyUnavailable: true` (pre-revision text not recoverable).
- Households: 6 generated profiles (see labeling below), covering exact / possible /
  near-miss / unknown / missing-field / no-match across 2025 and 2026 records. The App loads
  them as seeds built by `scripts/build-contracts.cjs` into `../fixtures/households/hh-0N.json`
  (invented person name and email added; `recallId`/`matchClass` ground truth stays here and never
  enters App state).

## Schema (normalized `recalls.json`)

Per record: `id` (RecallID), `number` (display form `27-116`), `recallNumberRaw`, `date`
(RecallDate), `lastPublishDate`, `year`/`slug`/`path` (parsed from the record URL),
`title`, `productName`, `productType`, `categoryId`, `products[]` (name, description, model,
type, categoryId, numberOfUnits), `description`, `hazard`, `remedy`, `remedyOptions[]`,
`units`, `injuries`, `soldAtLabel`, `soldAt`, `extraRetailers[]`, `importers[]`,
`distributors[]`, `manufacturers[]`, `countries[]`, `upcs[]`, `models[]`, `contact`
(debranded free text), `contactWebsite`, `contactEmail`, `contactPhone`,
`images[]` (`poolKey`, `caption`, `sourceUrl`), `inconjunctions[]`, `sourceUrl`, and
`provenance` (`label`, `source`, `crawledAt`, `sourceFile`).

Debranding applies to normalized text fields only, with the frontend's exact rules
(agency name -> Product Safety Board, CPSC -> PSB, cpsc.gov/saferproducts.gov -> psb.example).
Raw records keep real names and URLs. Firm and product brand names are factual data and stay
in both layers.

## Labeling rules

- Crawled records: `provenance.label = "real"` with source URL, crawl timestamp, source file.
- Anything sampled or simulated: `label = "generated"` with generator name, version/seed and
  method, noted in the data file, the data layer, and any report or footer that shows counts.
  Generated data never invents an unavailable/sold-out-style state; here that means generated
  records never invent a recall, a remedy, or a match outcome.
- `households.seed.json` is generated (hand-authored seed v2, 2026-12-14, against the full
  data): people and purchase dates are invented; owned-product names/brands/retailers/windows
  come from the real records' sold-at text; a model is copied from the model the recall's own text
  names (`recall-models.json`) for products meant to match exactly, and null otherwise; UPC is null
  except the one value copied from its source record (Pearhead, RecallID 10144).
- `households.generated.json` is generated by `../scripts/build-households.cjs` (generator
  version and one seed per household in the file): household members and gift recipients
  (invented people), 18 to 56 more products per household and a dated history before the account
  set-up time (2026-12-01). Products made from real recalls copy the record's name, brand,
  retailer, price and sold window and are checked with the App matcher for their intended class;
  generic items are invented listings the matcher matches to no recall. Order references, serials,
  report text and every history step are invented. `matchClass` and `recallId` are ground truth for
  scoring and never enter App state. `node scripts/build-households.cjs --check` confirms the file
  is reproducible.
- `news.json` holds real news releases and product safety warnings only. It ships **empty**: the
  agency site refused automated requests from the build environment, so nothing was collected, and
  nothing is invented. `_provenance.status` is `empty` with the reason, and every tool says so.
  `../scripts/import-news.cjs <file>` imports items from pages or exports the maintainers save; the
  input format (one JSON object per item: kind, title, date, url on cpsc.gov, body, crawled_at,
  optional categories, recall_numbers and hazard) is documented in the script's header. Each item
  keeps its address and crawl time with `label: real`.

## How the full API pull merges in

The full pull (978 records, RecallDate from 2025-01-01) landed 2026-12-14 and the late-December
supplement (18 records) on 2026-12-27; both were merged into this structure without reshaping,
per the steps below (a December 2026 re-pull after month end is the only remaining step-5 item):

1. **Raw layer**: one file per RecallDate month, `raw/recalls-YYYY-MM.json`, each with its own
   `_provenance` (exact query URL, crawl timestamp, label `real`). Records verbatim from the
   API. The current sample file is replaced by the real December 2026 month file.
2. **Dedupe key**: `RecallID`. The same recall can reappear across monthly pulls when it is
   revised (model expansion, remedy change). Keep every pulled version in raw; the normalized
   record carries `lastPublishDate` and a `revisions[]` list (each version's LastPublishDate
   plus the fields that changed), so a scenario dated before a revision never sees later
   information. Where an earlier version cannot be recovered, mark
   `historyUnavailable: true` on the record instead of backfilling today's text.
3. **Normalized rebuild**: `recalls.json` is regenerated from all raw month files by the same
   transform documented above (plus `revisions[]`). It is a build artifact; never hand-edit it.
   Multi-product records keep all products in `products[]`; list/search must stop assuming
   `Products[0]` only (see GAP-REPORT).
4. **Images**: `node scripts/import-images.cjs --list` lists every photo not shipped (committed copy:
   `evidence/data/missing-photos.json`); `node scripts/import-images.cjs --from <folder> --downloaded <date>
   --terms <status>` imports files downloaded by hand. New photos join the pool under their `"<RecallID>-<n>"` key with caption,
   source URL, byte size and SHA-256 in `image-pool.json`. If the full pull's photo volume is
   too large to ship whole, sample per product type (Earthbnb pool rule) and mark unsampled
   records' images as placeholder with the reason recorded; never substitute a different
   product's photo as if it were the recalled product.
5. **Coverage**: `coverage.json` gains a `byMonth` entry per month (real/generated counts),
   gaps shrink to what is actually missing, and the window must reach 2026-12-31 before final
   acceptance. Unpublished future days are reported as not yet collected, never as covered.
6. **Sample/full split**: the current 6 records are the sample until the full pull lands.
   After it lands, freeze a sample subset (one month or a fixed record list) as
   `recalls.sample.json` for quick runs; `recalls.json` becomes the full set. Counts by
   provenance are served live (getDatasetInfo), Earthbnb-style.
7. **Households**: regenerate `households.seed.json` against the full data so owned products
   reference real recall records across categories and years; keep the match-class coverage
   (exact / possible / unknown / near-miss / missing-field / no-match) and the generated label.
