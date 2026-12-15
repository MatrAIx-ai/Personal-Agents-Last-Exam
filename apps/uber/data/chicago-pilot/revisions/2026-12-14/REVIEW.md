# Chicago place and route revision: 2026-12-14

This revision addresses the previous review's 20 high-priority records in order: place identity, entrance/frontage, candidate stopping segment, then routes. **The active dataset contains 68 places and 4,556 directed routes. It remains offline simulation data; no point has been approved as a real, legally authorized stopping coordinate.**

The original 75-place inventory and routes are retained. The December 8 audit findings are also retained, with prose translated into English on December 14. This directory is a separate revision: `locations.access.json` contains active places, and `locations.excluded.json` retains quarantined places and reasons. Official descriptions can establish an entrance direction or designated area, but do not establish exact curb coordinates, posted hours, waiting permission, or accessible walking connections. The road graph remains the frozen 2026-12-07T22:11:37Z snapshot; no live road update is claimed.

## Five corrected route endpoints

Coordinates are longitude, latitude. Four `inferred_frontage_proxy` points use official entrance descriptions and OSM building outlines; **they are not newly surveyed doorways**. Nobu retains the existing OSM main entrance and changes only its road match.

| Place | Identity/entrance treatment and source | Active road endpoint | Candidate area and evidence limit |
| --- | --- | --- | --- |
| Nobu Hotel Chicago | Distinguish the hotel at [155 N Peoria](https://www.nobuhotels.com/chicago/contact-us/) from the [854 W Randolph restaurant](https://noburestaurants.com/chicago/contact-and-hours); retain OSM main entrance node/12093744769 | -87.649793, 41.884821 | Peoria frontage; 10.5 m straight-line entrance-to-road separation, with curbside permission unverified |
| Heritage Museum of Asian Art | The [official website](https://www.heritageasianart.org/) identifies the 35th Street entrance and elevator to the third floor; use the midpoint of the north facade as an entrance proxy | -87.651365, 41.830677 | Move from Morgan to West 35th Street; pickup/drop-off space remains unconfirmed |
| Peggy Notebaert Nature Museum | The [official website](https://naturemuseum.org/plan-your-visit/accessibility) specifies the Cannon Drive main entrance and permits drop-off at its bus turnaround; the old south-side OSM door is not established as that main entrance, so use a northeast facade proxy | -87.634732, 41.927238 | Inferred match to turnaround ways 232283563 / 1305570892 west of Cannon; exact identification and pickup/waiting permission need field or more precise map evidence |
| National Museum of Mexican Art | The [official website](https://nationalmuseumofmexicanart.org/accessibility) confirms the 19th Street main entrance and drop-off area with a curb cut; use an eastern entrance-recess proxy | -87.672843, 41.855878 | 19th Street frontage; the building recess is not asserted to be the precise automatic-door or curb-cut position |
| McKinley Park Branch Library | [CPL](https://www.chipublib.org/locations/50/) describes parking beside the south entrance, accessed from Wolcott; use a south-facade recess proxy | -87.672824, 41.829994 | Move from 35th Street to a road point outside the Wolcott lot access; lot access does not establish pickup or waiting permission |

[stopping-areas.geojson](stopping-areas.geojson) contains the five candidate road segments for GIS review. Each segment uses the OSM nodes bounding the OSRM match; it represents candidate frontage, not legal vehicle-space boundaries. `curb_side`, `legal_pickup`, `legal_dropoff`, and `waiting_permission` remain null. [access-points.geojson](access-points.geojson) separately records entrance/frontage proxies and vehicle endpoints. Their straight-line separation is not a walking route or walking duration.

## Identity corrections and quarantine

- **Clarke-Ford House:** update the name and 1827 S Indiana address from the [city page](https://chicago.gov/city/en/depts/dca/supp_info/clarke_house_museum.html); mark it as an exterior landmark with tours suspended. Preserve the source name/address separately and keep the road point unchanged.
- **Clybourn:** record 1631 W Armitage from the [Metra timetable](https://metra.com/sites/default/files/metra_50933_fm10_tt_proof_1.pdf), while retaining the original Ashland source address. An address does not establish platform access, so the Ashland endpoint remains provisional and its street-level connection unverified.

The following seven places are excluded from the active runtime list, associated routes, and public map files:

| Place | Reason for quarantine | Reinstatement requirement |
| --- | --- | --- |
| Home Run Inn Bronzeville | The current [official location list](https://www.homeruninnpizza.com/restaurants/) does not confirm the former location; absence alone does not establish closure | Confirm current identity, visitor address, and entrance |
| Workwell Food and Beverage | Current content at the source URL, [dockspace.co](https://dockspace.co/), does not confirm a Chicago location | Obtain current primary evidence for this place |
| Former Driehaus stained-glass gallery | [Driehaus Museum](https://driehausmuseum.org/exhibition/eternallight/exhibition-overview) states that the former gallery closed in 2016 | Establish a separate identity for the current exhibit; do not simply rename and inherit the old point |
| Near South Health Center | Only a [2019 facility map](https://cookcountyhealth.org/wp-content/uploads/CCH_Map-012219new.pdf) is available | Confirm current visitor address and operating identity |
| Read / Write Library | The [official website](https://readwritelibrary.org/) did not confirm the source address as the current public visitor location | Obtain current venue and visitor-entrance evidence |
| Sable at Navy Pier | The official [driving map](https://sablehotel.com/wp-content/uploads/2020/09/Navy_Pier_Driving_Map-1.pdf) places rideshare west of the hotel near East Garage; the old road point was not matched to a designated circle | Precisely match the [designated circles](https://navypier.org/plan-your-visit/getting-here-and-parking/public-transportation/) to roads and pedestrian connections |
| Lirica | Original entrance node/5062541137 is also on the Entrance 2 garage access and cannot establish the restaurant's passenger entrance; a precise designated-circle match is also missing | Same area/connection evidence as Sable; do not relabel a garage entrance as a pickup point |

The two Navy Pier records retain area descriptions but null coordinates. Diagram scale was not converted into purportedly precise coordinates, and separate vehicle positions were not invented to avoid zero-distance trips within a shared area.

## Six high-priority places still awaiting evidence

Little Branch Cafe, Jewel-Osco, Pete's Market, Water Tower Place, Saint Joseph Hospital, and Museum Campus/11th Street retain their earlier simulation endpoints; each `correction` records sources and reasons. Pete's and Water Tower addresses do not locate entrances. The hospital has Lake Shore Drive patient drop-off guidance, but the corresponding internal driveway is unresolved. Station stairs/elevators and pedestrian connections cannot be replaced with a straight-line projection. **These six places are not claimed to have corrected or legally verified stopping points.** Other places retain their previous provisional status. Belmont retains a mapping consistent with CTA's south-side entrance description, without stopping approval.

## Incremental routes and fares

- Five road endpoints changed; **650** directed routes were recalculated.
- **3,906** unaffected routes were reused byte for byte.
- Quarantining seven places removed **994** routes; 68 × 67 = **4,556** remain active.
- The engine remains pinned OSRM 5.27.1, MLD, bundled car.lua, and the same frozen road graph. Directions are calculated separately; straight-line distances do not replace road routes.
- Nobu → NMMA: 5,154.1 m / 428.8 s → **4,967.8 m / 426.1 s**. Reverse: 5,323.9 m / 420.2 s → **5,112.1 m / 402.0 s**.
- Rates are unchanged: $3.00 + $7.45 distance + $1.78 time = **$12.23**, previously $12.52. Minimum simulated ride duration rounds up to 427 seconds; fixed expectations in the four scenarios were updated accordingly.

`revision-report.json` records endpoint changes and all 650 route differences. `routes.manifest.json` records hashes for the parent manifest, correction rules, script, OSM graph, and OSRM graph files. `nearest-evidence.json` preserves road-matching candidate responses. Original source records were not overwritten. New runtime sessions default to `uber-pilot-v3`; old runs retain historical data and are not evidence for this revision.

The English translation changes review prose and dependent file hashes only. Route geometry, coordinates, distances, durations, fare rules, and source observations are unchanged. Original multilingual OSM name tags remain verbatim as source evidence. The [current delivery index](../../../../evidence/README.md) identifies the newly verified English package separately from earlier runs.

## Reproduction and validation

From the repository root, with the frozen OSRM graph already prepared (Docker is needed for data recalculation, not ordinary simulation):

```sh
sh apps/uber/scripts/prepare-chicago-network.sh serve
python3 apps/uber/scripts/revise-chicago-access.py
python3 apps/uber/scripts/validate-chicago-routes.py --data apps/uber/data/chicago-pilot/revisions/2026-12-14
python3 apps/uber/scripts/build-web-data.py --pilot
python3 -m unittest discover -s apps/uber/tests -p 'test_chicago*.py'
node apps/uber/tests/business.test.cjs
node apps/uber/scripts/run-scenarios.cjs
node apps/uber/tests/browser.cjs --pilot
node apps/uber/tests/launcher.cjs
```

Geometry validation covers directed-pair completeness, road-segment membership, endpoint agreement within 5 m, length consistency, boundaries, and anomalous speeds. Incremental regression checks ensure that unaffected routes remain byte-identical, quarantined places do not return to the UI, and inferred frontages do not become verified stopping permissions. Passing proves internal simulation consistency, not a completed field or legal review.

The original revision passed validation of all 4,556 routes, nine Python routing/revision checks, 16 business checks, four MCP scenario replays, four pilot browser scenarios, launcher regression, and 40 PALE app-contract checks. The five original audit input hashes remain unchanged. Subsequent English-package reproduction results are recorded in the delivery index.
