# Mendline — implementation in progress

This is the first business-layer slice of the approved #274 design. It is **not
the submitted environment v1** and is not yet a loadable public-runtime package.
The approved proposal remains unchanged.

Run with Node 18+: `cd apps/mendline && npm test`.

Implemented: seeded item intake, first assessment with catalog quotes, quote
acceptance, distinct exact-revision ticket approval, pre-start hold/cancellation,
production start/completion and semantic production retry suppression. Ownership
is separate from custody. Offers bind stable part IDs and integer-cent prices.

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
real MCP verification; quote alternatives and ticket amendments; after-start
hold/fees; custody, returns, original-material state conservation, invoices,
refunds and cases; host-published Mail and Notes/Calendar demonstrations; six GUI
workflows; full synthetic dataset, original PNG assets, provenance and evidence.
