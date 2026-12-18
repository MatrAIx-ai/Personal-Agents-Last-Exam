# Record kinds: Morselog, mirroring Cronometer

Written by `tools/real-data.cjs` (do not edit by hand).

Collected: USDA FoodData Central downloads fdc-foundation-2026-10 at 2026-12-18T05:32:00Z and fdc-sr-legacy-2018-04 at 2026-12-18T05:31:00Z (UTC, as in `data/PROVENANCE.md`; the evening of 2026-12-17 in America/Los_Angeles). Seed: `apps/morselog/seeds/default.json`, checked through the export `apps/morselog/evidence/data/dataset-export.json` (catalog foods from `data/catalog.json`, every other kind from the seed, unchanged).
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles (`timezone` in `real-data.json`). Clock: 2026-11-18T09:00:00-08:00.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| catalog foods (`data/catalog.json`, package data) | yes | no | `fdc-foundation-2026-10`, `fdc-sr-legacy-2018-04` (https://fdc.nal.usda.gov/download-datasets, CC0-1.0) | 1,500 parsed (1141 sr-legacy-2018-04, 359 foundation-2026-10) from downloads of 8,217 foods | 1,500 (in the App package, not in the seed) | 1,500 / 0 / 0 / 0 |  |
| default targets (`data/dri.json`) | yes | no | `dga`, `nih-ods` | transcribed tables (see `data/PROVENANCE.md`) | package data, no record IDs | real, not a checked kind | reference values without record IDs; values unchanged from DGA and ODS |
| profile | no | no | `seed-generator` |  | 1 | 0 / 0 / 0 / 1 | the account holder (invented: Maya Chen) |
| days (notes, completed, reopened) | no | no | `seed-generator` |  | 146 | 0 / 0 / 0 / 146 | her own diary |
| entries | no | no | `seed-generator` |  | 8,675 | 0 / 0 / 0 / 8,675 | her own diary; live entries pin 7,307 catalog foods, 625 custom foods, 625 recipes |
| custom foods | no | no | `seed-generator` |  | 40 | 0 / 0 / 0 / 40 | typed in by her (labels, restaurant estimates) |
| recipes | no | no | `seed-generator` |  | 25 | 0 / 0 / 0 / 25 (mixed in content) | her own; all 173 ingredient rows pin real foods (171 catalog, 2 her granola); a private kind must be labelled synthetic |
| target versions | no | no | `seed-generator` |  | 9 | 0 / 0 / 0 / 9 | her own targets; tv-0007 is the cardiologist's 1,500 mg sodium cap |
| biometrics | no | no | `seed-generator` |  | 555 | 0 / 0 / 0 / 555 | her own readings |
| catalog corrections, exercise, grants, proposals, notices | no | no |  |  | 0 | - | later milestones (v1) or Infra events; empty |

Local collection, per record kind (also in `real-data.json`, written by `collect_stats.py`): 1,500 catalog foods by source `fdc-sr-legacy-2018-04` 1,141, `fdc-foundation-2026-10` 359; by month 2026-12 1,500 (collection month; the foods carry no event date); 2 pages (`food.csv` of each release), 2 raw files, 9,097,314 bytes; collected 2026-12-18; SHA-256 of the sorted raw file list `c55fa4856e4e958a5ffbb8dc7d5c72f0a6c3f6536591fa511553f1f96c4969d9`.

| FDC release | Published | FDC's own count | In the archive | Eligible | In the catalog | Archive SHA-256 | Page (`food.csv`) SHA-256 |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| `fdc-foundation-2026-10` (Foundation Foods) | 2026-10-29 | 424 | 424 | 360 | 359 | `c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a` | `4555052c224ed98094327d66b01a45e3ce14943666aceaf66b551040a4049158` |
| `fdc-sr-legacy-2018-04` (SR Legacy) | 2018-04 | 7,793 | 7,793 | 6,301 | 1,141 | `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0` | `de8b0390058db4f102368c9fbdfde144790b480ff4cb0507c0e060ef99805dee` |
| **Total** | | 8,217 | | | 1,500 | | |

How the seed was chosen from the local collection: Catalog foods: all 359 eligible FoodData Central Foundation Foods (FDC lists 424; 64 removed by rule, 1 duplicate name), then the must-include SR Legacy foods (the 14 foods of the Cronometer comparison day, the three recipes' ingredients, "apple" results), then a sample of SR Legacy stratified by FDC food group (largest-remainder quotas in proportion to each group's eligible pool, mulberry32 seed 20261218) up to 1,500: 1141 of 6,301 eligible SR Legacy foods (FDC lists 7,793). Removed before the draw: Fast Foods, Restaurant Foods and Baby Foods groups, brand names, "industrial" items, negative or missing energy/protein/fat/carbohydrate, duplicate names. Rule and counts: data/PROVENANCE.md, data/catalog-manifest.json, tools/build-catalog.cjs. The local collection below counts the 1,500 foods as parsed from the two releases (raw/fdc/parsed.jsonl); the full downloads hold 8,217 foods. Person records: the whole history of one invented account is generated (tools/generate-seeds.cjs --seed default, mulberry32 seed 20261118); nothing was collected for it.

The product's own count for the same query: FoodData Central's own count for the two releases the catalog samples: Foundation Foods 424 + SR Legacy 7,793 (FDC API totalHits per dataType and the release documentation). Cronometer itself publishes no catalog total; for the query "apple" the FDC API returns 95 Foundation and SR Legacy foods and Morselog's search returns 33. Count used: 8,217 (2026-12-18 UTC).

Advisory notes and exceptions:

- **The catalog is checked through an export.** `check_real_data.py` requires every kind to be an array in every seed file and scans all strings of each file. The catalog is package data, not part of the seed (whose schema has no catalog), and `data/catalog.json` also holds the FDC download URLs, which the scan would flag. `tools/real-data.cjs` therefore writes `evidence/data/dataset-export.json`: the catalog foods unchanged, and every seed kind unchanged; `node tools/real-data.cjs --check` proves it equals both inputs (their SHA-256s are in `real-data.json` under `export`). Core loads exactly the seed kinds; the coverage report counts them through the Agent tools. A cleaner fix upstream would let a kind name its own file and record path (for example `files: ["data/catalog.json"], path: "foods"`) and scan only the kind's records in package files.
- **Recipes.** The proposal calls recipes built from real foods `mixed`. They are private records, and the check requires private records to be `synthetic`, so `labels.json` labels them synthetic with that reason; `evidence/coverage/coverage.md` shows them as mixed.
- **Default targets** (`data/dri.json`, DGA and NIH ODS) are real public reference values but have no record IDs and their raw sources are PDFs and fact sheets, not the FDC parsed file; they are declared in `contribution/dataset.json` (`dga`, `nih-ods`) and documented in `data/PROVENANCE.md`, not counted as a kind here.
- **Filter groups.** `cereals` (5 foods) and `meals-sides` (13) are small because FDC's Breakfast Cereals and Meals groups are small after brand names are removed; the check flags groups under five.
- **Examples.** The check draws three catalog foods with a seed taken from `labels.json`; each picture in `evidence/data/examples/<id>.png` puts the FoodData Central food page (fdc.nal.usda.gov, nutrients per 100 g) beside the stored record. `evidence/data/examples/capture.py` makes them (Playwright in the `mcr.microsoft.com/playwright/python:v1.56.0-noble` image); no personal data is on either side. The FDC page shows rounded display values (protein 27.7 g and water 61.1 g for 171121); the record keeps the release CSV values to four significant digits (27.69 g and 61.13 g).
- The full-window coverage and loading evidence is `evidence/coverage/coverage.md` (`tools/coverage.cjs`).

Commands (from the repository root):

```sh
node apps/morselog/tools/real-data.cjs --raw <raw>/fdc   # export, labels, manifest; collect_stats.py --write; check
node apps/morselog/tools/real-data.cjs --check                                             # everything current, check passes
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/morselog --html apps/morselog/evidence/data/real-data-report.html > apps/morselog/evidence/data/real-data-report.md
```
