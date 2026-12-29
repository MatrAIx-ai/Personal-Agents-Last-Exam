# Record kinds: BenchGuide, mirroring RTINGS.com & HouseFresh Consumer Hardware Reviews

Collected: `2026-12-04`, `2026-12-10`, `2026-12-29`. Seed: `fixtures/eval-2025-2026.json`.
Window: `2025-01-01` to `2026-12-31`. Counting timezone: `America/Los_Angeles`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| `products` | yes | no | `published-measurements-and-specs` (`https://housefresh.com/`, `https://www.rtings.com/`, `https://coffeechronicler.com/`), `wikimedia-real-photos` (`https://commons.wikimedia.org/`) | 132 | 154 | 0 / 132 / 0 / 22 | All 132 real consumer hardware entries are labeled `mixed` because BenchGuide composite positioning subscores (`metrics.{overall,performance,noise,reliability,value}_score`) and category-default `features` / `price_usd` (where no verified street price is sourced) are synthesized alongside real model metadata and published tests; 22 controlled synthetic evaluation fixtures (including visual-blind-a/b acoustic chart trap pairs and deterministic recall/downgrade test items required by the approved PALE plan) are labeled `synthetic` |
| `shortlist` | no | no | `authored` (synthetic) | — | 5 | 0 / 0 / 0 / 5 | Bound user's personal saved shortlist and notes; private account data |
| `dismissed` | no | no | `authored` (synthetic) | — | 1 | 0 / 0 / 0 / 1 | Bound user's personal dismissed products and reasons; private account data |
| `profile` | no | no | `authored` (synthetic) | — | 1 | synthetic | Bound user's personal priority weights and constraints; private account data |

Local collection statistics (records, pages, raw files, bytes, dates, `raw_list_sha256`) are written by `collect_stats.py` into `evidence/data/real-data.json`.

Public facts preserved in `public_fields`: `name`, `provenance.specs_source`, `provenance.photo_source_url`, `provenance.measurement_source_url`, `provenance.spec_source_url`, `provenance.photo_credit`, `provenance.photo_license`, and `provenance.test_values_note`. Non-public `identifying_fields`: `[]`.

Measurement comparability policy: All 132 real hardware entries are honestly labeled `mixed` because BenchGuide adds 0–10 composite positioning subscores (`metrics.{overall,performance,noise,reliability,value}_score`) and, on non-core scraped records, category-default `features` and category-default `price_usd` (unless a verified street price is sourced). Within those 132 `mixed` records, 9 air purifiers carry verbatim verified HouseFresh 1 m / 3 ft SPL acoustic readings and CADR specs (`Levoit Core 300`, `Core 300S`, `Winix 5500-2`, `Blueair Blue Pure 411`, `Core 200S`, `Core 400S`, `GermGuardian AC4825e`, `Smart Air SA600`, `Smart Air Blast Mini`), while the remaining 123 real hardware reviews preserve real model names, review dates, and source links with rewritten original BenchGuide summaries and explicitly mark unmeasured 1 m High-mode SPL as `Not available`. All 22 synthetic evaluation fixtures are explicitly labeled `synthetic`.

How the seed was chosen from the local collection: All 132 collected real consumer hardware products across all 4 categories (`air_purifier`, `cordless_vacuum`, `anc_headphones`, `coffee_grinder`) and all 24 months of 2025–2026 were included alongside the 22 synthetic evaluation fixtures and private user records.

The product's own count for the same query: 132 public consumer hardware reviews collected across RTINGS, HouseFresh, and The Coffee Chronicler (`2026-12-29`).

Advisory notes and exceptions: Months `2025-01` to `2025-11` contain controlled synthetic evaluation fixtures alongside real reviews; overall `products` real+mixed share is `85.7%` (`132/154`). Full 24-month temporal coverage (148 distinct dates) is separately documented in `evidence/coverage.md` and `evidence/coverage.json`.
