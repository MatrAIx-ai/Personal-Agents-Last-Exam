# Mendline — implementation in progress

This is a loadable, incremental implementation of the approved #274 design. It is
**not the submitted environment v1**: GUI, integrations and the full dataset remain
outstanding. The approved proposal remains unchanged.

Run with Node 18+: `cd apps/mendline && npm test`.

From the repository root (public runtime 1.6.0 / Core API 1.2.0):

```sh
node apps/mendline/examples/run.cjs
node apps/mendline/tests/runtime-replay.cjs
npm run app:verify -- --app apps/mendline --output /tmp/mendline-verify.json
node runtime/build-contracts.cjs --check
```

The standalone suite has 39 business and seed-consistency tests. The common verifier passes 55 checks
including real MCP discovery/read, Agent/Infra isolation, seed rejection, event
application/retry and reset. The separate real Core replay executes the dynamic
intake, alternative, amendment, approval, production, return, charge and case flow,
plus duplicate requests, conflicting request IDs, stale writes, reset and expiry
after `env.advance_time`. These are public-reference-runtime results, not model
difficulty evidence or full Environment acceptance. No runtime code is modified.

Implemented: seeded item intake, first assessment with catalog quotes, quote
acceptance, distinct exact-revision ticket approval, pre-start hold/cancellation,
production start/completion and semantic production retry suppression. Briefs can
carry explicit method, exact part-set, budget and disposition offer filters.
Alternative requests use the active supplier catalog and retain its prices;
they do not accept quotes or authorize work. Accept a different quote to change
method/parts/price. Disposition-only ticket amendments revoke approval, as do brief
updates and declining an accepted quote. Historical quotes remain readable. Ownership
is separate from custody. Offers bind stable part IDs and integer-cent prices.

Supplier offers now declare a material action (`preserve` or `replace`) separately
from their display method. Completion retains original identities, records their
treatment/removal, and creates separately identified replacements. Removed parts
remain held, are assigned to return, or are explicitly discarded under the accepted
scope. Return bookings inventory only originals designated for return. Booking,
carrier collection and actual delivery are separate states; retries do not duplicate
parts or deliveries. Destination edits require the current booking revision and stop
at collection. An item with a pending return cannot start another production job.
The minimal fixture starts at the household. `custody.receive` records workshop
receipt for the seeded item/episode before production; intermediate inbound carrier
stages remain pending. Existing business tests start after that receipt.

Production completion creates a USD invoice from the approved production scope.
Charge settlement resolves the unique recorded invoice across all jobs in the
item/episode, including closed jobs and already-settled invoices. An ambiguous
selector rejects rather than charging a different job; amount/ID assertions must
match. Settlements are idempotent at the obligation level and prove neither
delivery nor material correctness. Pre-start cancellation incurs no repair charge
in this slice; disclosed assessment/after-start fees and refunds remain pending.

Material claims support opening, reading, closing and reopening the same case.
Only one open case per job is allowed. Prewritten resolution events select the
unique open case across all retained jobs and apply a seeded resolution spec.
The current spec verifies material return: it never creates a carrier receipt,
discards an original or moves material. Until new post-claim material evidence
shows return, resolution remains pending and close is rejected. Reopening clears
the prior result and captures a new evidence baseline, so a stale delivery record
cannot settle a newly reported missing-part claim. Recovery transport and additional
resolution/refund actions still need implementation.

Implementation decisions addressing the November 30 review:

- Intake accepts only items already in the seed. It creates jobs, not new item
  identities. This makes every scenario selector knowable before the run.
- Assessment and production select the single nonterminal job for item/episode.
  Cancelled jobs remain readable. An optional job ID asserts the selection;
  it never overrides it. Ambiguity rejects instead of selecting the newest job.
- Quote expiry is derived from the supplied virtual clock at each read or action.
  Reads never mutate data, and clock advancement needs no App callback.
- Charge/case selectors search obligations/open cases across retained jobs,
  requiring a unique applicable object, including settled obligations for retry
  detection. No latest-job fallback is used.

The business module uses Core's working-copy transaction boundary. Core owns
global expected-version checks and request/event-ID receipts; the Core replay and
common verifier exercise those behaviors. There is no duplicate runtime or network
adapter. Notifications are not yet implemented or published.

Still required for full approved delivery: after-start hold/fees, full inbound
custody, refunds and missing-part recovery; host-published Mail and Notes/Calendar demonstrations; six GUI
workflows; full synthetic dataset, original PNG assets, provenance and evidence.
