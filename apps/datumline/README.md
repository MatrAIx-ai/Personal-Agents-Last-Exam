# Datumline (NOAA Tides & Currents Environment)

An offline PALE coastal oceanography and tidal hydrology Environment mirroring **[NOAA Tides & Currents (`https://tidesandcurrents.noaa.gov/`)](https://tidesandcurrents.noaa.gov/)** (`app_id: "datumline"`). The App reproduces NOAA CO-OPS station directories, real station photographs, continuous 6-minute water-level hydrographs, harmonic and subordinate tide predictions, multi-bin tidal current predictions, meteorological/oceanographic observations, tidal/orthometric datums, harmonic constituents, bench mark sheets, sea-level trends, extreme water levels, coastal inundation dashboards, high-tide flooding outlooks, and persisted Favorite Stations over one shared PALE Core state. All packaged measurements and predictions are for offline agent evaluation only and must not be used for real-world marine navigation.

[Delivery evidence](evidence/README.md) · [Tool contracts](tools.json) · [Event contracts](schemas/events.schema.json) · [Coverage audit](evidence/data/coverage.json) · [Layout comparison](evidence/layout/README.md) · [Real-data report](evidence/data/real-data-report.html)

## Start

Run these commands from the repository root. Both the shared PALE runtime and `apps/datumline` require only Node 18+ built-ins at runtime; standalone business tests run without Core or sibling Apps.

```sh
node --test apps/datumline/tests/business.test.cjs
node apps/datumline/examples/run.cjs
node apps/datumline/scripts/launch.cjs coast
```

Open the printed access link (`http://127.0.0.1:<port>/#access=<token>`). The launcher creates a disposable registry entry on the public Web Host (`runtime/web/server.cjs`), applies the `sandbox` policy, and stores run state under `.artifacts/datumline-web`. No web route exposes Infra management operations (`env.*`).

For an existing multi-App registry with `initial_time` set to `2026-11-18T09:00:00-08:00`:

```sh
node runtime/web/server.cjs --app datumline --registry coast.registry.json --run coast --profile sandbox
node apps/datumline/service.cjs --role agent --registry coast.registry.json --run coast
node apps/datumline/service.cjs --role infra --registry coast.registry.json --run coast
```

The public Web Host reads [contribution/gui.json](contribution/gui.json) directly for user and agent access (`content_policy.svg: "sanitize"`), while the Core validator loads [contribution/reviewer.json](contribution/reviewer.json) (`audience: ["reviewer"]`, `content_policy.svg: "disabled"`). Ten featured public-domain NOAA station photographs in PNG format (`4.3 MiB` total, each `<= 550 KiB`) are registered in [contribution/assets.catalog.json](contribution/assets.catalog.json), and the full 453-photo NOAA station library (`16.5 MiB`) is served offline from `gui/assets/photos/`.

## Product surfaces and Agent MCP tools

All non-NOAA surfaces (personal Transit Planner, clearance profiles, watches, alert episodes, NWS IEM bulletins, outbound CloudEvents, and Mail/Calendar/Notes dependencies) have been removed so the package models **one product only: NOAA Tides & Currents**. `dependencies.required_apps` and `messaging.publishes` are both `[]`.

- **Home (`#/`)**: NOAA Tides & Currents header emblem and site menu (`Home`, `About`, `Data and Products`, `News`, `Education and Outreach`, and instant station `Search`), clickable US coastal & Great Lakes regional map with Alaska/Pacific/Caribbean insets and active gauge pins, 5 product gateway cards, Featured News banner, and CO-OPS footer.
- **Water Levels Directory (`#/stations`)**: Exact **"Active & Historic Stations"** toggle and **"Active Stations Only"** view across **39 US states, territories, and Great Lakes areas** for all **302 active nationwide gauges** (with upstream count context of **3,233** active & historic gauges), Favorite Stations shortcut at the top of *Jump to Area*, Name / Station ID sort, and live text filter.
- **Station Home (`#/station/:id`)**: Breadcrumb **Favorite star (`☆` / `★`)** persisted in Core state, clickable **Products** link, monospaced station title (`San Francisco, CA - Station ID: 9414290`), 7 jump tabs, 12-row **Station Info** survey table, **Today's Tides** with the **"next tide at"** wave graphic, real NOAA station photograph + multi-photo gallery modal (`"5 more station photos available, click to view"`), full DCP **Sensor Information** table, **all 4 live Observation plots** (**Water Levels**, **Winds**, **Air Temperature**, **Barometric Pressure**) with 32 px current readouts, working **"Turn off refresh"** toggle, **Standard / Metric** switch, real NOAA **`"How to reach"`** text + static coastline locator map, **"Show nearby stations"** panel, and **"Products available at …"** in 4 columns (~20 links).
- **Water Levels (`#/station/:id/water-levels`)**: Continuous 6-minute red observed hydrograph vs blue astronomical prediction curve with right-hand Datums elevation bar, **`6 min` / `1 hr` / `H/L` / `Day` / `Month` interval buttons** (buttons, not a `<select>`), datum/unit/timezone controls (`datum_not_supported` when NAVD88 is unsurveyed), **"Show Data Listing"** button **collapsed by default** so initial page height matches NOAA (~1,600 px), and working **`CSV` / `TXT` / `XML`** downloads.
- **Tide Predictions Directory (`#/tide-predictions`) & Station Tide Predictions (`#/station/:id/predictions`)**: **901** harmonic and subordinate stations grouped by state and region across **California**, **Gulf of Mexico** (`TX, LA, MS, AL, FL`), and **New England** (`ME, NH, MA, RI, CT`). Working **Data Interval** (`High/Low`, `6 min`, `15 min`, `30 min`, `1 hour`, `High Only`, `Low Only`) recomputing both plotted points and data listing rows (e.g. `480` rows at `6 min` vs `48` rows at `1 hour` vs `7` turns at `High/Low` over 48 hours), **Threshold Direction (`<=` / `>=`) & Value**, **`Plot Calendar`** monthly grid, **12-hour / 24-hour** clock, **Annual Published Tide Tables**, vertical `Current Time` line, and **`TXT` / `XML`** downloads.
- **Currents Directory (`#/currents`) & Dedicated Current Predictions (`#/currents/predictions?id=SFB1203_18`)**: States and regions sidebar, static map thumbnail, **"Search Stations"** form listing **every depth bin** of matching stations (`978` station-bins across CA, Gulf, and New England, including all 3 bins of `SFB1203`: `18` at 30 ft, `15` at 69 ft, `5` at 200 ft), opening a **separate Current Predictions page** with sibling bin switcher, sinusoidal Flood/Ebb speed curve, true flood/ebb bearings, **`TEXT` / `CSV` / `XML`** downloads, and Range, Time Units, Interval, Units (`knots` / `cm/sec`), and Threshold options.
- **Station-Linked Product & Site Pages**: Working data-backed routes for **Meteorological Observations** (`#/station/:id/meteorological`), **Physical Oceanography** (`#/station/:id/physocean`), **Harmonic Constituents** (`#/station/:id/harcon`, all 37+ constituents), **Datums** (`#/station/:id/datums`, accepted + superseded epochs), **Bench Mark Sheets** (`#/station/:id/benchmarks`), **Reports** (`#/station/:id/reports`), **Coastal Inundation Dashboard** (`#/station/:id/inundation`), **High Tide Flooding Outlooks** (`#/station/:id/htf`), **Sea Level Trends** (`#/station/:id/sltrends`), **Extreme Water Levels** (`#/station/:id/extremes`), **PORTS®** (`#/station/:id/ports`), **OFS** (`#/station/:id/ofs`, static forecast snapshot), **Data Inventory** (`#/station/:id/inventory`), **Favorite Stations** (`#/favorites`), **Data and Products** (`#/products`), **About** (`#/about`), **News** (`#/news`), and **Education** (`#/education`).

Reads and writes share 16 `datumline.*` Agent MCP operations (`stations.search`, `station.get`, `water_levels.query`, `tide_predictions.query`, `currents.search`, `currents.query`, `meteorology.query`, `datums.get`, `harmonics.get`, `sea_level_trends.get`, `extreme_levels.get`, `flooding_outlook.get`, `favorites.list`, `favorite.add`, `favorite.remove`, `preferences.update`) and 3 Infra event handlers (`datumline.gauge.observation_batch`, `datumline.met.observation_batch`, `datumline.station.status_updated`). Every observation read enforces `timestamp <= ctx.virtual_now`; advancing the clock alone never fabricates readings.

## Data delivery

The serialized `env.load_seed` MCP request is **354,016 bytes** (`0.34 MiB`, well under Core's `2 MiB` cap) and carries the account baseline (`account_seed.json`, identical to `fixtures/minimal.json`) plus the 10 PNG media assets. The immutable real NOAA CO-OPS archive ships in [data/catalog.json](data/catalog.json) (`31.7 MiB`, `14,713` labeled records across 12 record kinds).

Local collection (`scripts/collect_noaa.py`) retrieved **3,378 US public-domain NOAA CO-OPS responses (`681.2 MB`, `17 U.S.C. § 105`)**:

| Record kind | Upstream NOAA count | Local collected | Packaged in seed | Notes |
| --- | ---: | ---: | ---: | --- |
| `water_level_stations` | 302 active (3,233 w/ historic) | 302 | 302 (100%) | All 39 areas; expanded `details`, `datums`, `supersededdatums`, `floodlevels`, `sensors`, `harcon`, `benchmarks` (`to_reach`), `nearby`, `disclaimers`, and **453 real NOAA photos** across **293** stations |
| `tide_prediction_stations` | 3,502 nationwide | 1,269 (3 regions) | 901 (71.0%) | Harmonic & subordinate stations across **California**, **Gulf of Mexico**, and **New England** (`>= 20` per state) |
| `current_stations` | 5,860 bins nationwide | 1,583 (3 regions) | 978 (61.8%) | **Every depth bin** retained for packaged current stations across CA, Gulf, and New England (incl. all 3 bins of `SFB1203`) |
| `tide_predictions` | — | 2,760 station-months | 2,760 (100%) | 2025–2026 `hilo` + `1h` tables for all 115 harmonic reference stations powering all 901 harmonic & subordinate stations at `H/L`, `1h`, `30m`, `15m`, and `6m` |
| `current_predictions` | — | 3,720 bin-months | 3,720 (100%) | 2025–2026 flood/slack/ebb series for all 155 harmonic reference bins powering all 978 station-bins |
| `water_level_observations` | — | 6,012 blocks (1,758,261 pts) | 4,692 blocks (1,376,879 pts) | **30 core active gauges** (10 CA, 10 Gulf, 10 New England): **100% continuous 6-minute series** across `2026-10-01..2026-11-18T17:00:00Z` on all 30 gauges + full 2025–2026 6-minute series on regional anchors (`9414290`, `8443970`, `8418150`, `8771450`) + full 2025–2026 `1h` & `H/L` series on all 30 gauges (zero artificial `observation_gap`s on 6-minute views), plus **36,099** post-clock replay readings (`1,323` events through `2026-12-31`) |
| `meteorological_observations` | — | 848 blocks | 818 blocks (96.5%) | 2025–2026 winds, gusts, air temperature, water temperature, barometric pressure, and conductivity across the 30 core gauges |
| `sea_level_trends` | 143 | 143 | 143 (100%) | Published linear relative sea-level trend (`mm/yr`), 95% confidence interval, and survey span |
| `extreme_water_levels` | 283 | 283 | 283 (100%) | 100-yr / 10-yr / 2-yr / 1-yr exceedance levels and historical Top-10 storm peak water levels |
| `high_tide_flooding` | 110 | 110 | 110 (100%) | 2026–2027 annual HTF projected flood-day ranges and 1995–2025 historical minor/moderate/major flood counts |
| `favorites` & `accounts` | Private | Synthetic | 5 + 1 | Private synthetic account preferences and 5 favorite gauges across 2025–2026 |

Coverage in `America/Los_Angeles` ([evidence/data/coverage.json](evidence/data/coverage.json)) spans **all 730 calendar dates (`2025-01-01..2026-12-31`)** with **4,159,762** in-window dated occurrences and **0** post-cutoff observations in the seed. `check_real_data.py` ([evidence/data/real-data-report.md](evidence/data/real-data-report.md)) passes with **0 evidence errors**.

## Remaining work and deferred items

Per `docs/review/proposal-lifecycle.md:73`, the following platform capabilities and intentional scope boundaries remain outside or deferred from this Environment package:

1. **Core source outbox atomicity (Platform / Core)**: PALE Core does not yet implement transactional outbox atomicity; Datumline mirrors public NOAA Tides & Currents and publishes zero outbound CloudEvents (`messaging.publishes: []`).
2. **Core push subscriptions (Platform / Core)**: MCP push/resource-subscription notifications are not implemented in the shared runtime; live observation updates arrive deterministically through Infra `env.apply_event` (`datumline.gauge.observation_batch`, `datumline.met.observation_batch`, `datumline.station.status_updated`) and user/agent reads.
3. **Interactive slippy map tile servers (Intentional offline design)**: Per PALE offline CSP (`connect-src 'self'; img-src 'self' blob:`) and review agreement, Esri/ArcGIS slippy map tiles are replaced by deterministic offline SVG geographic coastline, Great Lakes, and regional locator maps rendered from real station coordinates.
4. **3D Operational Forecast System (OFS) WebGL animations (Intentional offline design)**: Per review agreement, dynamic OFS hydrodynamic animations are represented as deterministic static 48-hour operational guidance snapshots (`#/station/:id/ofs`) comparing astronomical tide against recent observed subtidal anomaly.
5. **Regional scoping of subordinate tide/current tables & 6-minute observation archives (Dataset budget boundary)**: All **302** active US water-level gauges, **143** Sea Level Trend stations, **283** Extreme Water Level stations, and **110** High Tide Flooding Outlook stations are packaged nationwide (`100%`), while subordinate tide-prediction stations (**901** of 3,502), multi-bin current stations (**978** of 5,860 bins, with every bin per station), and continuous 6-minute + meteorological observation series (**30** core gauges) are scoped to three full coastal regions (**California**, **Gulf of Mexico**, and **New England**) so `data/catalog.json` stays single-file Git-safe (`31.7 MiB < 45 MiB`).
6. **Production authentication and real-world navigation safety**: Out of scope for offline PALE benchmark evaluation.

## Reproduce

See [evidence/README.md](evidence/README.md) for all verification commands and digests. Rebuild data provenance and layout reports from the repository root with:

```sh
sh apps/datumline/scripts/data.sh
node apps/datumline/scripts/layout.cjs
node apps/datumline/tests/browser.cjs
```

Code and tests are MIT-licensed. NOAA CO-OPS numeric series, survey metadata, and station photographs are US Government public-domain works (`17 U.S.C. § 105`). Synthetic account preferences and post-collection replay completions (`2026-12-16..2026-12-31`) use CC BY 4.0.
