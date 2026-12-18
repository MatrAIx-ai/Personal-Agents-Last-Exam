# Record kinds: Rainshadow, mirroring the National Weather Service's forecast site (with AirNow)

Collected: 17 December 2026 in the Americas (18 December, UTC), with the account owner's own browser, from the Iowa
Environmental Mesonet's archive of National Weather Service products and station reports (`noaa-nws-iem`),
api.weather.gov (`nws-api`) and AirNow's public files (`epa-airnow`); the sources are declared once, in
`contribution/dataset.json`. Seeds: the 25 files of `datasets/full-window/seeds/` (a month each; `2026-12.json` is the
default seed of `app.json`), each loaded at its own clock (`datasets/full-window/clocks.json`).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Denver (the account's).

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seeds (unique) | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Forecast issuances (`issuances`) | yes | no (archived forecasts) | `noaa-nws-iem`: api/1/nwstext (Point Forecast Matrices, Zone Forecast Products), api/1/mos.json (GFS MOS); `epa-airnow`: files.airnowtech.org reportingarea.dat | 891 (482 files, 13.5 MB) | 588 | 383 / 187 / 0 / 18 | Mixed: AirNow forecasts, because AirNow publishes the issue date and not its time (the time of day, 10:00 local, is the dataset's). Synthetic: the 18 issuances after the collection (18 to 31 December 2026), which no source had. |
| Observations (`observations`) | yes | no | `noaa-nws-iem`: cgi-bin/request/asos.py, the stations KGNB, KBJC, KCCU, KSFO, KOAK, KLVK | 172,401 (141 files, 30.1 MB) | 6,628 | 6,622 / 0 / 0 / 6 | Synthetic: 6 reports after the collection. |
| Alert threads (`alerts`) | yes | no | `noaa-nws-iem`: json/vtec_events_byugc.py and json/vtec_event.py (the products' text) | 2,745 messages (429 files, 8.5 MB) | 520 threads | 0 / 516 / 0 / 4 | Mixed: the archive keeps the text products, not their CAP messages, so severity, urgency and certainty are set from the event type (named per record); where a product's text held a web address, its scheme and `www.` are removed and that field is named too. Synthetic: 4 threads after the collection. |
| Forecast points (`places`) | yes | no | `nws-api`: /points, /zones/county, /stations; the Point Forecast Matrices' headers | 6 | 6 (in every seed) | 6 / 0 / 0 / 0 | |
| Forecast and fire-weather zones (`zones`) | yes | no | `nws-api`: /zones/forecast, /zones/fire | 11 | 11 (in every seed) | 11 / 0 / 0 / 0 | |
| Saved places (`saved_places`) | no | no | | | 4 | 0 / 0 / 0 / 4 | The household's own places under its own names ("Mom's house"), with its alert rules. |
| Watches (`watches`) | no | no | | | 36 | 0 / 0 / 0 / 36 | The household's own watches. |
| Acknowledgements (`acknowledgements`) | no | no | | | 48 | 0 / 0 / 0 / 48 | The household's acknowledgements of real alert messages. |
| Notices (`notices`) | no | no | | | 898 | 0 / 0 / 0 / 898 | What Rainshadow wrote to the account about real alerts and its watches. |
| Activity log (`activity`) | no | no | | | 4,344 | 0 / 0 / 0 / 4,344 | The App's log of the account's writes and of the events it applied. |

Local collection, per record kind: records by source and by month, pages, raw files and total size, collection dates
and the SHA-256 of the sorted raw file list are in `real-data.json` (`local_collection`, written by the skill's
`collect_stats.py` from the raw folder and its parsed file); each record's label, source page (its file under the
collection folder) and that page's SHA-256 are in `labels.json`; the pages' addresses are in
`datasets/full-window/sources/noaa-records.json.gz` (`pages`).

The places and zones are public reference records that every seed repeats: they are labelled in `labels.json` but
left out of the kinds of `real-data.json`, whose check counts a record once per seed that holds it.

What is kept as published, and what is not. Forecast rows carry only the elements their product published, in its
units: the Point Forecast Matrices' three-hourly temperature, dew point, humidity, wind (direction and speed),
gusts only where a gust was forecast, wind chill or heat index, cloud category, 12-hour chance of precipitation and
amount, and weather coverage codes; the Zone Forecast Product's period names and words; GFS MOS guidance in knots
and its six-hour chances. No hour is interpolated, no value is converted or copied into another, and an issuance's
time is its product's own. Observations keep the station's report (the METAR text with it). Alert messages keep
the product's title, office, time line, zones line, headline, text and precautions as printed.

How the seeds were chosen from the local collection: every alert thread of the eight public zones (COZ032, COZ033,
COZ034, COZ039, CAZ508, CAZ509, CAZ510, CAZ515) and the three fire zones of the points; the forecast issuances
the account's timeline asked for (every point's latest forecast office issuance on the evening each monthly seed
is loaded, and GFS MOS's in June and July 2025, when the account read it by default; the forecast in effect for
each watch; a fortnightly forecast for Rocky Mountain Airport; every issuance of the last week before the clock and
GFS MOS daily in that week; AirNow forecasts for the Bay Area daily then and weekly or fortnightly before); and per station the noon report of every day, every report of 15 to 17
December 2026, hourly reports for 14 to 20 November and 11 to 14 December 2026, and reports around each watch
window. Each seed holds its month and stays under 2 MiB (the largest, `2026-12.json`, is 1,789,589 bytes).
`dev/dataset.cjs` makes the choice and `datasets/full-window/README.md` states it.

The product's own count for the same query: the NWS archive holds 347 VTEC events for the eight public zones and
82 for the three fire-weather zones from 1 January 2025 to the collection (all 429 are threads here, split by zone
group where a product treated its zones apart), two Point Forecast Matrices a day from Denver/Boulder and about five a day
from San Francisco for each point, and a report every 20 minutes to an hour at each station.

Advisory notes and exceptions: December 2026 holds 18 synthetic issuances, 6 synthetic observations and 4 synthetic
alert threads, the days after the collection (18 to 31 December), which no source had; the account's story
continues there. Alert threads are all mixed, for the CAP fields named above. Air-quality forecasts come from AirNow
for the Bay Area agencies; the Colorado agency publishes categories without an index, which are kept as categories.
The full-window coverage is in `datasets/full-window/coverage.md`; loading every seed through the public runtime
is `tests/dataset.integration.cjs`.
