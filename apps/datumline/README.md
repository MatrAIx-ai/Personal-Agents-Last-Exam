# Datumline (NOAA Tides & Currents Environment)

A local PALE coastal oceanography and tidal hydrology Environment mirroring **[NOAA Tides & Currents (`https://tidesandcurrents.noaa.gov/`)](https://tidesandcurrents.noaa.gov/)** (`app_id: "datumline"`). The App reproduces nationwide NOAA CO-OPS station directories (`302` active and `2,932` historic water-level gauges, `3,502` tide-prediction stations, `5,860` tidal-current depth bins, `43` PORTS® harbor programs, and `16` Operational Forecast Systems), all `2,310` real NOAA station photographs, USGS National Map / NOAA ENC static locator maps, continuous `2025-01-01..2026-12-31` 6-minute water-level hydrographs, harmonic and subordinate tide predictions, multi-bin tidal current predictions, meteorological/oceanographic observations, tidal/orthometric datums (`HAT`, `LAT`, `Max/Min Tide`), harmonic constituents, bench mark sheets, sea-level trends, extreme water levels, 6-tab coastal inundation dashboards, monthly/annual high-tide flooding outlooks, inundation analysis, data inventory timelines, astronomical data, CO-OPS news, and persisted Favorite Stations over one shared PALE Core state. Do not use local archive outputs for real-world marine navigation.

[Delivery evidence](evidence/README.md) · [Tool contracts](tools.json) · [Event contracts](schemas/events.schema.json) · [Coverage audit](evidence/data/coverage.json) · [Layout comparison](evidence/layout/README.md) · [Record kinds & `#832` 10-city table](evidence/data/record-kinds.md) · [Real-data report](evidence/data/real-data-report.html)

## Start

Run these commands from the repository root. Both the shared PALE runtime and `apps/datumline` require only Node 18+ built-ins (`zlib.gunzipSync`, `fs`, `path`) at runtime; standalone business tests run without Core or sibling Apps.

```sh
node --test apps/datumline/tests/business.test.cjs
node apps/datumline/examples/run.cjs
node apps/datumline/scripts/launch.cjs coast
```

Open the printed access link (`http://127.0.0.1:<port>/#access=<token>`). The launcher creates a disposable registry entry on the public Web Host (`runtime/web/server.cjs`), applies the `sandbox` policy, and stores run state under `.artifacts/datumline-web`. No web route exposes Infra management operations (`env.*`).

To point `datumline` at an external unpacked or gzipped Hugging Face dataset directory without modifying code, set `DATUMLINE_DATA_DIR=/path/to/full_dataset` (or `DATUMLINE_HF_REPO` when cached under `$HF_HOME/hub/`):

```sh
DATUMLINE_DATA_DIR=$PWD/.artifacts/full_dataset node apps/datumline/scripts/launch.cjs coast
```

For an existing multi-App registry with `initial_time` set to `2026-11-18T09:00:00-08:00`:

```sh
node runtime/web/server.cjs --app datumline --registry coast.registry.json --run coast --profile sandbox
node apps/datumline/service.cjs --role agent --registry coast.registry.json --run coast
node apps/datumline/service.cjs --role infra --registry coast.registry.json --run coast
```

The public Web Host reads [contribution/gui.json](contribution/gui.json) directly for user and agent access (`45` routes, `content_policy.svg: "sanitize"`), while the Core validator loads [contribution/reviewer.json](contribution/reviewer.json) (`audience: ["reviewer"]`, `content_policy.svg: "disabled"`). Ten featured public-domain NOAA station photographs in PNG format (`255,039` bytes / `0.24 MiB` total) are registered in [contribution/assets.catalog.json](contribution/assets.catalog.json), while the complete **2,310-file NOAA station photograph library (`22,344,119` bytes / `21.31 MiB`)**, **345 USGS/NOAA static locator maps (`7.79 MiB`)**, **181 OFS domain & forecast plot PNGs (`1.67 MiB`)**, and **30 CO-OPS News photographs (`1.79 MiB`)** are served locally from `gui/assets/` (with direct core-station JPEGs in `gui/assets/photos/` and all `2,310` byte-indexed JPEGs across `gui/assets/photo_packs/pack_0..9.bin` + `index.json` to keep the PR file count well below GitHub's 3,000-file diff cap).

## Product surfaces and Agent MCP tools

All non-NOAA surfaces (personal Transit Planner, clearance profiles, watches, alert episodes, NWS IEM bulletins, outbound CloudEvents, and Mail/Calendar/Notes dependencies) are excluded so the package models **one product only: NOAA Tides & Currents**. `dependencies.required_apps` and `messaging.publishes` are both `[]`.

- **Home (`#/`) & Tides & Currents Map (`#/map`)**: Official `60 px` NOAA emblem + `144 px` `"Tides & Currents"` wordmark, `16 px` site menu (`Home`, `About`, `Data and Products`, `News`, `Education and Outreach` with orange active underline, plus universal station/city/ZIP/`lat,lon` `Search`), `"High and Low Water Conditions."` alert bar, `20 px` `rgb(21,73,146)` `"Choose a region on the map"` heading with nothing extra below search, clickable US coastal & Great Lakes state SVG map with **Alaska**, **Hawaii & Pacific Islands**, and **Caribbean** insets, `#/map` rendering all `302` active gauges (`3,234` with historic, `3,502` tide stations, `5,860` current bins, and `"Mid-Atlantic & Southeast"` filtering with zero pin cap), 5 borderless grey-ring line-drawing product icons on white background, and real NOAA CO-OPS Featured & Recent News with sharp photographs.
- **Water Levels Directory (`#/stations`) & Universal All-Stations Search (`#/all-stations`)**: **"Active Stations Only (302)"** and **"Active & Historic Stations (3234)"** toggle across all **302** active gauges and **2,932** historic `historicwl` stations, compact **"Jump to area"** `<select>` on `390 px` mobile (hiding the 39-area desktop sidebar), Favorite Stations shortcut, and universal search across all station types, place names (`"Oakland"`, `"Golden Gate"`), US ZIP codes (`33,791` ZCTAs), and `"lat,lon"` coordinates (`"38,-122"`).
- **Station Home (`#/station/:id`)**: Breadcrumb **Favorite star (`☆` / `★`)** persisted in Core state, clickable **Products** link, open-tab station menu (omitting the `OFS` tab on stations outside all 16 NOAA OFS domains), monospaced station title, degrees & decimal minutes coordinates with exact `N/S` & `E/W` signs (`37° 48.4' N, 122° 28.0' W`; `14° 16.8' S` at Pago Pago; `E` at Guam, Kwajalein, Wake), **Today's Tides** *"next tide at"* wave graphic, complete NOAA station photo gallery, full DCP **Sensor Information** table, **all 4 live Observation plots** (with `PRELIMINARY` watermark, separate `Verified`/`Preliminary` lines, `☰` chart export menu, round Y-axis ticks, and wind direction arrows), **"Turn off refresh"** toggle, **Standard / Metric** switch, real NOAA **`"How to reach"`** text + real USGS topographic/NOAA ENC static locator map, **"Show nearby stations"** (`100%` of `2,600+` nearby links resolving with zero unknown-station errors), and 4-column **"Products available at …"**.
- **Water Levels (`#/station/:id/water-levels`)**: Continuous 6-minute `Preliminary` (red) / `Verified` (green) vs `Predictions` (blue) hydrograph with `PRELIMINARY` watermark, `☰` export menu, proportional height-drawn **Datums** SVG beside the chart, Month/Day/Year `<select>` menus + calendar button, **`6 min` / `1 hr` / `H/L` / `Day` / `Month` interval buttons**, **"Show Data Listing"** collapsed by default, **`CSV` / `TXT` / `XML`** downloads, and NOAA's exact missing-data message on gauges without stored observations.
- **Tide Predictions (`#/tide-predictions` & `#/station/:id/predictions`)**: All **3,502** nationwide harmonic and subordinate NOAA tide-prediction stations across every state, territory, and island group, working **Data Interval** (`High/Low`, `6 min`, `15 min`, `30 min`, `1 hour`, `High Only`, `Low Only`), Threshold Direction/Value, **`Plot Calendar`**, **12h / 24h** clock, **Annual Published Tide Tables**, vertical `Current Time` line, Month/Day/Year `<select>` controls, and **`TXT` / `XML`** downloads.
- **Currents (`#/currents`, `#/currents/predictions?id=SFB1203_18`, `#/currents/active-historic`)**: All **5,860** nationwide NOAA current-prediction station-bins (including all **334** California bins and all 3 bins of `SFB1203`), static map thumbnail, **"Search Stations"** form, and dedicated Current Predictions route with sibling bin switcher, Flood/Ebb curve, **`TEXT` / `CSV` / `XML`** downloads, Range, Interval, Units, and Threshold controls.
- **Complete Flooding, Sea Level, PORTS®, OFS & Site Pages**:
  - **4 Flooding Products**: **Coastal Inundation Dashboard** (`#/station/:id/inundation` with all **6 tabs**: `Water Level Data`, `Historical Flood Days`, `Inundation Frequency & Duration`, `Top-10 Water Levels`, `Sea Level Trend`, `Exceedance Probabilities`), **Monthly High Tide Flooding Outlook** (`#/station/:id/htf-monthly`), **Annual High Tide Flooding Outlook** (`#/station/:id/htf` & `#/htf`), and **Inundation Analysis** (`#/station/:id/inundation-analysis`).
  - **Sea Level Trends (`#/sltrends` & `#/station/:id/sltrends`)**: `1900–2026` monthly MSL plot, interactive station map, **`Trends` / `Extremes` / `Variability`** tabs, and explicit non-published notices (`published: false`, never `"0 ± 0"`) on gauges without a published trend (`Guam`, `Pago Pago`, `Redwood City`, etc.).
  - **PORTS® (`#/ports` & `#/station/:id/ports`) & OFS (`#/models` & `#/station/:id/ofs`)**: Complete directories of all **43** real NOAA PORTS® programs (e.g., *San Francisco Bay PORTS* with its exact 24 stations, harbor map, legend, *Filter Products* and *Show Data* menus) and all **16** real NOAA Operational Forecast Systems (`SFBOFS`, `WCOFS`, `NGOFS2`, `CBOFS`, `DBOFS`, `NYOFS`, `TBOFS`, `GOMFS`, `CREOFS`, `LEOFS`, `LMHOFS`, `LSOFS`, `CIOFS`, `SSCOFS`, `WCGOFS`, etc.) with real NOAA domain maps and saved static forecast plots.
  - **Datums (`#/station/:id/datums`), Data Inventory (`#/station/:id/inventory`), Products & About/Education**: Datums with `HAT`, `LAT`, `Max Tide` & `Min Tide` (with dates) and working datum selector; Data Inventory year-timeline bar charts; `1-Minute Water Level Data` (`#/1min`), `Active & Historic Current Stations`, `Publications`, `Historic Tide Tables`, `Astronomical Data` (`#/astronomical` & `#/station/:id/astronomical`), `All Stations`, `News` (`30` real CO-OPS articles), and dedicated `About` and `Education and Outreach` subpages.

Reads and writes share **17** `datumline.*` Agent MCP operations (`stations.search`, `station.get`, `water_levels.query`, `tide_predictions.query`, `currents.search`, `currents.query`, `meteorology.query`, `datums.get`, `harmonics.get`, `sea_level_trends.get`, `extreme_levels.get`, `flooding_outlook.get`, `products.get`, `favorites.list`, `favorite.add`, `favorite.remove`, `preferences.update`) and **3** Infra event handlers (`datumline.gauge.observation_batch`, `datumline.met.observation_batch`, `datumline.station.status_updated`). Every observation read enforces `timestamp <= ctx.virtual_now`.

## Data delivery

The serialized `env.load_seed` MCP request is **355,547 bytes** (`0.34 MiB`, well under Core's `2 MiB` cap) and carries `data/account_seed.json` (`1,128` bytes, identical to `fixtures/minimal.json`) plus the 10 featured PNG photographs (`255,039` bytes / `0.24 MiB`). The immutable NOAA CO-OPS archive ships in [data/catalog.json](data/catalog.json) (`14,065,988` bytes / `13.41 MiB`, `27,475` labeled records across 17 record kinds), [data/readings.json.gz](data/readings.json.gz) (`30,557,728` bytes / `29.14 MiB` gzipped lossless time series), and [data/zips.json.gz](data/zips.json.gz) (`294,586` bytes / `0.28 MiB`). Full local-vs-packaged counts (`#633`) and the 10-Standard-Cities geographic table (`#832`) are documented in [evidence/data/record-kinds.md](evidence/data/record-kinds.md).

Coverage in `America/Los_Angeles` ([evidence/data/coverage.json](evidence/data/coverage.json)) spans **all 730 calendar dates (`2025-01-01..2026-12-31`)** with **16,212,824** in-window dated occurrences and **0** post-cutoff observations in the seed. `check_real_data.py` ([evidence/data/real-data-report.md](evidence/data/real-data-report.md)) passes with **0 evidence errors**.

## Remaining work and deferred items

Per `docs/review/proposal-lifecycle.md:73`, the following platform capabilities and intentional offline scope boundaries remain outside or deferred from this Environment package:

1. **Core source outbox atomicity (Platform / Core)**: PALE Core does not yet implement transactional outbox atomicity; Datumline mirrors public NOAA Tides & Currents and publishes zero outbound CloudEvents (`messaging.publishes: []`).
2. **Core push subscriptions (Platform / Core)**: MCP push/resource-subscription notifications are not implemented in the shared runtime; live observation updates arrive deterministically through Infra `env.apply_event` (`datumline.gauge.observation_batch`, `datumline.met.observation_batch`, `datumline.station.status_updated`) and user/agent reads.
3. **Interactive third-party slippy map tile servers (Intentional offline design)**: Under PALE offline CSP (`connect-src 'self'; img-src 'self' blob:`), live Esri/ArcGIS slippy map pan/zoom tiles are replaced by real public-domain USGS National Map / NOAA ENC static locator map PNGs (`345` maps) and clickable vector US/regional maps with station pins.
4. **3D Operational Forecast System (OFS) WebGL animations (Intentional offline design)**: Animated OFS hydrodynamic raster loops are represented using NOAA's real saved static OFS domain maps and forecast time-series plots (`181` PNGs across all 16 real NOAA OFS models).
5. **Continuous 6-minute observation time series on non-core active gauges & raw 1-minute tsunami zip archives (Dataset budget boundary)**: All `302` active and `2,932` historic water-level stations, `3,502` tide-prediction stations, `5,860` current bins, `43` PORTS®, `16` OFS models, and `2,310` station photographs ship nationwide (`100%`), while continuous `2025-01-01..2026-12-31` 6-minute water-level and hourly/6-minute weather series are stored in-repo for **33 Core Stations** (`29.14 MiB` compressed in `data/readings.json.gz`, with external/Hugging Face drop-in expansion supported via `DATUMLINE_DATA_DIR`), and external 1-minute tsunami tarball downloads (`#/1min`) display a plain local-archive availability notice.
6. **Production authentication and real-world navigation safety**: Out of scope for local PALE agent evaluation.

## Reproduce

See [evidence/README.md](evidence/README.md) for all verification commands and digests. Rebuild data provenance and layout reports from the repository root with:

```sh
sh apps/datumline/scripts/data.sh
NODE_PATH=$PWD/.artifacts/node_modules NO_PROXY="127.0.0.1,localhost" node apps/datumline/scripts/layout.cjs
NODE_PATH=$PWD/.artifacts/node_modules NO_PROXY="127.0.0.1,localhost" node apps/datumline/tests/browser.cjs
```

Code and tests are MIT-licensed. NOAA CO-OPS numeric series, survey metadata, news items, OFS plots, station photographs, and USGS/NOAA/Census cartographic layers are US Government public-domain works (`17 U.S.C. § 105`). Synthetic account preferences and Dec 31, 2026 post-collection replay tail records (`69` readings) use CC BY 4.0.
