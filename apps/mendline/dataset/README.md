# Synthetic service history

`node apps/mendline/dataset/build.cjs` deterministically regenerates four isolated
partitions: Ruth (retired mechanic), Devin (culinary student), Cam (event producer)
and Lee (librarian). Ages, incomes, possessions and histories are entirely invented.
Demographics do not select treatments; explicit item/ownership context does.

Each partition contains 12 items and 30 jobs spanning all 24 months from January
2025 to December 2026. `coverage.json` reports actual counts. The 997 linked records
count items, parts, jobs, quotes, tickets, current and retired production records,
returns, obligations, cases and recovery deliveries once each. History entries,
notifications and specifications are excluded. This does not measure task difficulty.

The generator executes existing business handlers for intake, quote choices,
approval, production, return, payment and case resolution. Completed histories
use the Agent `job.close` operation after delivery, payment and claim closure.
Historical notices are omitted from the pending queue;
no historical Mail delivery receipt is fabricated. A consuming Task must supply
its own Mail/Notes/Calendar history and exclude future events at session cutoff.

The four persona documents provide distinct contextual tradeoffs and inventories.
This release covers cancellations, declined quotes, completed repairs, replacements
and material claims, including after-start pauses with renewed approval.
`history-cases.json` explicitly assigns each household's cancellations, quote refusals,
carrier visits, holds, replacement decisions and exceptional episodes. Null means
that a household did not experience that exception. Indexes are zero-based into
its own authored schedule; the builder rejects conflicting or rental-incompatible
choices. Historical context explains the affected garment and event.

| Household | Partial-work cancellation | Reassessment | Reopened recovery | Unresolved claim | Closed / cancelled |
| --- | --- | --- | --- | --- | --- |
| Ruth | Garden trousers | Flannel overshirt | Porch cushion | Shopping tote | 20 / 9 |
| Devin | Off-duty hoodie | Kitchen towels | None | Canvas book bag | 22 / 7 |
| Cam | Personal cushion | Personal winter coat | Personal winter coat, later visit | None | 25 / 5 |
| Lee | None | None | Gifted blanket | Library apron | 24 / 5 |

Each household has one settled rescheduling credit, on a separately selected visit.
Recovery shipments occur on distinct days; earlier receipts do not resolve a
later reopened claim. Unresolved claims prevent closure. Actual event sequences
and rare-event combinations are distinct in all four delivered partitions.

`requests.json` supplies 48 item-specific requests; these are also included in
each persona document. They distinguish rental custody from ownership, current
fit from historical fit, workwear from leisure clothing, and sentimental originals
from ordinary replaceable material. These are authored preferences, not demographic
inferences, questionnaire answers or claims about real people.
Each partition retains 30 inbound receipts. Carrier/direct-dropoff counts are
12/18 (Ruth), 6/24 (Devin), 24/6 (Cam) and 12/18 (Lee);
these receipts are additional evidence, excluded from the 997-record count above.
Detailed dataset/source quality review remains outstanding. The smoke
fixture is separate and is not used to claim historical coverage.

Validate through actual public MCP with:

```sh
node apps/mendline/tests/dataset-import.cjs
```

All text/records here are original synthetic MIT material. Public repair sources
listed in the approved proposal inform workflow design only; none of these dates,
prices, customer records or outcomes were scraped or observed at those businesses.

`build_media.py` packages 24 views per persona, plus two separate smoke views.
Each household item has one original 720×440 PNG locator map and one distinct
generated JPEG intake photograph with an overall view and damage detail, both
with accessible text descriptions. No external customer photographs are downloaded.
Diagrams, descriptions and generated imagery are MIT. The
static maps identify original parts only, never current custody or treatment.
Run the history builder before the media builder when changing item inventory.
Committed `bundle.json` files contain the catalog, provenance and exact bytes
for `env.load_seed`; `media.json` keeps attachment references stable on history
regeneration. `media-coverage.json` reports decoded file bytes per bundle.
The 24-view and 1 MiB limits apply separately to each loaded partition.

## Realism revision after implementation review

`textile-specs.json` authors two plausible original parts, a specific damage
report, conservation method and independent labor/material estimates for each of
the 48 textiles. Prices depend on the physical repair rather than a persona
income multiplier. Rental stock offers conservation only; selected woven/soft
items also offer visible support. Every visit has an explicit request in `history-briefs.json`; repeat requests
do not automatically assert that the prior visit completed a mend. Household schedules vary request dates, time of day, quote refusals and
carrier use. Addresses use explicitly fictional localities and non-deliverable
ZIP 00000; they are never represented as real customer locations.

These changes improve the former repeating template, but historical realism is
still under review. `history-schedules.json` now supplies 120 explicit textile identities and intake dates across independent
household calendars, varied phase pacing and separate timestamps for successive
operations. The builder shares business operation implementations and parts of the nominal phase structure, but special cases now have separate explicit assignments and combinations in `history-cases.json`. Historical appointments now use Monday–Saturday 09:00–17:00 Eastern hours, with Sunday/closing-time deferral and DST handling; holidays remain unmodeled. This is fixture authoring, not a runtime restriction. See
[historical timing evidence](../evidence/history-timing/README.md). The PNGs remain part diagrams, **not damage photography**. All forty-eight household textiles now have
generated item/damage images, completing authored photo coverage. Independent
realism review and public-reference layout requirements remain outstanding.

## Generated intake photographs

`photos/provenance.json` records all 48 original images, exact source prompts,
accessible descriptions, original/output hashes, dimensions and encoding settings.
Each JPEG is encoded from its retained original PNG without cropping, resizing
or semantic edits. Full-resolution PNGs remain in the local generation output
directory; the delivered JPEGs are committed here and in each account bundle.
The smoke fixture reuses Ruth's quilt photograph and is not counted as a 49th item.

`build_media.py` records exact bytes, MIME type, dimensions, hash and parent-item
authorization. Each photograph is at most 65,536 bytes; all four complete bundles
remain below the unchanged 1,048,576-byte account limit. `media-coverage.json`
derives coverage and capacity from the actual delivered inventory.

Images represent synthetic initial damage, not later repair or custody facts.
GUI captions and Agent descriptions state that limitation. All source images and
delivery JPEGs were visually inspected. Real browser display, reload, narrow/wide
layout and MCP media authorization evidence for all 48 items is documented in
[household photo evidence](../evidence/household-photos/README.md). These checks do
not substitute for independent visual realism review or final acceptance.

[Visit-specific request evidence](../evidence/history-briefs/README.md) records
the 120-field change audit and real MCP readback/reset. Request wording is authored
per visit; shared nominal phases and independent realism review remain limitations.

[Authored visit order and migration audit](../evidence/visit-order/README.md) replace
the shared 12-item rotation. Repeat visits can precede another textile’s first
visit; each household has its own sequence. Nominal workflow phases remain shared.

The [history provenance audit](../evidence/data/record-kinds.md) links the
repository's data report and reconciles its 168 top-level records with the
997 linked records above. It includes per-account monthly counts, actual
seed hashes and the globally deduplicated local job creation dates.
