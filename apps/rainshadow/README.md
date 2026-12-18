# Rainshadow

Rainshadow is a weather App for PALE: forecasts that always name their source and issue time, alerts that are message threads, and a personal layer of saved places, alert rules and weather watches. It follows the Environment proposal `proposals/environment/rainshadow.md` (PR #123). Its places are six National Weather Service forecast points under the names the weather service publishes, and its default seed is the evaluation dataset at the evening the records were collected: archived NWS and AirNow forecasts, station reports, watches, warnings and advisories, with one household's synthetic account over them. A small synthetic fixture (`fixtures/minimal.json`) remains for the App-only tests. There is no weather model and no live service.

Status: version 1.0.0, the first-version submission for PR #123, on public runtime 1.6.0. All four workflows of the approved plan, the five events, the optional Mail notices, the web pages and the tests are in place. The evidence report is `docs/validation/rainshadow-v1.0.0.md`; what remains is listed under "Remaining work".

## Run locally

Node.js 18 or later. No package installation, credentials, GPU or network.

```sh
cd apps/rainshadow
npm test            # App-only business tests (node --test tests/business.test.cjs)
npm run example     # one declared event changing state, on the default seed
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
node apps/rainshadow/examples/web.cjs --runtime runtime                 # the public Web Host on a fresh copy of the default seed; open the printed link
node apps/rainshadow/examples/web.cjs --runtime runtime --seed 2025-12  # another month of the dataset at its clock (--seed minimal: the smoke fixture)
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

**The default seed** (`app.json`, `fixtures.seed`) is `datasets/full-window/seeds/2026-12.json`, loaded at `fixtures/clock.json`: Thursday 17 December 2026 at 20:00 in Denver, the evening the records were collected. It is one of the 25 seeds of the evaluation dataset `datasets/full-window/` (one a month from January 2025, the last one synthetic, for a Task that runs past the collection): one household's account in Rainshadow over the real records of six National Weather Service forecast points, under the names the weather service publishes.

| Place (the account's label at the clock) | Forecast office | Zones | Station | AirNow reporting area |
| --- | --- | --- | --- | --- |
| Granby, Grand County, CO ("Saturday hike") | Denver/Boulder | COZ032, COZ213 | KGNB | Rocky Mountain National Park |
| Copper Mountain, Red Cliff Pass, Summit County, CO ("Ski cabin road") | Denver/Boulder | COZ034, COZ212 | KCCU | Denver-Boulder |
| Rocky Mountain Airport, Jefferson County, CO | Denver/Boulder | COZ039, COZ239 | KBJC | Denver-Boulder |
| Oakland Airport, Alameda County, CA ("Mom's house") | San Francisco Bay Area | CAZ508 | KOAK | Oakland |
| San Francisco Airport, San Mateo County, CA | San Francisco Bay Area | CAZ508 | KSFO | San Francisco |
| Livermore Airport, Alameda County, CA | San Francisco Bay Area | CAZ510 | KLVK | Livermore |

- **Forecasts**: the forecast office's issuances (the Point Forecast Matrices with the Zone Forecast Product of the same cycle: the forecast hours in the product's own units, the periods under their published names and words), GFS MOS guidance for the stations, and AirNow's air-quality forecasts. **Observations**: the stations' METAR reports, with the report text. **Alerts**: every watch, warning, advisory and statement of the places' zones and their neighbours, a thread per VTEC event, each message the product as printed. They are read from the Iowa Environmental Mesonet's archive of NWS products and station reports, api.weather.gov and AirNow's public files by `dev/noaa.cjs`; nothing is interpolated, converted or reworded.
- **Labels**: 383 issuances real, 187 mixed and 18 synthetic; 6,622 observations real and 6 synthetic; 516 alert threads mixed and 4 synthetic. A mixed record names the fields that are not the source's (an AirNow forecast's time of day; an alert's severity, urgency and certainty, which the text products do not carry). Each record's label, source page and the page's SHA-256 are in `evidence/data/labels.json`, and [`evidence/data/real-data-report.html`](evidence/data/real-data-report.html) is the repository's real-data check of them.
- **The account** is synthetic: its saved places and alert rules, preferences, watches and acknowledgements, and the notices and activity rows the App writes from them, replayed through the App's own functions over the real records of each month.

What the account's history shows, for tasks that depend on knowing the person:

- Friday drives over Copper Mountain and Red Cliff Pass in winter, watched for gusts: at 45 mph in January 2025 and at 40 mph ever since.
- Saturday hikes at Granby from May to October, watched for a 40 % chance of rain or 20 % of thunder, usually from 10:00 to 13:00; a watch is moved when the plan moves.
- Her mother's walks near Oakland Airport in smoke season, watched for an air-quality index of 101 or an air-quality alert.
- The alert rule of the cabin road is paused each April and resumed each November; Granby is saved for the season and removed after it.
- The default weather source was GFS MOS guidance from mid-June to mid-August 2025, and the forecast office before and since.

`dev/dataset.cjs` builds the seeds by replaying that history and the real records in time order through the App's business functions (`--check` rebuilds and compares); `dev/coverage.cjs` counts their dates and their real, mixed and synthetic records by family and month (`datasets/full-window/coverage.md`). The dataset's card, [`datasets/full-window/README.md`](datasets/full-window/README.md), gives the contents, sources, conversion, loading and limits; `tests/dataset.integration.cjs` loads every seed at its clock through the public runtime and reads it back through MCP.

**The smoke fixture.** `fixtures/minimal.json` (clock `fixtures/minimal.clock.json`, 20 November 2026 at 20:00 in Denver) is a small synthetic world of invented places for the App-only tests, which build their variations from it in code; `dev/build-fixture.cjs` rebuilds it and `dev/check-fixture.cjs` checks it. It is not evaluation data.

A task supplies its own records in the same shape (`schemas/seed.schema.json`) through `env.load_seed`, with its own `virtual_now`. The seed is history: every record in it counts as already issued. A seed stores no time-based state: a notice carries `release_at`, a watch its window, and both are read against the clock. New watch and notice IDs are `w-NNNN` and `ntc-NNNN`: one more than the largest number in use, and never an ID that another record has.

`tools.json` and the App-owned schemas are generated from `dev/contracts.cjs` (`node dev/build.cjs`, `--check` for drift), and the pages' pictures are copied and cut from the collected files by `dev/pictures.cjs --raw DIR` (`--check` likewise). Nothing under `dev/` runs at run time.

## Web pages

The App owns its pages: the page `gui/www/index.html`, its stylesheet `gui/www/style.css`, its pictures under `gui/www/img/` and the controller `gui/src/app.js`, declared in `contribution/gui.json` through the `pale.web` extension (`page`, `controller`, `style`, `icon`, `root` and `spa`) and served by the public Web Host (`runtime/web/server.cjs`), which forwards only the Agent's permitted tools. Nothing on the page is stored outside the App; every value is read through those tools, and the browser clock is never used for a business decision.

**One product.** The pages mirror the National Weather Service's forecast site (forecast.weather.gov and the forecast offices' pages on weather.gov): a light banner 60 pixels high with Rainshadow's own emblem (never the weather service's) and a grey menu bar, NWS's type (Helvetica, or Arial; 13 px text, 15 px panel titles), its panels with a title bar, its footer of link columns, the red-headed "Hazardous Weather Conditions" box, the point forecast with its current conditions, tiles and detailed forecast, the hourly weather graph, the tabular forecast, the 3 day history, a product printed as text, the hazard map of an office with its legend, and the answer to a place search. NWS has no page for air quality beside a forecast, for watches of a time window, for notices or for settings, and it remembers one place, not a list; those pages use the same panels, tiles and tables, and [`evidence/README.md`](evidence/README.md#product) names each gap and what was done instead. What the pages show is what the sources published: the forecast periods under the names and with the words of the Zone Forecast Product, the products' own text, the station's report; the pages add no words, values or lines of their own to them.

- **Your places** (`/`), laid out as an NWS office's page: the place search at the top left ("Local forecast by place name") and the hazards in effect for the saved places as the news beside it; at the left, in the office's coloured box, the saved places in the order they were saved, each with its station's weather now (the weather service's icon, the temperature, the sky), its hazards and its open watches; in the middle the office's name and sections, a headline graphic for each hazard in effect (the product's own What, Where, When and Impacts, beside the map of its zones; with nothing in effect, the places' weather now), the hazard map of both regions with the places as pins and the zones of the hazards in effect tinted in each hazard's colour, the legend at the right and the time of the map, and the text product selector; then links to the other pages. A search (`/search?q=`) is answered on a page of its own, as NWS answers one: the places that matched as links, each with its county, forecast office and time zone, a saved one named; one not yet saved opens on its point forecast with Save this place.
- **A place** (`/places/{id}`), laid out as NWS's point forecast: Hazardous Weather Conditions (or "No hazards in effect"); the current conditions as NWS prints them (the station by name and ID with its position, the sky in words with its icon, whole °F above °C, humidity, wind, barometer, dewpoint, visibility and the time of the report; a gust only when one was reported); the extended forecast as tiles, nine periods under the names the Zone Forecast Product published, each with the weather service's icon for its words (the chance of precipitation in its corner), one temperature (the high by day, the low by night) and its words; a hazard in effect is the first tile, in orange, and its band runs over the periods it covers. Then the forecast source and issuance (the latest by default, named by when it was issued and by the products it was made from; every earlier issuance can be chosen, and is marked as earlier), the detailed forecast (the product's text, period by period), the open watches here and links to the place's other pages, beside the map of the region (a Wikimedia Commons location map with the forecast zones' outlines, the place as a pin, its zone tinted for a hazard in effect) and "About this forecast". Times are in the place's own zone. Save this place, Edit place (label and alert rule), Pause or Resume alerts, Remove place, New watch here.
- **Hourly weather forecast graph** (`/places/{id}/graph`) and **Tabular forecast** (`/places/{id}/table`), as NWS's two pages of a point: the elements chosen with check boxes in groups, the 48-hour period with Back 2 Days and Forward 2 Days, which stop where the issuance stops; the graph in NWS's panels (temperature, dewpoint, wind chill and heat index; surface wind and gusts with wind barbs; relative humidity, precipitation potential and thunder; a row for each kind of weather by its coverage), night shaded, each panel with its coloured legend, drawn at the hours the issuance published, that reads out a pointed or tapped hour; or the table, a column per published hour, its rows coloured as NWS colours them, a gust only where one was forecast and each value's span (a 12-hour chance) in its row's name.
- **3 day history** (`/places/{id}/history`), as NWS's: every report of the place's station in the three days before the clock, newest first, as reported.
- **Air quality forecast** (`/places/{id}/air`), in the point forecast's layout: the agency's days as tiles, each its index (or, where the agency gave none, its category) in a box of its category's colour with the main pollutant, the detailed rows, the map, "About this forecast" (the agency, the publisher and the issue date) and what each category means.
- **Alerts** (`/alerts`), as an NWS office's watches, warnings and advisories: the hazard map of both regions with the zones of the products in effect tinted and the legend at the right; then the product archive, a month at a time over the dataset's two years, for the zones of the saved places or every zone in the data: the count of products in each of the last six months and the month's products, newest first, each opening its own page. **An alert** (`/alerts/{id}`) is printed as the weather service issued it (title, office, time, zones, headline, text, precautions, `$$`), newest message first, beside a map of where it applies and "About this product"; Acknowledge records its latest message, and an acknowledgement says which message it was and when.
- **Watches** (`/watches`, `/watches/{id}`): open watches first, then ended or cancelled ones newest first, ten at a time (Show 10 more), with a filter; a watch laid out as a point forecast: its result in a box, its conditions and the latest evaluation as rows, beside the map, "About this watch" and the notices it wrote. New watch, Edit watch (times typed in the place's zone), Cancel watch.
- **Notices** (`/notices`, `/notices/{id}`): the notice log with the App's kind and state filters, newest first, every notice at its own address however old; a notice as sent, with place names and times in words and a link to its alert or watch.
- **Settings** (`/settings`): units, default sources, time zone, quiet hours and email copies; read-only when the policy offers no settings write.

Every page has its own address, so a reload, Back and Forward and an address opened directly return to the same page; a place's chosen source and issuance are part of its address. On a computer the banner and the menu bar run across the top of every page; a form opens over the page it belongs to. On a phone (up to 760 px wide) the sections fold under a menu button, a list and a record are pages of their own with a way back, and a place's days are a row of tiles that scrolls sideways, as on NWS's phone pages. The pages name no record IDs; the App's refusals, written for agents, are shown in the words of the page (a place that is still watched names the watch).

**Pictures.** No picture is drawn. The forecast and observation icons are the National Weather Service's own (photographs, U.S. government work in the public domain), copied byte for byte from api.weather.gov; a period's icon is chosen from its published words and an observation's from what the station reported, and none is shown where neither says anything. The maps are parts of two Wikimedia Commons location maps by NordNordWest (Colorado, CC BY 3.0; San Francisco Bay Area, CC BY-SA 3.0), cropped, with the forecast zones' outlines and masks drawn from the weather service's zone shapes (public domain); every map carries its credit line with links to the source and the licence. Rainshadow's emblem and favicon are its own. `dev/pictures.cjs --raw DIR` makes them all from the collection folder (`--check` compares), and [`gui/www/img/credits.json`](gui/www/img/credits.json) lists every picture file with its SHA-256, source, author, licence and changes ([`gui/README.md`](gui/README.md) says more). They are loaded as images, where no script runs; the declaration's `svg: disabled` concerns record content, which stays text only. Which zones a hazard covers and where the places are come from the tools; the pictures only place them.

Every write carries the version the form was opened on, so a change made meanwhile shows as a conflict rather than being overwritten, and an unchanged resubmission reuses its `request_id`, so a retry after a lost response cannot repeat the effect. Edits send only the fields that changed, so a policy that allows one field (for example the alert rule) is respected. Controls for tools the policy does not offer are not shown; a refusal is shown as such. App text is rendered as text only. `gui/src/view.js` is the compatible reviewer renderer. `tests/web.browser.cjs` drives the pages in a real browser on the default seed (and on the December 2025 seed for an advisory in effect) and checks the same run through MCP after every write, the pages' values against the tools' (the periods, the detailed forecast, a product's text, the tabular forecast, the 3 day history, the archive), every address with a reload, Back and Forward, a Task-like policy, and that every picture, the stylesheet and the icon are served.

**Review evidence.** [`evidence/README.md`](evidence/README.md) names the product, pairs captures of its pages with the ordered browser sequences on the real records (your places and a search, a point forecast and an earlier issuance, the hourly, tabular, history and air-quality pages, the archive and a product as printed, an advisory updated and acknowledged, a watch and a notice, a Task-like policy, a phone), each step with the action, the expected and the observed result and the record read back through MCP, and links the dataset's real-data report. `node apps/rainshadow/tests/web.browser.cjs --runtime runtime --evidence apps/rainshadow/evidence/sequences` writes the screenshots and `sequences.json` again. [`evidence/layout/`](evidence/layout/README.md) measures the pages against NWS's live pages with the repository's `gui-layout-compare` skill, a pair or more per workflow on which the tool compares at least 8 of its 13 structures, and checks the phone layout; its README has the commands and versions, and `report/index.html` shows each pair side by side (open it from a checkout). The folder is review evidence only: the App never reads it.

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
| Web pages (W1–W4) | the declaration and text-only checks | `web.browser.cjs`: every section in a real browser on the default seed, the pages' values against the tools', writes checked through MCP, conflicts, refusals, a restricted policy |
| Evaluation dataset (2025–2026) | the dataset test: every seed valid at its clock and under the request cap, declared, every record labelled (a real or mixed one with its source page), at least 95 % of each family real or mixed, a current coverage report, earlier issuances, the archive, notices by ID with no IDs or ISO times in their words, the last three days of reports at every station | `dataset.integration.cjs`: every seed loaded with `env.load_seed` at its clock and read back through MCP (places, issuances and earlier ones, alert threads, acknowledgements, watches, notices by ID, 3 days of reports, monthly totals against the coverage report), a write and reset |

## Remaining work

- Independent reproduction and acceptance by a maintainer.
- Human review of the evaluation dataset's conversion of the real records (`evidence/data/real-data-report.html` lists the checks) and of the account's synthetic history.
- No agent trials are included; the first design review left that question to a maintainer.
- The web pages run on the public loopback Web Host. A production deployment (remote authentication, HTTPS) is a platform matter, and no user-simulator integration is claimed.
- Mail is the only connected App. Delivery uses the public Messaging router with a local Infra config; production Messaging credentials are a platform matter.
