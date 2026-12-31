# Frozen NOAA CO-OPS data audit

See the [App data delivery summary](../../README.md#data-delivery), [source manifest](sources.json), [record kinds table](record-kinds.md), [local collection manifest](real-data.json), [per-record labels](labels.json), [machine checker result](result.json), [markdown report](real-data-report.md), [text copy](check.txt), [visual HTML report](real-data-report.html), and [730-day coverage calculation](coverage.json).

## Provenance and `env-real-data` summary

`collect_noaa.py` cached **3,378** raw NOAA CO-OPS API and station-photo files (`681.2 MB`) locally under `.artifacts/raw_v2/` (`17 U.S.C. § 105` US Government public domain). `build_catalog.py` compiled the offline catalog (`data/catalog.json`, `31.7 MiB`) and labeled all **14,713** seed records (`14,707` `real` public NOAA records across 10 public record kinds + `6` `synthetic` private account/favorite records across 2 private kinds).

`check_real_data.py` passes with **0 evidence errors**, `0` leak-scan hits, `100%` real share in every public record kind and month (`2025-01` through `2026-11`), `>= 5` records per observed filter value across all declared filters, and upstream NOAA product counts beside the seed counts:

- `water_level_stations`: **302** in seed vs **302** active gauges on NOAA Tides & Currents (`100%`; `3,233` including historic gauges), accompanied by **453** real NOAA station photographs across **293** stations (`gui/assets/photos/` + 10 featured PNGs in `contribution/assets.catalog.json`).
- `tide_prediction_stations`: **901** in seed (`1,269` collected in California, Gulf of Mexico, and New England) vs **3,502** nationwide on NOAA, backed by **2,760** `tide_predictions` harmonic station-month records (`115` reference stations × 24 months).
- `current_stations`: **978** depth bins in seed (`1,583` collected in CA, Gulf, and New England, keeping **every bin** of each station including all 3 bins of `SFB1203`) vs **5,860** bins nationwide on NOAA, backed by **3,720** `current_predictions` harmonic bin-month records (`155` harmonic bins × 24 months).
- `water_level_observations`: **4,692** seed blocks (**1,376,879** pre-clock readings `<= 2026-11-18T17:00:00Z` out of **1,758,261** raw readings collected across **30** core gauges in CA, Gulf, and New England), retaining **100% continuous 6-minute observations** across `2026-10-01..2026-11-18T17:00:00Z` for all 30 gauges (and full 2025–2026 6-minute series for regional anchors `9414290`, `8443970`, `8418150`, `8771450`) plus complete 2025–2026 hourly and high/low series so 6-minute views never exhibit artificial sampling gaps.
- `meteorological_observations`: **818** seed blocks (`96.5%` of `848` pre-clock blocks) covering winds, gusts, air temperature, water temperature, barometric pressure, and conductivity across the 30 core gauges.
- `sea_level_trends` (**143 / 143**), `extreme_water_levels` (**283 / 283**), and `high_tide_flooding` (**110 / 110**): `100%` of NOAA's published national datasets.

The 3 hash-drawn side-by-side provenance examples rendered by `scripts/examples.py` compare the saved raw NOAA JSON response (`sha256`-keyed in `sources.json`) with the stored seed record:
- [`examples/tps625.png`](examples/tps625.png) (`tide_prediction_stations` — `8731952 Bon Secour, Bon Secour River, AL`)
- [`examples/wlo1574.png`](examples/wlo1574.png) (`water_level_observations` — `8771450 Galveston Pier 21, TX`, `2025-08-05` continuous 6-minute block)
- [`examples/wlo3832.png`](examples/wlo3832.png) (`water_level_observations` — `8443970 Boston, MA`, `2025-10-10` continuous 6-minute block)

## 730-day window and post-clock replay

`scripts/check_coverage.cjs` normalizes all timestamps in `America/Los_Angeles` across `2025-01-01..2026-12-31` (`730` distinct calendar days, **4,159,762** dated occurrences, `0` post-cutoff observations in the seed). Post-clock observations (`2026-11-18T17:06:00Z..2026-12-31T23:00:00Z`) are staged exclusively through [`fixtures/events/nov_dec_2026.json`](../../fixtures/events/nov_dec_2026.json) (**1,323** chronological Infra events carrying **36,099** readings: archived NOAA readings through collection date `2026-12-15T06:00:00Z` with `g-` / `m-` prefixes, followed by clearly labeled `quality: "synthetic"` `ar-` astronomical+AR(1) completions for `2026-12-15T07:00:00Z..2026-12-31T23:00:00Z`).
