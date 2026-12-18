# Chicago pilot data plan

Current runtime data: [2026-12-14 access revision](revisions/2026-12-14/REVIEW.md), 68 active places and 4,556 directed routes. The original 75-place files and the December 8 audit below are retained as historical evidence.

2026-12-08: [The public-source entrance and curb audit](ACCESS_AUDIT.md) covers all 75 candidates, identifies 20 priority reviews, and records venue drop-off instructions and address/identity conflicts. No exact curb coordinate has yet been approved. The audit is a separate overlay and does not change the frozen routes or simulation fixture.

Update: [the access-review and routing stage](ROUTING.md) now supplies 5,550 directed provisional routes and a separate entrance/frontage review. This document describes the initial candidate collection; the candidate status remains unchanged until endpoint review is complete.

The agreed first step is one Chicago service area with 50–100 selected places. This preparation targets **75**. The exact selection rectangle is in `area.json`: longitude -87.70 to -87.60, latitude 41.83 to 41.94, WGS84. This is a pilot selection boundary, not an official Chicago neighborhood boundary or Uber service area. Only individually reviewed catalog locations will be bookable. Airports and arbitrary-address booking are deferred.

| Category | Target |
| --- | ---: |
| Hotels | 15 |
| Restaurants and cafés | 15 |
| Grocery and shopping | 10 |
| Museums, galleries and attractions | 10 |
| Hospitals and clinics | 10 |
| Rail stations | 10 |
| Libraries and civic facilities | 5 |
| Total | 75 |

## What has been collected

`locations.candidates.json` is an automatic shortlist from an OpenStreetMap response containing 2,523 objects, with source snapshot time **2026-12-07T22:11:37Z**. Four invalid/out-of-area/restricted candidates and five nearby same-name duplicates were removed before selection. Category quotas and spatial spread determine the shortlist; this does not establish popularity, opening status, entrance access or permission to stop a car. The same input bytes and script produce the same output.

Each record carries its OSM object link, source coordinates, address tags where supplied, category, aliases and review status. Original names, including possible source spelling errors, are preserved. Station names can repeat: distinguish them using their OSM ID, coordinates and network/operator metadata, and manually add verified user-facing disambiguation before release.

All records have `bookable: false`, null pickup/drop-off points and `review_status: pending`. A node coordinate identifies the mapped feature; a way/relation center is the center of its bounding box and is not an entrance or a verified roadside point. Three shortlisted records currently have no `addr:street` tag. Missing values must be verified or remain explicitly absent, not guessed.

`locations.candidates.review.csv` is a generated review sheet. Keep completed review edits separately: regeneration overwrites the generated CSV. Spreadsheet text beginning with a formula trigger is apostrophe-prefixed, including negative longitude strings; use the JSON for numerical processing.

## Reproduce collection and selection

From the repository root, with Node 18+ and curl:

```sh
mkdir -p .artifacts/uber/chicago-pilot
curl --fail --show-error --silent --location --get --max-time 60 \
  --user-agent 'PALE-Uber-Pilot/0.1 (data preparation)' \
  --data-urlencode data@apps/uber/data/chicago-pilot/places.overpassql \
  https://maps.vk.com/osm/tools/overpass/api/interpreter \
  --output .artifacts/uber/chicago-pilot/osm-places.json
node apps/uber/scripts/prepare-chicago.cjs \
  .artifacts/uber/chicago-pilot/osm-places.json \
  https://maps.vk.com/osm/tools/overpass/api/interpreter \
  apps/uber/data/chicago-pilot/locations.candidates.json
```

This is a one-off data-preparation query, not a runtime dependency or polling loop. A fresh query can return a different source snapshot and selection. Preserve the original raw response for exact reproduction; its SHA-256, the query hash, area-config hash and normalizer hash are recorded in the generated JSON. The original raw response is currently retained locally under ignored `.artifacts/`, not included in this package. Archive it with the delivery dataset before final acceptance. HTTP success alone is insufficient: the normalizer rejects non-JSON, missing metadata and partial/error responses with an Overpass `remark`.

Source discovery: [OSM Overpass API documentation and public endpoints](https://wiki.openstreetmap.org/wiki/Overpass_API). The main and Private.coffee endpoints returned gateway/database errors during this collection; the recorded successful source is the VK Maps endpoint.

## Review before enabling booking

1. Verify the place identity, current public presence, name and useful aliases against its OSM object and an authoritative venue source where available. Replace unsuitable candidates rather than filling a quota blindly.
2. Inspect the appropriate entrance and a road-accessible pickup/drop-off position. Preserve the original POI coordinate separately. Record the source, review date, entrance description and any synthetic assumption; never label a simulated stopping point as an official Uber pickup point.
3. Resolve same-name stations and stores in the location-search display. Review spatial balance and add recognizable landmarks where appropriate; spatial sampling alone is not final curation.
4. Snap endpoints to a driving network with vehicle access, one-way streets and turn restrictions considered. Check short approach distance and plausible road/entrance alignment.
5. Approve records into a separate reviewed catalog with `pickup_point`, `dropoff_point`, reviewer/source evidence and explicit bookability. Never promote every candidate automatically.

## Routes and simulation

Use an OSM road extract extending beyond the selected rectangle so boundary clipping does not force artificial detours. Freeze the extract date/hash and routing-engine version/profile. For 75 distinct places there are **5,550 ordered origin/destination pairs** excluding self trips; calculate A-to-B and B-to-A independently. These provisional routes have now been generated; see `ROUTING.md` for evidence and unresolved endpoint assumptions.

Suggested route fields: origin/destination IDs, geometry, distance in meters, baseline duration in seconds, snapped endpoints, network snapshot and routing profile. Report unreachable pairs rather than substituting straight lines. Store routes as a separate data file, not as 5,550 individual runtime media assets.

Traffic, driver locations, availability, pickup ETA and fares will be synthetic scenario state. Label the routing duration as a baseline, not live traffic or an Uber quote. Driver-to-pickup routing is a separate requirement from passenger trip routing: define reviewed driver staging points and routes to pickup endpoints, or an explicitly synthetic ETA model. Task events and virtual time control dispatch and trip progression.

This geographic snapshot does not fulfill the repository's 2025–2026 historical-data requirement. Historical trips, supply and pricing scenarios need a separate versioned synthetic dataset and provenance. Do not imply that a place observed in this snapshot existed throughout the historical window.

## Licensing and delivery

The OSM-derived candidate database is **ODbL-1.0**, with attribution **© OpenStreetMap contributors**. Keep its license distinct from the repository's code license. See [OSM copyright](https://www.openstreetmap.org/copyright) and the [ODbL text](https://opendatacommons.org/licenses/odbl/1-0/).

The initial place-collection step did not include maps or routes. The subsequent routing stage has now obtained a road network and generated route geometry; no basemap tiles or screenshots have been collected. Offline maps should be built from a permitted source extract; do not bulk-download the OSM public raster tile service. Before shipping the GUI, verify local map/font/style serving against the shared Web Host and record the static-asset delivery approach. Large raw map extracts remain preparation inputs; final packaged data, manifests and download/checksum procedures must be reviewable and reproducible.
