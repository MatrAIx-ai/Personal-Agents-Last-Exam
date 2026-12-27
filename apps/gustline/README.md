# Gustline

Gustline is a resettable weather App for Personal Agents' Last Exam that mirrors one product, **weather.gov** (the National Weather Service's public site). It runs offline on virtual time over archived real NWS records. Every read answers from the data current at the run's virtual time and names the issuance it used. Superseded issuances, observation corrections and alert versions stay queryable. A person's own alert rules turn new data into notifications, which can be delivered to Mail.

Approved proposal: [`proposals/environment/gustline-weather-air-quality.md`](../../proposals/environment/gustline-weather-air-quality.md) (PR #126, approved at `d6509db`).

## Revised scope (review of 2026-12-21)

The approved plan named two references, weather.gov and AirNow. The review asked that an Environment mirror one product, so Gustline now mirrors **weather.gov** only. This revision is also recorded in `contribution/dataset.json` and `app.json`.

| | Approved plan | Now |
| :--- | :--- | :--- |
| Reference product | weather.gov and AirNow | weather.gov |
| Air quality | 3 tools, 2 events, AQI rules, AirNow readings | Removed. NWS Air Quality Alerts stay, because they are NWS products. |
| Saved places | Gustline's own page | weather.gov's own place features: the home page's Customize box and the saved locations |
| Rules, notifications, settings, Mail delivery | Agent tools (the approved plan had no GUI) | Agent (MCP) tools only, with no page. The unit setting on the pages is weather.gov's own unit switch. |
| Public facts | Invented zone and place names | NWS zone names, alert areas, stations and offices as published. Each place is the account's own point, named as weather.gov labels it ("Davis CA", "7 Miles SW Holloman AFB NM"). |
| weather.gov features | Point forecast, graph, tabular, discussion, observation history, hazards | Also the home page's hazards map, the locator map, the Glossary, Fire Weather, Marine, NOAA Weather Radio and the office page. What is left out, and why, is listed in [gui/README.md](gui/README.md). |

## Run it

Node.js 18 or newer; no packages to install.

```sh
# App-only business tests and the walkthrough (no runtime needed)
cd apps/gustline
npm test
npm run example

# Regenerate, or check for drift in, the generated contracts, fixtures and coverage report
npm run build
npm run coverage
npm run check

# From the repository root: real MCP verification with the public runtime
npm run app:verify -- --app apps/gustline --output .artifacts/gustline.json

# Runtime and Mail integration through real MCP processes (needs the full checkout)
cd apps/gustline && npm run integration
# The web pages, through the shared Web Host (from the repository root; see gui/README.md)
node runtime/web/server.cjs --app gustline --registry apps/gustline/registry.json --run web-demo --profile sandbox
node apps/gustline/tests/browser.test.cjs   # needs `npm ci` and `npx playwright install chromium`
# Delivery evidence: reference captures and Gustline's own pages, workflow by workflow
node apps/gustline/scripts/capture-references.cjs && node apps/gustline/scripts/capture-gui.cjs
```

Delivery evidence (reference comparison, workflow sequences, coverage report): [evidence/README.md](evidence/README.md).

`npm run integration` runs `tests/runtime.integration.cjs` and then `examples/mail-integration/run.cjs`. The first checks a repeated `request_id`, `stale_version` after an event, `env.advance_time` releasing a quiet-hour hold, and two byte-identical resets, then loads each scenario pack with `env.load_seed` and reads its 2025 history back through the Agent tools. Set `PALE_RUNTIME_ROOT` to the public `runtime/` directory to run it outside a checkout; a missing runtime fails the run instead of skipping it. The second checks Mail delivery, duplicate republishing, an ungranted recipient, and a quiet-hour release.

## Package boundary

Business tests and the example run from this folder with only the package. MCP verification needs the pinned public runtime (runtime 1.6.0, Core API 1.2.0). The package carries a byte-identical copy of Mail's wire schema (`schemas/mail-router-message.schema.json`) for its `messaging.publishes` declaration. Mail 1.3.0 and Messaging are needed only for the integration example, where Mail is a scenario recipient in the run assembly. Mail is not listed in `app.json` dependencies. No external service is used.

## Web pages

Gustline's web pages mirror **weather.gov** page by page: its banner and menus, the home page (place search, Customize box, national hazards map and legend), the point forecast (current conditions at the station, extended forecast with a photograph per period, detailed forecast, locator map, "About this forecast"), the hourly weather graph, the tabular forecast, the forecast discussion with its versions and Glossary, the Fire Weather Planning Forecast, the nearshore Marine forecast, the observation history, the watches, warnings and advisories printed as issued, the Glossary, NOAA Weather Radio and the forecast office's page. Each page has its own address, so reload, back/forward and direct links work. [gui/README.md](gui/README.md) lists every page with its weather.gov counterpart and what is left out and why. The evidence index ([evidence/README.md](evidence/README.md)) has the layout measurement against the live pages and our page-by-page comparison. The forecast pictures are licensed photographs from Wikimedia Commons ("Photo credits" page and `gui/assets/credits.json`); the locator map uses USGS National Map tiles (public domain).

## Workflows

| Workflow | Agent tools | What it covers |
| :--- | :--- | :--- |
| 1. Places and settings | `places.search`, `places.get`, `saved_places.list/add/rename/remove`, `settings.get/update` | The account's points with their NWS zone, office and station, saved places with the person's labels, units and the person's own time zone |
| 2. Forecasts, observations, daylight | `forecast.point`, `forecast.get`, `forecast.history`, `observations.get`, `astro.get` | Issuance current at virtual time, two sources, hourly and daily periods in the place's zone with day and night wording, the office's text products of each issuance (discussion, zone, fire weather, marine), observations by station name and code, corrections, NOAA sunrise and sunset |
| 3. Official alerts | `alerts.list`, `alerts.get`, `hazards.map` | CAP-style version chains with each product's text as issued; `upcoming`, `active`, `expired` and `cancelled` derived at read time; the national hazards map |
| 4. Rules and notifications | `rules.list/get/create/update/pause/resume/delete`, `notifications.list/acknowledge` | Threshold and alert rules, trigger keys, quiet-hour holds released by the clock, Mail delivery (Agent tools; no page, as in the approved plan) |
| 5. Reference | `glossary.list`, `radio.stations` | The NWS glossary and NOAA Weather Radio transmitters |

All tool names carry the `gustline.` prefix. Infra-only operations (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, `env.advance_time`) are not available to the Agent.

## Events

The task chooses the content and timing of every event; Gustline only defines its effect.

| Operation | Effect |
| :--- | :--- |
| `weather.forecast_issued` | New current issuance for a provider and zone; forecast rules evaluated |
| `weather.observation_recorded` | New observation, or a correction that keeps the earlier value in `revisions`; observation rules evaluated |
| `alert.published` | `alert`, `update` or `cancel` message added to a version chain; alert rules evaluated |
| `notification.delivery_recorded` | Messaging outcome for one notification, generated by Infra |

## Time

Gustline has no timers and no clock event. Infra moves time with an event's `at` or with `env.advance_time`, which runs no App code. Time-based statuses are therefore derived from `ctx.virtual_now` wherever they are read or written. This covers alert status and the release of a notification held by quiet hours. The outbound adapter (`src/publisher.cjs`) uses the same derivation.

## Mail delivery

`src/publisher.cjs` reads notifications that are `pending_delivery` at the current virtual time from an Infra snapshot. It builds Mail's `channel.email` message (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`) with title, body and `time` frozen on the notification, so a retry sends identical bytes. It publishes with `request_id` equal to the notification ID. Infra then records the outcome with `notification.delivery_recorded`.

## Default seed

`app.json` loads `fixtures/default.json`: Ana Reyes's account at the shared registry's initial time, **2026-11-18 09:00 PST**, as a Pacific storm brings heavy rain and a Wind Advisory to the Sacramento Valley. Her places are points in four NWS zones: Central Yolo and Northeast Solano Counties (Davis CA: home and her children's school), Sacramento Metro (Sacramento CA: work), West Central Tularosa Basin/White Sands (7 Miles SW Holloman AFB NM) and Central Cook (3 Miles E Chicago Midway Airport IL: her mother's). Every observation, office and model forecast, text product and alert since **2025-01-01** is a real record for those zones (see Data). `examples/scenario.json` is the next real event: the 10:00 report of University Airport (KEDU), the school's station. `fixtures/minimal.json` and `tests/minimal-scenario.json` are a small synthetic fixture kept for the tests only.

## Scenario packs

Each pack in `examples/packs/<name>/` has a `seed.json` and `binding.json` that a task can load with `env.load_seed`. Its `events.json` holds the seed's `virtual_now` and the events in time order. The tests load every pack and replay all its events. Each pack is one person's invented account over **real NWS records** for real NWS zones.

| Pack | Clock | Real week | Contents |
| :--- | :--- | :--- | :--- |
| `desert-storm` | 2026-09-20 18:00 MDT | The El Paso NWS office's Flood Watch for the Tularosa Basin, issued on 20 September and extended, with storms through 25 September | A camp 7 Miles SW Holloman AFB NM (`America/Denver`) and home in Austin TX (`America/Chicago`); office and model forecasts, hourly observations, the flood-watch chain, a thunder rule, flood and heat alert rules, heat and gust rules |
| `smoke-week` | 2026-07-13 06:00 CDT | Canadian wildfire smoke over the Lake Michigan shore, 13 to 20 July 2026, with an Air Quality Alert relayed by NWS Chicago and Milwaukee every day | Two campsites (2 Miles ENE Ogden Dunes IN, 2 Miles S Cedar Grove WI) and home in Chicago; office forecasts with their nearshore marine forecasts, hourly observations (haze and smoke codes), the alert chains, a temperature rule, a thunder rule, an Air Quality Alert rule and a heat rule at home |
| `commuter-week` | 2026-12-06 18:00 PST | Dense fog on most mornings in the Sacramento Valley, 6 to 13 December 2026 | Home, work, school and gym in Sacramento CA and grandparents in Davis CA; every office forecast and the model's runs, Dense Fog Advisories, six rules (commute gusts, cold at school-bus time, fog and wind alerts with the quiet-hour override, summer heat alerts, afternoon heat at pickup, freezing at home) |

## Data

**Real records in the default seed and the evaluation packs.** `scripts/real-collect.cjs` downloads the public sources into a raw folder kept on the contributor's machine (`GUSTLINE_RAW`, about 5 GB); `scripts/real-extract.cjs` (with `scripts/real-office.cjs` for the office products) turns them into `data/real/<seed>.json`; `scripts/real-packs.cjs` builds the seeds from those files; `scripts/real-reference.cjs` copies the reference tables and map data; `scripts/generate-fixtures.cjs` writes the seeds and the archive deterministically (`npm run check` fails on drift).

**The archive.** The public NWS texts the seeds name are stored once in `data/archive/texts.json` (read-only, shipped with the package like the catalog): every alert product as issued for its zone (the header, the zone segment with its UGC and VTEC lines, the area names and cities, the body, `$$` and the forecaster), the forecast discussions, zone forecasts, fire-weather and marine forecasts. A seed record names its text by `text_id` and every read returns it. So the seeds stay under the 2 MiB `env.load_seed` limit, no text is trimmed, and the default seed reaches back to January 2025. `data/archive/` also holds the NWS glossary, the NOAA Weather Radio transmitters, the hazards map's colours and the national hazards at the seeds' instants.

The data scope, as revised on 2026-12-21 (also recorded in `contribution/dataset.json` and `examples/packs/dataset.json`):

| Record kind | Real source (all public-domain U.S. government data) | Label |
| :--- | :--- | :--- |
| Station observations | NWS/FAA ASOS reports (Iowa Environmental Mesonet archive and the raw METAR) as reported: a gust only when one was reported, sky and present-weather codes, pressure, the 6-hour extremes and 3/6-hour precipitation of the remarks. The report nearest 3 pm local each day of the history, every report from four days before the clock. Humidity and feels-like are computed on read with the NWS formulas, as weather.gov does | real |
| Forecasts: "Regional Weather Office" | The NWS forecast office's own forecast: its Point Forecast Matrices (values as printed, with gusts, wind chill and weather where it forecast them), its Zone Forecast Product, Area Forecast Discussion, Fire Weather Planning Forecast and (Chicago, Milwaukee) Nearshore Marine Forecast, each with its own issue time | mixed (cloud categories and PoP 12hr set on their columns) |
| Forecasts: "Gustline model" | GFS MOS, 3-hourly values as printed, no words | mixed (categories at the middle of their range) |
| Alerts | NWS watches, warnings and advisories: one alert per VTEC event, one version per product (continuations included), each printed as issued for the zone, with the published names of the zones it covers; Air Quality Alert messages relayed by NWS Chicago and Milwaukee | mixed (urgency and certainty from the VTEC significance) |
| Zones, stations, offices | NWS zone codes and names (NWS Sacramento renumbered its zones on 2026-04-16; the earlier code is kept as `former`), station names and codes as weather.gov shows them, office names and addresses | real |
| Places | The account's own points, each named as weather.gov labels it, with weather.gov's elevation | synthetic (private) |
| Saved places, rules, notifications, settings | The account's own | synthetic |

The accounts are invented, and past notifications come from replaying the real records through Gustline's own handlers in time order. History IDs start with `h-`, past alerts with `al-h-`.

The real share by record kind and month, the collection statistics and drawn examples (the saved source beside the stored record) are in [evidence/data/real-data-report.md](evidence/data/real-data-report.md), produced by the `env-real-data` skill's `check_real_data.py`. The scenario weeks' event records are labelled too: they are gathered in `evidence/data/scenario-records.json`. [evidence/coverage.md](evidence/coverage.md) counts the data by month and seed (`npm run coverage`, checked by `npm run check`).

**The minimal fixture** (`fixtures/minimal.json`, Ana's account at 2026-10-09 09:30 PDT, the proposal's worked example on the same NWS zones and stations) is synthetic and kept for the tests only: the business and browser tests depend on its exact values. Its history comes from `scripts/history.cjs`; it is reported separately and is not part of the delivered data. The NOAA solar equations are a public-domain U.S. government work, recorded in `contribution/dataset.json`.

## Implementation notes

- **Rules:**
  - A deleted rule is kept as a tombstone (`status: deleted`) with its revision history. Its ID is never reused, and any of its notifications not yet sent are withdrawn.
  - A paused rule keeps notifications already created.
  - Forecast rules read one provider (`provider`, default `gustline`).
  - A rule must be able to fire: an absolute window that has already ended, or a weekly window that starts and ends at the same time, is refused (`invalid_rule`). A second live rule with exactly the same settings is refused (`duplicate_rule`).
  - Thresholds are stored in metric units. The pages show and take them in the account's units, and notice text uses the account's units as well.
- **Labels:** a saved place's label is trimmed and inner spaces are collapsed. A label with no letter or number is refused (`invalid_label`).
- **Repeat notifications:** within one window occurrence, a "met" notification is sent once. If the person already heard "met", clearing sends "cleared" (when `notify_on_clear` is set). A met notice still held by quiet hours is withdrawn without a "cleared". A condition that returns after a clear notifies again (`|met|2`). A rule without a window notifies for the first date that meets it in each evaluation.
- **Alert updates and cancels:** they must reference the latest version and keep the same `event`. Version numbers may skip but must increase.
- **Corrections:** a correction may name the observation's current or any earlier ID.
- **High and low temperature rules:** `temp_max_c` compares the warmest forecast hour of each window occurrence (or local date) within the look-ahead, and `temp_min_c` the coolest. So "high at most 15 °C" means the whole period stays at or below 15 °C, not that one cool hour exists.
- **Places:** each place is the account's own point, named as weather.gov labels that point (checked on 2026-12-23); its zone is the real NWS zone, and weather.gov's current conditions for it come from the same station as Gustline's (evidence/data/record-kinds.md).
- **Alert notices** carry the headline, the times, the place and the opening of the product's precautionary text (whole sentences, up to 280 characters, without links); the alert keeps the whole product.

## Limitations

- No live feeds. No radar or satellite loops, no river hydrographs (Rivers and Lakes is water.noaa.gov, a separate NWS product), no NDFD grids (the hourly graph's Fire Weather group). The hazards map shows the national hazards from archived snapshots at the seeds' instants, plus the account's own alerts at any time.
- One account per App instance. The web pages run on the shared loopback Web Host; there is no production remote deployment.
- Automatic invocation of the outbound adapter after events belongs to the planned runner; the example and tests invoke it explicitly.
