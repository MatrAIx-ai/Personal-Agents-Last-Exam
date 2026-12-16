# Decisions requested for the Uber v1 candidate

Status: pending. No plan approval, alternative-evidence approval, human realism signoff or final acceptance is asserted. These requests accompany the code in PR #476; they are not approvals made on the reviewer's behalf.

| Decision | Concrete evidence / proposed treatment | Remaining limit | Owner |
| --- | --- | --- | --- |
| Updated scope | Approve the revised proposal: five bounded cities, four products, supported rider constraints, reservations/guest rides and explicit retry after driver cancellation | Original proposal was Chicago/on-demand; airports and flight integration remain excluded | Assigned reviewer / non-author maintainer |
| Authenticated-page alternative | Use original public rider-web captures, official Uber receipt instructions and the GSA-hosted Uber educational guide (page 10), paired with actual local GUI/MCP workflow evidence | Public guide illustrates mobile business-profile screens; it is not a captured authenticated rider website. Original reservation/guest checkout and active-trip parity remain unverified | Reviewer decides whether sufficient; author supplies further authorized references if required |
| Historical source adequacy | Use the dated November 10, 2026 Uber newsroom reference as limited product context, with all simulated trips/fares explicitly synthetic and monthly generation/import evidence | It does not calibrate five-city fares, rider activity or historical venue availability. Human distribution/realism review is still required | Reviewer / author |
| Provisional endpoint scope | Accept 296 named frozen OSM points only for offline evaluation, with `source_bookable=false` and explicit provisional UI notices | Legal curb access and entrances are not established. If verified curbside pickups are required, reduce the pilot to verified locations or supply point-specific evidence and reroute changed endpoints | Reviewer decides; author owns follow-up |
| Implementation lifecycle | Review the revised proposal and exact candidate, then approve the plan; author can record start/submission after approval | Publishing a candidate for discussion does not constitute lifecycle submission or final acceptance | Reviewer / author |

## Reference evidence

[Collected source URLs, dates, hashes and access outcomes](references/2026-12-14-review/sources.json). [Historical anchor mapping](../data/history/reference-anchors.json). No private rider data, account credentials or real booking was used. The November article documents seasonal product context; it is not evidence of the simulator's 30-day reservation rule, fixed cancellation fee or trip distribution.

The official [receipt instructions](https://help.uber.com/riders/article/getting-a-trip-receipt?nodeId=846f6cad-6f27-492a-9e0b-d2f056e1298e) describe web trip/receipt access. The public [Uber educational guide hosted by GSA](https://origin-www.gsa.gov/system/files/Rideshare%20User%20Guide.pdf#page=10) provides a visual alternative for Activity → trip → receipt. Their source URLs are retained; no claim of pixel parity or permission to relabel original artwork as MIT is made.

## Endpoint review inventory and method

[CURB_REVIEW.csv](CURB_REVIEW.csv) lists all 296 active points by city, stable ID, name, coordinates, OSM source and unresolved curb review. `not_verified` means no point-specific legal conclusion; it does not discard the existing Chicago geometric/identity corrections. Preserve `source_bookable=false` until actual evidence establishes a legal pickup.

For each point: identify the venue entrance and pedestrian connection; identify the curb side, applicable posted restrictions/hours and lawful vehicle approach; retain dated source evidence; set the reviewed stopping coordinate; regenerate only affected incoming/outgoing routes on the pinned graph; rerun route and city-scenario checks. A general city rule cannot verify an individual coordinate, and no routing change is justified solely by a generic loading-zone page.

Useful authoritative starting points checked during preparation:

- [Chicago curb loading rules](https://codelibrary.amlegal.com/codes/chicago/latest/chicago_il/0-0-0-2646184): commercial loading rules cannot be treated as general passenger pickup permission.
- [NYC DOT parking regulations](https://home4.nyc.gov/html/dot/html/motorist/parking-regulations.shtml): inspect actual signs and the relevant stopping/standing restriction.
- [Los Angeles LADOT loading-zone guidance](https://ladotparking.org/operations-support/): inspect marked curb zones and posted exceptions.
- [SFMTA loading guidance](https://www.sfmta.com/getting-around/drive-park/loading-and-short-term-parking): zone categories and local posted restrictions require point-specific review.
- [Seattle load-zone guidance](https://rectech.seattle.gov/transportation/projects-and-programs/programs/parking-program/parking-regulations/load-zones): identify the actual passenger zone rather than assuming any loading zone qualifies.

These links support the review method, not a legal certification of the stored points. No curb coordinates were changed during this submission-preparation pass.
