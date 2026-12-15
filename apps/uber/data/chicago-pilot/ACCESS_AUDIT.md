# Chicago pilot: entrance and pickup/drop-off review

Current runtime data: [2026-12-14 access revision](revisions/2026-12-14/REVIEW.md), 68 active places and 4,556 directed routes. The original 75-place files and the December 8 findings below are retained as historical evidence. Review prose was translated into English on December 14; this did not constitute a new source review.

Review date: 2026-12-08. Coverage: all 75 candidate places. This was a desktop review of public sources, comparing frozen OSM entrances, addresses, and road endpoints with venue, operator, transit, and city material. No field survey was conducted, and no street-view evidence allowed current stopping signs to be read at every endpoint.

**Some entrance and venue pickup/drop-off instructions were substantiated, and address and identity problems were found. The legality of precise curbside coordinates remains unverified.**

Per-place results are in [JSON](access-audit.2026-12-08.json) and [CSV](access-audit.2026-12-08.csv). They form a review overlay; they do not modify the original OSM records, road endpoints, 5,550 routes, or v0.2 simulation fixture. The JSON records input SHA-256 hashes, sources, review dates, existing coordinates, findings, and next actions.

## Evidence coverage

| Most specific evidence obtained | Places | Supported conclusion |
| --- | ---: | --- |
| Venue-published rideshare areas | 2 | Sable and Lirica should use designated Navy Pier areas; precise vehicle positions remain unmapped |
| Venue-published drop-off instructions | 3 | Mexican Art, Nature Museum, and Saint Joseph have drop-off guidance; pickup and waiting are not automatically included |
| Specific entrance description | 3 | Entrance orientation is documented for Heritage Museum, Belmont, and McKinley Park Library |
| Address information | 40 | Addresses/contact locations can be cross-checked; curbside points cannot be approved from addresses alone |
| Historical address information | 3 | Current information is still needed |
| Other venue/access information | 5 | Visitor, parking, or building information exists, without confirmed pickup/drop-off positions |
| Address conflict | 3 | Nobu, Clarke-Ford House, and Clybourn require another check |
| Place identity conflict | 1 | The former Driehaus Gallery needs reidentification or replacement |
| Place validity review | 2 | Sources raise questions about Home Run Inn Bronzeville and Workwell |
| Unreadable page / insufficient content / no primary evidence | 13 | Explicitly unverified; missing search results do not establish closure or illegality |
| **Total** | **75** | **No precise curbside coordinate approved; 20 places prioritized for further review** |

Counts refer to current POIs. Sable and Lirica share Navy Pier's venue policy and are not two independently approved pickup/drop-off areas. The former Driehaus Gallery is excluded from valid venue pickup/drop-off evidence because its identity is unresolved.

## Findings to apply in the next data revision

| Place | Official information versus current data | Next action |
| --- | --- | --- |
| Nobu Hotel | The [hotel](https://www.nobuhotels.com/chicago/contact-us/) uses 155 N Peoria; the [restaurant](https://noburestaurants.com/chicago/contact-and-hours) uses 854 W Randolph. The current hotel endpoint snaps to Randolph | Review the OSM entrance and road connection against the hotel's Peoria frontage; the address difference does not authorize a particular stopping point |
| Heritage Museum of Asian Art | The [official website](https://www.heritageasianart.org/) explicitly places the entrance on W 35th Street; the current endpoint is on S Morgan | Select an endpoint for the 35th Street entrance, then check road side, pedestrian connection, and signs |
| National Museum of Mexican Art | [Accessibility guidance](https://nationalmuseumofmexicanart.org/accessibility) identifies the 19th Street main entrance and a drop-off area in front | Locate that area first. The curb cut serves pedestrian access and must not itself become a vehicle position; waiting permission remains unknown |
| Peggy Notebaert Nature Museum | The [official website](https://naturemuseum.org/plan-your-visit/accessibility) permits drop-off at the turnaround near the main entrance on Cannon Drive | Check the turnaround's driving geometry and stopping position; this does not authorize all of Cannon Drive or ordinary bus stops |
| Saint Joseph Hospital | The [official facility page](https://healthcare.ascension.org/locations/illinois/ilchi/chicago-ascension-saint-joseph-chicago/patients-and-visitors/campus-amenities) describes patient drop-off at the Lake Shore Drive main entrance | Match the main-entrance driveway; the current endpoint is 91.6 m from its anchor, and arbitrary main-road stopping is not established |
| Sable / Lirica | [Navy Pier](https://navypier.org/plan-your-visit/getting-here-and-parking/public-transportation/) lists west entrance, middle parking circle, and east parking circle pickup/drop-off areas; the [hotel diagram](https://sablehotel.com/wp-content/uploads/2020/09/Navy_Pier_Driving_Map-1.pdf) marks a pickup point | Match actual exits, pedestrian connections, and designated areas; the diagram does not directly supply precise coordinates |
| Belmont CTA | [CTA](https://www.transitchicago.com/station/belm/) describes entrances/exits on both sides, with the main entrance and fare machines on the south side | Distinguish station entrance from vehicle stopping side; retain crossing and bus-zone checks |
| McKinley Park Library | [CPL](https://www.chipublib.org/locations/50/) describes a parking lot beside the south entrance, accessed from Wolcott | Check the connection from the current 35th Street point to the south entrance; parking-lot access does not establish passenger loading permission |
| Driehaus Gallery of Stained Glass | [Driehaus Museum](https://driehausmuseum.org/exhibition/eternallight/exhibition-overview) confirms that the former gallery closed in 2016; [Navy Pier](https://navypier.org/eat-drink-and-play/public-art-and-points-of-interest/) now lists the Illuminated Legacy Exhibit | Reidentify or replace the old POI. The current exhibit is on Festival Hall's lower level between Garage Doors 10–12; the old coordinates have not been verified for it |
| Clarke-Ford House | The [city](https://chicago.gov/city/en/depts/dca/supp_info/clarke_house_museum.html) uses the new name and 1827 S Indiana, and states that tours are suspended; the source uses 1855 | Check building/park addresses and public access; do not simulate normal indoor tours |
| Clybourn Metra | The [operator timetable](https://metra.com/sites/default/files/metra_50933_fm10_tt_proof_1.pdf) lists 1631 W Armitage; the source uses 2001 N Ashland | Check separate entrances and platform branches; the address difference does not prove there is no Ashland entrance |

Nine additional priorities are documented in the per-place records: Home Run Inn Bronzeville, Workwell, Little Branch Cafe, Jewel-Osco, Pete's Market, Water Tower Place, Near South Health Center, Museum Campus/11th Street, and Read/Write Library. Excluding Belmont, the table above contains 11 priority places, counting the two Navy Pier places separately, for a total of 20.

Pete's official address is on Cermak while its endpoint is on 21st Street. Water Tower's Chestnut garage entrance does not verify a Pearson pickup/drop-off point. The unnamed driveways at Little Branch and Jewel-Osco lack passenger-loading permission evidence. Museum Campus directions involve stairs/elevators and a walkway; 96.8 m of straight-line distance is not a verified walking connection. Home Run Inn's redirected location link, Workwell's unrelated website content, Near South's historical-only address, and Read/Write's missing current visitor address all require place-identity checks first.

## Assessing curbside permission

The Chicago provisions consulted during this review make stopping conditional on zone boundaries, posted hours, and permitted use. Road accessibility or a matching street address alone does not establish permission.

- [9-64-160: curb loading zones](https://codelibrary.amlegal.com/codes/chicago/latest/chicago_il/0-0-0-2646184) includes an exception for qualifying vehicles expeditiously loading/unloading passengers without obstructing freight vehicles. It does not establish either a blanket passenger-loading ban or permission to wait for a passenger.
- [9-64-140: bus and taxi zones](https://codelibrary.amlegal.com/codes/chicago/latest/chicago_il/0-0-0-2646176) similarly depends on signs, zone boundaries, and an expeditious passenger-loading exception without interference. These zones must not become routine waiting areas.

These general provisions were not matched against current signs, temporary restrictions, and precise curb segments at all 75 endpoints. All records therefore retain `curb_legality_status: unverified`. This means insufficient evidence for individual approval, not a finding that all points are illegal. These are dated review findings, not a fresh determination of current law.

## Moving toward usable simulation endpoints

1. Resolve identity and address issues before generating routes to obsolete places or incorrect frontages.
2. Prioritize the three places with explicit drop-off instructions and the two Navy Pier places. Record the pedestrian doorway, actual vehicle area, road side, and walking connection separately. Pickup, drop-off, and waiting need separate permission fields.
3. For each proposed coordinate, add source dates, locatable area boundaries, signage/official area evidence, vehicle approach/departure directions, and applicable hours. Without verified permission, use only an explicitly labeled synthetic stopping point.
4. After coordinates are selected, create versioned endpoint data and recalculate affected directed routes, distances, and durations; refresh fixtures, maps, and provenance hashes. The original frozen routes describe only the earlier simulation endpoints.

The December 8 review added audit material only. It approved no real pickup/drop-off coordinates, contacted no venues, and published no new data version.
