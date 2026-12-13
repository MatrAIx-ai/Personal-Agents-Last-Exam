# Product Safety Board dataset

Single structured dataset for the Product Safety Board environment (PALE PR #422), extracted
2026-12-13 from the Dute handoff package (`index.html` and `data/recalls.json` in `pale-sites-pkg/product-safety-board/`).
Form follows the Earthbnb alignment template: one dataset as the single source of truth,
provenance on every record, sampled image pool referenced by key, sample/full split with
live counts in `coverage.json`.

## Files

| File | Contents |
|---|---|
| `raw/recalls-2026-12.json` | Verbatim CPSC API records for one RecallDate month, with the original `_provenance` block. Raw layer is never edited or debranded. |
| `recalls.json` | Normalized dataset the app reads. Field-for-field the transform the current frontend applies at load time, made explicit as data (debranding included). Sorted date-desc, id-desc. |
| `image-pool.json` + `images/` | Sampled image pool index and the 13 extracted JPEGs. Records reference `poolKey` (`"<RecallID>-<n>"`); images are never embedded per record. |
| `households.seed.json` | Six seeded household profiles (generated, labeled). One active consumer per run. |
| `coverage.json` | Machine-readable coverage accounting: window, per-month real/generated counts, gaps, sample/full status. |

## Current coverage (exact, from the records)

- **6 real records**, all `RecallDate` **2026-12-03**, `LastPublishDate` 2026-12-03.
  RecallNumbers 27102, 27112, 27113, 27115, 27116, 27117 (RecallIDs 11080-11085).
- Source: CPSC Recall Retrieval Web Service
  (`saferproducts.gov/RestWebServices/Recall?format=json&RecallDateStart=2026-12-02&RecallDateEnd=2026-12-05`),
  crawled 2026-12-06T10:09Z, label `REAL`. This is a development sample, not the dataset.
- 13 photos (one per `Images[]` entry across the 6 records), firm-supplied, as served by
  cpsc.gov; extracted verbatim from the frontend's embedded data URLs.
- Field presence in the sample: every record has 1 product, 1 hazard, 1 remedy, 1 injury entry,
  remedy options (Refund x4, Replace x2, Repair x1 across records), units text, sold-at text,
  consumer contact, country of manufacture (China in all 6). **No record carries a UPC or a
  model number** (`ProductUPCs` empty, `Products[].Model` empty in all 6); `SoldAtLabel` is
  null in all 6; `Manufacturers`/`Distributors` empty in all 6; `Importers` in 5 of 6;
  Canada `Inconjunctions` links in 2 of 6.
- Households: 6 generated profiles (see labeling below). Everything else is a gap:
  2025-01..2026-11 not pulled; December 2026 outside Dec 2-5 not pulled.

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
- `households.seed.json` is generated (hand-authored seed draft v1): people and purchase dates
  are invented; owned-product names/brands/retailers/windows come from the real records'
  sold-at text; UPC/model are null rather than invented, because the source carries none.

## How the full API pull merges in

The full pull (about 965 records, RecallDate from 2025-01-01) lands after the format spec is
agreed. It drops into this structure without reshaping:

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
