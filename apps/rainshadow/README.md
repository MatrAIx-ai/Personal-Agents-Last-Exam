# Rainshadow

Rainshadow is a weather App for PALE. Its pages mirror one product, the National Weather Service's site (weather.gov with forecast.weather.gov): the front page with the nation's hazards on a map, the forecast offices, the point forecasts, the alerts and text products, radar, satellite and the other pages of the menu. Under them are the four workflows of the approved proposal, `proposals/environment/rainshadow.md` (PR #123): forecasts that always name their source and issue time, alerts that are message threads, and a personal layer of saved places, alert rules and weather watches. The records are real: archived NWS and AirNow forecasts, station reports, alerts, text products and maps of 52 forecast points under ten forecast offices, with one household's synthetic account over them. A small synthetic fixture (`fixtures/minimal.json`) remains for the App-only tests. There is no weather model and no live service.

Status: version 1.0.0, the first-version submission for PR #123, on public runtime 1.6.0. All four workflows of the approved plan, the five events, the optional Mail notices, the web pages and the tests are in place. The evidence report is `docs/validation/rainshadow-v1.0.0.md`; what remains is listed under "Remaining work".

## Scope

The plan approved on 22 November 2026 is an App of 21 operations over six places. Its scope boundary left out "maps, radar and any imagery", marine and aviation forecasts, geocoding, daylight times and a GUI, and its work breakdown said of the data that "nothing is crawled or copied". Later reviews asked for web pages, for one real product as their model, for real records, and, on 27 December 2026, for that product's site as a whole. The plan's four workflows are unchanged; what was added since, and where it is recorded:

| Added | What it is here |
| --- | --- |
| The site around the forecast | The front page with the national map of watches, warnings and advisories and its legend; weather.gov's menu with its drop-downs; a page for each forecast office with its text products; radar and satellite pictures; the surface analysis and the forecast of fronts, drawn from the Weather Prediction Center's coded charts; the graphical, aviation, marine, river, fire weather, severe weather, hurricane, rainfall, winter, drought, UV, tsunami, long-range, climate and space weather pages; buoy, balloon and precipitation reports; past weather; sunrise and sunset; and a page behind every other entry of weather.gov's menu: safety, information, education, news and about ("Web pages" below) |
| Six read operations | `offices.list`, `offices.get`, `products.list`, `products.get`, `hazards.get`, `pictures.list`; `places.search` also finds a place by ZIP code or town. 27 operations in all: 19 read, 8 write |
| Places and offices | 52 forecast points under ten forecast offices, five or six an office, in place of six under two |
| Real records | Collected from public archives of the National Weather Service, AirNow and the U.S. Drought Monitor. The plan's "nothing is crawled or copied" no longer holds: see "Data and seeds" and `contribution/dataset.json` |

**What the weather service's site has and this one has not** keeps its place on the page, with the reason in its row. Of the menu that is one entry, For NWS Employees, which opens only to the staff. On the pages it is what is published as maps alone, with no text product or value by place behind it (HeatRisk, the Winter Storm Severity Index, the day 3 to 14 hazards outlook, the wildland fire potential and the Hot-Dry-Windy Index), and stations abroad. Radar and satellite are one still picture of each at a clock, not loops; rivers are the offices' own summaries of their stages, not the gauges of the National Water Prediction Service; the videos and the sound of weather radio are described, not played. Forecast hours are those the offices publish in their Point Forecast Matrices, every three hours to the third day and every six after it; the weather service draws its hourly graph and its maps from its 2.5 km digital forecast grid, which was not collected: maps here print the forecast at the points, and no hour or place is filled in between.

**What the weather service's site has not** is the account's: several saved places under the holder's own names, an alert rule for each, watches of a time window, notices, and an air-quality index beside the forecast (weather.gov's Air Quality tab leads to another site). They are the approved workflows W1 and W4 and part of W2, so they stay, apart from the weather pages: in the green box (weather.gov's is "Customize Your Weather.gov", which remembers one place), in one box at the foot of a point forecast, and under My Rainshadow in the menu.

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
| Added: the weather service around the places (read-only) | `offices.list`, `offices.get`, `products.list`, `products.get`, `hazards.get`, `pictures.list` |

Nineteen tools read and eight write. Every write takes Core's `request_id` and `expected_version`. The target object is always the argument `id` (a place, an alert or a watch) and a time window is always `start` / `end`. `watches.create` takes the place as `id` and returns the new watch as `id`.

Five incoming events, applied by Infra with `env.apply_event`: `rainshadow.forecast.issued`, `rainshadow.observation.recorded`, `rainshadow.alert.issued`, `rainshadow.alert.updated`, `rainshadow.alert.cancelled`.

### Time

Time is the environment's. Rainshadow has no timers, no scheduler and no clock event. Infra moves `virtual_now` with an event or with Core's `env.advance_time`, which runs no App code.

- Every time-based state is stored as a due time and read against `ctx.virtual_now`: an alert's status from `onset` and `ends`, a notice's `held` or `released` from its `release_at`, a watch's `ended` from its window `end`. Nothing is rewritten when a due time passes.
- Writes use the same derivation. Once its window has ended, a watch cannot be edited or cancelled (`invalid_state`), no longer holds its place (`place_in_use`) and no longer counts towards the 20 open watches.
- An event is handled at its own `at`: a watch whose window has ended by then is not evaluated again, and a notice written then is held or released by the quiet hours at that time.
- The App never reads the wall clock.

### Rules worth knowing

- A forecast read returns the latest issuance of the chosen source for the place, and names it (`issuance.id`, `issued_at`, `is_latest`). The latest issuance is the stored one with the newest `issued_at`, whatever order they arrived in. Rows are returned as issued. `coverage.missing` lists requested hours or days the issuance does not contain. Nothing is interpolated and no other source is used as a fallback.
- A stored value keeps the unit its source published it in, named by its field. Results are converted to the account's units, and `units` names them. A watch threshold keeps the unit it was given and is compared on unrounded values.
- An alert affects a place when they share a zone; a storm-based warning, which names whole counties, only when its polygon holds the place. Its status is `upcoming`, `active`, `expired` or `cancelled`.
- `hazards.get` is the archived national map of the clock with the App's own forecast zones brought up to date from their alert threads: a cancelled alert leaves it and a new one enters it at once.
- A search answers with forecast points: by name, county or state, by ZIP code, or by a town, whose nearest point it names (`match`). A ZIP code or town more than 20 km from every point is not found.
- Sky cover is published as a class (few, scattered, broken, overcast); an hourly row gives the class and the range of per cent its source defines for it (`sky_cover_min`, `sky_cover_max`).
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

**The default seed** (`app.json`, `fixtures.seed`) is `datasets/full-window/seeds/2026-12.json`, loaded at `fixtures/clock.json`: Thursday 17 December 2026 at 20:00 in Denver, the evening the first records were collected. It is one of the 25 seeds of the evaluation dataset `datasets/full-window/` (one a month from January 2025, the last one synthetic, for a Task that runs past the collection): one household's account in Rainshadow over the real records of the National Weather Service and AirNow.

**The world of every seed**: 52 forecast points under ten forecast offices, under the names the offices' matrices print. At the seed's clock each point has its office's newest forecast, its station's reports and the alerts for its zones and county; each office its text products; the nation its map of watches, warnings and advisories, a radar mosaic and a satellite picture.

| Forecast office | Forecast points |
| --- | --- |
| San Francisco Bay Area, CA (MTR) | San Francisco Airport, **Oakland Airport**, Livermore Airport, Monterey Airport, San Jose Airport, Santa Rosa Airport |
| Denver/Boulder, CO (BOU) | **Granby**, Rocky Mountain Airport, **Copper Mountain, Red Cliff Pass**, Denver, Boulder, Fort Collins |
| Seattle/Tacoma, WA (SEW) | Seattle, Olympia, Bellingham, Everett, Port Angeles |
| Los Angeles, CA (LOX) | Downtown Los Angeles, Santa Barbara, Los Angeles Airport, Long Beach Airport, Lancaster Airport |
| Phoenix, AZ (PSR) | Phoenix, Yuma, Scottsdale, Casa Grande, Blythe |
| Fort Worth/Dallas, TX (FWD) | DFW Airport, Waco Airport, Dallas Love Field, Denton, Paris |
| Chicago, IL (LOT) | Chicago O'Hare International Airport, Greater Rockford Airport, Chicago Midway Airport, Waukegan, Joliet |
| New York, NY (OKX) | Central Park, LaGuardia Airport, JFK Airport, Newark, New Haven |
| Baltimore/Washington (LWX) | Reagan National Airport, Baltimore/Washington Airport, Washington Dulles Airport, Charlottesville Airport, Hagerstown Airport |
| Miami - South Florida (MFL) | Miami, Fort Lauderdale, West Palm Beach, Naples, Homestead General |

**The account's part of it.** Its saved places (in bold: "Mom's house", "Saturday hike", "Ski cabin road") are among six points for which the whole window is held, not only the clocks: Granby, Copper Mountain, Rocky Mountain Airport, and the Oakland, San Francisco and Livermore airports. For these, every watch, warning, advisory and statement of their zones and neighbours, a report a day and more around the account's watches, the forecasts the account read, GFS MOS guidance, and AirNow's air-quality forecasts for the Bay Area and, on three days, Granby.

- **Forecasts** are the offices' issuances (the Point Forecast Matrices with the Zone Forecast Product of the same cycle: the forecast hours in the product's own units, the periods under their published names and words). **Observations** are the stations' METAR reports. **Alerts** are a thread per VTEC event, each message the product as printed, with its zone line and event codes. **Text products** are as issued: the offices' forecast discussions, hazardous weather outlooks, aerodrome, marine, surf zone, fire weather, recreational and climate products and their river, buoy, storm, drought and balloon reports, and the national centers' outlooks, discussions, coded charts, marine forecasts, SIGMETs and tsunami messages; at least five kinds for every office in every seed, its zone forecasts counted. The class of **drought** at a point is the U.S. Drought Monitor's. They are read from the Iowa Environmental Mesonet's archive of NWS products and station reports, api.weather.gov and AirNow's public files by `dev/noaa.cjs` and `dev/national.cjs`; nothing is interpolated, converted or reworded.
- **Labels**: 1,490 issuances real, 187 mixed and 18 synthetic; 14,725 observations real and 6 synthetic; 665 alert threads mixed and 4 synthetic; 2,521 text products real and 351 mixed; 24 hazard maps and 48 pictures, all real. A mixed record names the fields that are not the source's own (an AirNow forecast's time of day; an alert's severity, urgency and certainty, which the text products do not carry; a fire weather or coastal waters forecast cut to the zones of the points here). Each record's label, source page and the page's SHA-256 are in `evidence/data/labels.json`, and [`evidence/data/real-data-report.html`](evidence/data/real-data-report.html) is the repository's real-data check of them.
- **The account** is synthetic: its saved places and alert rules, preferences, watches and acknowledgements, and the notices and activity rows the App writes from them, replayed through the App's own functions over the real records of each month.

What the account's history shows, for tasks that depend on knowing the person:

- Friday drives over Copper Mountain and Red Cliff Pass in winter, watched for gusts: at 45 mph in January 2025 and at 40 mph ever since.
- Saturday hikes at Granby from May to October, watched for a 40 % chance of rain or 20 % of thunder, usually from 10:00 to 13:00; a watch is moved when the plan moves.
- Her mother's walks near Oakland Airport in smoke season, watched for an air-quality index of 101 or an air-quality alert.
- The alert rule of the cabin road is paused each April and resumed each November; Granby is saved for the season and removed after it.
- The default weather source was GFS MOS guidance from mid-June to mid-August 2025, and the forecast office before and since.

`dev/dataset.cjs` builds the seeds by replaying that history and the real records in time order through the App's business functions and adds the wider world at each clock (`--check` rebuilds and compares); `dev/coverage.cjs` counts their dates and their real, mixed and synthetic records by family and month (`datasets/full-window/coverage.md`). The dataset's card, [`datasets/full-window/README.md`](datasets/full-window/README.md), gives the contents, how each seed's records were chosen, the counts beside the weather service's, the sources, conversion, loading and limits; `tests/dataset.integration.cjs` loads every seed at its clock through the public runtime and reads it back through MCP.

**The smoke fixture.** `fixtures/minimal.json` (clock `fixtures/minimal.clock.json`, 20 November 2026 at 20:00 in Denver) is a small synthetic world of invented places for the App-only tests, which build their variations from it in code; `dev/build-fixture.cjs` rebuilds it and `dev/check-fixture.cjs` checks it. It is not evaluation data.

A task supplies its own records in the same shape (`schemas/seed.schema.json`) through `env.load_seed`, with its own `virtual_now`. The seed is history: every record in it counts as already issued. A seed stores no time-based state: a notice carries `release_at`, a watch its window, and both are read against the clock. New watch and notice IDs are `w-NNNN` and `ntc-NNNN`: one more than the largest number in use, and never an ID that another record has.

`tools.json` and the App-owned schemas are generated from `dev/contracts.cjs` (`node dev/build.cjs`, `--check` for drift), and the pages' pictures are copied and cut from the collected files by `dev/pictures.cjs --raw DIR` (`--check` likewise). Nothing under `dev/` runs at run time.

## Web pages

The App owns its pages: the page `gui/www/index.html`, its stylesheet `gui/www/style.css`, its pictures under `gui/www/img/`, the outlines of its maps under `gui/www/map/`, the words and lists of the pages behind the menu under `gui/www/info/` and the controller `gui/src/app.js`, declared in `contribution/gui.json` through the `pale.web` extension (`page`, `controller`, `style`, `icon`, `root` and `spa`) and served by the public Web Host (`runtime/web/server.cjs`), which forwards only the Agent's permitted tools. Nothing on the page is stored outside the App; every value is read through those tools, and the browser clock is never used for a business decision.

**One product.** The pages follow weather.gov and forecast.weather.gov: a light banner 60 pixels high (Rainshadow's own emblem, name and blue curve; never NOAA's or the weather service's), weather.gov's menu in its order with its drop-downs, its type (Helvetica, or Arial), its page widths, the green box at the left of its own pages, its panels with a title bar and its footer: the address block, with the page's forecast office, and two columns of links. [`evidence/README.md`](evidence/README.md#product) puts each page beside the page it follows.

| Page | Address | What is on it |
| --- | --- | --- |
| Front page | `/` | The nation's watches, warnings and advisories in effect on a map in the weather service's colours, with its legend; a click on the map opens the county's forecast office, or its state's alerts where the office is not here. The place search, the headline of the Weather Prediction Center's short range discussion, the tabs, the green box, and the band to the safety pages |
| Place search | `/search?q=` | "City, St" or ZIP code. One clear answer opens its forecast at once and says which town or ZIP code it stands for; several, or none, are answered on a page of their own, as the forecast site answers them: a blue band, the search again, the places as links |
| Forecast office | `/mtr`, `/bou`, … | The office's name and sections; a headline graphic for each hazard in effect (the product's own What, Where, When and Impacts beside its zones); its map, 356 by 325 pixels, with the zones in hazard and its forecast points as links, the legend at its right (a click beside the names opens the nearest point, or the marine forecast on the water; the Bay Area's map has the frame, towns and buoys of the weather service's own); the text product selector, which lists the office's products as weather.gov's does (the time, the type, the name; the zone forecasts of its points among them); two rows of six small pictures (radar, satellite, conditions, high, low, chance of precipitation; discussion, outlook, aviation, marine, fire weather, climate, and in place of one the office does not write another that it does) |
| Point forecast | `/places/{id}` | The search and the local office beside the national headline; Hazardous Weather Conditions; the current conditions; nine periods as tiles under the Zone Forecast Product's names, each with the weather service's icon, its temperature and a caption of a few words, the first hazard as a tile before them and a band for each hazard over the periods it covers, in the colour of its level; the detailed forecast in the office's own words; the U.S. Geological Survey's topographic map of the point, on which a click opens the forecast point nearest to it; About this Forecast, with the source and the issuance (every earlier one can be opened, and is marked as earlier); Additional Resources: radar and satellite, the hourly graph in small, the office's graphical forecast |
| Hourly weather graph, tabular forecast | `/places/{id}/graph`, `/table` | The element boxes, the wind unit, the 48-hour period and Submit; Back and Forward two days inside the issuance. A panel for each group of elements, and for rain, thunder, snow, freezing rain and sleet whether or not any is forecast; or a column per forecast hour with sky cover in per cent |
| 3 day history, zone forecast, air quality | `/places/{id}/history`, `/text`, `/air` | Every report of the station in three days, in the weather service's 18 columns: the sky in words, its layers as reported, and humidity, wind chill and heat index worked out by its formulas; the office's words as plain text; the agency's air-quality forecast |
| Active alerts | `/alerts`, `?state=`, `?event=`, `?office=` | The alerts in effect across the nation by event, or those of a state, an event or an office with their zones; the eleven outlooks weather.gov lists on its own alerts page, each with its page here; then the product archive, every product in the data for the zones of the forecast points, newest first |
| A product | `/alerts/{id}`, `/products/{id}`, `/products` | An alert message as issued: title, office, time, zone line (UGC), event codes (VTEC), zones, headline, text, precautions, `$$`, newest message first, beside its zones on the office's map, with Acknowledge. A text product as issued, with its versions |
| Maps and conditions | `/radar`, `/satellite`, `/current`, `/air`, `/forecast/graphical` | The pictures of the clock, for the nation or an office's area; the latest reports; the offices' forecasts (temperatures, chance and amount of precipitation, weather) printed at their points, on the nation's map or an office's |
| Charts and other reports | `/current/surface`, `/forecast/chart`, `/current/upper-air`, `/current/precipitation`, `/current/marine` | The surface analysis and the forecast of fronts, drawn on the national map from the positions the Weather Prediction Center codes; a balloon sounding's levels, read from its coded report; rain and snow at the climate stations with the offices' lists of cooperative stations; the buoy reports. Each beside the product it is read from |
| Forecasts of the centers and offices | `/forecast/aviation`, `/marine`, `/rivers`, `/hurricanes`, `/severe`, `/fire`, `/rainfall`, `/winter`, `/uv`, `/drought`, `/tsunami`, `/long-range`, `/climate`, `/space`, `/sun` | Aerodrome forecasts with the airports' reports and the convective SIGMETs; coastal, surf, offshore and high seas forecasts; the flood products, river stages and hydrologic outlooks; the outlooks and discussions of the national centers, by day where there are several, with the hazards of the kind in effect; the UV index by city; the class of drought at every point on a map and in a table; sunrise and sunset worked out for any point and month |
| The rest of the menu | `/past`, `/safety`, `/information/…`, `/education/…`, `/news`, `/about/…`, `/offices`, `/find` | The climate reports; short safety advice with the hazards in effect; a page for each entry of weather.gov's Information, Education and About menus, in this site's own words (Wireless Emergency Alerts, weather radio with the county codes of the points, SKYWARN, StormReady, the daily briefing, the yearly statistics, the service change notices …); weather.gov's news up to the clock; the offices, the national centers, a glossary, help, a disclaimer, notes on quality and privacy, sources and credits; a search over all of it |
| My Rainshadow | `/places`, `/watches`, `/notices`, `/settings` | The account's saved places with their weather, watches and notices; each watch and notice on a page of its own; units, default sources, quiet hours and email copies |

Every page has its own address, so a reload, Back and Forward and an address opened directly return to the same page; a point's chosen source and issuance are part of its address. On a phone (up to 760 px wide) the menu folds under a button, the columns stand one under another and a point's days are a row of tiles that scrolls sideways. The pages name no record IDs; the App's refusals, written for agents, are shown in the words of the page. The Host runs one call after another, about a quarter of a second each on the default seed, so a page asks only for what it shows, and fills its slower parts after the rest.

**Pictures and maps.** The forecast and observation icons are the National Weather Service's own (photographs, public domain), copied byte for byte from api.weather.gov. The national map and the offices' maps are drawn by `dev/pictures.cjs` from public outlines: states and counties (U.S. Census Bureau), forecast, fire weather and marine zones (the weather service's, through the Iowa Environmental Mesonet), neighbouring countries (Natural Earth) and towns (GeoNames, CC BY 4.0). The points' maps are the U.S. Geological Survey's topographic tiles (public domain); the radar mosaics and satellite pictures are the Iowa Environmental Mesonet's composites of NEXRAD and GOES data. The emblem, the banner's curve and the favicon are Rainshadow's own. `dev/pictures.cjs --raw DIR` makes them all from the collection folder (`--check` compares), and [`gui/www/img/credits.json`](gui/www/img/credits.json) lists every file with its SHA-256, source, author, licence and changes ([`gui/README.md`](gui/README.md) says more). Pictures are loaded as images, where no script runs; the declaration's `svg: disabled` concerns record content, which stays text only. Which zones a hazard covers comes from the tools; the outlines only place them.

Every write carries the version the form was opened on, so a change made meanwhile shows as a conflict rather than being overwritten, and an unchanged resubmission reuses its `request_id`, so a retry after a lost response cannot repeat the effect. Edits send only the fields that changed, so a policy that allows one field (for example the alert rule) is respected. Controls for tools the policy does not offer are not shown; a refusal is shown as such. App text is rendered as text only. `gui/src/view.js` is the compatible reviewer renderer. `tests/web.browser.cjs` drives the pages in a real browser on the default seed (and on the December 2025 seed for an advisory in effect) and checks them against the same run through MCP: the national map's zones and legend, every entry of the menu, the search by ZIP code, an office's page and products, the periods, the detailed forecast, the tabular forecast, the 3 day history, the sunrise against the climate report of the day, a product word for word, every write, every address with a reload, Back and Forward, a Task-like policy, and that every picture, the stylesheet and the icon are served.

**Review evidence.** [`evidence/README.md`](evidence/README.md) names the product, pairs captures of its pages with the ordered browser sequences on the real records, each step with the action, the expected and the observed result and the record read back through MCP, and links the dataset's real-data report. `node apps/rainshadow/tests/web.browser.cjs --runtime runtime --evidence apps/rainshadow/evidence/sequences` writes the screenshots and `sequences.json` again. [`evidence/layout/`](evidence/layout/README.md) measures the pages against NWS's live pages with the repository's `gui-layout-compare` skill. The folder is review evidence only: the App never reads it.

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
| Added: offices, text products, national hazards, pictures, search by ZIP code | S01, S02, S03, S04, S07, S08 (the class of drought); the compact stored forms S05, S06 | `mcp.integration.cjs`: the six reads on the default seed and on a seed without offices; `dataset.integration.cjs`: every office, product and map of every seed |
| All: the platform clock | T16, T16b | `mcp.integration.cjs`: `env.advance_time` with no App event |
| All: Core contracts | T17 runs `mcp.integration.cjs` | replays, stale versions, authority, failure atomicity |
| All: seeds, reset, activity log | T18 | `mcp.integration.cjs`: task seed with `virtual_now`, reset to the loaded seed and time |
| Web pages (W1–W4 and the site) | the declaration, with every address the controller has, and the text-only checks | `web.browser.cjs`: every page of the menu, every office and every section in a real browser on the default seed, the pages' values against the tools', writes checked through MCP, conflicts, refusals, a restricted policy |
| Evaluation dataset (2025–2026) | the dataset test: every seed valid at its clock and under the request cap, declared, every record labelled (a real or mixed one with its source page), at least 95 % of each family real or mixed, a current coverage report, earlier issuances, the archive, notices by ID with no IDs or ISO times in their words, the last three days of reports at every station | `dataset.integration.cjs`: every seed loaded with `env.load_seed` at its clock and read back through MCP (offices with every point's newest report, places, issuances and earlier ones, text products word for word, the national hazards and pictures, alert threads, acknowledgements, watches, notices by ID, 3 days of reports, monthly totals against the coverage report), a write and reset |

## Remaining work

- Independent reproduction and acceptance by a maintainer.
- Human review of the evaluation dataset's conversion of the real records (`evidence/data/real-data-report.html` lists the checks) and of the account's synthetic history.
- No agent trials are included; the first design review left that question to a maintainer.
- The web pages run on the public loopback Web Host. A production deployment (remote authentication, HTTPS) is a platform matter, and no user-simulator integration is claimed.
- Mail is the only connected App. Delivery uses the public Messaging router with a local Infra config; production Messaging credentials are a platform matter.
