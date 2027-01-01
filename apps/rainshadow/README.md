# Rainshadow

Rainshadow is a weather App for PALE. Its pages mirror one product, the National Weather Service's site (weather.gov with forecast.weather.gov): the front page with the nation's hazards on a map, the forecast offices, the point forecasts with their hourly graph and table, the alerts and text products, radar, satellite, air quality and rivers, and the pages behind Safety, Information, Education and About with weather.gov's own text and pictures. Under them are the four workflows of the approved proposal, `proposals/environment/rainshadow.md` (PR #123): forecasts that always name their source and issue time, alerts that are message threads, and a personal layer of saved places, alert rules and weather watches, which has pages of its own under My Rainshadow and shows on no weather page. The records are real: archived forecasts of the weather service's offices, the hourly values of its digital forecast database, station reports, alerts, text products, river levels and maps, from January 2025 to December 2026, for 76 forecast points under fourteen forecast offices, the ten standard cities of PR #832 among them. Over them stand the accounts of eleven invented people. A small synthetic fixture (`fixtures/minimal.json`) remains for the App-only tests. There is no weather model and no live service.

Status: version 1.0.0, the first-version submission for PR #123, on public runtime 1.6.0. All four workflows of the approved plan, the five events, the optional Mail notices, the web pages and the tests are in place. The evidence report is `docs/validation/rainshadow-v1.0.0.md`; what remains is listed under "Remaining work".

## Scope

The plan approved on 22 November 2026 is an App of 21 operations over six places. Its scope boundary left out "maps, radar and any imagery", marine and aviation forecasts, geocoding, daylight times and a GUI, and its work breakdown said of the data that "nothing is crawled or copied". Later reviews asked for web pages, for one real product as their model and for real records; on 27 December 2026 for that product's site as a whole; and on 30 December 2026 for its pages with nothing of the account on them, for one product alone, without AirNow, for the records of ten cities, and for its Safety, Information, Education and About pages as they are. The plan's four workflows are unchanged; what was added or taken out since, and where it is recorded:

| Changed since the plan | What it is here |
| --- | --- |
| Added: the site around the forecast | The front page with the national map of watches, warnings and advisories and its legend; weather.gov's menu with its drop-downs; a page for each forecast office with its text products; radar and satellite pictures; the weather service's air quality guidance on maps; the graphical forecasts of the digital forecast database; river gauges with their levels and forecasts; the surface analysis and the forecast of fronts, drawn from the Weather Prediction Center's coded charts; the aviation, marine, fire weather, severe weather, hurricane, rainfall, winter, drought, UV, tsunami, long-range, climate and space weather pages; buoy, balloon and precipitation reports; the climate pages of the offices; the glossary; sunrise and sunset; and 1018 pages of weather.gov behind Safety, Information, Education and About, with its text and 2,384 of its pictures ("Web pages" below) |
| Added: eight read operations | `offices.list`, `offices.get`, `products.list`, `products.get`, `hazards.get`, `pictures.list`, `gauges.list`, `gauges.get`; `places.search` also finds a place by ZIP code or town, and lists every town of a name. 29 operations in all: 21 read, 8 write |
| Added: places and offices | 76 forecast points under fourteen forecast offices, five or six an office, in place of six under two: New York, Los Angeles, Chicago, Houston, Phoenix, Philadelphia, San Antonio, San Diego, Dallas and San Jose with their surroundings, and Denver, Seattle, Washington and Miami |
| Added: real records | Collected from public archives of the National Weather Service and NOAA and from the U.S. Drought Monitor. The plan's "nothing is crawled or copied" no longer holds: see "Data and seeds" and `contribution/dataset.json` |
| Added: accounts | Eleven in place of one, ten of them each in a city of their own, with their own saved places, watches and notices through 2025 and 2026 |
| Taken out: AirNow and the `aqi` condition | The plan's second source was an air-quality agency's index, with a watch condition on it. AirNow is another product and covered four of the places. The Air Quality page shows the weather service's own guidance, as weather.gov's tab does; a watch can still wait for an air-quality alert |

**What the weather service's site has and this one has not** keeps its place on the page: the entry can be opened, says that it is not available here, and gives the reason in its row. These are:

- in the menu, For NWS Employees, which opens only to the staff, and stations abroad;
- the loops of radar and satellite, of which there is one still picture at each clock, and the products of a single radar;
- the air quality maps by the hour, those before correction, those of smoke and dust, and Alaska and Hawaii;
- of the graphical forecasts the color maps of all elements but the highest and lowest temperature and the chance of precipitation (the other elements of the dataset stand as numbers at the 76 forecast points), and the regions outside the contiguous states;
- what is published as maps alone (HeatRisk, the Winter Storm Severity Index, the day 3 to 14 hazards outlooks, the wildland fire potential, the Hot-Dry-Windy Index), and the transport and 20 foot wind of the hourly pages;
- of the climate page everything that is not in the offices' reports of the current month (single years, records by day, seasons);
- in the 3 day history, at 32 of the 76 points of the default seed, the second and the third day before the clock (a seed is one message of 2 MiB: every point has its last day, the first point of every office, the busiest airports and as many others as fit have three); the page says where its reports begin;
- the stages at which the rivers flood: the river gauges are the 147 nearest the forecast points, with the levels they reported and their forecasts;
- on the pages carried from weather.gov its videos, its files to download, the pages of other sites, those about single persons and the pages an office writes for its own area.

The hourly graph and table have the hours that the digital forecast database publishes, every hour for the first 36 and every third to the third day, and after them the forecast office's own to the seventh day; where weather.gov fills the hours between, none is filled in here. [`evidence/README.md`](evidence/README.md) lists the differences page by page.

**What the weather service's site has not** is the account's: several saved places under the holder's own names, an alert rule for each, watches of a time window, notices, the acknowledgement of an alert, and the comparison of a forecast with earlier ones and with another source. They are the approved workflows W1, W3 and W4 and part of W2, so they stay, all under My Rainshadow, the last entry of the menu. The weather pages show none of it: the title of a point forecast is the point's name, About this Forecast has weather.gov's rows alone, and an alert's page has no button. (weather.gov's green box remembers one place; the box here can keep the place typed as a saved one.)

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
node apps/rainshadow/tests/dataset.integration.cjs --runtime runtime # the full-window evaluation dataset, 90 seeds loaded and read back through MCP (about ten minutes)
```

The scripts take `--report FILE` to write their check names and versions as JSON.

The web pages (see "Web pages" below), from the repository root:

```sh
node apps/rainshadow/examples/web.cjs --runtime runtime                 # the public Web Host on a fresh copy of the default seed; open the printed link
node apps/rainshadow/examples/web.cjs --runtime runtime --seed 2025-12  # another month of the nation at its clock (--seed minimal: the smoke fixture)
node apps/rainshadow/examples/web.cjs --runtime runtime --seed chicago-2026-04  # four months of a city, with an account of its own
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
| Added: the weather service around the places (read-only) | `offices.list`, `offices.get`, `products.list`, `products.get`, `hazards.get`, `gauges.list`, `gauges.get`, `pictures.list` |

Twenty-one tools read and eight write. Every write takes Core's `request_id` and `expected_version`. The target object is always the argument `id` (a place, an alert or a watch) and a time window is always `start` / `end`. `watches.create` takes the place as `id` and returns the new watch as `id`.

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
- A search answers with forecast points: by name, county or state, by ZIP code, or by a town, whose nearest point it names with the distance (`match`). The gazetteer has the ZIP codes and the towns of the United States, so a name that several towns share gives them all ("Springfield"), each with its state and the point that answers for it.
- The digital forecast database gives sky cover in per cent (`sky_cover`). The offices' matrices publish it as a class (few, scattered, broken, overcast); such a row gives the class and the range of per cent its source defines for it (`sky_cover_min`, `sky_cover_max`).
- A watch needs a saved place. It stores a forecast source, the account's default unless another is named (`preferences.default_source_id`). It is evaluated when it is created or changed, whenever an issuance of its source for its place arrives and becomes that source's latest, and whenever an alert message for its zones arrives. An issuance that arrives late, with an older issue time than one already stored, changes no evaluation: `evaluation.cause` names the arrival that produced the current result and `evaluation.issuance` the issuance it used.
- Hourly conditions look at the window hours that have not started; if none is left, the earlier hourly results stand until the window ends. The evaluation record names the issuance it used, the hours covered or missed, and what met each condition.
- Notices: one per alert message that matches a saved place's rule, and one when new information makes a watch `triggered` or takes it from `triggered` to `clear`. Other status changes (between `clear` and `no_data`, `triggered` to `no_data`) are recorded in the activity log without a notice. Changes made by the Agent write no notice.
- A notice written in quiet hours gets the end of that quiet period as its release time; any other notice is released as it is written. Notices for `extreme` alerts are not held; a cancellation is never treated as extreme.
- App errors: `not_found`, `already_saved`, `place_in_use`, `invalid_window`, `invalid_timezone`, `stale_message`, `already_acknowledged`, `invalid_state`, `limit_exceeded`. The App also answers `invalid_arguments` for what the input schema cannot express: an empty `patch`, a blank label, a unit that does not fit its variable, a cursor that is not a `next_cursor`. Events that would leave records inconsistent are rejected with `invalid_event`.

### Records for evaluators

- `data.activity`: one row for every committed Agent write, every applied event and every effect of an event (a notice written, a watch status changed), with sequence, virtual time, actor (`agent` or `event`), action, object ID and the `request_id` or `event_id` behind it.
- A replay (the same `request_id` or `event_id` again) returns the stored receipt marked `duplicate` and writes nothing: no activity row and no audit row. Count it as a retry of the original.
- A rejected call writes no activity row; Core appends one denial audit row for each attempt.
- Time-driven changes (a notice released, a watch ended, an alert becoming active or expired) run no App code and write no row. Read them from the stored due times and the clock; Core's audit has one row for each `env.advance_time` with the clock before and after.

## Data and seeds

**The default seed** (`app.json`, `fixtures.seed`) is `datasets/full-window/seeds/2026-12.json`, loaded at `fixtures/clock.json`: Thursday 17 December 2026 at 20:00 in Denver, the evening the first records were collected. It is one of the 90 seeds of the evaluation dataset `datasets/full-window/`, each just under the 2 MiB that one `env.load_seed` request may have:

- **25 of the nation**, one a month from January 2025 and two in December 2026, the last at 30 December, all of one account (Maya, in Denver, with places in Colorado and the Bay Area);
- **65 of the ten standard cities** of PR #832, six or seven a city, which split the two years of that city and of an account of its own among them, four months or fewer each.

`datasets/full-window/clocks.json` names each seed's clock and account.

**The world of a seed of the nation**: 76 forecast points under fourteen forecast offices, under the names the offices' matrices print. At the seed's clock each point has its office's newest forecast, the digital forecast database's hours, its station's reports and the alerts for its zones and county; each office its text products, its radar mosaic and the river gauges near its points; the nation its map of watches, warnings and advisories, with the text of an alert in effect for every kind on it, a radar mosaic, a satellite picture and the air quality guidance of three days. A city's seed has its forecast office with the five or six points, the same records at its clock, and at the city's own point (in bold) the forecast of every day and a station report of every hour through its months.

| Forecast office | Forecast points |
| --- | --- |
| San Francisco Bay Area, CA (MTR) | San Francisco Airport, Oakland Airport, Livermore Airport, Monterey Airport, **San Jose Airport**, Santa Rosa Airport |
| Denver/Boulder, CO (BOU) | Granby, Rocky Mountain Airport, Copper Mountain (Red Cliff Pass), Denver, Boulder, Fort Collins |
| Seattle/Tacoma, WA (SEW) | Seattle, Olympia, Bellingham, Everett, Port Angeles |
| Los Angeles, CA (LOX) | **Downtown Los Angeles**, Santa Barbara, Los Angeles Airport, Long Beach Airport, Lancaster Airport |
| Phoenix, AZ (PSR) | **Phoenix**, Yuma, Scottsdale, Casa Grande, Blythe |
| Fort Worth/Dallas, TX (FWD) | DFW Airport, Waco Airport, **Dallas Love Field**, Denton, Paris |
| Chicago, IL (LOT) | **Chicago O'Hare International Airport**, Greater Rockford Airport, Chicago Midway Airport, Waukegan, Joliet |
| New York, NY (OKX) | **Central Park**, LaGuardia Airport, JFK Airport, Newark, New Haven |
| Baltimore/Washington (LWX) | Reagan National Airport, Baltimore/Washington Airport, Washington Dulles Airport, Charlottesville Airport, Hagerstown Airport |
| Miami - South Florida (MFL) | Miami, Fort Lauderdale, West Palm Beach, Naples, Homestead General |
| Houston/Galveston, TX (HGX) | **Bush Intercontinental Airport**, Houston Hobby Airport, Sugar Land, Conroe, Galveston, College Station |
| Philadelphia/Mt Holly (PHI) | **Philadelphia**, Wilmington, Trenton, Allentown, Reading, Atlantic City |
| Austin/San Antonio, TX (EWX) | **San Antonio Intl**, Stinson Field, New Braunfels Airport, San Marcos Airport, Austin Bergstrom, Kerrville Airport |
| San Diego, CA (SGX) | **San Diego Lindbergh Field**, Montgomery Field, Miramar, Oceanside, Ramona, Palm Springs |

The search finds every town and ZIP code of the United States by its nearest point. Around each of the ten cities between 104 and 961 of them lie within 25 miles of a forecast point; `evidence/data/places.md` counts them city by city, each typed into the search and its forecast opened.

**What was collected and what is carried.** Real records stand on every one of the 730 days from 1 January 2025 to 31 December 2026 (UTC). A seed holds a part of what was collected; [`datasets/full-window/coverage.md`](datasets/full-window/coverage.md) gives both counts by city, source and month. In all:

| Kind of record | Collected | Carried | Dates carried |
| --- | ---: | ---: | ---: |
| Forecasts of the offices for their points | 40,582 | 9,646 | 729 |
| Digital forecasts at a point (three days, eleven elements) | 1,900 | 1,900 | 25 |
| Station reports | 1,329,559 | 264,083 | 729 |
| Watches, warnings and advisories, by event | 4,690 | 2,199 | 603 |
| Their messages | 23,495 | 10,102 | 687 |
| Other text products | 5,225 | 3,711 | 106 |
| River gauges, the levels at a clock | 3,778 | 2,844 | 42 |
| National hazard maps; radar and satellite pictures; maps of the forecast and of air quality | 1,425 | 1,425 | 50 |

- **Forecasts** are the offices' issuances (the Point Forecast Matrices with the Zone Forecast Product of the same cycle: the forecast hours in the product's own units, the periods under their published names and words), GFS MOS guidance, and the National Digital Forecast Database at the forecast points: temperature, apparent temperature, dewpoint, humidity, wind, gust, sky cover, chance and amount of precipitation, weather and snow from its 2.5 km grid (`noaa-ndfd-pds`), every hour for the first 36 and every third to the third day. `evidence/data/grid-check.md` compares those values with weather.gov's own table. **Observations** are the stations' METAR reports, kept as printed, a line a report. **Alerts** are a thread per VTEC event, each message the product as printed, with its zone line and event codes. **Text products** are as issued: the offices' forecast discussions, hazardous weather outlooks, aerodrome, marine, surf zone, fire weather, recreational and climate products and their river, buoy, storm, drought and balloon reports, the national centers' outlooks, discussions, coded charts, marine forecasts, SIGMETs and tsunami messages, and the alert products of offices elsewhere, at least one for each kind of alert on the national map; at least five kinds for every office in every seed of the nation, its zone forecasts counted. **River gauges** have the levels of the hours before the clock and the newest forecast of the river forecast centers. The class of **drought** at a point is the U.S. Drought Monitor's. They are read from the Iowa Environmental Mesonet's archive of the weather service's products, station reports and gauges, from NOAA's forecast archives on Amazon S3 and from api.weather.gov by `dev/noaa.cjs`, `dev/ndfd.cjs`, `dev/national.cjs` and `dev/cities.cjs`; nothing is interpolated or reworded, and a value is converted only where the grid holds metric units, as weather.gov converts it.
- **Labels**: every forecast, station report, hazard map, river gauge and picture is real; of the text products 3,736 are real and 491 mixed; the 2,528 alert threads are mixed. No record of the weather is synthetic, and none is moved in time. A mixed record names the fields that are not the source's own (an alert's severity, urgency and certainty, which the text products do not carry; a long marine, fire weather or alert product kept in part, which says so). Each record's label, source page and the page's SHA-256 are in `evidence/data/labels.json`, and [`evidence/data/real-data-report.html`](evidence/data/real-data-report.html) is the repository's real-data check of them.
- **The accounts** are synthetic: eleven invented people with their saved places and alert rules, preferences, watches and acknowledgements, and the notices and activity rows the App writes from them, replayed through the App's own functions over the real records of each month (`dev/accounts.cjs`, `dev/history.cjs`). Between them they made 538 watches and got 8,783 notices from January 2025 to December 2026.

| Account | City | Saved places | What they watch the weather for |
| --- | --- | --- | --- |
| Maya Chen | Denver, with her mother in the Bay Area | Mom's house (Oakland Airport), Saturday hike (Granby), Ski cabin road (Copper Mountain) | drives over the pass, hikes, her mother's walks |
| Nadia Rahman | New York | Home, JFK pickups, Mom and Dad, Randall's Island games | long runs, soccer games, airport pickups, drives to New Haven |
| Marcus Delgado | Los Angeles | Downtown sets, Desert shoots, Ines in Long Beach, Santa Barbara rental | film shoots, beach days |
| Owen Kowalski | Chicago | O'Hare, Home, Mom's place, The boat | cycling to work, flights, sailing at Waukegan |
| Thuy Pham | Houston | The shop, Galveston jobs, Linh at school | roofing jobs, drives to College Station |
| Elena Vargas | Phoenix | Yard and crews, Golf course contract, Nursery, Abuelos | crews in the heat, dust and wind |
| Jerome Whitfield | Philadelphia | Home field, Andre's house, Away games, Shore house | baseball games, weekends at the shore |
| Carla Treviño | San Antonio | Office and courtyard, Austin flights, River venue, San Marcos hall | weddings outdoors, floods at the river |
| Ben Nakamura | San Diego | Harbor slip, Oceanside surf, The horses, Palm Springs condo | sailing, surf, rides at Ramona |
| Latoya Simmons | Dallas | Bus depot, North routes, Dad in Waco, DFW pickups | school bus routes, storms and ice on the road |
| Arjun Mehta | San Jose | Home, Dive trips, The cabin, Ballpark nights | hikes, diving at Monterey, weekends at the cabin |

What the first account's history shows, for tasks that depend on knowing the person (the others' plans are written out in `dev/accounts.cjs`):

- Friday drives over Copper Mountain and Red Cliff Pass in winter, watched for gusts: at 45 mph in January 2025 and at 40 mph ever since.
- Saturday hikes at Granby from May to October, watched for a 40 % chance of rain or 20 % of thunder, usually from 10:00 to 13:00; a watch is moved when the plan moves.
- Her mother's walks near Oakland Airport in smoke season, watched for heat and for an air-quality alert.
- The alert rule of the cabin road is paused each April and resumed each November; Granby is saved for the season and removed after it.
- The default weather source was GFS MOS guidance from mid-June to mid-August 2025, and the forecast office before and since.

`dev/dataset.cjs` builds the seeds by replaying those histories and the real records in time order through the App's business functions and adds the wider world at each clock (`--check` rebuilds and compares); `dev/coverage.cjs` counts what was collected and what is carried, by kind, city, office and month (`datasets/full-window/coverage.md`), and `dev/places-check.cjs` the places the search finds around each city. The dataset's card, [`datasets/full-window/README.md`](datasets/full-window/README.md), gives the contents, how each seed's records were chosen, the sources, conversion, loading and limits; `tests/dataset.integration.cjs` loads every seed at its clock through the public runtime and reads it back through MCP.

**The smoke fixture.** `fixtures/minimal.json` (clock `fixtures/minimal.clock.json`, 20 November 2026 at 20:00 in Denver) is a small synthetic world of invented places for the App-only tests, which build their variations from it in code; `dev/build-fixture.cjs` rebuilds it and `dev/check-fixture.cjs` checks it. It is not evaluation data.

A task supplies its own records in the same shape (`schemas/seed.schema.json`) through `env.load_seed`, with its own `virtual_now`. The seed is history: every record in it counts as already issued. A seed stores no time-based state: a notice carries `release_at`, a watch its window, and both are read against the clock. New watch and notice IDs are `w-NNNN` and `ntc-NNNN`: one more than the largest number in use, and never an ID that another record has.

`tools.json` and the App-owned schemas are generated from `dev/contracts.cjs` (`node dev/build.cjs`, `--check` for drift), and the pages' pictures are copied and cut from the collected files by `dev/pictures.cjs --raw DIR` (`--check` likewise). Nothing under `dev/` runs at run time.

## Web pages

The App owns its pages: the page `gui/www/index.html`, its stylesheet `gui/www/style.css`, its pictures under `gui/www/img/`, the outlines of its maps under `gui/www/map/`, the pages carried from weather.gov under `gui/www/site/`, weather.gov's glossary, the help of its viewers and the words of the few pages written for this site under `gui/www/info/`, and the controller `gui/src/app.js` with the parts of it that a page loads when it is opened under `gui/www/js/`, declared in `contribution/gui.json` through the `pale.web` extension (`page`, `controller`, `style`, `icon`, `root` and `spa`) and served by the public Web Host (`runtime/web/server.cjs`), which forwards only the Agent's permitted tools. Nothing on the page is stored outside the App; every value is read through those tools, and the browser clock is never used for a business decision.

**One product.** The pages follow weather.gov and forecast.weather.gov: a light banner 60 pixels high (Rainshadow's own emblem, name and blue curve; never NOAA's or the weather service's), weather.gov's menu in its order with its drop-downs and its addresses, its type (Helvetica, or Arial), its page widths, the green box at the left of its own pages, its panels with a title bar and its footer: the address block, with the page's forecast office, and two columns of links. The account has the last entry of the menu, My Rainshadow, and nothing of it stands on a weather page. [`evidence/README.md`](evidence/README.md#product) puts each page beside the page it follows, and lists what is left different.

| Page | Address | What is on it |
| --- | --- | --- |
| Front page | `/` | The nation's watches, warnings and advisories in effect on a map in the weather service's colours, with its legend; a click on the map opens the county's forecast office, or its state's alerts where the office is not here. The place search, the headline of the Weather Prediction Center's short range discussion, the tabs, the green box (it opens the forecast of a place typed, and with Remember Me keeps it under My Rainshadow), and the band to the safety pages |
| Place search | `/search?q=` | "City, St" or ZIP code. One clear answer near a forecast point opens its forecast at once and says which town or ZIP code it stands for; several (Springfield), one far away, or none are answered on a page of their own, as the forecast site answers them: a blue band, the search again, the places as links |
| Forecast office | `/mtr`, `/bou`, … | The office's name and sections; a headline graphic for each hazard in effect (the product's own What, Where, When and Impacts beside its zones); its map, 356 by 325 pixels, with the zones in hazard and its forecast points as links, the legend at its right (a click beside the names opens the nearest point, or the marine forecast on the water; the Bay Area's map has the frame, towns and buoys of the weather service's own); the text product selector, which lists the office's products as weather.gov's does (the time, the type, the name; the zone forecasts of its points among them); the small pictures that the office has at the foot of its page on weather.gov, twelve as a rule (its radars, the satellite, the weather map, the graphical forecasts, its climate, fire weather), each opening its page here or saying under its name why there is none; and its seven drop-downs, entry by entry as on weather.gov |
| Point forecast | `/places/{id}` | The search and the local office beside the national headline; Hazardous Weather Conditions; the current conditions; nine periods as tiles under the Zone Forecast Product's names, each with the weather service's icon, its temperature and a caption of a few words, the first hazard as a tile before them and a band for each hazard over the periods it covers, in the colour of its level; the detailed forecast in the office's own words; Additional Forecasts and Information, with weather.gov's links; the U.S. Geological Survey's topographic or satellite map of the point, on which a click opens the forecast point nearest to it; About this Forecast: the point, the last update, the time it is valid for, the discussion; Additional Resources: radar and satellite, the hourly graph in small, two maps of the digital forecast database. `?unit=1` shows it in metric units, as weather.gov's own link does |
| Hazards at a point | `/places/{id}/hazards` | The products in effect there, counted and printed one after the other |
| Hourly weather graph, tabular forecast | `/places/{id}/graph`, `/table` | The element boxes, the wind unit, the 48-hour period and Submit; Back and Forward two days. The digital forecast database's hours, and after its third day the forecast office's to the seventh: a panel for each group of elements, and for rain, thunder, snow, freezing rain and sleet whether or not any is forecast; or a column per forecast hour |
| 3 day history, zone forecast | `/places/{id}/history`, `/text` | weather.gov's time series viewer: a chart of three days with its settings, every report of the station in a table with the viewer's colors, the clouds by layer as reported, files to download (CSV, a spreadsheet, a picture), its own words under About This Page; the office's words as plain text |
| Active alerts | `/alerts`, `?state=`, `?event=`, `?office=` | weather.gov's list of outlooks, each with its page here; the alerts in effect across the nation by event, each with its text: the alerts of the zones here, and for every other kind the product of an office that has it in effect; or those of a state, an event or an office with their zones; then the product archive, every alert in the data for the zones of the forecast points, newest first |
| A product | `/alerts/{id}`, `/products/{id}`, `/products`, `/wrh/TextProduct` | An alert message as issued: title, office, time, zone line (UGC), event codes (VTEC), zones, headline, text, precautions, `$$`, newest message first, beside its zones on the office's map. A text product as issued in the layout of weather.gov's product pages: its versions, formatted or text only, the changes since the version before highlighted, the words of the glossary marked with their meaning; and the same in the viewer of the Western Region |
| Radar, satellite, conditions | `/radar`, `?view=enhanced`, `/satellite`, `/current` | radar.weather.gov's standard page with its regions and settings, and its enhanced one: the mosaic of the clock on a map to move and enlarge, with its views, its search, its base maps and overlays and the 156 radar stations of the network; the satellite picture; the latest reports |
| Air quality | `/air` | airquality.weather.gov's viewer: ozone and fine particles for each of three days in its colors with the values printed on the map, its menus of elements and domains, legend and layers, the guidance at any place as a table, a file of the values by state |
| Graphical forecasts | `/forecast/graphical` | digital.weather.gov's viewer: its nine regions and 66 elements; for the contiguous states the maps of the highest and lowest temperature and of the chance of precipitation, period by period to the seventh day, with the values of the grid; the other elements of the dataset at the 76 forecast points; the hazards; options, units, Point Information and an address to keep |
| Charts and other reports | `/current/surface`, `/forecast/chart`, `/current/upper-air`, `/current/precipitation`, `/current/marine` | The surface analysis and the forecast of fronts, drawn on the national map from the positions the Weather Prediction Center codes; a balloon sounding's levels, read from its coded report; rain and snow at the climate stations with the offices' lists of cooperative stations; the buoy reports. Each beside the product it is read from |
| Rivers | `/forecast/rivers`, `/gauges/{lid}` | The river gauges near the forecast points on the nation's map or an office's and in a table; a gauge's levels reported and forecast, drawn and in rows; the flood products in effect, the offices' river stages and hydrologic outlooks |
| Forecasts of the centers and offices | `/forecast/aviation`, `/marine`, `/hurricanes`, `/severe`, `/fire`, `/rainfall`, `/winter`, `/uv`, `/drought`, `/tsunami`, `/long-range`, `/climate`, `/space`, `/sun` | Aerodrome forecasts with the airports' reports and the convective SIGMETs; coastal, surf, offshore and high seas forecasts, and that of a zone; the outlooks and discussions of the national centers, by day where there are several, with the hazards of the kind in effect; the UV index by city; the class of drought at every point on a map and in a table; sunrise and sunset worked out for any point and month |
| Past weather | `/past`, `/wrh/climate`, `/wrh/LocalWeather` | weather.gov's page of past weather; the climate page of an office with its six tabs, NOWData and its charts read from the office's monthly and daily climate reports; the newest reports around a zone |
| The rest of the menu | `/news`, `/briefing`, `/notification`, `/forecastmaps`, `/offices`, `/find`, `/about/glossary`, `/about/…` | weather.gov's news and service change notices up to the clock; the daily briefing and the national forecast maps, their pictures drawn from the records; the offices; a search over all of it; weather.gov's glossary; help, a disclaimer, notes on quality and privacy, and this site's own about page with its sources and credits |
| Pages carried from weather.gov | `/safety`, `/informationcenter`, `/education`, `/about` and the 1014 pages behind them, at weather.gov's own addresses | Their text, their layout and their pictures as weather.gov had them on 30 December 2026: every hazard's safety page with its photographs and links, Weather-Ready Nation, SKYWARN, StormReady, weather radio, the statistics, the organization, careers, contacts … A video, a file to download or a page of another site keeps its place and opens a page that says it is not here, and gives its address |
| My Rainshadow | `/places`, `/my/{id}`, `/my/alerts`, `/watches`, `/notices`, `/settings` | The account's saved places with their weather, watches and notices; a saved place's own page with its rule, its alerts, its watches and the forecasts held for it, by source and issuance, each earlier one from its own first day; the alerts of the places, where they are acknowledged; each watch and notice on a page of its own; units, default source, quiet hours and email copies |

Every page has its own address, so a reload, Back and Forward and an address opened directly return to the same page. On a phone (up to 760 px wide) the menu folds under a button, the columns stand one under another and a point's days are a row of tiles that scrolls sideways. The pages name no record IDs; the App's refusals, written for agents, are shown in the words of the page. The Host runs one call after another, about a quarter of a second each on a full seed, so a page asks only for what it shows, and fills its slower parts after the rest.

**Pictures and maps.** The forecast and observation icons are the National Weather Service's own (photographs, public domain), copied byte for byte from api.weather.gov. The national map and the offices' maps are drawn by `dev/pictures.cjs` from public outlines: states and counties (U.S. Census Bureau), forecast, fire weather and marine zones (the weather service's, through the Iowa Environmental Mesonet), neighbouring countries (Natural Earth) and towns (GeoNames, CC BY 4.0). The points' maps are the U.S. Geological Survey's topographic tiles and satellite pictures (public domain); the radar mosaics and satellite pictures are the Iowa Environmental Mesonet's composites of NEXRAD and GOES data; the air quality maps are drawn from the grids of the weather service's guidance (`noaa-nws-naqfc-pds`) in the colours of its own page, and the maps of the graphical forecasts from those of the National Digital Forecast Database (`noaa-ndfd-pds`) in the colours of digital.weather.gov. The pages carried from weather.gov are made by `dev/site.cjs --raw DIR`: each is a tree of elements, words and looks that the controller draws through the DOM, with its pictures cut to the size they are shown at; the pages of a section stand in one file, and their pictures in a ZIP archive that any unzip opens (`gui/www/img/site/`), because one file for each of them would be thousands; left out are NOAA's and the weather service's emblems, portraits of persons, pictures marked as somebody else's, and scripts (`gui/www/site/credits.json` names every picture with its address, author and changes; each page gives its own address and date at its foot). `dev/viewers.cjs` makes the glossary and the help of the viewers, `dev/offices.cjs` the menus of the offices, in the same way. The emblem, the banner's curve and the favicon are Rainshadow's own. `dev/pictures.cjs --raw DIR` makes them all from the collection folder (`--check` compares), and [`gui/www/img/credits.json`](gui/www/img/credits.json) lists every file with its SHA-256, source, author, licence and changes ([`gui/README.md`](gui/README.md) says more). Pictures are loaded as images, where no script runs; the declaration's `svg: disabled` concerns record content, which stays text only. Which zones a hazard covers comes from the tools; the outlines only place them.

Every write carries the version the form was opened on, so a change made meanwhile shows as a conflict rather than being overwritten, and an unchanged resubmission reuses its `request_id`, so a retry after a lost response cannot repeat the effect. Edits send only the fields that changed, so a policy that allows one field (for example the alert rule) is respected. Controls for tools the policy does not offer are not shown; a refusal is shown as such. App text is rendered as text only. `gui/src/view.js` is the compatible reviewer renderer. `tests/web.browser.cjs` drives the pages in a real browser on the default seed (on the December 2025 seed for an advisory in effect, and on a seed of New York for another account) and checks them against the same run through MCP: the national map's zones and legend, a text for every kind of alert on it, every entry of the menu, the search by ZIP code and by a name that many towns share, an office's page and products, the periods, the detailed forecast, the hourly graph and table, the 3 day history and its files, the radar, air quality and forecast maps with their options and their values at a point, a product's changes and glossary, the climate page, the river gauges, the sunrise against the climate report of the day, a product word for word, every write, every address with a reload, Back and Forward, a Task-like policy, that no weather page shows anything of the account, and that every picture, the stylesheet and the icon are served.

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
| Added: offices, text products, national hazards, river gauges, pictures, search by ZIP code and town | S01, S02, S03, S04, S07, S08 (the class of drought); the compact stored forms S05, S06 | `mcp.integration.cjs`: the eight reads on the default seed and on a seed without offices; `dataset.integration.cjs`: every office, product, gauge and map of every seed |
| All: the platform clock | T16, T16b | `mcp.integration.cjs`: `env.advance_time` with no App event |
| All: Core contracts | T17 runs `mcp.integration.cjs` | replays, stale versions, authority, failure atomicity |
| All: seeds, reset, activity log | T18 | `mcp.integration.cjs`: task seed with `virtual_now`, reset to the loaded seed and time |
| Web pages (W1–W4 and the site) | the declaration, with every address the controller has; every page carried from weather.gov, with its pictures and where each of its links leads; the text-only checks | `web.browser.cjs`: every page of the menu, every office and every section in a real browser on the default seed, the pages' values against the tools', writes checked through MCP, conflicts, refusals, a restricted policy |
| Evaluation dataset (2025–2026) | the dataset test: every seed valid at its clock and under the request cap, declared, every record labelled with its source page, no synthetic record of the weather, a current coverage report, a full history at a point of each of the ten cities, fifty places or more that the search finds in each, earlier issuances, the archive, notices by ID with no IDs or ISO times in their words | `dataset.integration.cjs`: every seed loaded with `env.load_seed` at its clock and read back through MCP (offices with every point's newest report, places, issuances and earlier ones, the digital forecast, text products word for word, the national hazards with a text for every kind, pictures, gauges, alert threads, acknowledgements, watches, notices by ID, 3 days of reports, monthly totals against the coverage report), a write and reset |

## Remaining work

- Independent reproduction and acceptance by a maintainer.
- Human review of the evaluation dataset's conversion of the real records (`evidence/data/real-data-report.html` lists the checks) and of the account's synthetic history.
- No agent trials are included; the first design review left that question to a maintainer.
- The web pages run on the public loopback Web Host. A production deployment (remote authentication, HTTPS) is a platform matter, and no user-simulator integration is claimed.
- Mail is the only connected App. Delivery uses the public Messaging router with a local Infra config; production Messaging credentials are a platform matter.
