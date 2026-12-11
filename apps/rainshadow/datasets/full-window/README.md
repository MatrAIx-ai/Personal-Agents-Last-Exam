# Rainshadow full-window evaluation dataset

One account's use of Rainshadow (Maya Chen, account `rainshadow-maya`) from **1 January 2025 to 31 December 2026**, for the Environment's delivered evaluation data. The places are invented, but each stands for a real forecast point, weather station, set of forecast zones and air-quality reporting area, and **until 10 December 2026 the forecasts, observations, air-quality forecasts and alerts are those real places' National Weather Service and AirNow records**. The account itself (saved places, preferences, watches, acknowledgements) and everything after 10 December 2026 are synthetic. It is separate from `fixtures/minimal.json`, which stays the synthetic smoke-test fixture (its clock is 20 November 2026).

| File | What it is |
| --- | --- |
| `seed.json` | The App seed, as Infra passes it to `env.load_seed` (compact JSON, 1,933,423 bytes). |
| `clock.json` | The dataset clock, `2026-12-31T20:00:00-07:00` (Denver): pass it as `virtual_now` with the seed. |
| `dataset.json` | Provenance in the `pale.dataset.v1` contract: two collected sources (NWS records from the Iowa Environmental Mesonet's archive, AirNow forecasts) and one synthetic source, with the collection date, the conversion, the anonymisation, the selection and the resulting counts. |
| `sources/provenance.json` | The source of every forecast issuance, observation and alert in the seed: real (the products, report or file it was converted from, with links), mixed or synthetic; the place-to-source mapping, the real names replaced and the fictional names used, and the scripted records left out because no source had them. |
| `sources/noaa-records.json.gz` | The converted real records `dev/dataset.cjs` builds from (1.4 MB of JSON), written by `dev/noaa.cjs` from the raw file. |
| `coverage.json`, `coverage.md` | Date coverage by record family and month, the real, mixed and synthetic share of each family by month, the forecast and announced times kept apart, and states at the clock. |

## Loading it

Infra loads it like any Task history: `env.load_seed` with `data` = `seed.json`, `virtual_now` = the clock above, and the account's binding (`fixtures/binding.json`, account `rainshadow-maya`).

- `node tests/dataset.integration.cjs --runtime DIR` does this on the public runtime and reads the data back through the Agent's MCP tools (every place's issuances month by month, a past real air-quality forecast by its ID, every alert thread, the watches, notices and saved places, the newest observation), then makes one write and resets. The whole request is 1,933,637 bytes, inside Core's 2 MiB limit for one MCP message.
- `node examples/web.cjs --runtime DIR --dataset full-window` opens the web pages on it, at the dataset clock.

## The real places behind the invented ones

| Place | Forecast point (Point Forecast Matrices) | Forecast zone (Zone Forecast Product) | Station (ASOS, GFS MOS) | AirNow reporting area |
| --- | --- | --- | --- | --- |
| Wren Lake | Granby (NWS Denver/Boulder) | COZ032 | KGNB | Rocky Mountain National Park |
| Quillmere | Rocky Mountain Metropolitan Airport | COZ039 | KBJC | Denver-Boulder |
| Cinderhorn Pass | Copper Mountain | COZ034 | KCCU | Denver-Boulder |
| Port Brindle | San Francisco Airport (NWS San Francisco Bay Area) | CAZ509 | KSFO | San Francisco |
| Marrowby | Oakland Airport | CAZ508 | KOAK | Oakland |
| Tamsin Heights | Livermore Airport | CAZ510 | KLVK | Livermore |

The eight fictional zones stand for COZ032, COZ039, COZ033, COZ034, CAZ509, CAZ508, CAZ510 and CAZ515.

## What is in it

The fixture's scripted history (`dev/history.cjs` and the three detailed days of `dev/build-fixture.cjs`), continued to the end of 2026, with the steady records a weather app keeps in between (the Regional Air Board's outlooks for Marrowby every Monday and Tamsin Heights every other Thursday, and the forecast office's Quillmere issuance every other Monday), replayed in time order through the App's own handlers. Until 10 December 2026, 17:00 in Denver (`2026-12-11T00:00Z`, the day the records were collected), each record the timeline schedules is the real one for its place and time:

- **Forecast office issuances** (`src-pfo`, 111 real): the hours and numbers of the NWS Point Forecast Matrices for the place's point (3-hourly columns interpolated to hours; °F, mph and inches converted), the newest issued at or before the issuance's time, and the day and night words of the Zone Forecast Product for its zone, which are the weather service's own, in its units. An hour's chance of precipitation is its column's chance category, and the 12-hour amount is shared over the hours that name a precipitation type. Issuances from November 2026 also carry the dew point, humidity, sky cover and wind direction; older ones keep the core hourly fields, so that the seed fits in one MCP message.
- **Skyline Weather issuances** (`src-skyline`, 26 mixed): GFS MOS guidance for the station, the newest run by then, with words for its days written from its numbers, as a commercial feed writes them. MOS reaches three days, so these issuances have two or three days.
- **Observations** (39 real): the station's newest report at most three hours before the scripted time, at the report's own time.
- **Air-quality forecasts** (`src-aqb`, 166 real): AirNow's forecast for the reporting area issued that day, the days forecast with an AQI number (usually today and tomorrow; the days given only a category are left out).
- **Alerts** (162 real threads, 305 messages): the National Weather Service's watches, warnings and advisories (VTEC events) for a zone of a place saved when they were issued: every warning and watch, and the advisories in a category of that place's alert rule (162 of the 339 events for the eight zones; statements and surf, beach and tsunami products are left out). Each product that started, extended, upgraded or cancelled an event is one message of its thread; continuations that change neither its times nor its type are left out. The words are the product's own (WHAT, WHERE, WHEN, IMPACTS and the precautionary actions, cut to the App's limits), with CAP's severity, urgency and certainty set from the product type, the WHERE naming the fictional zones and the real names replaced (below).

What no source has is synthetic, and named as such in `sources/provenance.json`:

- the account: its saved places, preferences, 35 watches and 61 acknowledgements (of real alerts, as the history has her: every flood alert for her mother's house and the winter storm and blizzard warnings for the pass her cabin road crosses, a few hours after they arrive), and the notices and activity rows the App writes from them;
- everything after 10 December 2026: the continuation to the end of the year (29 issuances, 6 observations, 5 alert threads), from the history's closed-form toy model, ending with the New Year storm in effect at the clock and a watch for a drive on New Year's Day, still open;
- the invented world: places, zones and sources.

Scripted records no source had are left out, not invented: 66 scripted alert events of the real period (the real alerts replace them), 14 air-quality forecasts (no AirNow forecast that day, or categories only) and 5 observations (no station report within three hours). The account's actions were written for the history's toy weather, so some of them no longer follow from the real forecasts (a drive moved for gusts the real forecast did not have, for instance).

At the clock: 332 issuances, 45 observations, 167 alert threads with 313 messages, 3 saved places, 35 watches, 277 notices, 61 acknowledgements and 1,088 activity rows. The seed schema caps issuances at 400 and alerts at 200; the dataset leaves room under both for a Task's own records.

## Real, mixed and synthetic

From `coverage.md`, of the records a source can cover (forecast issuances, observations and alert messages): **621 real (90 %), 26 mixed and 43 synthetic**, every one of them before 10 December 2026 real or mixed. By family: weather issuances 111 real, 26 mixed and 19 synthetic; air-quality issuances 166 real and 10 synthetic; observations 39 real and 6 synthetic; alert messages 305 real and 8 synthetic. The account's records and the App's log of them are synthetic by design. `coverage.md` gives the same split for every month.

## Anonymisation

Places, zones and people stay invented. The real names in the kept words (agencies, counties, towns, passes, ranges and roads of the two forecast areas) are replaced by fictional ones from one list in `dev/noaa.cjs` (`sources/provenance.json` repeats it), a list of counties becomes "the counties of the area", an alert's WHERE names the fictional zones, and links become plain words ("the road conditions page"). `dev/noaa.cjs` reports any capitalised word left that is neither a fictional name nor an ordinary word; the committed records have none. The products name no person (the forecasters' initials after a product's end are not kept), and no business.

## Dates

Counting zone: America/Denver (the account's zone; the Pacific places' records are converted). A forecast counts on the date it was issued and an alert message on the date it was sent. From `coverage.md`:

- Records on **358** of the 730 dates, from 2025-01-01 to 2026-12-31, every month covered; the longest stretches without any record are six days. Air-quality issuances on 162 dates, alert messages on 196, weather issuances on 97, notices on 174, her own writes on 103.
- The hours and days a forecast covers, an alert's onset and end and a watch's window are what was forecast, announced or watched: they are excluded from every count (201 forecast rows, one alert and one watch window run past the clock).
- Observations are stored, but the App shows only the newest per place (`conditions.get`); there is no observation history tool, so the dataset adds no daily observations.

## Provenance and how it was made

- **Collection.** On 10 December 2026 (completed `2026-12-11T02:50:16.972Z`) the account owner's browser requested the records from the Iowa Environmental Mesonet's archive of NWS data (`mesonet.agron.iastate.edu`: `cgi-bin/afos/retrieve.py` and `api/1/nwstext` for the PFM, ZFP and VTEC products, `json/vtec_events_byugc.py` and `json/vtec_event.py` for the events of the eight zones, `cgi-bin/request/asos.py` for the stations' reports and `api/1/mos.json` for GFS MOS) and from AirNow's daily `reportingarea.dat` files (`files.airnowtech.org`), for the times the timeline schedules, into one raw file: `rainshadow-noaa-raw-2025-2026.json.gz`, 2,479,341 bytes, sha256 `562e0480bd495462fccdb34ee15c3895d9f31a7bfd2c115bd14aaa603d82e1dd`. The raw file is kept outside the repository, as `docs/gui-standard.md` allows for raw material.
- **Conversion.** `node dev/noaa.cjs --raw FILE` converts it into `sources/noaa-records.json.gz` (and `--check` compares a fresh conversion with the committed file).
- **Build.** `dev/dataset.cjs` replays the timeline with the real records in place of the scripted ones before 10 December 2026, through the in-memory harness: the seed rules run after every step, and the state schema at the end. The history's scripted watch outcomes were written for its toy weather and are not checked against the real weather. Synthetic values come from the history's toy model and a seeded generator (mulberry32, seed 20250103).
- **Licences.** NWS products and observations are works of the U.S. government (public domain), here as archived by the Iowa Environmental Mesonet. AirNow forecasts are public U.S. EPA data used under the AirNow Data Use Guidelines: preliminary, not fully verified, with credit to the agencies that issued them (the Bay Area Air District, the Colorado Department of Public Health and Environment and the National Park Service) and the EPA AirNow program.

## Reproduce

```
node dev/noaa.cjs --raw rainshadow-noaa-raw-2025-2026.json.gz --check   # with the raw file: the converted records
node dev/dataset.cjs --check     # rebuild from the converted records and compare with seed.json, clock.json, dataset.json, sources/provenance.json
node dev/coverage.cjs --check    # recount and compare with coverage.json, coverage.md
node tests/dataset.integration.cjs --runtime DIR
```

`npm run check:dataset` runs the last two; `node dev/dataset.cjs && node dev/coverage.cjs` rewrites the files.

## Limits

- The conversion (interpolated hours, chances from categories, the shared amounts, MOS days in words) and the anonymisation of the words need human review, as does the account's two years.
- The records follow the scripted timeline: one forecast-office issuance a fortnight for Quillmere, the history's days for the other places, one air-quality forecast a week for one place and one a fortnight for another. A real service issues far more; the sampling keeps the seed inside the caps and Core's message limit.
- Forecast words keep the weather service's units (°F, mph, inches) while the App's numbers are metric.
- Nothing after 10 December 2026 is real: no source had it when the records were collected.
- The dataset clock is the end of the window. A Task that starts earlier should select the history before its first session and stage later records as scenario events.
