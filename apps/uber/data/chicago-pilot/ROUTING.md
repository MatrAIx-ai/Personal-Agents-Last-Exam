# Chicago access review and provisional route dataset

Current runtime data: [2026-12-14 access revision](revisions/2026-12-14/REVIEW.md), 68 active places and 4,556 directed routes. The original 75-place files and the December 8 audit below are retained as historical evidence.

This stage checks mapped entrance associations and street frontage, then computes road routes for the 75 candidate places. It is a reproducible **simulation-data preparation**, not confirmation of official Uber pickup points or legal curb stopping.

## Delivered results

| Check | Result |
| --- | ---: |
| Candidate places examined | 75 |
| Linked mapped entrances | 18: 10 building entrances and 8 station entrances |
| Places without a linked mapped entrance | 57 |
| Provisional surface-road endpoints | 75 |
| Endpoint road matches the supplied address street | 66 |
| Directed origin/destination pairs, excluding self trips | 5,550 |
| Successfully routed pairs | 5,550 |
| Unordered pairs with different forward/reverse distance or duration | 2,716 of 2,775 |
| Route geometries near the buffered extract boundary | 0 |

Distances range from 9.9 m to 16,654.6 m. Baseline durations range from 0.6 s to 1,186.2 s. Very short routes connect nearby candidate destinations; this is driving time alone, not the complete booking/pickup experience. Do not silently add waiting or walking time to this field. The approach gap is a straight-line diagnostic (maximum 100.0 m), not a verified pedestrian route.

All places and routes remain `bookable: false`. Finding a route does not approve the corresponding entrance or curb. The validation report passes the declared data-integrity checks; it does not certify physical accessibility or the finished environment.

## Files to inspect

- `locations.access.review.csv`: one review row per place, including entrance evidence, road, approach gap and unresolved flags.
- `locations.access.json`: detailed associations, source links, provisional road endpoints and venue notes. OSM entrance coordinates and projected road coordinates remain separate.
- `access-evidence.json`: the selected OSM objects and road-node membership needed to audit associations without downloading the large source files again.
- `access-points.geojson`: original POIs, entrance/fallback anchors and simulated road points for GIS inspection; this is not a basemap.
- `routes.provisional.jsonl`: one row per directed pair, with `distance_m`, `baseline_duration_s`, full `polyline6` geometry and the OSRM optimization weight. A route's geometry is decoded as longitude/latitude pairs after reading polyline's latitude/longitude deltas.
- `routes.manifest.json`: engine identity, profile, network/source/output hashes and limitations.
- `routes.validation.json`: integrity-check results.
- `access-notes.json`: focused checks against official venue/transport sources, with review dates.

The original shortlist remains unchanged in `locations.candidates.json`; the access review is a separate derived dataset.

## How entrance and frontage checks work

For a mapped building, use a usable entrance node on the building footprint. For a POI node inside a mapped building, preserve that containment association; a shared building entrance is not automatically the exact tenant entrance. For rail stations, require the station and entrance to belong to the same OSM `public_transport=stop_area` relation. Exit-only gates, emergency doors, toll booths, turnstiles, explicitly private access and non-ground-level entrances are excluded.

The station review corrected platform-center anchoring. For example, California on the Pink Line now anchors to a stop-area entrance near South California Avenue instead of an automatically selected South Fairfield Avenue point. 35th-Bronzeville-IIT now uses an associated ground-level entrance and East 35th Street. [CTA's station page](https://www.transitchicago.com/station/35gr/) corroborates the station address; it does not establish curb stopping permission.

If no linked entrance is found, the original POI coordinate remains an **unverified fallback anchor**. The script asks the local OSRM instance for up to 40 nearby road segments and checks each against source OSM road-node membership. It excludes motorway/trunk/link roads, bridges, tunnels, nonzero layers, private/prohibited/conditional access, alleys, parking aisles and emergency access roads. It prefers an address-street match among eligible candidates within 150 m. Public-looking road tags are not proof of current stopping rules.

The retained endpoint is a projected **road-center** point for simulation. No imaginary curb offset or unsupported walking route is fabricated. Both pickup and drop-off currently use the same provisional endpoint; approach-side, curb-side and directional pickup constraints require a later reviewed model.

## Exceptions that remain open

- **57 places lack a linked mapped entrance.** These need venue/entrance review or explicit acceptance of a synthetic entrance model before booking is enabled.
- **9 endpoints do not match, or lack, an address street.** Three places lack street-address tags; several others snap to driveways or adjacent streets. Inspect the CSV rather than treating them as automatically correct.
- **3 approach gaps exceed 75 m:** Sable at Navy Pier (100.0 m), Saint Joseph Hospital (91.6 m), and Museum Campus/11th Street (96.8 m). These distances do not prove a walkable connection.
- **Navy Pier has designated rideshare areas.** Sable, Lirica and the stained-glass gallery require coordinate review against those areas. [The venue's transport page](https://navypier.com/plan-your-visit/getting-here-and-parking/public-transportation/) identifies the west entrance and middle/east parking circles. Generic road snapping cannot certify one of those locations.
- **Water Tower Place:** [the venue's parking page](https://www.shopwatertower.com/parking) identifies garage access on East Chestnut Street. That does not validate the selected East Pearson Street point as a passenger entrance or rideshare stop.
- **Museum Campus/11th Street and Clybourn** have no usable entrance association in the inspected stop-area data and retain unverified fallback anchors.

These groups overlap. All 75 still lack verification of legal curb stopping and pedestrian connection. No field inspection was performed.

## Reproduce the road graph and fixtures

Requirements: Python 3, curl, Docker, and the pinned OSRM image. Commands below run from the repository root. No model API, Uber account or public routing API is used.

The three Overpass query files freeze the requested OSM date at `2026-12-07T22:11:37Z`. The buffered routing rectangle is west -87.76, south 41.78, east -87.53, north 42.00. It extends beyond the POI selection area. The extract includes 483,712 nodes, 179,657 ways and 1,327 relations; OSRM uses the supported car-accessible subset and supported turn restrictions. It does not claim to handle every conditional restriction, closure or local rule.

```sh
mkdir -p .artifacts/uber/chicago-pilot
curl --fail --show-error --silent --location --get --max-time 210 \
  --user-agent 'PALE-Uber-Pilot/0.1 (offline data preparation)' \
  --data-urlencode data@apps/uber/data/chicago-pilot/driving-network.overpassql \
  https://maps.vk.com/osm/tools/overpass/api/interpreter \
  --output .artifacts/uber/chicago-pilot/chicago.osm
curl --fail --show-error --silent --location --get --max-time 150 \
  --user-agent 'PALE-Uber-Pilot/0.1 (offline data preparation)' \
  --data-urlencode data@apps/uber/data/chicago-pilot/entrances.overpassql \
  https://maps.vk.com/osm/tools/overpass/api/interpreter \
  --output .artifacts/uber/chicago-pilot/entrances.json
curl --fail --show-error --silent --location --get --max-time 90 \
  --user-agent 'PALE-Uber-Pilot/0.1 (offline data preparation)' \
  --data-urlencode data@apps/uber/data/chicago-pilot/station-access.overpassql \
  https://maps.vk.com/osm/tools/overpass/api/interpreter \
  --output .artifacts/uber/chicago-pilot/station-access.json
sh apps/uber/scripts/prepare-chicago-network.sh build
sh apps/uber/scripts/prepare-chicago-network.sh serve
```

The server binds only to `127.0.0.1:5057`; allow it to finish loading before the next commands. Stop or choose a different port if that port belongs to another service; do not replace an unrelated container. The container name is `pale-uber-chicago-routing`.

```sh
python3 apps/uber/scripts/chicago-routing.py review
python3 apps/uber/scripts/chicago-routing.py routes
python3 apps/uber/scripts/validate-chicago-routes.py
python3 -m unittest discover -s apps/uber/tests -p 'test_*.py'
docker stop pale-uber-chicago-routing
```

The image is OSRM v5.27.1 pinned by digest `sha256:855614a38f464b0558a2ad6eaa7cb8c139f39887da9b38b485ce453c6e6e6124`. Use its bundled `car.lua`, then `osrm-partition`, `osrm-customize`, and `osrm-routed --algorithm mld`. Route requests carry graph-specific endpoint hints, a 5 m resnap radius, full geometry and no alternatives. The default profile optimizes its routability weight; the duration is the static time for that selected route, not necessarily the mathematically minimum duration or a live Uber estimate.

Raw downloads and derived OSRM graph files remain in ignored `.artifacts/uber/chicago-pilot/`. Preserve/archive those exact inputs for final delivery; a later historical query need not produce byte-identical transport metadata. Source hashes in the manifest identify the inputs actually used. Derived route and access files are retained in the App preparation directory. No basemap tiles have been downloaded.

## Validation performed

The offline validator checks complete unique directed pairs, hashes, entrance membership or containment, road-segment membership, eligible surface-road tags, finite nonnegative distances/times, geometry endpoints within 5 m, geometry length within 1% or 5 m, absence of zero-length routes and implausible mean speeds, and no route vertices within the outer 0.01-degree strip of the routing rectangle. The spherical straight-line comparison allows 0.2% plus 2 m for differences from OSRM's distance model and coordinate rounding.

Five unit tests cover excluded roads, acceptable surface roads, exit/private/elevated entrance rejection, building containment and refusal to send bulk routes to a public endpoint. Browser behavior and Uber App/runtime integration have not been implemented or tested in this stage.

OSM-derived data remains ODbL-1.0 with attribution © OpenStreetMap contributors; code follows the repository license.
