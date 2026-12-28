# Record kinds: Rainshadow, mirroring the National Weather Service's site (with AirNow)

Collected with the account owner's own browser: on 17 December 2026 in the Americas (18 December, UTC) the account's six
forecast points over the whole window, and on 27 December 2026, in two rounds, the 52 points of ten offices at every
seed's clock. The sources are the Iowa Environmental Mesonet's archive of National Weather Service products, station
reports, hazards, radar and satellite pictures (`noaa-nws-iem`), api.weather.gov (`nws-api`), AirNow's public files
(`epa-airnow`) and the U.S. Drought Monitor (`us-drought-monitor`, by position from the Iowa Environmental Mesonet);
they are declared once, in `contribution/dataset.json`, with the lists the place search uses (`census-geonames`). Seeds:
the 25 files of `datasets/full-window/seeds/` (a month each; `2026-12.json` is the default seed of `app.json`), each
loaded at its own clock (`datasets/full-window/clocks.json`).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Denver (the account's).

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seeds (unique) | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Forecast issuances (`issuances`) | yes | no (archived forecasts) | `noaa-nws-iem`: api/1/nwstext (Point Forecast Matrices, Zone Forecast Products), api/1/mos.json (GFS MOS); `epa-airnow`: files.airnowtech.org reportingarea.dat | 1,995 (674 files, 18.8 MB) | 1,695 | 1,490 / 187 / 0 / 18 | Mixed: AirNow forecasts, because AirNow publishes the issue date and not its time (the time of day, 10:00 local, is the dataset's). Synthetic: the 18 issuances after the collection (18 to 31 December 2026), which no source had. |
| Observations (`observations`) | yes | no | `noaa-nws-iem`: cgi-bin/request/asos.py, the stations of the 52 points | 216,318 (191 files, 34.6 MB) | 14,731 | 14,725 / 0 / 0 / 6 | Synthetic: 6 reports after the collection. |
| Alert threads (`alerts`) | yes | no | `noaa-nws-iem`: json/vtec_events_byugc.py, api/1/vtec/county_zone.json, json/vtec_event.py (the products' text) | 3,439 messages (534 files, 13.2 MB) | 669 threads (3,445 messages) | 0 / 665 / 0 / 4 | Mixed: the archive keeps the text products, not their CAP messages, so severity, urgency and certainty are set from the event type (named per record); where a product's text held a web address, its scheme and `www.` are removed and that field is named too. Synthetic: 4 threads (6 messages) after the collection. |
| Text products (`products`) | yes | no | `noaa-nws-iem`: api/1/nwstext | 2,892 (2,892 files, 25.3 MB) | 2,872 | 2,521 / 351 / 0 / 0 | Mixed: the fire weather forecasts, cut to the discussion, the outlook and the segments of the points here, and the coastal waters forecasts of five offices, cut to the synopsis and the waters beside the points (each product's note says how many of its segments), a web address in them written without its scheme. 20 products of November 2026 and 7 of the default seed's clock were collected and did not fit into the request (`sources/provenance.json`). |
| National hazard maps (`hazard_maps`) | yes | no | `noaa-nws-iem`: api/1/vtec/county_zone.json | 24 (24 files, 5.7 MB) | 24 | 24 / 0 / 0 / 0 | |
| Pictures (`pictures`) | yes | no | `noaa-nws-iem`: the NEXRAD mosaic (cgi-bin/wms/nexrad/n0q-t.cgi) and the GOES composites of its archive | 48 (48 files, 4.9 MB) | 48 | 48 / 0 / 0 / 0 | |
| Forecast points (`places`) | yes | no | `nws-api`: /points, /zones/county, /stations; the Point Forecast Matrices' headers | 52 (52 files) | 52 (in every seed) | 52 / 0 / 0 / 0 | The ZIP codes and towns by which the search finds a point come from `census-geonames`, the class of drought from `us-drought-monitor` (52 files of weekly values); each label says so. |
| Forecast offices (`offices`) | yes | no | `nws-api`: /offices | 10 (10 files) | 10 (in every seed) | 10 / 0 / 0 / 0 | |
| Forecast, fire weather and county zones (`zones`) | yes | no | `nws-api`: /zones/forecast, /zones/fire, /zones/county | 109 | 109 (in every seed) | 109 / 0 / 0 / 0 | |
| Saved places (`saved_places`) | no | no | | | 4 | 0 / 0 / 0 / 4 | The household's own places under its own names ("Mom's house"), with its alert rules. |
| Watches (`watches`) | no | no | | | 36 | 0 / 0 / 0 / 36 | The household's own watches. |
| Acknowledgements (`acknowledgements`) | no | no | | | 48 | 0 / 0 / 0 / 48 | The household's acknowledgements of real alert messages. |
| Notices (`notices`) | no | no | | | 898 | 0 / 0 / 0 / 898 | What Rainshadow wrote to the account about real alerts and its watches. |
| Activity log (`activity`) | no | no | | | 4,347 | 0 / 0 / 0 / 4,347 | The App's log of the account's writes and of the events it applied. |

Local collection, per record kind: records by source and by month, pages, raw files and total size, collection dates
and the SHA-256 of the sorted raw file list are in `real-data.json` (`local_collection`, written by the skill's
`collect_stats.py` from the raw folder and its parsed file); each record's label, source page (its file under the
collection folder) and that page's SHA-256 are in `labels.json`; the pages' addresses are in the two files of
`datasets/full-window/sources/` (`pages`).

**How repeated records are counted.** The table above counts each record once. Some records stand in more than one seed:
the last days of a month in two; the last GFS MOS runs of summer 2025, that source's newest until November 2026, in the
seeds between; the ten offices and 52 points in all 25; and in `2026-12-late.json` what the account needs of 17 December.
The skill's check counts a record once for every seed that holds it, so its report has larger numbers for the same
records: issuances 1,840, observations 15,046, alert threads 699, products 2,989, hazard maps 25, pictures 50, points
1,300, offices 250, saved places 63, watches 39. The local collection of the offices, points, products, hazard maps and
pictures is counted in the same way in `real-data.json`. The zones are labelled in `labels.json` and left out of the kinds
of `real-data.json`.

What is kept as published, and what is not. Forecast rows carry only the elements their product published, in its units:
the Point Forecast Matrices' three-hourly and then six-hourly temperature, dew point, humidity, wind (direction and
speed), gusts only where a gust was forecast, wind chill or heat index, cloud class, 12-hour chance of precipitation and
amount, and weather coverage codes; the Zone Forecast Product's period names and words; GFS MOS guidance in knots and
its six-hour chances. No hour is interpolated, no value is converted or copied into another, and an issuance's time is
its product's own. A forecast's hours are stored as the lines the matrices print. An observation is the station's report
(METAR) alone, and the App reads its values from it. Alert messages keep the product's title, office, time line, zone
line, event codes, zones, headline, text and precautions as printed. Text products are whole, but for the fire weather
and coastal waters forecasts named above.

How the seeds were chosen from the local collection. For all 52 points the same rule holds at every clock: the matrices
and the zone forecast in effect; the station's hourly reports before the clock (24 hours in the default seed, six in the
others, to stay under the size of one request); every VTEC event in effect or announced for the points' zones and
counties; each office's and each national center's newest product of each type collected, in a fixed order while the
seed has room; the class of drought; the nation's hazard map and the two pictures. For the account's six points besides:
every alert thread of the eight public zones (COZ032, COZ033, COZ034, COZ039, CAZ508, CAZ509, CAZ510, CAZ515) and the
three fire zones; the issuances the account's timeline asked for (the forecast in effect for each watch; a fortnightly
forecast for Rocky Mountain Airport; every issuance of the last week before the clock and GFS MOS daily in that week;
GFS MOS on the evenings of June and July 2025, when the account read it by default; AirNow forecasts for the Bay Area
daily then and weekly or fortnightly before); and per station the noon report of every day, every report of 15 to 17
December 2026, hourly reports for 14 to 20 November and 11 to 14 December 2026, and reports around each watch window.
Each seed stays under 2 MiB (the largest, `2026-11.json`, is 2,080,227 bytes). `dev/dataset.cjs` makes the choice and
`datasets/full-window/README.md` states it.

The product's own count for the same query: the ten offices' matrices in effect at the default clock print 146 forecast
points, of which 52 are here (five or six an office; the table in `datasets/full-window/README.md` has both counts by
office); the weather service has 122 forecast offices; 27 kinds of watch, warning, advisory and statement were in effect
in the nation at that time, and the App's map has the same 27 with all their zones. Each office's list of text products
has 11 to 21 at that clock, of seven to twelve types (nine of five types in the leanest of the other seeds); the
selectors on seven offices' own pages of weather.gov listed 11 to 28 on 27 December 2026 (the same table). For the
account's eleven zones the archive holds 429 VTEC events from 1 January 2025 to the first collection, all of them here.

Advisory notes and exceptions: the check notes that the observations of the seeds are spread over the points differently
from the local collection (33 %). The first collection holds every report of two years for six stations and the second a
day before each clock for the others; the seeds take hourly reports around the clocks for all, so the six weigh less
there. December 2026 holds 18 synthetic issuances, 6 synthetic observations and 4 synthetic alert threads, the days
after the collection (18 to 31 December), which no source had; the account's story continues there. Alert threads are
all mixed, for the CAP fields named above. The days for which an agency gave AirNow a category without an index are left
out, among them every forecast of the Denver-Boulder area. The full-window coverage is in
`datasets/full-window/coverage.md`; loading every seed through the public runtime is `tests/dataset.integration.cjs`.