# Mendline — implementation in progress

This is the first business-layer slice of the approved #274 design. It is **not
the submitted environment v1** and is not yet a loadable public-runtime package.
The approved proposal remains unchanged.

Run with Node 18+: `cd apps/mendline && npm test`.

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
The minimal fixture starts with workshop custody; inbound transport is still pending.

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
- Charge/case selectors will search obligations/open cases across retained jobs,
  requiring a unique applicable object, including settled obligations for retry
  detection. These operations are not implemented in this slice.

The business module expects Core's working-copy transaction boundary. Core will
own global expected-version checks and request/event-ID receipts; the tests here
do not claim to verify those behaviors. There is no duplicate runtime or network
adapter. Notifications are not yet implemented or published.

Still required for full approved delivery: schemas/manifest/tool declarations and
real MCP verification; after-start
hold/fees; inbound custody and missing-material recovery,
refunds and missing-part recovery; host-published Mail and Notes/Calendar demonstrations; six GUI
workflows; full synthetic dataset, original PNG assets, provenance and evidence.
