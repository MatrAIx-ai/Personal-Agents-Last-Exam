# Source-aligned page polish: from v2 to v3

This iteration retains the original 35 source facts, original source screenshots, viewport, catalog, user fixtures and unmodified upstream layout facts/comparator. Only the app GUI and remeasured candidate evidence change. The new source-aligned record search suggests exact matches first and additional real catalog records with the same numeric suffix or type-year prefix, without changing the exact submitted search query.

| Previously low-scoring page | Previous | Current |
|---|---:|---:|
| account-profile | 0.4847 | 0.9854 |
| claim | 0.2577 | 0.5421 |
| department-events | 0.2577 | 0.5927 |
| department-plumbing | 0.2577 | 0.5984 |
| search-locations-empty | 0.3436 | 1.0000 |
| search-records-result | 0.4861 | 0.8470 |
| service-fire-alarm | 0.4509 | 0.9827 |
| service-fire-sprinkler | 0.4861 | 0.9926 |
| service-water | 0.4509 | 0.9996 |

Overall average: **0.7295 → 0.8479**. All 35 pages meet 0.50 individually; lowest claim at 0.5421. Source-side screenshots remain 34; record-files is geometry only. Three real images were privacy-cropped. No new real government transactions were performed.

Actual changes: compact department descriptions and meaningful working navigation; source-specific fire alarm, sprinkler and water-flow requirements and revision guidance; real catalog record suggestions and compact record rows; profile card header and paired fields; concise record-claim and location search operating guidance; source-aligned sidebar and typography. No scorer change, no fabricated reference media, no disabled functional controls. The six approved open-license image replacements remain distinct from original protected media.

See [comparison](layout/report/index.html), [numeric delta](layout/layout-polish-delta.json), and [verification](verification/).
