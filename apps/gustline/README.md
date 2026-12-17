# Gustline

Gustline is a resettable weather and air-quality App for Personal Agents' Last Exam, run offline on virtual time over archived real NWS and EPA AirNow records. Every read answers from the data current at the run's virtual time and names the issuance it used. Superseded issuances, observation corrections and alert versions stay queryable. A person's own alert rules turn new data into notifications, which can be delivered to Mail.

Approved proposal: [`proposals/environment/gustline-weather-air-quality.md`](../../proposals/environment/gustline-weather-air-quality.md) (PR #126, approved at `d6509db`).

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

Gustline's web pages mirror one product, **weather.gov** (the National Weather Service's public site): its banner and navigation bar, its home page with the place search and hazards map, the point forecast (current conditions, an extended forecast with a photograph per period, the detailed forecast, the map and "About this forecast"), the hourly weather graph, the tabular forecast, the forecast discussion with its versions, the observation history and the watches/warnings text. Each page has its own address (`/forecast/pl-school/graph`, `/alerts/aqa-77`, ...), so reload, back/forward and direct links work. Air quality, sun times, saved places, alert rules, notifications and settings have no weather.gov screen; they are built from weather.gov's own panels and named as gaps in [evidence/README.md](evidence/README.md), which also gives the layout measurement against the live pages. The pages use all 26 business tools; see [gui/README.md](gui/README.md) for how to start them and the browser check. The forecast pictures are licensed photographs from Wikimedia Commons, credited on the "Photo credits" page and in `gui/assets/credits.json`.

## Workflows

| Workflow | Agent tools | What it covers |
| :--- | :--- | :--- |
| 1. Places and settings | `places.search`, `places.get`, `saved_places.list/add/rename/remove`, `settings.get/update` | Seeded gazetteer, saved places with the person's labels, units and the person's own time zone |
| 2. Forecasts, observations, daylight | `forecast.get`, `forecast.history`, `observations.get`, `astro.get` | Issuance current at virtual time, two providers, hourly and daily periods in the place's zone with day and night wording, the forecast discussion of each issuance, observations by station name, corrections, NOAA sunrise and sunset |
| 3. Air quality | `air.current`, `air.observations`, `air.forecast` | AQI computed from monitor concentrations with the `epa-2024` tables, averaging basis per pollutant, staleness, the monitor's name, and every reading since 2025 with the AQI it gave |
| 4. Official alerts | `alerts.list`, `alerts.get` | CAP-style version chains; `upcoming`, `active`, `expired` and `cancelled` derived at read time; `area_closure` is informational |
| 5. Rules and notifications | `rules.list/get/create/update/pause/resume/delete`, `notifications.list/acknowledge` | Threshold and alert rules, trigger keys, quiet-hour holds released by the clock, Mail delivery |

All tool names carry the `gustline.` prefix. Infra-only operations (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, `env.advance_time`) are not available to the Agent.

## Events

The task chooses the content and timing of every event; Gustline only defines its effect.

| Operation | Effect |
| :--- | :--- |
| `weather.forecast_issued` | New current issuance for a provider and zone; forecast rules evaluated |
| `weather.observation_recorded` | New observation, or a correction that keeps the earlier value in `revisions`; observation rules evaluated |
| `air.observation_recorded` | Hourly concentrations stored, AQI rules evaluated |
| `air.forecast_issued` | New current air-quality forecast; AQI-category rules evaluated |
| `alert.published` | `alert`, `update` or `cancel` message added to a version chain; alert rules evaluated |
| `notification.delivery_recorded` | Messaging outcome for one notification, generated by Infra |

## Time

Gustline has no timers and no clock event. Infra moves time with an event's `at` or with `env.advance_time`, which runs no App code. Time-based statuses are therefore derived from `ctx.virtual_now` wherever they are read or written. This covers alert status, air-observation staleness and the release of a notification held by quiet hours. The outbound adapter (`src/publisher.cjs`) uses the same derivation.

## Mail delivery

`src/publisher.cjs` reads notifications that are `pending_delivery` at the current virtual time from an Infra snapshot. It builds Mail's `channel.email` message (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`) with title, body and `time` frozen on the notification, so a retry sends identical bytes. It publishes with `request_id` equal to the notification ID. Infra then records the outcome with `notification.delivery_recorded`.

## Default seed

`app.json` loads `fixtures/default.json`: Ana Reyes's account at the shared registry's initial time, **2026-11-18 09:00 PST**, as a Pacific storm brings heavy rain and a Wind Advisory to the Sacramento Valley. Her places stand in four real areas (Davis and Sacramento CA, Holloman NM, Chicago IL), and every observation, air reading, office and model forecast, discussion and alert since 2026-01-01 is a real record for those areas (see Data). `examples/scenario.json` is the next real event: the 10:00 reading of the Davis - UCD Campus monitor behind her children's school. `fixtures/minimal.json` and `tests/minimal-scenario.json` are a small synthetic fixture kept for the tests only.

## Scenario packs

Each pack in `examples/packs/<name>/` has a `seed.json` and `binding.json` that a task can load with `env.load_seed`. Its `events.json` holds the seed's `virtual_now` and the events in time order. The tests load every pack and replay all its events. Each pack is one person's invented account over **real weather, air-quality and alert records**: every observation, air reading, forecast, forecast discussion and alert is a real public record for the real area behind each invented zone (see Data).

| Pack | Clock | Real week | Contents |
| :--- | :--- | :--- | :--- |
| `desert-storm` | 2026-09-20 18:00 MDT | The El Paso NWS office's Flood Watch for the Alamogordo area, issued on 20 September and extended, with storms through 25 September | A park in `America/Denver` (real area: Holloman/Alamogordo, NM) and home in `America/Chicago` (Austin, TX); the office and model forecasts, hourly observations, the flood-watch chain, a trip-window thunder rule, flood and heat alert rules, heat and gust rules |
| `smoke-week` | 2026-07-13 06:00 CDT | Canadian wildfire smoke over the Lake Michigan shore, 13 to 20 July 2026, with an Air Quality Alert every day | Two lakeshore campgrounds (Indiana Dunes and Harrington Beach areas) and home (Chicago); hourly PM2.5 and ozone from two AirNow monitors (24-hour PM2.5 above 190 µg/m³ on 16 July), daily air forecasts, the alert chains, an observed-AQI trip rule, an AQI-category forecast rule, an air-quality alert rule and a heat rule at home |
| `commuter-week` | 2026-12-06 18:00 PST | Dense fog on most mornings in the Sacramento Valley, 6 to 13 December 2026 | Home, work, school and grandparents in `America/Los_Angeles` (Sacramento and Davis); US units; every office forecast and the model's runs, Dense Fog Advisories, six rules (commute gusts, cold at school-bus time, fog and wind alerts with the quiet-hour override, summer heat alerts, afternoon heat at pickup, freezing at home) |

## Data

**Real records in the default seed and the evaluation packs.** `scripts/real-collect.cjs` downloads the public sources into a raw folder kept on the contributor's machine (`GUSTLINE_RAW`, about 4 GB); `scripts/real-extract.cjs` (with `scripts/real-office.cjs` for the office products) turns them into `data/real/<seed>.json` (the records each seed uses, in Gustline's units and shapes, each naming its raw file); `scripts/real-packs.cjs` builds the seeds from those files, and `scripts/generate-fixtures.cjs` writes them deterministically (`npm run check` fails on drift).

The agreed data scope (review of 2026-12-17), recorded in `contribution/dataset.json` and `examples/packs/dataset.json` as well:

| Record kind | Real source (all public-domain U.S. government data) | Label |
| :--- | :--- | :--- |
| Station observations | NWS/FAA ASOS reports (Iowa Environmental Mesonet archive and the raw METAR) as reported: a gust only when one was reported, sky and present-weather codes, pressure, the 6-hour extremes and 3/6-hour precipitation of the remarks. The report nearest 3 pm local each day of the history, every report from four days before the clock. Humidity and feels-like are computed on read with the NWS formulas, as weather.gov does | real |
| Air readings | EPA AirNow hourly monitor data: 21 UTC each day, every hour from four days before the clock | real |
| Forecasts: "Regional Weather Office" | The NWS forecast office's own forecast: its Point Forecast Matrices (3-hourly, then 6-hourly values as printed, with gusts, wind chill and weather where it forecast them), its Zone Forecast Product (the period words and the zone text) and its Area Forecast Discussion, whole, each with its own issue time | mixed (cloud categories and PoP 12hr set on their columns) |
| Forecasts: "Gustline model" | GFS MOS, 3-hourly values as printed, no words | mixed (categories at the middle of their range) |
| Alerts | NWS watches, warnings and advisories: one alert per VTEC event, one version per product (continuations included), headline, description, precautionary text and issuing office as issued; Air Quality Alert messages relayed by NWS Chicago and Milwaukee | mixed (urgency and certainty from the VTEC significance; the areas are the invented zone) |
| Air-quality forecasts | No public archive: filled in from the next two days' real 24-hour PM2.5 and 8-hour ozone; each says so in its basis | filled |
| Places, saved places, rules, notifications, settings | The account's own | synthetic |

Station, monitor, air agency and forecast office names are the sources' own (for example Sacramento Executive Airport, the Davis - UCD Campus monitor, National Weather Service Sacramento CA). Zone and place names stay Gustline's (invented), and each place is linked to the real station and monitor of its area (the table in [evidence/data/record-kinds.md](evidence/data/record-kinds.md)). The accounts are invented, and past notifications come from replaying the real records through Gustline's own handlers in time order. History IDs start with `h-`, past alerts with `al-h-`.

The real share by record kind and month, the collection statistics and drawn examples (the saved source beside the stored record) are in [evidence/data/real-data-report.md](evidence/data/real-data-report.md), produced by the `env-real-data` skill's `check_real_data.py`. The scenario weeks' event records are labelled too: they are gathered in `evidence/data/scenario-records.json`. [evidence/coverage.md](evidence/coverage.md) counts the data by month and seed (`npm run coverage`, checked by `npm run check`).

Each seed stays under the 2 MiB `env.load_seed` request limit, and seed files keep one record per line. A seed keeps whole the forecasts of the last 36 hours and the alert products of the last 30 days; an older forecast a past notice was made from keeps its first 36 hours of values, and an older alert product its headline and times (labelled as trimmed).

**The minimal fixture** (`fixtures/minimal.json`, Ana's account at 2026-10-09 09:30 PDT, the proposal's worked example) is synthetic and kept for the tests only: the business and browser tests depend on its exact values. Its history comes from `scripts/history.cjs`; it is reported separately and is not part of the delivered data. The EPA AQI breakpoints and the NOAA solar equations are public-domain U.S. government works, recorded in `contribution/dataset.json`.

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
- **Places:** all place names are Gustline's own. The proposal planned about six real places sourced from USGS GNIS; the names stayed invented, and since the real-data round each zone stands for one real area whose records it carries (evidence/data/record-kinds.md).

## Limitations

- PM2.5 and PM10 AQI use hourly concentrations, not EPA NowCast; reads label each pollutant's averaging basis.
- No live feeds, radar, pollen, marine or aviation products. Gustline has no zone outlines or base map: the alert locator places the account's known places by latitude and longitude and shades the ones an alert covers.
- One account per App instance. The web pages run on the shared loopback Web Host; there is no production remote deployment.
- Automatic invocation of the outbound adapter after events belongs to the planned runner; the example and tests invoke it explicitly.
