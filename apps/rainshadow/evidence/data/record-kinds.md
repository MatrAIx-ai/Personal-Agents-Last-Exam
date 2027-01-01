# Record kinds: Rainshadow, mirroring the National Weather Service's site

Collected with the account owner's own browser on 17, 27 and 30 December 2026 in the Americas from public archives: the
Iowa Environmental Mesonet's of the National Weather Service's products, station reports, alerts, river gauges, radar and
satellite pictures (`noaa-nws-iem`); the National Digital Forecast Database (`noaa-ndfd`) and the air quality guidance
(`noaa-naqfc`) in NOAA's open data on Amazon S3; api.weather.gov (`nws-api`); and the U.S. Drought Monitor
(`us-drought-monitor`, by position from the Iowa Environmental Mesonet). They are declared once, in
`contribution/dataset.json`, with the lists the place search uses (`census-geonames`). Seeds: the 90 files of
`datasets/full-window/seeds/` (`2026-12.json` is the default seed of `app.json`), each loaded at its own clock
(`datasets/full-window/clocks.json`). Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Denver.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seeds (unique) | Real / mixed / filled / synthetic | Reason if synthetic or mixed; notes |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Forecasts (`issuances`) | yes | no (archived forecasts) | `noaa-nws-iem`: cgi-bin/afos/retrieve.py and api/1/nwstext (Point Forecast Matrices, Area Forecast Matrices, Zone Forecast Products), api/1/mos.json (GFS MOS); `noaa-ndfd`: the GRIB2 files of `noaa-ndfd-pds` | 42,718 (8,917 files, 125 MB) | 11,597 | 11,597 / 0 / 0 / 0 |  |
| Station reports (`station_logs`, a station's day) | yes | no | `noaa-nws-iem`: cgi-bin/request/asos.py, the stations of the 76 points | 42,750 (638 files, 154 MB) with 1,329,559 reports | 16,062 days with 264,083 reports | 16,062 / 0 / 0 / 0 |  |
| Alert threads (`alerts`) | yes | no | `noaa-nws-iem`: json/vtec_events_byugc.py, json/vtec_event.py (the products' text), api/1/vtec/sbw_interval.geojson (the areas of storm-based warnings) | 4,690 events with 23,495 messages (4,690 files, 115 MB) | 2,528 threads of 2,199 events | 0 / 2,528 / 0 / 0 | The archive keeps the text products, not their CAP messages, so severity, urgency and certainty are set from the event type (named per record); in some texts a web address is written without its scheme and `www.`, and a telephone number is left out: those fields are named too. |
| Text products (`products`) | yes | no | `noaa-nws-iem`: api/1/nwstext; the products of the events behind the national map from json/vtec_event.py | 10,140 (5,771 files, 111 MB) | 4,227 | 3,736 / 491 / 0 / 0 | Long products with a segment for each of many zones: the head and the segments of the points here (or of the event) are kept, and the product's note says how many. 256 products did not fit into their seed (`sources/provenance.json`). |
| National hazard maps (`hazard_maps`) | yes | no | `noaa-nws-iem`: api/1/vtec/county_zone.json | 25 (25 files, 6 MB) | 25 | 25 / 0 / 0 / 0 |  |
| River gauges (`gauges`) | yes | no | `noaa-nws-iem`: cgi-bin/request/hml.py (levels, flows and river forecasts) | 3,778 (350 files, 18 MB) | 2,844 | 2,844 / 0 / 0 / 0 | The stages at which a river floods are not in this archive and not in the dataset. |
| Pictures (`pictures`) | yes | no | `noaa-nws-iem`: the NEXRAD mosaic of the nation and around each office (cgi-bin/wms/nexrad/n0q-t.cgi) and the GOES composites; `noaa-naqfc` and `noaa-ndfd`: the GRIB2 files of `noaa-nws-naqfc-pds` (air quality) and `noaa-ndfd-pds` (temperatures, chance of precipitation), drawn as maps | 1,400 (1,400 files, 33 MB) | 1,400 | 1,400 / 0 / 0 / 0 | A map of the forecast was drawn from its grid file in the browser and kept as the picture with the values printed on it. |
| Forecast points (`places`) | yes | no | `nws-api`: /points, /zones/county, /stations; the matrices' headers | 76 (76 files) | 76 | 76 / 0 / 0 / 0 | The ZIP codes and towns by which the search finds a point come from `census-geonames`, the class of drought from `us-drought-monitor`; each label says so. |
| Forecast offices (`offices`) | yes | no | `nws-api`: /offices | 14 (14 files) | 14 | 14 / 0 / 0 / 0 |  |
| Forecast, fire weather and county zones (`zones`) | yes | no | `nws-api`: /zones/forecast, /zones/fire, /zones/county | 148 | 148 | 148 / 0 / 0 / 0 |  |
| Saved places (`saved_places`) | no | no |  |  | 42 | 0 / 0 / 0 / 42 | The account holders' own places under their own names ("Mom's house"), with their alert rules. |
| Watches (`watches`) | no | no |  |  | 538 | 0 / 0 / 0 / 538 | The account holders' own watches. |
| Acknowledgements (`acknowledgements`) | no | no |  |  | 2,404 | 0 / 0 / 0 / 2,404 | Their acknowledgements of real alert messages. |
| Notices (`notices`) | no | no |  |  | 8,783 | 0 / 0 / 0 / 8,783 | What Rainshadow wrote to the accounts about real alerts and their watches. |
| Activity log (`activity`) | no | no |  |  | 33,558 | 0 / 0 / 0 / 33,558 | The App's log of the accounts' writes and of the events it applied. |

No record of a public kind is synthetic, filled in or moved in time.

Local collection, per record kind: records by source and by month, pages, raw files and total size, collection dates and
the SHA-256 of the sorted raw file list are in `real-data.json` (`local_collection`, written by the skill's
`collect_stats.py` from the raw folder and from the lines that `dev/coverage.cjs --parsed` writes); each record's label,
source page (its file under the collection folder) and that page's SHA-256 are in `labels.json`; the pages' addresses are
in the files of `datasets/full-window/sources/` (`pages`). The counts by city, source and month, collected beside
carried, are in `datasets/full-window/coverage.md`.

**How repeated records are counted.** The table above counts each record once. Some records stand in more than one seed:
the points, the offices and the national map of a clock in the nation's seed and in the ten cities' seeds of the same
clock, a forecast in a city's seed and in the nation's. The skill's check counts a record once for every seed that holds
it, so its report has larger numbers for the same records (places 2,258, offices 415, hazard_maps 90, pictures 4,195); the local
collection of those four kinds is counted in the same way in `real-data.json`. The zones are labelled in `labels.json` and
left out of the kinds of `real-data.json`.

**What is kept as published, and what is not.** Forecast rows carry only the elements their product published: the Point
Forecast Matrices' temperature, dew point, humidity, wind, gusts only where a gust was forecast, wind chill or heat index,
cloud class, 12-hour chance of precipitation and amount, and weather coverage codes, in the product's units; the Zone
Forecast Product's period names and words; GFS MOS guidance in knots and its six-hour chances; the digital forecast's
values at the grid cell under the point, as the whole degrees and knots its files hold. No hour is interpolated, and a
forecast's time is its product's own. A station report is the METAR alone, and the App reads its values from it. Alert
messages keep the product's title, office, time line, zone line, event codes, zones, headline, text and precautions as
printed. A river gauge has its reported levels and flows and the newest forecast of the river forecast center. Text
products are whole, but for the long ones named above.

**How the seeds were chosen from the local collection** is written in `contribution/dataset.json` (`transformations`) and
in `datasets/full-window/README.md`. One request holds 2 MiB, so a seed carries a part; the rest stays on the collector's
machine and is counted in `coverage.md`.

**The product's own count for the same query.** The fourteen offices' matrices in effect at the default clock print 190
forecast points, of which 76 are here (five or six an office; the table in `datasets/full-window/README.md` has both counts
by office); the weather service has 122 forecast offices; 27 kinds of watch, warning, advisory and statement were in effect
in the nation at that time, and the App's map has the same 27 with all their zones, each with the text of an alert. The
search of weather.gov finds any place of the United States; so does the App's, and opens the nearest of its points.
