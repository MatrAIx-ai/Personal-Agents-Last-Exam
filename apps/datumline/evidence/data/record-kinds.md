# Datumline Record Kinds, Local vs. Packaged Storage (`#633`), and 10-City Coverage (`#832`)

- **Local raw collection (`.artifacts/raw_v2/`):** `12,325` verified public-domain files (`1,990.6 MiB`)
- **Full Hugging Face / external dataset bundle (`.artifacts/full_dataset/`, loaded via `DATUMLINE_DATA_DIR` / `DATUMLINE_HF_REPO`):** `catalog.json.gz` + `readings.json.gz` + `zips.json.gz`
- **Packaged repository payload (`apps/datumline/data/`):** `catalog.json` (`14,065,988` bytes / `13.41 MiB` plain UTF-8 JSON for `check_real_data.py`), `readings.json.gz` (`30,557,728` bytes / `29.14 MiB` gzipped lossless time series), `zips.json.gz` (`294,586` bytes / `0.28 MiB` US Census ZCTA lookup), `account_seed.json` (`1,128` bytes; `env.load_seed` request `355,547` bytes / `0.34 MiB`, `< 2 MiB` cap)
- **Packaged imagery (`apps/datumline/gui/assets/` & `assets/`):** `2,310` NOAA station photo JPEGs (`22,344,119` bytes / `21.31 MiB` in `gui/assets/photos/` + `gui/assets/photo_packs/pack_0..9.bin`, serving all `1,763` active-station photo entries and `2,312` total active + historic photo entries), `345` USGS/NOAA static locator map PNGs (`8,173,321` bytes / `7.79 MiB` in `gui/assets/maps/`), `181` OFS domain & static forecast PNGs (`1,750,528` bytes / `1.67 MiB` in `gui/assets/ofs/`), `30` News photos (`1,879,603` bytes / `1.79 MiB` in `gui/assets/news/`), and `10` featured PNG photos (`255,039` bytes / `0.24 MiB` in `assets/` / `contribution/assets.catalog.json`).

## 1. Per-Kind Local Collection vs. Packaged Repository Counts (`#633`)

| Record Kind | (a) Collected on Our Machine | (b) Carried by the App in Repo | (c) Classification & Selection Rule |
| --- | --- | --- | --- |
| `water_level_stations` | 302 stations (302 mdapi + 302 inventory + 302 USGS maps) | 302 (100%) | 100% of active US NOAA CO-OPS water-level stations nationwide |
| `historic_water_level_stations` | 2,932 stations (`mdapi historicwl&expand=details`) | 2,932 (100%) | 100% of NOAA's `historicwl` feed (`2,636` inactive historic-only gauges + `296` active gauges with historical datum epochs; `3,234` total rows in Active & Historic directory) |
| `tide_prediction_stations` | 3,502 stations (1,260 Harmonic + 2,242 Subordinate) | 3,502 (100%) | 100% of NOAA tide-prediction stations nationwide across all states, territories, and island groups |
| `current_stations` | 5,860 station-bins (4,424 unique bins; 334 in CA) | 5,860 (100%) | 100% of NOAA current-prediction station-bins nationwide across all 24 coastal/harbor groups |
| `secondary_stations` | 287 met/physocean/airgap/currents/PORTS sites | 287 (100%) | All auxiliary CO-OPS stations needed so 100% of `2,600+` nearby-station and PORTS links resolve |
| `ports_systems` | 43 PORTS® programs + 43 harbor maps | 43 (100%) | 100% of active NOAA PORTS® harbor programs with exact station rosters & harbor maps |
| `ofs_systems` | 16 Operational Forecast Systems | 16 (100%) | 100% of NOAA Operational Forecast Systems with domain maps & saved static forecast plots |
| `news_articles` | 30 CO-OPS CMS posts (`<= 2026-11-18`) | 30 (100% `<=` clock) | All published NOAA CO-OPS News posts up to the `2026-11-18` clock with sharp photographs |
| `station_photographs (assets)` | 2,310 unique JPEGs (2,312 photo entries; 1,763 on active gauges) | 2,310 files / 2,312 entries (100%) | 100% of downloadable NOAA `photo.json` station photographs so every station shows its complete gallery |
| `tide_predictions` | 4,824 station-month blocks (2025–2026) | 4,824 blocks in `readings.json.gz` (100%) | All 109 nationwide subordinate reference gauges + all 33 Core gauges + state harmonic anchors (remaining R gauges synthesized from 37 constituents) |
| `current_predictions` | 7,512 bin-month blocks (2025–2026) | 7,512 blocks in `readings.json.gz` (100%) | All 77 nationwide subordinate reference bins + all 168 California harmonic bins (remaining H bins synthesized from constituents) |
| `water_level_observations` | 5,974,701 raw 6-min & 1-hr readings across 33 Core Stations | 716 monthly blocks (5,125,327 pre-clock 6-min readings in `readings.json.gz` + 39,897 real replay) | Full continuous `2025-01-01..2026-11-18T17:00:00Z` 6-minute observations on 33 Core Stations (10 CA, 10 Gulf, 10 New England + NYC, Philadelphia, Chicago) |
| `meteorological_observations` | 907 monthly 1-hr & 6-min blocks (5,221,523 channel readings) | 907 blocks in `readings.json.gz` (100%) | Full `2025-01..2026-11` 1-hour weather/oceanographic readings (`stride=1h`) + 6-minute readings across all 33 Core Stations |
| `sea_level_trends` | 143 observedSL stations + 143 monthly MSL histories + 2022 projections | 143 (100%) | 100% of NOAA Sea Level Trend stations (10 unpublished trend stations kept explicitly `null`) |
| `extreme_water_levels` | 285 GEV / Top-10 stations | 285 (100%) | 100% of active gauges with published NOAA GEV exceedance or Top-10 storm peak tables |
| `high_tide_flooding` | 110 Annual & Monthly HTF Outlook stations | 110 (100%) | 100% of NOAA High Tide Flooding Outlook stations with 1950–2025 historical flood counts |
| `favorites / accounts` | 6 synthetic private account records | 6 (100%) | Synthetic baseline Favorite Stations (`5`) and display preferences (`1`) for personal-agent tasks |

## 2. Standard 10 U.S. Cities Geographic Coverage (`#832`)

| Standard City (`#832`) | Active WL Gauges | Historic WL Gauges | Tide Prediction Stations | Current Prediction Bins | 6-Minute Time-Series Anchor / Inland Reason |
| --- | ---: | ---: | ---: | ---: | --- |
| **New York City, NY** (within 55 km) | 3 | 91 | 112 | 207 | Continuous 2025–2026 6-min WL & weather anchor: `8518750 The Battery, NY` |
| **Los Angeles, CA** (within 55 km) | 3 | 8 | 15 | 1 | Continuous 2025–2026 6-min WL & weather anchor: `9410660 Los Angeles, CA / 9410840 Santa Monica, CA` |
| **Chicago, IL** (within 65 km) | 1 | 3 | 0 | 0 | Continuous 2025–2026 6-min WL & weather anchor: `9087044 Calumet Harbor, IL` |
| **Houston, TX** (within 70 km) | 9 | 27 | 28 | 21 | Continuous 2025–2026 6-min WL & weather anchor: `8771450 Galveston Pier 21, TX` |
| **Phoenix, AZ** | `N/A` | `N/A` | `N/A` | `N/A` | `N/A` — Inland non-tidal municipality; NOAA CO-OPS operates coastal, estuarine, and Great Lakes stations only |
| **Philadelphia, PA** (within 55 km) | 6 | 49 | 43 | 72 | Continuous 2025–2026 6-min WL & weather anchor: `8545240 Philadelphia, PA` |
| **San Antonio, TX** | `N/A` | `N/A` | `N/A` | `N/A` | `N/A` — Inland non-tidal municipality; NOAA CO-OPS operates coastal, estuarine, and Great Lakes stations only |
| **San Diego, CA** (within 50 km) | 2 | 9 | 9 | 24 | Continuous 2025–2026 6-min WL & weather anchor: `9410170 San Diego, CA / 9410230 La Jolla, CA` |
| **Dallas, TX** | `N/A` | `N/A` | `N/A` | `N/A` | `N/A` — Inland non-tidal municipality; NOAA CO-OPS operates coastal, estuarine, and Great Lakes stations only |
| **San Jose, CA** (within 55 km) | 5 | 43 | 60 | 185 | Continuous 2025–2026 6-min WL & weather anchor: `9414750 Alameda, CA / 9414290 San Francisco, CA` |

## 3. Selection Summary

Full 100% nationwide NOAA CO-OPS station & product catalogs plus 33-station continuous 6-minute observation archive: (1) all `302/302` active US water-level stations nationwide with datums (including `HAT`, `LAT`, `Max/Min` observed tides), superseded datums, flood thresholds, sensors, 37 harmonic constituents, bench marks + *"How to reach"* text, Data Inventory timelines, real USGS National Map / NOAA ENC static locator maps, and all `1,763` active-station NOAA photographs (`2,310` JPEG files / `2,312` photo entries across active & historic sites); (2) all `2,932` historic NOAA water-level stations nationwide (`historicwl`) with coordinates and established/removed dates; (3) all `3,502` NOAA tide-prediction stations nationwide (`1,260` Harmonic + `2,242` Subordinate across every US state, territory & island group); (4) all `5,860` NOAA current-prediction station-bins nationwide (including all `334` California bins); (5) all `43` real NOAA PORTS® programs, all `16` real NOAA Operational Forecast Systems with domain maps & saved static forecast plots, and `30` real NOAA CO-OPS News articles with photographs up to `2026-11-18`; (6) continuous `2025-01-01` through `2026-11-18T17:00:00Z` 6-minute water-level readings (`5,125,327` pre-clock readings compressed in `data/readings.json.gz` + `39,897` post-clock archived readings in replay) and full 1-hour + 6-minute meteorological/oceanographic readings (`5,221,523` channel readings) across 33 Core Stations covering California, Gulf of Mexico, New England, and `#832` coastal/Great-Lakes standard cities (NYC, LA, Chicago, Houston, Philadelphia, San Diego, San Jose); (7) all `143` Sea Level Trend stations (with 1900–2026 monthly MSL series & 2022 projections, keeping unpublished trends `null`), `285` Extreme Water Level / Top-10 stations, and `110` High Tide Flooding Outlook stations.
