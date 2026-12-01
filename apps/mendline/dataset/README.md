# Synthetic service history

`node apps/mendline/dataset/build.cjs` deterministically regenerates four isolated
partitions: Ruth (retired mechanic), Devin (culinary student), Cam (event producer)
and Lee (librarian). Ages, incomes, possessions and histories are entirely invented.
Demographics do not select treatments; explicit item/ownership context does.

Each partition contains 12 items and 30 jobs spanning all 24 months from January
2025 to December 2026. `coverage.json` reports actual counts. The 875 linked records
count items, parts, jobs, quotes, tickets, production records, returns, obligations
and cases once each; history entries, notifications and specifications are not
inflated into this total. It is not a claim of 875 distinct days or task difficulty.

The generator executes existing business handlers for intake, quote choices,
approval, production, return, payment and case resolution. Completed histories
use the Agent `job.close` operation after delivery, payment and claim closure.
Historical notices are omitted from the pending queue;
no historical Mail delivery receipt is fabricated. A consuming Task must supply
its own Mail/Notes/Calendar history and exclude future events at session cutoff.

The four persona documents provide distinct contextual tradeoffs and inventories.
This release covers cancellations, declined quotes, completed repairs, replacements
and resolved material claims, including after-start pauses with renewed approval.
Each partition also retains 15 carrier and 15 direct-dropoff inbound receipts;
these receipts are additional evidence, excluded from the 875-record count above.
Unresolved/reopened histories, after-start scope changes and fees,
media, and detailed dataset/source quality review remain outstanding. The smoke
fixture is separate and is not used to claim historical coverage.

Validate through actual public MCP with:

```sh
node apps/mendline/tests/dataset-import.cjs
```

All text/records here are original synthetic MIT material. Public repair sources
listed in the approved proposal inform workflow design only; none of these dates,
prices, customer records or outcomes were scraped or observed at those businesses.
