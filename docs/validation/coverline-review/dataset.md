# Coverline M1 data and proposed M2 history

## M1 seed

The default run loads one fictional owner and vehicle, two providers, two dated quote
requests, one provider question, two written quote versions, and four original
files. Both quotes use the first application and quote versions. The five workflow
records are dated November 24, 2026, Pacific time. Tests produce additional
versions in disposable runs.

The [coverage report](dataset-coverage.json) gives the seed SHA-256, dates, source
references, record counts by provider and kind, and counts for each month in the
requested window. A question's first notice supplies its date. The reply deadline
is a separate field. The revision trace shows the original and revised terms
under the same provider and application identity.

The [dataset declaration](../../../apps/coverline/contribution/dataset.json)
identifies the authored source. The [provenance note](../../../apps/coverline/PROVENANCE.md)
describes the authored data and deterministic originals. The App uses CC0
synthetic records and files.

From the checkout root, reproduce the counts and load a fresh scene.

```sh
node docs/validation/coverline-review/count-coverage.cjs
node apps/coverline/examples/run-connected.cjs
```

The example talks to public MCP in a temporary run. It queries the seeded
workspace, answers the provider question, and checks the new quote. To inspect
the initial state in a browser, run the [usage guide](README.md#usage). At the MCP
interface, call `coverline.workspace.get` with `{}` for the initial records. Call
`coverline.requests.list` and `coverline.quotes.list` with `{}` for current
questions and written quote versions.

## Proposed M2 history pack

Keep the three reviewed scenes and four providers in the approved M2 scope.
Add a separate synthetic history pack for January 1, 2025 through December 31,
2026. Use renewal periods and sourced changes to place quote requests, provider
questions, revisions, and written terms on plausible dates. Include changes to
drivers, mileage and coverage, unanswered questions, corrected terms and
expired quotes. Keep each scenario replayable from its own starting state.
Record the dated public sources used to guide coverage terminology and
provider behavior where available. Personal quote histories use authored
records because the reference workflow collects private customer data.

Ship a manifest with stable IDs, scene and provider IDs, timestamps, source
references, and SHA-256 hashes for the seed, event files and originals. Report
the count by calendar month, provider, record kind and source, and report the
number of distinct dates with actual activity. Include a load-and-query example
that retrieves an original quote and its revised terms. Aim for about 300
distinct dates where the scenario design supports it. Record the resulting
count and its coverage gaps.

The history pack is proposed for review in #46. M3 covers independent
reproduction and human review.
