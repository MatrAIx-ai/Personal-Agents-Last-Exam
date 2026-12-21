# Product Safety Board dataset

Single structured dataset for the Product Safety Board environment (PALE PR #422), extracted
2026-12-13 from the Dute handoff package (`index.html` and `data/recalls.json` in `pale-sites-pkg/product-safety-board/`).
Form follows the Earthbnb alignment template: one dataset as the single source of truth,
provenance on every record, sampled image pool referenced by key, sample/full split with
live counts in `coverage.json`.

## Files

| File | Contents |
|---|---|
| `raw/recalls-YYYY-MM.json` | Verbatim CPSC API records, one file per RecallDate month (24 files, 2025-01..2026-12), each with its own `_provenance` block. Raw layer is never edited or debranded. |
| `recalls.json` | Normalized full dataset the app reads (978 records). Field-for-field the transform the current frontend applies at load time, made explicit as data (debranding included), plus `products[]`/`revisions[]`/`historyUnavailable`. Sorted date-desc, id-desc. Regenerate with `scripts/build-dataset.py`; never hand-edit. |
| `recalls.sample.json` | Frozen sample split: the original 6 development-sample records (RecallIDs 11080-11085), for quick runs and oracle-pin comparability. |
| `image-pool.json` + `images/` | Sampled image pool index and the 13 extracted JPEGs. Records reference `poolKey` (`"<RecallID>-<n>"`); unsampled images carry `placeholder: true` with reason and metadata. Images are never embedded per record. |
| `households.seed.json` | Six seeded household profiles (generated, labeled), regenerated against the full data. One active consumer per run. |
| `coverage.json` | Machine-readable coverage accounting: window, per-month real/generated counts, gaps, sample/full status. |

## Current coverage (exact, from the records)

- **978 real records**, 978 unique RecallIDs, `RecallDate` **2025-01-02..2026-12-10**
  (2025: 420; 2026 Jan 1-Dec 14 query: 558). Full pull merged 2026-12-14.
- Source: CPSC Recall Retrieval Web Service (`saferproducts.gov/RestWebServices/Recall`),
  monthly RecallDate pulls 2025-01-01..2026-12-14, crawled 2026-12-14T08:19-08:22Z,
  label `REAL`; exact query URL per month in each raw file's `_provenance`.
- Remaining gap: **2026-12-15..2026-12-31 not yet collected** (future at crawl time);
  re-pull December 2026 after month end so the window reaches 2026-12-31.
- 13 pooled photos sampled across the Dec 2026 sample's 6 product types; the other
  3,310 image entries are metadata-only placeholders (files not downloaded).
- Field presence in the full set: every record has exactly 1 product (no multi-product
  records in this pull; `products[]` still keeps all products); `Products[].Type`/
  `CategoryID` are empty for all 420 records from 2025 and present for 160 of 558 from
  2026 (95 distinct types); 28 records carry UPCs; **no record carries a model number**
  (`Products[].Model` empty in all 978); `SoldAtLabel` is null in all 978 (label is
  parsed from the first Retailers entry); remedy options Refund x654, Repair x204,
  Replace x168, plus 5 one-off values preserved verbatim; Canada `Inconjunctions`
  links in 151 records; 349 records have `LastPublishDate` after `RecallDate` and are
  marked `historyUnavailable: true` (pre-revision text not recoverable from this pull).
- Households: 6 generated profiles (see labeling below), covering exact / possible /
  near-miss / unknown / missing-field / no-match across 2025 and 2026 records.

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
  come from the real records' sold-at text; model is null everywhere (source carries none);
  UPC is null except the one value copied from its source record (Pearhead, RecallID 10144).

## How the full API pull merges in

The full pull (978 records, RecallDate from 2025-01-01) landed 2026-12-14 and was merged
into this structure without reshaping, per the steps below (December 2026 re-pull after
month end is the only remaining step-5 item):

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
4. **Images**: new photos join the pool under their `"<RecallID>-<n>"` key with caption,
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
