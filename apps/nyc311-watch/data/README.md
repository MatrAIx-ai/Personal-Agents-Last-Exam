# Evaluation fixture 1.1.1

The evaluation fixture covers the 24 creation-month strata from January 2025
through December 2026. January 2025 through November 2026 contain normalized
NYC Open Data records from the approved Street Condition class across the five NYC
boroughs. December 2026 is a separately marked *entirely synthetic* stratum,
drawn from December 2025's joint borough/descriptor/hour
distribution. It is not presented as an unavailable city API response. See
[capture-v1.json](capture-v1.json) for exact per-month counts and checksum.

## As-of meaning

- `derived-open-at-creation`: initial `open` is a reconstruction assumption for
  the benchmark, not an observed status. When the city's creation and closure
  timestamps coincide, the recorded closure wins.
- `recorded-closure`: `closed` begins at the city's valid `closed_date`, not
  at collection time. This is evidence of recorded closure, not proof of
  a repair or an assertion that the request never reopened.
- `capture-snapshot`: the API's supported current status at the actual HTTP
  observation time. The API does not supply the timestamp of intervening
  assignment changes and reopenings. Agency at historical slots is a
  backfill from the fetched row, not independently observed historical
  assignment. Status is not extrapolated before creation.
- `synthetic-generated`: simulation-only open state from its sampled
  December creation timestamp.

Historical baselines do not inject notification events; Task authors should
start from an as-of view and use the documented Infra event hooks. Creating
a watch does not turn historical records into new developments.

## Capture and permissions

Source: [NYC Open Data dataset erm2-nwe9](https://data.cityofnewyork.us/d/erm2-nwe9).
Apply the [NYC Open Data terms](https://data.cityofnewyork.us/stories/s/Terms-of-Use/k9k7-3cje)
and see [the city's reuse FAQ](https://www.nyc.gov/opendata/get-started/FAQs).
City records are not MIT. MIT applies to original code and synthetic records
only. No municipal lookup identifiers, addresses, map coordinates, names,
contacts, media, or free-form resolution narratives are included. The
upstream request identifier is transiently used to order and deduplicate
the capture; in-app identifiers are release-local. Descriptors are fixed
city classification labels, not report text.

In the capture manifest, `cutoff` freezes candidate **creation dates** at the
end of New York's November 27, 2026 day. `response_received_at` is when the
HTTP response was read for that month's query. In dataset metadata,
`collected_at` is the latest of those HTTP response times. None substitutes
for the actual creation or recorded closure time. Source times without
offsets are interpreted in America/New_York; ambiguous/nonexistent DST
times are not invented. Invalid optional closure times are omitted.

Run `python3 data/capture.py` from the App directory on a copy when
refreshing. The script uses deterministic random sampling *conditional on
the live API response*; it cannot reconstruct an old API snapshot by making
a new request. The manifest records query URLs, response counts and hashes,
and new/prior normalized hashes. Exact normalized replay uses the included
fixture, with no city API access. Methods, seeds and parameters are in
[dataset.json](dataset.json). This is not a statistically representative
sample of all 311 requests; it is stratified by creation month and selected
Street Condition subtypes, with a deliberate small late-November open-case oversample.

The public smoke verifier tests the smoke seed. Check this fixture's
standalone loading, permissive synthetic event examples, as-of Agent reads
and reset independently via the App's `test:core`; its source metadata and
empty contribution catalog are included.

[Task event examples](task-events-v1.1.json) cover closure, reopen, agency
change, and administrative update in four 2026 months. They are authored,
not collected, and are not in the fixture's event array.

Street Condition is the reviewed inclusion rule, not just a display filter:
all 444 rows conform. The 429 sampled municipal rows cover all five boroughs
and the same monthly quotas vary with eligible volume (14–28 per month). The
captured agency for these real rows is DOT; this is a source characteristic,
not a diversification target. Cross-agency behavior is demonstrated by an
explicit synthetic Task event against a sandbox branch, not by editing
municipal agency values or mixing in other complaint types.
