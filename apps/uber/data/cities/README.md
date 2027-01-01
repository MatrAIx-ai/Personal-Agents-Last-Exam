# Ten bounded city pilots

The public data consists of dated OpenStreetMap places and road networks. Each city has a separate runtime seed and synthetic rider history. Only provisional endpoints are available. The ten pilots cover 614 endpoints and 37,244 directed routes.

| City and launcher ID | Service area | Places | Directed routes | OSM snapshot |
| --- | --- | ---: | ---: | --- |
| Chicago (`chicago`) | Central Chicago | 68 | 4,556 | 2026-12-07T22:11:37Z |
| New York (`new-york`) | Midtown Manhattan | 55 | 2,970 | 2026-12-12T00:00:00Z |
| Los Angeles (`los-angeles`) | Downtown Los Angeles | 57 | 3,192 | 2026-12-12T00:00:00Z |
| San Francisco (`san-francisco`) | Downtown and central San Francisco | 59 | 3,422 | 2026-12-12T00:00:00Z |
| Seattle (`seattle`) | Downtown and South Lake Union | 57 | 3,192 | 2026-12-12T00:00:00Z |
| Boston (`boston`) | Back Bay, downtown and North End | 65 | 4,160 | 2026-12-30T21:21:26Z |
| Washington, DC (`washington-dc`) | Downtown, National Mall and Dupont Circle | 64 | 4,032 | 2026-12-26T00:00:00Z |
| Miami (`miami`) | Downtown, Brickell and Wynwood | 63 | 3,906 | 2026-12-26T00:00:00Z |
| Dallas (`dallas`) | Downtown, Uptown and Deep Ellum | 62 | 3,782 | 2026-12-26T00:00:00Z |
| Atlanta (`atlanta`) | Downtown and Midtown | 64 | 4,032 | 2026-12-30T21:21:26Z |

The original four PBF pilots targeted 60 candidates each. Five additional pilots targeted 66 candidates each selected by category quotas and spatial spread: hotels, dining, retail, culture, healthcare, transit and civic destinations. OSM node/way names identify candidates; relation POIs are omitted from this first offline extractor. The sample does not cover the entire city. Airports, arbitrary addresses and intercity rides are excluded.

## Confidence and exclusions

Every new-city venue identity, tenant entrance, pedestrian connection and legal stopping position still needs manual review. A linked OSM entrance means building or station membership was checked; it is not an official Uber pickup point. Places without linked entrances use a provisional POI anchor snapped to an eligible nearby surface road, at most 150 m away. Source endpoints remain non-bookable; the simulator explicitly opts them in.

`locations.excluded.json` records unresolved road endpoints, shared endpoints within 5 m, and disconnected endpoints. New York also retains `connectivity-exclusions.json` with failed directed pairs and its deterministic exclusion rule. Failed routes are never replaced by straight-line estimates. Every pair among active endpoints has a directed OSRM route; reverse distance and time may differ.

## Artifact index

Each new city directory contains:

- `area.json`: service/routing bounds, category targets and exclusions.
- `collection.json`: BBBike or Geofabrik URL, PBF hash, replication timestamp, extraction method and derived raw-file hashes.
- `locations.candidates.json` and CSV: sampled source identities, coordinates and review status.
- `locations.access.json`, `access-evidence.json`, `locations.excluded.json`: provisional endpoints, retained source objects/road segments, and quarantine reasons.
- `routes.provisional.jsonl`, `routes.manifest.json`, `routes.validation.json`: geometries, distance/static duration, pinned OSRM image, hashes and offline checks.
- `seed.json`, `build-report.json`: runtime data and build summary.
- `history/`: independent 2025–2026 synthetic history, coverage and integrity manifest.

Graphics are in `gui/maps/CITY/`; no online map request is needed at runtime. The `.overpassql` files explicitly state they were not executed: they are adapter audit notes for the existing access reviewer. The actual extraction recipe is `scripts/collect-city-pbf.py`.

## Run and verify

```sh
node apps/uber/scripts/serve.cjs --city new-york --history builtin --run ny-demo
node apps/uber/tests/cities.test.cjs
node apps/uber/tests/cities-integration.cjs
python3 apps/uber/scripts/validate-city-routes.py --city new-york
```

Use another city ID for an independent run. An existing run cannot be reopened as another city. GUI dates and MCP month filters use the selected city's timezone, including daylight saving time. `uber.cities.list` lists cities and the current run's city; it does not mutate the account. City selection is an operator launch option, with no in-page switch that replaces history.

Each city has 336 synthetic trips and 312 receipts with city-specific provenance. All cities share the current authored Standard fare and pickup ETA rules. Prices, dispatch and account histories are simulation assumptions, not observed local Uber behavior. These are independent accounts using the same rider template, not one combined nationwide history.

## Rebuild a source snapshot

Normal installation uses included data and needs neither Docker nor pyosmium. Data builders require the pinned OSRM container, Python with `osmium==4.2.0`, Node, and a retained PBF matching `collection.json`. Public download URLs are mutable; a later download creates a new snapshot unless its SHA-256 matches.

```sh
python3 -m venv .artifacts/uber/osm-tools
.artifacts/uber/osm-tools/bin/pip install osmium==4.2.0
# Place the verified PBF at .artifacts/uber/cities/new-york/source.osm.pbf.
.artifacts/uber/osm-tools/bin/python apps/uber/scripts/collect-city-pbf.py new-york
python3 apps/uber/scripts/build-city.py new-york
# Regenerate every city's history after changing the shared registry.
node apps/uber/scripts/generate-history.cjs --city new-york
```

Run publication sequentially: builders update a shared registry. `--reuse-graph` is only for a graph built from the same retained source using the pinned image. The extractor retains complete road-node references and related turn restrictions. Offline validation checks hashes, entrance associations, road eligibility, pair completeness, endpoint geometry, length agreement, implausible speed, zero-length routes and extract-boundary proximity. It does not independently verify every traffic rule or historical road availability.

Sources include [Geofabrik](https://download.geofabrik.de/north-america/us.html), [BBBike city downloads](https://download.bbbike.org/osm/bbbike/), [OpenStreetMap attribution and ODbL](https://www.openstreetmap.org/copyright). Geographic derivatives remain © OpenStreetMap contributors, ODbL-1.0. Code is MIT; synthetic history explicitly identifies its source kind and geographic attribution.
