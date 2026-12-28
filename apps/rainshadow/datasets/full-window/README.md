# Rainshadow full-window evaluation dataset

Twenty-five seeds, one per month from January 2025 to November 2026 and two for December 2026, of one household's
account in Rainshadow over the real records of the National Weather Service, AirNow and the U.S. Drought Monitor. Every
seed has the same world, 52 forecast points under ten forecast offices, as it was at the seed's clock; the account's saved
places, watches, acknowledgements and notices are synthetic. `seeds/2026-12.json` is the App's default seed (`app.json`,
`fixtures.seed`), at the clock of the first collection.

| File | What it is |
| --- | --- |
| `seeds/YYYY-MM.json` | A month's seed, as Infra passes it to `env.load_seed` (compact JSON, each at least 16 KiB under the 2 MiB of one request; `sources/provenance.json` has every size). It holds the world at the seed's clock and the account as it stood then: the month's forecasts, reports and alert threads of the account's six points, with the latest forecast of each place and source and the threads still open. |
| `seeds/2026-12-late.json` | 18 to 31 December 2026, after the collection: the account's points go on in synthetic records, labelled so, for a Task that runs past the clock; the wider world stays as it was on 17 December. |
| `clocks.json` | The clock (`virtual_now`) to load each seed with: 20:00 in Denver on the last day of its month; `2026-12.json` at 17 December 2026, 20:00 in Denver (the default), and the last seed at the end of the window. |
| `sources/noaa-records.json.gz` | The first collection (17 December 2026 in Denver): the account's six points over the whole window, converted from the raw pages by `dev/noaa.cjs`, with the list of those pages (address, SHA-256, collection time). |
| `sources/national-records.json.gz` | The second collection (27 December 2026) and the third round of the same evening: the 52 points, the ten offices, the text products, the national hazard maps, the pictures and the drought classes at every clock, converted by `dev/national.cjs`, with their pages. |
| `sources/provenance.json` | The counts of real, mixed and synthetic records, the offices, places and zones, what the timeline asked for that no source had, and every seed's size and SHA-256. Each record's own label is in `../../evidence/data/labels.json`. |
| `coverage.json`, `coverage.md` | Date coverage over all seeds by record family and month, the real share, and the states at the clocks (`dev/coverage.cjs`). |

The sources are declared once, in `../../contribution/dataset.json` (`pale.dataset.v1`): `noaa-nws-iem` (the Iowa
Environmental Mesonet's archive of NWS products, station reports, hazards, radar and satellite pictures), `nws-api`
(api.weather.gov), `epa-airnow` (AirNow's public reporting-area files), `us-drought-monitor` (its weekly class at the
points), `census-geonames` (the ZIP codes and towns the search knows) and `rainshadow-dataset-generator` (the account's
own records).

## Loading it

```sh
node apps/rainshadow/tests/dataset.integration.cjs --runtime runtime     # every seed, at its clock, read back through MCP
node apps/rainshadow/examples/web.cjs --runtime runtime                  # the pages on the default seed
node apps/rainshadow/examples/web.cjs --runtime runtime --seed 2025-12   # the pages on another month
```

A seed is loaded with its own clock: `env.load_seed` with `data` the seed and `virtual_now` its entry in `clocks.json`.
Each request stays inside one MCP message (2 MiB).

## The offices and their points

The points are those of the offices' Point Forecast Matrices, under the names the matrices print; county, time zone, fire
weather zone and station come from api.weather.gov. The third column is the number of points in the same office's matrices
of the default clock, the weather service's own count beside this dataset's; the last one the number of text products that
the selector on the office's own page of weather.gov listed on 27 December 2026 at 20:12 Pacific time.

| Forecast office | Points here | In the office's matrices | Text products in the default seed, and their types | On weather.gov |
| --- | ---: | ---: | --- | ---: |
| MTR, San Francisco Bay Area, CA | 6 | 12 | 21: AFD, CF6, CLI, CWF, FWF, MAN, OMR, SRF, TAF, ZFP | 18 |
| BOU, Denver/Boulder, CO | 6 | 33 | 15: AFD, CF6, CLI, FWF, LSR, TAF, ZFP | — |
| SEW, Seattle/Tacoma, WA | 5 | 13 | 14: AFD, CF6, CLI, CWF, ESF, FWF, MAN, REC, TAF, ZFP | 11 |
| LOX, Los Angeles, CA | 5 | 10 | 12: AFD, CF6, CLI, CWF, FWF, SRF, TAF, ZFP | 14 |
| PSR, Phoenix, AZ | 5 | 13 | 11: AFD, CF6, CLI, FWF, MAN, TAF, ZFP | 19 |
| FWD, Fort Worth/Dallas, TX | 5 | 10 | 11: AFD, CF6, CLI, ESF, MAN, TAF, ZFP | 11 |
| LOT, Chicago, IL | 5 | 23 | 11: AFD, CF6, CLI, NSH, OMR, TAF, ZFP | — |
| OKX, New York, NY | 5 | 15 | 15: AFD, CF6, CLI, CWF, FWF, HWO, HYD, LSR, MAN, TAF, ZFP | 27 |
| LWX, Baltimore/Washington | 5 | 10 | 16: AFD, CF6, CLI, CWF, HWO, HYD, MAN, OMR, REC, RVA, TAF, ZFP | 28 |
| MFL, Miami - South Florida | 5 | 7 | 13: AFD, CF6, CLI, CWF, MAN, RVS, SRF, TAF, ZFP | — |

The number of text products includes the zone forecast of each point (ZFP), whose words are kept with the point's forecast.
The pages of Denver/Boulder and Chicago had no such list; Miami's is a menu of 61 kinds.

So every choice of an office on a page has five points or more, and in the default seed 11 text products or more, of seven
types or more (in the leanest of the other seeds, Phoenix at the end of April 2025, nine of five types). The other choices
are the weather service's own, whole: the hazard map has every event in effect in the nation at the clock and every zone it
covers (27 events in the default seed), so the counts of its list by state and by event are the archive's.

## The account's part

The account lives among six of the points. For these the whole window is held, not only the clocks.

| Place | Forecast and fire zones | Station (reports, GFS MOS) | AirNow reporting area |
| --- | --- | --- | --- |
| Granby (Grand County, CO), saved as "Saturday hike" | COZ032, COZ213 | KGNB | Rocky Mountain National Park |
| Rocky Mountain Airport (Jefferson County, CO) | COZ039, COZ239 | KBJC | Denver-Boulder |
| Copper Mountain, Red Cliff Pass (Summit County, CO), saved as "Ski cabin road" | COZ034, COZ212 | KCCU | Denver-Boulder |
| San Francisco Airport (San Mateo County, CA) | CAZ508 | KSFO | San Francisco |
| Oakland Airport (Alameda County, CA), saved as "Mom's house" | CAZ508 | KOAK | Oakland |
| Livermore Airport (Alameda County, CA) | CAZ510 | KLVK | Livermore |

Their alert threads are those of the public zones COZ032, COZ033, COZ034, COZ039, CAZ508, CAZ509, CAZ510 and CAZ515 (the
zones of the places and their neighbours in the same products) and of the three fire weather zones.

## What is in it, and as what

- **Forecast issuances** (1,490 real, 187 mixed, 18 synthetic): the Point Forecast Matrices with the Zone Forecast
  Product issued with them (three-hourly temperature, dew point, humidity, wind direction and speed, gusts only where
  one was forecast, wind chill or heat index, cloud category, the 12-hour chance of precipitation and amount, the
  weather coverage codes; the periods' names and words), in the product's own units; for the account's points GFS MOS
  guidance (in knots, with its six-hour chances) and AirNow forecasts (an index where the agency gave one). No hour is
  interpolated, no value converted or copied into another field, and an issuance's time is its product's own. AirNow
  forecasts are mixed: AirNow publishes their date, not their time of day (10:00 local is the dataset's).
- **Observations** (14,725 real, 6 synthetic): the stations' METAR reports as the ASOS archive holds them. For the
  account's points the noon report of every day, every report of 15 to 17 December 2026, hourly reports for 14 to 20
  November and 11 to 14 December 2026, and the reports around each watch window; for every point the hourly reports
  before each clock.
- **Alert threads** (665 mixed, 4 synthetic): for the account's zones every watch, warning, advisory and statement from
  January 2025 to the collection; for the other points those in effect or announced at a clock. A thread per VTEC event
  and zone group, each message the product's segment as printed (title, office, time line, the zone line and event
  codes, zones, headline, text, precautions); a storm-based warning with its polygon. They are mixed because the archive
  keeps the text products, not their CAP messages: severity, urgency and certainty are set from the event type; where a
  product's text held a web address, its scheme and `www.` are removed. `labels.json` names the fields per thread.
- **Text products** (2,521 real, 351 mixed): as issued, 100 to 128 a seed. Of an office: forecast discussions, hazardous
  weather outlooks, aerodrome, coastal waters, nearshore, surf zone, fire weather and recreational forecasts, climate
  reports, river summaries and statements, hydrologic outlooks, precipitation lists, buoy reports, storm reports, drought
  statements and balloon soundings, as far as it issues them. Of the national centers: convective and fire weather
  outlooks to day 8, short range, extended, excessive rainfall, heavy snow, monthly and seasonal discussions, tropical
  outlooks, the coded surface analysis and forecast of fronts, offshore and high seas forecasts, convective SIGMETs, the
  UV index, tsunami messages and the space weather forecast. The mixed ones have a segment for each of an office's zones:
  of a fire weather forecast (14 to 146 KB) the seeds keep the discussion, the outlook and the segments of the points
  here, of the coastal waters forecast of five offices (9 to 22 KB) the synopsis and the waters beside the points, and
  say so in the product's note (a web address in them loses its scheme and `www.`).
- **Drought**: with every place the class of the U.S. Drought Monitor (D0 to D4, or none) on the newest weekly map
  published by the clock, and the Tuesday that map is valid for.
- **National hazard maps** (24, real): every watch, warning, advisory and statement in effect at a clock with the
  weather service's colour and its zones. **Pictures** (48, real): the NEXRAD mosaic and a GOES infrared picture of each
  clock, files of the App under `gui/www/img/`.
- **The account's records**, all synthetic: the saved places, the watches, the acknowledgements, the notices Rainshadow
  wrote and the activity log. They follow the real alerts and forecasts of each month.

Two things are stored short and read back the same: a forecast's hours, as the lines the matrices print ("temp_f": "45 44
51"), and a station's report, as its METAR alone.

## How the seeds were chosen

**For all 52 points, the same rule at every clock.** The matrices and the zone forecast in effect at the clock; the hourly
reports before it (24 hours in the default seed, six in the others, to stay under the size of one request); every VTEC
event in effect or announced for the points' public and fire zones and counties; of each product type the newest issued
before the clock (the three newest discussions of the two offices the account lives under); the hazard map and the
pictures of the clock. The products of the third round of collection (the evening of 27 December 2026) go into a seed one
by one in a fixed order (`FURTHER` in `dev/national.cjs`: the national outlooks first, the long fire weather forecasts
and the storm reports last) while the seed stays 16 KiB below the 2 MiB of one request; what no longer fitted, 20
products of November 2026 and 7 of the default seed, is listed in `sources/provenance.json`. Nothing was left out for its
content. At eight clocks a station or two had sent no report in those
hours (`tests/dataset.integration.cjs` names them); their pages say so.

**For the account's six points, the timeline.** `dev/dataset.cjs` replays the account's history over the converted records
and cuts it into months. The forecasts it asks for: for every place, the forecast office's latest issuance on the evening
each seed is loaded, and GFS MOS's in June and July 2025, when the account read GFS MOS by default; the forecast in effect
for each of the account's watches; a fortnightly forecast for Rocky Mountain Airport; every issuance of the last week
before the clock (11 to 17 December 2026) and GFS MOS daily then; and AirNow's forecasts for the Bay Area weekly or
fortnightly, daily in the last week. Every alert thread of the zones is kept. A seed holds its month's records, the
latest issuance of each place and source and the threads still open at its clock. Where the timeline asked for a
record that no source had (14 cases, all days without an AirNow forecast for the reporting area), it is left out and
listed in `sources/provenance.json`.

## Reproduce

The raw pages stay on the collector's machine (`docs/gui-standard.md`); their addresses and SHA-256 are in the two files
under `sources/` and in `../../evidence/data/labels.json`.

```sh
node dev/noaa.cjs --raw DIR --parsed DIR/parsed-1.jsonl      # first collection -> sources/noaa-records.json.gz
node dev/national.cjs --raw DIR --parsed DIR/parsed-2.jsonl  # second and third -> sources/national-records.json.gz
node dev/dataset.cjs                                    # -> seeds/, clocks.json, sources/provenance.json, contribution/dataset.json, evidence/data/labels.json
node dev/dataset.cjs --check                            # rebuild and compare
node dev/coverage.cjs                                   # -> coverage.json, coverage.md
node dev/pictures.cjs --raw DIR                         # the icons, maps and pictures of gui/www
node dev/pages.cjs --raw DIR                            # the news, notices, statistics and brochure titles of gui/www/info
cat DIR/parsed-1.jsonl DIR/parsed-2.jsonl > DIR/parsed.jsonl  # every record read from the raw pages, for the check below
python3 skills/env/skills/env-real-data/scripts/collect_stats.py --app apps/rainshadow --raw DIR --parsed DIR/parsed.jsonl --write
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/rainshadow --html apps/rainshadow/evidence/data/real-data-report.html
```

## Limits

- The records end at the first collection's clock, 17 December 2026 at 20:00 in Denver; `seeds/2026-12-late.json` is
  synthetic after it.
- Away from the account's six points a seed holds the world at its clock, not its month: one forecast a point, a day or six
  hours of reports, the alerts in effect. An earlier issuance or an ended alert of another office is in the seed of its
  own month or not in the dataset.
- Forecast hours are the matrices' (three-hourly to the third day, then six-hourly). The digital forecast grid, river
  gauges and radar loops were not collected; river stages are those of the offices' own summaries.
- The offices' fire weather forecasts, and the coastal waters forecasts of five of the six offices that write one, are cut
  to the zones of the points here (above). In the default seed the fire weather forecasts of Fort Worth/Dallas, Chicago,
  Baltimore/Washington and Miami did not fit.
- An issuance is a cycle of the Point Forecast Matrices with the Zone Forecast Product issued with them. An office's
  updates of the Zone Forecast Product between two matrices (Denver/Boulder's early-morning and evening updates, for
  example) carry no forecast hours and are not issuances of their own.
- An air-quality forecast here has an index. The days for which an agency gave AirNow a category alone, among them every
  forecast of the Denver-Boulder area, are left out.
- On 30 April 2025 the archive holds no San Francisco Bay Area matrices after the morning's (03:12 PDT), so that seed's
  latest forecast for the Bay Area places is that day's morning one.
