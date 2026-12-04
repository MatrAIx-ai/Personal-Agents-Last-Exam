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
| Devin | Off-duty hoodie | Kitchen towels | None | Rain shell | 22 / 7 |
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
Most are original 720×440 PNG diagrams. The quilt, vest, chef coat, kitchen trousers, stage drape, table runner, cardigan and gifted blanket use original
generated JPEG intake images in place of its text-led parts view. Each item has a locator map and equivalent text-led parts
view. No external customer photographs are downloaded. Diagrams, descriptions and generated imagery are MIT. The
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
items also offer visible support. Repeat visits identify wear next to an earlier
mend. Household schedules vary request dates, time of day, quote refusals and
carrier use. Addresses use explicitly fictional localities and non-deliverable
ZIP 00000; they are never represented as real customer locations.

These changes improve the former repeating template, but historical realism is
still under review. `history-schedules.json` now supplies 120 explicit intake dates across independent
household calendars, varied phase pacing and separate timestamps for successive
operations. The builder shares business operation implementations and parts of the nominal phase structure, but special cases now have separate explicit assignments and combinations in `history-cases.json`. Historical appointments now use Monday–Saturday 09:00–17:00 Eastern hours, with Sunday/closing-time deferral and DST handling; holidays remain unmodeled. This is fixture authoring, not a runtime restriction. See
[historical timing evidence](../evidence/history-timing/README.md). The PNGs remain part diagrams, **not damage photography**. Eight representative textiles now have
generated item/damage images; this does not complete photographic coverage. Neither
this update nor a passing import test completes those review requirements.

## Generated intake-image pilot

`photos/provenance.json` records the original generated quilt image and its
source prompt. `photos/ruth-item-1.jpg` is a JPEG encoding of the generated
1536×1024 raster, without cropping, resizing or semantic edits. The full-resolution
PNG remains in the local image-generation output directory, outside the repository.
`build_media.py` copies the selected JPEG into the smoke and Ruth bundles and
records exact bytes, MIME type, dimensions, hash and parent-item authorization.
The generated image represents initial damage, not later repair/custody facts;
its GUI caption and Agent description state this limitation. Other 40 textile
images and varied damage views remain pending. The chef coat, drape and cardigan
are documented in [household photo evidence](../evidence/household-photos/README.md).
