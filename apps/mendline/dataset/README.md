# Synthetic service history

`node apps/mendline/dataset/build.cjs` deterministically regenerates four isolated
partitions: Ruth (retired mechanic), Devin (culinary student), Cam (event producer)
and Lee (librarian). Ages, incomes, possessions and histories are entirely invented.
Demographics do not select treatments; explicit item/ownership context does.

Each partition contains 12 items and 30 jobs spanning all 24 months from January
2025 to December 2026. `coverage.json` reports actual counts. The 967 linked records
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
Each profile includes a two-part repair cancelled after one part was treated,
a remaining-work reassessment with separately retained earned charges, a settled
refund, a claim reopened after delivery and resolved by a second recovery, and
one unresolved missing-original claim at the December cutoff. There are 20 closed
jobs, nine cancelled jobs and one completed-but-not-closed job per partition.
Recovery shipments occur on distinct days; earlier receipts do not resolve a
later reopened claim. The open claim intentionally prevents full closure.

`requests.json` supplies 48 item-specific requests; these are also included in
each persona document. They distinguish rental custody from ownership, current
fit from historical fit, workwear from leisure clothing, and sentimental originals
from ordinary replaceable material. These are authored preferences, not demographic
inferences, questionnaire answers or claims about real people.
Each partition also retains 15 carrier and 15 direct-dropoff inbound receipts;
these receipts are additional evidence, excluded from the 967-record count above.
Detailed dataset/source quality review remains outstanding. The smoke
fixture is separate and is not used to claim historical coverage.

Validate through actual public MCP with:

```sh
node apps/mendline/tests/dataset-import.cjs
```

All text/records here are original synthetic MIT material. Public repair sources
listed in the approved proposal inform workflow design only; none of these dates,
prices, customer records or outcomes were scraped or observed at those businesses.

`build_media.py` creates 24 original 720×440 PNG views per persona, plus two
separate smoke views. Each item has a locator map and equivalent text-led parts
view. No images are downloaded; all diagrams and descriptions are MIT. The
static maps identify original parts only, never current custody or treatment.
Run the history builder before the media builder when changing item inventory.
Committed `bundle.json` files contain the catalog, provenance and exact bytes
for `env.load_seed`; `media.json` keeps attachment references stable on history
regeneration. `media-coverage.json` reports decoded file bytes per bundle.
The 24-view and 1 MiB limits apply separately to each loaded partition.
