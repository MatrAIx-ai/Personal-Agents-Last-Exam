# Rainshadow full-window evaluation dataset

Ninety seeds of the real records of the National Weather Service, NOAA and the U.S. Drought Monitor from 1 January 2025 to
30 December 2026, with the accounts of 11 invented people over them. 25 seeds are of the nation, 76 forecast points under
14 forecast offices at a month's end; 65 are of the ten standard cities of PR #832, six or seven a city, each with four
months or fewer of that city in full. `seeds/2026-12.json` is the App's default seed (`app.json`, `fixtures.seed`), at the
clock of the first collection.

| File | What it is |
| --- | --- |
| `seeds/YYYY-MM.json` | A seed of the nation, as Infra passes it to `env.load_seed` (compact JSON): every point, office and national record at the clock, and Maya Chen's account with the forecasts, reports and alerts of her places through the month. `2026-12.json` is at the default clock, `2026-12-late.json` at the end of the window. |
| `seeds/CITY-YYYY-MM.json` | A seed of a city, named by its last month: its forecast office with five or six points at the clock, the account of a person who lives there, and at the city's own point the forecast of every day and a station report of every hour through the months of the seed, with every alert for the zones of the office's points. |
| `clocks.json` | The clock (`virtual_now`) to load each seed with, its account, and the default seed. A clock is an evening, 20:00 in Denver, on the last day of the seed's month; the default is 17 December 2026 and the last ones 30 December 2026. |
| `sources/noaa-records.json.gz` | Maya's six points over the whole window, converted from the raw pages by `dev/noaa.cjs`, with the list of those pages (address, SHA-256, collection time). |
| `sources/national-records.json.gz` | What every point, office and the nation had at each of the 25 clocks, converted by `dev/national.cjs`, with its pages. |
| `sources/cities/*.json.gz` | The two years of each city, converted by `dev/cities.cjs`, with their pages. |
| `sources/collected.json` | How many records the raw pages hold, by kind, office and month (`dev/coverage.cjs --raw`). |
| `sources/provenance.json` | The counts of the labels, the offices, points and accounts, and what was left out with the reason. Each record's own label is in `../../evidence/data/labels.json`. |
| `coverage.json`, `coverage.md` | What was collected beside what the seeds carry, by kind, city, office and month (`dev/coverage.cjs`). |

The sources are declared once, in `../../contribution/dataset.json` (`pale.dataset.v1`): `noaa-nws-iem` (the Iowa
Environmental Mesonet's archive of the weather service's products, station reports, alerts, river gauges, radar and
satellite pictures), `noaa-ndfd` (the National Digital Forecast Database, `noaa-ndfd-pds` on Amazon S3), `noaa-naqfc` (the
air quality guidance, `noaa-nws-naqfc-pds`), `nws-api` (api.weather.gov), `us-drought-monitor` (its weekly class at the
points), `census-geonames` (the ZIP codes and towns the search knows) and `rainshadow-dataset-generator` (the accounts' own
records).

## Loading it

```sh
node apps/rainshadow/tests/dataset.integration.cjs --runtime runtime           # every seed, at its clock, read back through MCP
node apps/rainshadow/examples/web.cjs --runtime runtime                        # the pages on the default seed
node apps/rainshadow/examples/web.cjs --runtime runtime --seed 2025-12         # the pages on another month
node apps/rainshadow/examples/web.cjs --runtime runtime --seed chicago-2026-04 # the pages on a city's seed, with its account
```

A seed is loaded with its own clock and the binding of the 11 people: `env.load_seed` with `data` the seed, `virtual_now` its
entry in `clocks.json` and `binding` `../../fixtures/binding.json`. Each request stays inside one MCP message (2 MiB): the
seeds are 649 to 2,000 KiB, and 48 KiB are kept free for the binding and what the runtime's verifier sends beside a seed.

## The offices and their points

The points are those of the offices' Point Forecast Matrices, under the names the matrices print (Houston's prints three
points; Houston Hobby, Sugar Land and Conroe are zones of the same office's Area Forecast Matrices); county, time zone, fire
weather zone and station come from api.weather.gov. The third column is the number of points in the same office's matrices
of the default clock, the weather service's own count beside this dataset's; the last one the number of text products that
the selector on the office's own page of weather.gov listed on 27 December 2026 at 20:12 Pacific time, where it was read.

| Forecast office | Points here | In the office's matrices | Text products in the default seed, and their types | On weather.gov |
| --- | ---: | ---: | --- | ---: |
| MTR, San Francisco Bay Area, CA | 6 | 12 | 21: AFD, CF6, CLI, CWF, FWF, MAN, OMR, SRF, TAF, ZFP | 18 |
| BOU, Denver/Boulder, CO | 6 | 33 | 15: AFD, CF6, CLI, FWF, LSR, TAF, ZFP | — |
| SEW, Seattle/Tacoma, WA | 5 | 13 | 14: AFD, CF6, CLI, CWF, ESF, FWF, MAN, REC, TAF, ZFP | 11 |
| LOX, Los Angeles, CA | 5 | 10 | 12: AFD, CF6, CLI, CWF, FWF, SRF, TAF, ZFP | 14 |
| PSR, Phoenix | 5 | 13 | 11: AFD, CF6, CLI, FWF, MAN, TAF, ZFP | 19 |
| FWD, Fort Worth/Dallas, TX | 5 | 10 | 12: AFD, CF6, CLI, ESF, FWF, MAN, TAF, ZFP | 11 |
| LOT, Chicago, IL | 5 | 23 | 11: AFD, CF6, CLI, NSH, OMR, TAF, ZFP | — |
| OKX, New York, NY | 5 | 15 | 13: AFD, CF6, CLI, CWF, HWO, HYD, MAN, TAF, ZFP | 27 |
| LWX, Baltimore/Washington | 5 | 10 | 16: AFD, CF6, CLI, CWF, HWO, HYD, MAN, OMR, REC, RVA, TAF, ZFP | 28 |
| MFL, Miami - South Florida | 5 | 7 | 13: AFD, CF6, CLI, CWF, MAN, RVS, SRF, TAF, ZFP | — |
| HGX, Houston/Galveston, TX | 6 | 3 | 13: AFD, CF6, CLI, CWF, TAF, ZFP | — |
| PHI, Philadelphia/Mt Holly | 6 | 10 | 14: AFD, CF6, CLI, CWF, HWO, RVA, RVS, TAF, ZFP | — |
| EWX, Austin/San Antonio, TX | 6 | 14 | 14: AFD, CF6, CLI, MAN, RVA, TAF, ZFP | — |
| SGX, San Diego, CA | 6 | 17 | 13: AFD, CF6, CLI, CWF, MAN, SRF, TAF, ZFP | — |

The number of text products includes the zone forecast of each point (ZFP), whose words are kept with the point's forecast.
So every choice of an office on a page has five points or more, and in every seed of the nation five kinds of text products
or more (the leanest: Phoenix, 9 of 5 kinds at 2025-04-30T20:00:00-06:00). The other choices are the weather service's own,
whole: the hazard map has every event in effect in the nation at the clock and every zone it covers (27 events in the
default seed), and every kind of event on it has the text of an alert in effect.

## The accounts

| Account | Lives in | Seeds | Saved places | Watches | Notices | Acknowledged |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| rainshadow-maya | Denver, CO, with places in Colorado and the Bay Area | 25 | 3 | 41 | 1,000 | 52 |
| rainshadow-nadia | New York, NY | 6 | 4 | 58 | 700 | 264 |
| rainshadow-marcus | Los Angeles, CA | 6 | 4 | 47 | 869 | 383 |
| rainshadow-owen | Chicago, IL | 7 | 4 | 57 | 908 | 92 |
| rainshadow-thuy | Houston, TX | 6 | 3 | 48 | 554 | 169 |
| rainshadow-elena | Phoenix, AZ | 7 | 4 | 47 | 890 | 415 |
| rainshadow-jerome | Philadelphia, PA | 7 | 4 | 43 | 1,013 | 134 |
| rainshadow-carla | San Antonio, TX | 6 | 4 | 42 | 552 | 147 |
| rainshadow-ben | San Diego, CA | 7 | 4 | 48 | 1,041 | 366 |
| rainshadow-latoya | Dallas, TX | 6 | 4 | 51 | 764 | 157 |
| rainshadow-arjun | San Jose, CA | 7 | 4 | 56 | 492 | 225 |

The people, their plans and the names they give their places are written out in `dev/accounts.cjs` (Maya's in
`dev/history.cjs` and `dev/dataset.cjs`). Their steps are replayed with the real forecasts and alerts at their own times
through the App's own functions, so every notice, watch status and activity row follows from the records.

## What is in it, and as what

- **Forecasts** (9,646 of the offices, 51 of GFS MOS guidance, all real): the Point Forecast Matrices with the Zone Forecast
  Product issued with them (temperature, dew point, humidity, wind, gusts only where one was forecast, wind chill or heat
  index, cloud category, the 12-hour chance of precipitation and amount, the weather coverage codes; the periods' names and
  words), in the product's own units.
- **Digital forecasts** (1,900, real): the values of the National Digital Forecast Database's 2.5 km grid at each point, from
  the files in effect at the clock: temperature, apparent temperature, dewpoint, humidity, wind direction and speed, gust,
  sky cover, weather, the 12-hour chance and the 6-hour amount of precipitation, snow. Every hour of the first 36 and every
  third hour to the third day, as published. `../../evidence/data/grid-check.md` compares them with weather.gov's own table.
- **Station reports** (264,083, real): METAR, as the ASOS archive holds them. For a city's own point one an hour through two
  years; for Maya's six points the noon report of every day, every hour of the three days before a seed's clock and the
  reports around her watches; for every other point those of the 24 hours before each clock, and of the three days before
  where the seed has the room: at the default clock 44 of the 76 points have all three days, Maya's among them.
- **Alerts** (2,199 events in 2,528 threads with 10,102 messages, mixed): a thread per VTEC event and zone group, each message the
  product's segment as printed (title, office, time line, the zone line and event codes, zones, headline, text,
  precautions); a storm-based warning with its polygon. They are mixed because the archive keeps the text products, not
  their CAP messages: severity, urgency and certainty are set from the event type; where a product's text held a web
  address, its scheme and `www.` are removed. `labels.json` names the fields per thread.
- **Text products** (3,736 real, 491 mixed; 119 to 184 in a seed of the nation): as issued. Of an office: forecast discussions,
  hazardous weather outlooks, aerodrome, coastal waters, nearshore, surf zone, fire weather and recreational forecasts,
  climate reports, river summaries and statements, hydrologic outlooks, precipitation lists, buoy reports, storm reports,
  drought statements and balloon soundings, as far as it issues them. Of the national centers: convective and fire weather
  outlooks to day 8, short range, extended, excessive rainfall, heavy snow, monthly and seasonal discussions, tropical
  outlooks, the coded surface analysis and forecast of fronts, offshore and high seas forecasts, convective SIGMETs, the
  UV index, tsunami messages and the space weather forecast. Of offices anywhere: for every kind of alert on the national
  map of the clock, the product of an event in effect. The mixed ones are long products with a segment for each of many
  zones, of which the seeds keep the head and the segments of the points here (or of the event), and say so in the
  product's note.
- **River gauges** (147 gauges, 2,844 series, real): the gauges nearest the points, with the levels and flows of the day before the
  clock and the newest forecast of the river forecast centers. The stages at which a river floods are not in this archive
  and are not in the dataset.
- **Drought**: with every place the class of the U.S. Drought Monitor (D0 to D4, or none) on the newest weekly map
  published by the clock, and the Tuesday that map is valid for.
- **National hazard maps** (25, real): every watch, warning, advisory and statement in effect at a clock with the weather
  service's colour and its zones. **Pictures** (1400, real): at each clock the NEXRAD mosaic of the nation and around each
  office, a GOES infrared picture, maps of NOAA's air quality guidance (ozone and PM2.5, for a day's highest hour and its
  highest eight hours or average, three days ahead), and in the seeds of the nation the maps of the National Digital Forecast
  Database: the highest and lowest temperature and the 12-hour chance of precipitation, period by period to the seventh day,
  28 a clock. They are files of the App under `gui/www/img/`; the numbers printed on the maps stand in `gui/www/map/values/`.
- **The accounts' records**, all synthetic: 42 saved places, 538 watches, 2,404 acknowledgements, the 8,783 notices Rainshadow wrote
  and the activity log.

Two things are stored short and read back the same: a forecast's hours, as the lines the matrices print ("temp_f": "45 44
51"), and a station's reports, as the METARs of a day.

## How the seeds were chosen

**What was collected** is in `coverage.md` beside what is carried: 27,846 raw files of 838 MB, and 8.2 GB of forecast grids that were
read in the browser and kept as the values at the points. 700 maps of the forecast were drawn there from 150 more files
(489 MB), with the grid's value at 219 places on each.

**At every clock, the same rule for all points.** The matrices, the zone forecast and the digital forecast in effect; the
reports before the clock; every VTEC event in effect or announced for the points' public and fire zones and counties; of
each product type the newest issued before the clock; for every kind of hazard on the national map a product of an event in
effect; the gauges, the hazard map and the pictures of the clock. What every seed holds goes in first; then, for an office
with fewer than five kinds of text products, the shortest that give it another; then the reports of three days, in place
of one, at the first point of every office; the other products one by one in a fixed order (`FURTHER` in
`dev/national.cjs`); the reports of three days at the other points, the busiest airports first; and last the long fire
weather forecasts beyond six and the storm reports, while the seed stays 48 KiB below the 2 MiB of one request. 256
products no longer fitted their seed, and 385 times a point's reports of the second and third day before; they are listed in
`sources/provenance.json`. Nothing was left out for its content.

**Through the months, a city's own point.** Of the offices' matrices the one of every morning (between 00 and 14 UTC), the
last one before the clock, and those that were in effect when the account's watches were made or evaluated; one report an
hour, the routine one; every alert of the zones. Four months with many alerts are cut in two seeds.

**Maya's timeline.** For every place the office's latest issuance on the evening each seed is loaded, and GFS MOS's in June
and July 2025, when the account read it by default; the forecasts in effect for her watches; every issuance of the last
week before the default clock. 11 forecasts that the timeline asked for had not been issued, or are not in the archive, and are
left out.

At some clocks a station had sent no report in the hours before; its page says so (2025-02: Casa Grande; 2025-03: Casa Grande; 2025-05: San Marcos Airport; 2025-08: Denver, Homestead General; 2025-10: Oceanside; 2026-07: Casa Grande; 2026-08: Casa Grande; 2026-09: Casa Grande, Kerrville Airport; 2026-12-late: Galveston; houston-2026-12: Galveston; phoenix-2026-08: Casa Grande).

## Reproduce

The raw pages stay on the collector's machine (`docs/gui-standard.md`); their addresses and SHA-256 are in the files under
`sources/` and in `../../evidence/data/labels.json`.

```sh
node dev/noaa.cjs --raw DIR          # Maya's points -> sources/noaa-records.json.gz
node dev/national.cjs --raw DIR      # the clocks -> sources/national-records.json.gz
node dev/cities.cjs --raw DIR        # the ten cities -> sources/cities/
node dev/dataset.cjs                 # -> seeds/, clocks.json, sources/provenance.json, contribution/dataset.json, evidence/data/labels.json
node dev/dataset.cjs --check         # rebuild and compare (needs no raw pages)
node dev/coverage.cjs --raw DIR      # -> sources/collected.json
node dev/coverage.cjs                # -> coverage.json, coverage.md (needs no raw pages)
node dev/places-check.cjs            # the places the search finds -> evidence/data/places.json, places.md
node dev/pictures.cjs --raw DIR      # the icons, maps and pictures of gui/www
node dev/site.cjs --raw DIR          # the pages carried from weather.gov, gui/www/site
node dev/offices.cjs --raw DIR       # the offices' menus and picture tiles, gui/www/info/office-menus.js
node dev/viewers.cjs --raw DIR       # the glossary, the help of the viewers, the climate page's lists
```

## Limits

- Away from the ten cities' own points and Maya's six a seed holds the world at its clock, not its month: one forecast a
  point, a day of reports, the alerts in effect.
- The digital forecast at the points was read to the third day; the App's hourly pages go on with the office's matrices. Of
  the database's maps those of the temperatures and of the chance of precipitation were collected; its other elements have
  values at the points alone, and its quantities of ice and its regions outside the contiguous states none.
- The offices' fire weather forecasts, and the coastal waters forecasts of offices with many marine zones, are cut to the
  zones of the points here (above).
- An issuance is a cycle of the Point Forecast Matrices with the Zone Forecast Product issued with them. An office's
  updates of the Zone Forecast Product between two matrices carry no forecast hours and are not issuances of their own.
- The stages at which the rivers flood were not collected, so a gauge has its levels and forecast alone.
- On 30 April 2025 the archive holds no San Francisco Bay Area matrices after the morning's (03:12 PDT), so that seed's
  latest forecast for the Bay Area places is that day's morning one.
