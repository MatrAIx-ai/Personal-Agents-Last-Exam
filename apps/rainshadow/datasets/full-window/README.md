# Rainshadow full-window evaluation dataset

Twenty-five seeds, one per month from January 2025 to November 2026 and two for December 2026, of one household's
account in Rainshadow: its saved places, watches, acknowledgements and notices over the real forecasts, station reports
and alerts of six National Weather Service forecast points, as the weather service and AirNow published them.
`seeds/2026-12.json` is the App's default seed (`app.json`, `fixtures.seed`), at the clock of the collection.

| File | What it is |
| --- | --- |
| `seeds/YYYY-MM.json` | A month's seed, as Infra passes it to `env.load_seed` (compact JSON, each under 2 MiB: the largest, `2026-12.json`, is 1,789,589 bytes). It holds the account as it stood at the seed's clock: the month's forecasts, reports, alert threads and the account's records, with the latest forecast of each place and source and the alert threads still open. |
| `seeds/2026-12-late.json` | 18 to 31 December 2026, after the collection: synthetic, so that a Task can run past the clock; its records are labelled synthetic. |
| `clocks.json` | The clock (`virtual_now`) to load each seed with: 20:00 in Denver on the last day of its month; `2026-12.json` at the collection, 17 December 2026 at 20:00 in Denver (the default), and the last seed at the end of the window. |
| `sources/noaa-records.json.gz` | The records converted from the raw pages by `dev/noaa.cjs`, with the list of those pages (address, SHA-256, collection time). |
| `sources/provenance.json` | The counts of real, mixed and synthetic records, the places and zones, what the timeline asked for that no source had, and every seed's size and SHA-256. Each record's own label is in `../../evidence/data/labels.json`. |
| `coverage.json`, `coverage.md` | Date coverage over all seeds by record family and month, the real share, and the states at the clocks (`dev/coverage.cjs`). |

The sources are declared once, in `../../contribution/dataset.json` (`pale.dataset.v1`): `noaa-nws-iem` (the Iowa
Environmental Mesonet's archive of NWS products and station reports), `nws-api` (api.weather.gov), `epa-airnow`
(AirNow's public reporting-area files) and `rainshadow-dataset-generator` (the account's own records).

## Loading it

```sh
node apps/rainshadow/tests/dataset.integration.cjs --runtime runtime     # every seed, at its clock, read back through MCP
node apps/rainshadow/examples/web.cjs --runtime runtime                  # the pages on the default seed
node apps/rainshadow/examples/web.cjs --runtime runtime --seed 2025-12   # the pages on another month
```

A seed is loaded with its own clock: `env.load_seed` with `data` the seed and `virtual_now` its entry in `clocks.json`.
Each request stays inside one MCP message (2 MiB).

## The places

The six forecast points of the dataset are real, under the names the weather service publishes; the account's own
labels ("Mom's house", "Ski cabin road", "Saturday hike") are the household's.

| Place | Forecast office (Point Forecast Matrices, Zone Forecast Product) | Forecast and fire zones | Station (reports, GFS MOS) | AirNow reporting area |
| --- | --- | --- | --- | --- |
| Granby (Grand County, CO) | NWS Denver/Boulder | COZ032, COZ213 | KGNB | Rocky Mountain National Park |
| Rocky Mountain Airport (Jefferson County, CO) | NWS Denver/Boulder | COZ039, COZ239 | KBJC | Denver-Boulder |
| Copper Mountain, Red Cliff Pass (Summit County, CO) | NWS Denver/Boulder | COZ034, COZ212 | KCCU | Denver-Boulder |
| San Francisco Airport (San Mateo County, CA) | NWS San Francisco Bay Area | CAZ508 | KSFO | San Francisco |
| Oakland Airport (Alameda County, CA) | NWS San Francisco Bay Area | CAZ508 | KOAK | Oakland |
| Livermore Airport (Alameda County, CA) | NWS San Francisco Bay Area | CAZ510 | KLVK | Livermore |

Each place's zone is the one its Point Forecast Matrices segment names; its county, time zone, fire-weather zone and
station come from api.weather.gov (`/points`, `/zones/county`, `/stations`). The alert threads are those of the eight
public zones COZ032, COZ033, COZ034, COZ039, CAZ508, CAZ509, CAZ510 and CAZ515 (the zones of the places and their
neighbours in the same products) and of the three fire-weather zones.

## What is in it, and as what

- **Forecast issuances** (383 real, 187 mixed, 18 synthetic): the Point Forecast Matrices with the Zone Forecast
  Product issued with them (three-hourly temperature, dew point, humidity, wind direction and speed, gusts only where
  one was forecast, wind chill or heat index, cloud category, the 12-hour chance of precipitation and amount, the
  weather coverage codes; the periods' names and words), in the product's own units; GFS MOS guidance (in knots,
  with its six-hour chances); AirNow forecasts (an index where the agency gave one, its category otherwise). No hour
  is interpolated, no value converted or copied into another field, and an issuance's time is its product's own.
  AirNow forecasts are mixed: AirNow publishes their date, not their time of day (10:00 local is the dataset's).
- **Observations** (6,622 real, 6 synthetic): the stations' METAR reports as the ASOS archive holds them (the report
  text with them): the noon report of every day, every report of 15 to 17 December 2026, hourly reports for 14 to 20
  November and 11 to 14 December 2026, and the reports around each watch window.
- **Alert threads** (516 mixed, 4 synthetic): every watch, warning, advisory and statement of the zones above from
  January 2025 to the collection (347 VTEC events in the public zones, 82 in the fire zones), a thread per event and
  zone group, each message the product's segment as printed (title, office, time line, zones line, headline, text,
  precautions). They are mixed because the archive keeps the text products, not their CAP messages: severity,
  urgency and certainty are set from the event type; where a product's text held a web address, its scheme and
  `www.` are removed. `labels.json` names the fields per thread.
- **The account's records**, all synthetic: the saved places, the watches, the acknowledgements, the notices Rainshadow
  wrote and the activity log. They follow the real alerts and forecasts of each month.

## How the seeds were chosen

`dev/dataset.cjs` replays the account's timeline over the converted records and cuts it into months. The forecasts it
asks for: for every place, the forecast office's latest issuance on the evening each seed is loaded (the last day of
the month), and GFS MOS's in June and July 2025, when the account read GFS MOS by default; the forecast in effect for
each of the account's watches; a fortnightly forecast for Rocky Mountain Airport; every issuance of the last week
before the clock (11 to 17 December 2026) and GFS MOS daily then; and AirNow's forecasts for the Bay Area weekly or
fortnightly, daily in the last week. Every alert thread of the zones is kept. A seed holds its month's records, the
latest issuance of each place and source and the threads still open at its clock. Where the timeline asked for a
record that no source had (17 cases: AirNow days with no forecast or categories only, and one evening with no
recent San Francisco Bay Area matrices), it is left out and listed in `sources/provenance.json`.

## Reproduce

The raw pages stay on the collector's machine (`docs/gui-standard.md`); their addresses and SHA-256 are in
`sources/noaa-records.json.gz` and `../../evidence/data/labels.json`.

```sh
node dev/noaa.cjs --raw DIR --parsed DIR/parsed.jsonl   # raw pages -> sources/noaa-records.json.gz (and the parsed file)
node dev/dataset.cjs                                    # -> seeds/, clocks.json, sources/provenance.json, contribution/dataset.json, evidence/data/labels.json
node dev/dataset.cjs --check                            # rebuild and compare
node dev/coverage.cjs                                   # -> coverage.json, coverage.md
node dev/pictures.cjs --raw DIR                         # the NWS icons and the maps of gui/www/img
python3 skills/env/skills/env-real-data/scripts/collect_stats.py --app apps/rainshadow --raw DIR --parsed DIR/parsed.jsonl --write
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/rainshadow --html apps/rainshadow/evidence/data/real-data-report.html
```

## Limits

- The records end at the collection, 17 December 2026 at 20:00 in Denver; `seeds/2026-12-late.json` is synthetic.
- Forecasts are those the timeline asked for, not every issuance of the window; the issuances of a place in a seed
  are the ones the account could have read that month.
- An issuance is a cycle of the Point Forecast Matrices with the Zone Forecast Product issued with them. An office's
  updates of the Zone Forecast Product between two matrices (Denver/Boulder's early-morning and evening updates, for
  example) carry no forecast hours and are not issuances of their own, so at the clock the latest Denver/Boulder
  issuance is the one of 11:49 AM, whose first period is the published "Rest of Today".
- The Colorado agency publishes air-quality categories without an index; they are kept as categories.
- On the evening of 30 April 2025 the archive holds no San Francisco Bay Area matrices after 03:09 PDT, so that seed
  opens without a current forecast for the Bay Area places.
