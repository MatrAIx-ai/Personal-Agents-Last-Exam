# Textile-specific replacement offers

This addresses a remaining instance of the repeated-method pattern in the
December 2 implementation review. All historical replacement offers previously
said `replace-matched-fabric` and “New panel and labor”, including a cap sweatband,
towel hanging loop, sleeve lining and glove thumb gusset. The authored textile
catalog now specifies the actual proposed replacement work for each of 48
textiles. The delivered quotes expose 44 distinct replacement methods: the four
organization-owned rental textiles still have no replacement offer. Their
catalog descriptions do not grant replacement permission.

Examples include a replacement sweatband fitted to a cap, a new hanging loop
with hem reinforcement, a new sleeve lining with fitting, and a replacement
glove thumb gusset. These are fictional service descriptions, not sourced
professional estimates or instructions for performing repairs.

The builder carries the chosen method consistently through quote, ticket,
production, treatment history and charge description. It does not rename only
the displayed quote while leaving its authorized work inconsistent.

## Exact change boundary

[`migration.json`](migration.json) compares every field of all four delivered
seeds with commit `a5a876b02dd5192fabdd8e96e7974b3e08d21eb8`. Exactly 605 scalar
fields change, exclusively the old replacement method or its cost-line label.
The report lists each path, before/after value, and complete seed hashes. All
other fields are identical: amounts, quantities, part identities/dispositions,
timestamps, requests, custody, business outcomes, receipts, image references
and ownership. Counts remain 48 textiles, 120 jobs and 997 linked records.
No Task seed, smoke fixture, tool contract or approved proposal changes.

## Verification and limits

- 90 App tests pass (`business.txt`).
- Four actual public-MCP imports compare every job and item to the delivered
  seed, verify attachments and snapshot state, and reset to the same imported
  baseline (`dataset-import.json`).
- History analysis still reports zero out-of-hours actions and zero deliveries
  outside booked windows for all four households.

Reproduce from the repository root:

```sh
node apps/mendline/dataset/build.cjs
node --test apps/mendline/tests/*.test.cjs
node apps/mendline/tests/dataset-import.cjs
node apps/mendline/dataset/analyze-history.cjs
```

Existing browser/layout screenshots remain evidence of their pinned historical
versions. They have not been recaptured for these text changes. This migration
does not finish the missing original-reference comparisons, remove every
synthetic-history pattern, establish independent realism, or qualify a Task.
Prices still come from the declared per-textile synthetic catalog; there is no
claim that this change supplies observed market pricing or visit-specific
commercial estimates.
