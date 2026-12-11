# Rainshadow

Rainshadow is a weather App for PALE: forecasts that always name their source and issue time, alerts that are message threads, and a personal layer of saved places, alert rules and weather watches. It follows the Environment proposal `proposals/environment/rainshadow.md` (PR #123). Its places are invented; the smoke fixture is synthetic, and the evaluation dataset's forecasts, observations and alerts are archived National Weather Service and AirNow records for the real points the places stand for. There is no weather model and no live service.

Status: version 1.0.0, the first-version submission for PR #123, on public runtime 1.6.0. All four workflows of the approved plan, the five events, the optional Mail notices, the web pages and the tests are in place. The evidence report is `docs/validation/rainshadow-v1.0.0.md`; what remains is listed under "Remaining work".

## Run locally

Node.js 18 or later. No package installation, credentials, GPU or network.

```sh
cd apps/rainshadow
npm test            # App-only business tests (node --test tests/business.test.cjs)
npm run example     # one declared event changing state, with the package fixture
```

Both run from a copy of this folder alone. Against the public reference runtime (1.6.0 or later), from the repository root:

```sh
npm run app:verify -- --app apps/rainshadow --output .artifacts/rainshadow.json
node apps/rainshadow/tests/mcp.integration.cjs --runtime runtime     # every tool, the Core contracts and env.advance_time through real MCP
node apps/rainshadow/tests/mail.integration.cjs --runtime runtime    # Rainshadow -> Messaging -> real Mail
node apps/rainshadow/tests/dataset.integration.cjs --runtime runtime # the full-window evaluation dataset, loaded and read back through MCP
```

The scripts take `--report FILE` to write their check names and versions as JSON.

The web pages (see "Web pages" below), from the repository root:

```sh
node apps/rainshadow/examples/web.cjs --runtime runtime      # starts the public Web Host on a fresh copy of the fixture; open the printed link
node apps/rainshadow/examples/web.cjs --runtime runtime --dataset full-window   # the same, on the full-window evaluation dataset
npm ci && npx playwright install chromium                   # once: the checkout's pinned browser-test dependency
node apps/rainshadow/tests/web.browser.cjs --runtime runtime  # browser checks; --chrome PATH uses an installed Chrome
```

The two scripts are given the runtime directory (`--runtime DIR`, or `PALE_RUNTIME_ROOT=DIR`); the first needs nothing else. The Mail flow also needs this package and the pinned Mail package inside that checkout, because the public Messaging router resolves a publisher package and its receiver registry relative to its own checkout. With `PALE_RUNTIME_ROOT` set, `npm test` runs both scripts as T17 and T15b; without it they are skipped and say so.

## What it does

| Workflow | Tools (`rainshadow.` prefix) |
| --- | --- |
| W1 Places and preferences | `places.search`, `places.list`, `places.save`, `places.update`, `places.remove`, `sources.list`, `preferences.get`, `preferences.update` |
| W2 Forecast evidence (read-only) | `forecast.issuances`, `forecast.hourly`, `forecast.daily`, `conditions.get` |
| W3 Alerts | `alerts.list`, `alerts.get`, `alerts.acknowledge` |
| W4 Watches and notices | `watches.list`, `watches.get`, `watches.create`, `watches.update`, `watches.cancel`, `notices.list` |

Thirteen tools read and eight write. Every write takes Core's `request_id` and `expected_version`. The target object is always the argument `id` (a place, an alert or a watch) and a time window is always `start` / `end`. `watches.create` takes the place as `id` and returns the new watch as `id`.

Five incoming events, applied by Infra with `env.apply_event`: `rainshadow.forecast.issued`, `rainshadow.observation.recorded`, `rainshadow.alert.issued`, `rainshadow.alert.updated`, `rainshadow.alert.cancelled`.

### Time

Time is the environment's. Rainshadow has no timers, no scheduler and no clock event. Infra moves `virtual_now` with an event or with Core's `env.advance_time`, which runs no App code.

- Every time-based state is stored as a due time and read against `ctx.virtual_now`: an alert's status from `onset` and `ends`, a notice's `held` or `released` from its `release_at`, a watch's `ended` from its window `end`. Nothing is rewritten when a due time passes.
- Writes use the same derivation. Once its window has ended, a watch cannot be edited or cancelled (`invalid_state`), no longer holds its place (`place_in_use`) and no longer counts towards the 20 open watches.
- An event is handled at its own `at`: a watch whose window has ended by then is not evaluated again, and a notice written then is held or released by the quiet hours at that time.
- The App never reads the wall clock.

### Rules worth knowing

- A forecast read returns the latest issuance of the chosen source for the place, and names it (`issuance.id`, `issued_at`, `is_latest`). The latest issuance is the stored one with the newest `issued_at`, whatever order they arrived in. Rows are returned as issued. `coverage.missing` lists requested hours or days the issuance does not contain. Nothing is interpolated and no other source is used as a fallback.
- Stored values are metric. Results are converted to the account's units, and `units` names them. A watch threshold keeps the unit it was given and is compared on unrounded values.
- An alert affects a place when they share a zone. Its status is `upcoming`, `active`, `expired` or `cancelled`.
- A watch needs a saved place. It stores a weather source and, exactly when it has an `aqi` condition, an air-quality source; each defaults to the account's default (`preferences.default_source_id`, `preferences.default_air_source_id`). It is evaluated when it is created or changed, whenever an issuance from one of its two sources for its place arrives and becomes that source's latest, and whenever an alert message for its zones arrives. An issuance that arrives late, with an older issue time than one already stored, changes no evaluation: `evaluation.cause` names the arrival that produced the current result and `evaluation.issuance` the issuance it used.
- Hourly conditions look at the window hours that have not started; if none is left, the earlier hourly results stand until the window ends. `aqi` conditions use the daily rows for the dates the rest of the window touches. The evaluation record names the weather issuance and the air-quality issuance it used, the hours and dates covered or missed, and what met each condition.
- Notices: one per alert message that matches a saved place's rule, and one when new information makes a watch `triggered` or takes it from `triggered` to `clear`. Other status changes (between `clear` and `no_data`, `triggered` to `no_data`) are recorded in the activity log without a notice. Changes made by the Agent write no notice.
- A notice written in quiet hours gets the end of that quiet period as its release time; any other notice is released as it is written. Notices for `extreme` alerts are not held; a cancellation is never treated as extreme.
- App errors: `not_found`, `already_saved`, `place_in_use`, `invalid_window`, `invalid_timezone`, `stale_message`, `already_acknowledged`, `invalid_state`, `limit_exceeded`. The App also answers `invalid_arguments` for what the input schema cannot express: an empty `patch`, a blank label, a unit that does not fit its variable, `aq_source_id` without an `aqi` condition, a cursor that is not a `next_cursor`. Events that would leave records inconsistent are rejected with `invalid_event`.

### Records for evaluators

- `data.activity`: one row for every committed Agent write, every applied event and every effect of an event (a notice written, a watch status changed), with sequence, virtual time, actor (`agent` or `event`), action, object ID and the `request_id` or `event_id` behind it.
- A replay (the same `request_id` or `event_id` again) returns the stored receipt marked `duplicate` and writes nothing: no activity row and no audit row. Count it as a retry of the original.
- A rejected call writes no activity row; Core appends one denial audit row for each attempt.
- Time-driven changes (a notice released, a watch ended, an alert becoming active or expired) run no App code and write no row. Read them from the stored due times and the clock; Core's audit has one row for each `env.advance_time` with the clock before and after.

## Data and seeds

`fixtures/minimal.json` is a snapshot of a scripted synthetic history: two invented regions in two time zones (6 places, 8 zones, 3 sources) and one account's use of the app from January 2025 to the fixture clock, Friday 20 November 2026 at 20:00 in Denver.

- **The last three days** (18 to 20 November 2026) are kept in full: 54 issuances (48 hourly and 7 daily rows from both weather sources for every place, and three days of air quality), 12 observations and 6 alert threads.
- **The archive** before them holds what the account's history refers to: 57 issuances (24 hourly and 5 daily rows around each past watch), 27 observations and 46 alert threads through two winters and two summers. Archive records carry dated IDs such as `iss-pfo-wren-20250523-15` and `al-20250124-1`.
- **The account** has 3 saved places at the clock, 30 watches (two still open), 66 notices, 23 acknowledgements and 368 activity rows. Quiet hours were turned on in January 2025 and email copies in February 2026, so only the notices written since then carry a stored wire message.

What the history shows, for tasks that depend on knowing the person:

- Friday drives over Cinderhorn Pass in winter, watched for gusts: at 70 km/h in January 2025 and at 60 km/h ever since.
- Saturday hikes at Wren Lake from May to October, watched for 40 % rain or 20 % thunder, usually from 10:00 to 13:00; a watch is moved when the plan moves.
- Her mother's walks at Marrowby in smoke season, watched for an air-quality index of 101 or an air-quality alert.
- The alert rule of the cabin road is paused each April and resumed each November; Wren Lake is saved for the season and removed after it.
- The default weather source was Skyline Weather from mid-June to mid-August 2025, and the Public Forecast Office before and since.
- In the archive, every flood and air-quality alert for her mother's house was acknowledged within hours and no wind or heat alert was; alerts for the pass were acknowledged when a drive was planned.

`dev/build-fixture.cjs` rebuilds the fixture by replaying that history through the App's own functions (the long-range part of the timeline is `dev/history.cjs`); `dev/check-fixture.cjs` checks it independently. The tests build their small variations from this fixture in code.

**Evaluation dataset.** `datasets/full-window/` is the delivered evaluation data, 1 January 2025 to 31 December 2026 (clock 31 December 2026, 20:00 in Denver): this fixture's scripted history, continued to the end of 2026, with the steady records a weather app keeps in between. Each invented place stands for a real forecast point, station, forecast zone and AirNow reporting area (Granby, Rocky Mountain Metropolitan Airport and Copper Mountain in Colorado; San Francisco, Oakland and Livermore airports in California), and until 10 December 2026 its forecasts, observations, air-quality forecasts and alerts are those points' and zones' real records: NWS Point Forecast Matrices and Zone Forecast Products, GFS MOS guidance, ASOS reports and VTEC watches, warnings and advisories from the Iowa Environmental Mesonet's archive, and AirNow's forecasts, converted by `dev/noaa.cjs` with the real names in their words replaced by fictional ones. The account (saved places, preferences, watches, acknowledgements, and the notices and activity the App writes from them) and everything after 10 December 2026 are synthetic. It holds 332 issuances, 167 alert threads, 35 watches, 277 notices and 1,088 activity rows; of the forecasts, observations and alert messages, 90 % are real, 4 % mixed (Skyline Weather: real MOS numbers, written words) and 6 % synthetic (all after 10 December 2026), and `datasets/full-window/sources/provenance.json` names the source of each. `dev/coverage.cjs` counts its dates and its real, mixed and synthetic records by record family and month in America/Denver: records on 358 of the 730 dates, every month covered; forecast hours, alert periods and watch windows are reported apart and never counted. Its card (`datasets/full-window/README.md`) gives the contents, sources, conversion, anonymisation, loading and limits, and `tests/dataset.integration.cjs` loads it through the public runtime and reads it back through MCP. The fixture above stays the smoke-test data.

A task supplies its own records in the same shape (`schemas/seed.schema.json`) through `env.load_seed`, with its own `virtual_now`. The seed is history: every record in it counts as already issued. A seed stores no time-based state: a notice carries `release_at`, a watch its window, and both are read against the clock. The fixture's own records are dated from 1 January 2025 to its clock, and its forecast rows reach to 26 November 2026. New watch and notice IDs are `w-NNNN` and `ntc-NNNN`: one more than the largest number in use, and never an ID that another record has.

`tools.json` and the App-owned schemas are generated from `dev/contracts.cjs` (`node dev/build.cjs`, `--check` for drift), and the pages' pictures by `dev/pictures.cjs` (`--check` likewise). Nothing under `dev/` runs at run time.

## Web pages

The App owns its pages: the page `gui/www/index.html`, its stylesheet `gui/www/style.css`, its pictures under `gui/www/img/` and the controller `gui/src/app.js`, declared in `contribution/gui.json` through the `pale.web` extension (`page`, `controller`, `style`, `icon`, `root` and `spa`) and served by the public Web Host (`runtime/web/server.cjs`), which forwards only the Agent's permitted tools. Nothing on the page is stored outside the App; every value is read through those tools, and the browser clock is never used for a business decision.

**One product.** The pages mirror the National Weather Service's forecast site (forecast.weather.gov and the forecast offices' pages on weather.gov): its picture band with the site's name and its grey menu bar, its type (13 px text, 15 px panel titles), its panels with a title bar, its footer of link columns and the office's address, the red-headed "Hazardous Weather Conditions" box, the point forecast with its tiles and detailed forecast, the hourly weather graph, the tabular forecast, a product printed as text, the hazard map of an office with its legend and its row of product pictures, and the answer to a place search. NWS has no page for air quality beside a forecast, for watches of a time window, for notices or for settings, and it remembers one place, not a list; those pages use the same panels, tiles and tables, and [`evidence/README.md`](evidence/README.md#product) names each gap and what was done instead.

- **Your places** (`/`), laid out as an NWS office's page: a place search at the top left ("Local forecast by place name", as NWS has it) and the hazards in effect for the saved places as the news beside it; the saved places in the order they were saved, each with a picture of the weather now, the temperature, its hazards and its open watches, in the coloured box at the left where the office has its "customize" box; in the middle the office's name and sections, a tab and a headline graphic for each hazard in effect (what, where, when and what to do, from the product, beside the map of its zones), the hazard map of both regions with the places as pins and the zones of the hazards in effect tinted in each hazard's colour, the legend at the right and the time of the map, and the text product selector; then the other pages as pictures, as an NWS office's page ends with its products. A search (`/search?q=`) is answered on a page of its own, as NWS answers one: the places that matched as a list of links, each with its region, forecast zones and time zone, a saved one named; one not yet saved opens on its point forecast with Save this place.
- **A place** (`/places/{id}`), laid out as NWS's point forecast: Hazardous Weather Conditions (or "No hazards in effect"), current conditions with a picture of the sky, the extended forecast as NWS's periods (Tonight first in the evening, then each day and its night, nine tiles: a picture of the period's sky with the chance of precipitation in its corner, a short forecast and one temperature, the high by day and the low by night); a hazard in effect is the first tile, in orange, and its band runs over the periods it covers. Then the forecast source and issuance (latest by default, named by when it was issued; an earlier one is marked as such), the detailed forecast period by period (each day and night in the source's words, the wind named), air quality on the U.S. AQI scale, the open watches here and the links to the place's other pages, beside NWS's map of the region (a topographic basemap with the place's forecast area as a green square, the zoom buttons below it and a basemap selector above it), "About this forecast", pictures that open the hourly graph and the table, and the other saved places. Times are in the place's own zone. Save this place, Edit place (label and alert rule), Pause or Resume alerts, Remove place, New watch here.
- **Hourly weather forecast graph** (`/places/{id}/graph`) and **Tabular forecast** (`/places/{id}/table`), as NWS's two pages of a point: the elements chosen with check boxes in four groups, the 48-hour period (every 12 hours as far as the issuance reaches) with Back 2 days and Forward 2 days; the graph in NWS's four panels (temperature, dew point and feels-like; surface wind and gusts with wind barbs; sky cover, precipitation potential and relative humidity; rain, snow and thunder as rows), night shaded, with hourly gridlines, values printed every few hours and a legend at the top right of each panel, that read out a pointed or tapped hour, or the table in blocks of 24 hours, an hour a column. Where the issuance ends inside the 48 hours, the page says how many hours it covers.
- **Air quality forecast** (`/places/{id}/air`), in the point forecast's layout: today's index with its picture and badge in its category colour, the days as tiles, the detailed rows, the index by day, the map, "About this forecast" and what each category means, from the air-quality source of the account's settings.
- **Alerts** (`/alerts`), as an NWS office's watches, warnings and advisories: the hazard map of both regions with the zones of the products in effect tinted and the legend at the right, then the products, those in effect or coming up first, and the other pages as pictures. **An alert** (`/alerts/{id}`) is printed as NWS prints a product (the event, the issuer and time, the zones and the places in them, what, where and when, the actions, `$$`), newest message first, beside a map of where it applies and "About this product"; Acknowledge records its latest message, and an acknowledgement says which message it was and when.
- **Watches** (`/watches`, `/watches/{id}`): open watches first, then ended or cancelled ones newest first, ten at a time (Show 10 more), with a filter; a watch laid out as a point forecast: its result in a box, its conditions and the latest evaluation as rows, beside the map, "About this watch" and the notices it wrote. New watch, Edit watch (times typed in the place's zone), Cancel watch.
- **Notices** (`/notices`, `/notices/{id}`): the notice log with the App's kind and state filters, newest first; a notice as sent, with a link to its alert or watch.
- **Settings** (`/settings`): units, default sources, time zone, quiet hours and email copies; read-only when the policy offers no settings write.

Every page has its own address, so a reload, Back and Forward and an address opened directly return to the same page; a place's chosen source and issuance are part of its address. On a computer a banner and a menu bar run across the top of every page; a form opens over the page it belongs to. On a phone (up to 760 px wide) the sections fold under a menu button, a list and a record are pages of their own with a way back, and a place's days are a row of tiles that scrolls sideways, as on NWS's phone pages. The pages name no record IDs; the App's refusals, written for agents, are shown in the words of the page (a place that is still watched names the watch).

**Pictures.** The forecast tiles' sky pictures (photographic in look, drawn with SVG noise filters), the two regions' maps (a topographic basemap of shaded relief made up by `dev/relief.cjs` on the shapes of `dev/geography.cjs`, the only PNG files; layers of roads, rivers and zone edges; a plain drawing with a mask per forecast zone, by which a page tints a zone in a hazard's colour), the site banner with the site's name, the logo and favicon, the thumbnails of the pages and the air-quality badges are pictures of the App's own, drawn by `dev/pictures.cjs` (`npm run check:pictures` compares them with a fresh drawing) for the fixture's fictional regions; none is a photograph, and nothing is taken from another site ([`gui/README.md`](gui/README.md) lists each picture and its credit). They are loaded as images, where no script runs; the declaration's `svg: disabled` concerns record content, which stays text only. Which zones a hazard covers and where the places are come from the tools; the pictures only place them.

Every write carries the version the form was opened on, so a change made meanwhile shows as a conflict rather than being overwritten, and an unchanged resubmission reuses its `request_id`, so a retry after a lost response cannot repeat the effect. Edits send only the fields that changed, so a policy that allows one field (for example the alert rule) is respected. Controls for tools the policy does not offer are not shown; a refusal is shown as such. App text is rendered as text only. `gui/src/view.js` is the compatible reviewer renderer. `tests/web.browser.cjs` drives the pages in a real browser and checks the same run through MCP after every write, every address with a reload, Back, Forward and a direct visit, and that every picture, the stylesheet and the icon are served.

**Review evidence.** [`evidence/README.md`](evidence/README.md) names the product, pairs captures of its pages with the ordered browser sequences (forecast issuances, an alert updated, acknowledged and cancelled, and watches), each step with the action, the expected and the observed result and the record read back through MCP, and links the full-window dataset report. `node apps/rainshadow/tests/web.browser.cjs --runtime runtime --evidence apps/rainshadow/evidence/sequences` writes the screenshots and `sequences.json` again. [`evidence/layout/`](evidence/layout/README.md) measures the pages against NWS's live pages with the repository's `gui-layout-compare` skill, a pair or more per workflow on which the tool compares at least 8 of its 13 structures, and checks the phone layout; its README has the commands and versions, and `report/index.html` shows each pair side by side (open it from a checkout). The folder is review evidence only: the App never reads it.

## Package boundary

The package runs on its own. It imports only Node built-ins and its own files, reads no file outside its folder and uses no other App's files or state; a test checks this. `service.cjs` is the provided launcher, which finds the pinned runtime. `tests/schema-validator.cjs` is a copy of the public runtime's schema validator, so the App-only tests check every argument, result and state against the contracts without the runtime. The two real-MCP scripts, the web starter and the browser checks are given the runtime's location; the browser checks also use the checkout's pinned Playwright.

## Other Apps

No App is required. Mail is optional and send-only. When `preferences.email_notices` is on at the moment a notice is written, the notice also carries the full wire message for Mail's existing receive declaration (Mail 1.3.0: `channel.email`, wire `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, type `org.pale.mail.notification.v1`), dated at the notice's release time. `schemas/router-message.schema.json` is a copy of Mail's wire schema; Messaging compares the two by content. Rainshadow builds no inbox and never writes to another App.

Delivery is Infra's. `infra/sender.cjs` is an outbound adapter in the pattern of Mail's `src/publisher.cjs`: Infra runs it with its own connections and supplies both clients.

```js
const { publishReleased } = require('./infra/sender.cjs');
// source: an Infra MCP client of this Rainshadow instance; router: a publisher client of Messaging
const { stage, results, sent } = await publishReleased({ source, router, sent: previousLog });
```

- It reads notices through `env.snapshot`, treats a notice as released once the snapshot's `virtual_now` has reached its `release_at`, and calls `router.publish` with the stored wire message. A notice held at 23:10 is published by the first run after Infra has moved the clock to 07:00 or later, with no App event.
- Messaging decides from the run's bindings and grants whether the message reaches Mail. `infra/router.config.example.json` shows an Infra config that names this package as the publisher and grants the bound Mail account for `channel.email`; its paths are relative to the public checkout, as the router requires. Without a grant the delivery is rejected and Mail gets no record.
- Notices that came with the seed are history, unless they were still held when the seed was loaded.
- The sender never writes into Rainshadow. `sent` is the caller's log; pass it back on the next run. A rejected or unknown delivery does not roll anything back; Messaging stops the run on an unknown acknowledgement.
- Messaging deduplicates in one router session. After `env.reset` of Rainshadow, start Messaging with a new run, because notice IDs start again.

`tests/mail.integration.cjs` checks this with the real Mail package: the committed receipt, the message the Mail Agent reads, a held notice that is published only after `env.advance_time` has passed its release time, an identical retry, changed content, a forged source, a message of another version than the declared one (refused as not matching the contract), an incompatible version (a copy of this package whose wire schema differs from Mail's: Messaging answers `incompatible_contract` before dispatch, Mail gets no record and the notice stays pending), a missing grant, an unknown acknowledgement (answered by a stand-in router, since Messaging produces it only when a receiver's receipt is lost: the sender stops, does not log the notice as sent and leaves it pending for Infra to inspect), and that Rainshadow's state is identical before and after dispatch.

## Workflow-to-test mapping

| Workflow | App-only tests (`tests/business.test.cjs`) | Real MCP |
| --- | --- | --- |
| W1 Places and preferences | T01, T02, T03 | `mcp.integration.cjs`: all W1 tools, policy narrowing by object and field |
| W2 Forecast evidence | T04, T05, T06, T07 | `mcp.integration.cjs`: reads leave data and version unchanged; the audit row of a read |
| W3 Alerts | T08, T09, T10, T11 | `mcp.integration.cjs`: alert status across `env.advance_time` |
| W4 Watches and notices | T12, T13, T13b, T14, T15 | `mcp.integration.cjs`: event, re-evaluation and notice; `mail.integration.cjs` (T15b) |
| All: the platform clock | T16, T16b | `mcp.integration.cjs`: `env.advance_time` with no App event |
| All: Core contracts | T17 runs `mcp.integration.cjs` | replays, stale versions, authority, failure atomicity |
| All: seeds, reset, activity log | T18 | `mcp.integration.cjs`: task seed with `virtual_now`, reset to the loaded seed and time |
| Web pages (W1–W4) | the declaration and text-only checks | `web.browser.cjs`: every section in a real browser, writes checked through MCP, conflicts, retries, refusals, a restricted policy |
| Evaluation dataset (2025–2026) | the dataset test: valid at its clock, declared, every forecast, observation and alert named in the provenance record, mostly real, counted by a current coverage report, room left under the seed caps | `dataset.integration.cjs`: `env.load_seed` with the dataset clock, every place's issuances and the notices month by month, every alert thread, a past real air-quality forecast by ID, a write and reset |

## Remaining work

- Independent reproduction and acceptance by a maintainer.
- Human review of the evaluation dataset's conversion of the real records and of the anonymisation of their words, of the account's history, of the fixture's realism and of the invented names.
- No agent trials are included; the first design review left that question to a maintainer.
- The web pages run on the public loopback Web Host. A production deployment (remote authentication, HTTPS) is a platform matter, and no user-simulator integration is claimed.
- Mail is the only connected App. Delivery uses the public Messaging router with a local Infra config; production Messaging credentials are a platform matter.
