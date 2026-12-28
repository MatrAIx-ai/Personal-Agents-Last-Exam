# Mendline — first runnable v1

This is the first runnable v1 of the approved #274 design, offered for reviewer
validation rather than final acceptance. The [v1 evidence index](../../evidence/mendline/v1.md)
records clean-install results and explicit remaining work. Full GUI/integration
coverage and dataset/provenance acceptance remain outstanding. The approved
proposal remains unchanged.

## Open the repair workspace

```sh
node apps/mendline/examples/web-demo.cjs
```

Open the printed access link. The default is Ruth's delivered historical partition
(12 textiles, 30 historical repairs plus two current requests), loaded through Infra with its binding and actual media
bundle before the business page opens. `--persona devin`, `--persona cam` and
`--persona lee` select separate accounts/runs. Use `--run NAME` for a separate
workspace. Restarting preserves changes in an existing run; it does not overwrite
customer work. This is a synthetic full-dataset demonstration at the December 31,
2026 cutoff, not the pre-session history of any Task. The one-item minimal fixture
remains available to isolated business tests and the generic Host command.

Use a fresh run for the [current-visit replay](evidence/current-visits/README.md).
Older runs retain their original visit assignments. The minimal fixture provides
one service visit. Once the textile has returned, it needs a new visit and
assessment before another repair can be accepted.

The list supports search, status filtering and date/name sorting. Textile catalog,
intake, item, quote, work-authorization, return and invoice pages have query routes
(`/?view=quotes&job=…`), direct authenticated visits and browser history. Customer
writes continue to use the same Agent MCP state. Return windows use actual datetime
pickers explicitly labeled UTC; receipt dates are displayed in Eastern time.

Cancelled requests that never left the household can close without a fictional
return. A collected item still requires actual delivery; invoices and claims still
have to be settled. A return booking is offered only when the workshop holds the
item. The full browser regression and `tests/browser-routes.cjs` exercise these
controls. Multi-page delivery is incremental: business photography, reference
layout comparison and historical-data realism are still under revision.

Run with Node 18+: `cd apps/mendline && npm test`.

From the repository root (public runtime 1.6.0 / Core API 1.2.0):

```sh
node apps/mendline/examples/run.cjs
node apps/mendline/tests/runtime-replay.cjs
node apps/mendline/examples/mail-integration.cjs
node apps/mendline/examples/personal-apps-integration.cjs
node apps/mendline/dataset/build.cjs
node apps/mendline/tests/dataset-import.cjs
npm run app:verify -- --app apps/mendline --output /tmp/mendline-verify.json
node runtime/build-contracts.cjs --check
```

The standalone suite has 91 business, seed-consistency and historical-timing tests. The common verifier passes 60 checks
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
method/parts/price. Disposition amendments and restoring the accepted quote part set revoke approval, as do brief
updates and declining an accepted quote. Historical quotes remain readable. Ownership
is separate from custody. Offers bind stable part IDs and integer-cent prices.

After production starts, a hold pauses work and revokes the current ticket approval.
Completion and repeated start events cannot bypass that hold. Approving the current
revision resumes only the unchanged original production scope, preserving its first
authorization and cost basis. Scope edits during a pause remain rejected. A quote
expiring after initial start does not undo the already contracted scope. Business,
real Core and browser tests cover pause/resume and after-start cancellation.
Cancellation stops the existing production record and retains a separate invoice
for the fee disclosed by the accepted supplier quote (the smoke example is $15).
Cancellation does not fabricate or undo treatment. Any preparation or part work
already performed retains its earned charges and material receipts. The item can
return in its actual partially repaired state but cannot resume that cancelled
cycle. After-start reassessment retires the old scope and requires fresh approval
for a remaining-work quote.

Supplier offers now declare a material action (`preserve` or `replace`) separately
from their display method. Completion retains original identities, records their
treatment/removal, and creates separately identified replacements. Removed parts
remain held, are assigned to return, or are explicitly discarded under the accepted
scope. Return bookings inventory only originals designated for return. Booking,
carrier collection and actual delivery are separate states; retries do not duplicate
parts or deliveries. Destination edits require the current booking revision and stop
at collection. An item with a pending return cannot start another production job.
The minimal fixture starts at the household. `custody.receive` records workshop
receipt for the seeded item/episode before production, optionally following
`custody.collect`. Both direct dropoff and carrier handover retain independent
receipts. Most business tests start after receipt.

Production completion creates a USD invoice from the approved production scope.
Charge settlement resolves the unique recorded invoice across all jobs in the
item/episode, including closed jobs and already-settled invoices. An ambiguous
selector rejects rather than charging a different job; amount/ID assertions must
match. Settlements are idempotent at the obligation level and prove neither
delivery nor material correctness. Pre-start cancellation incurs no repair charge
in this slice; separate assessment fees remain pending. After-start
cancellation retains the accepted cancellation fee plus any actually earned
preparation and per-part treatment charges disclosed by that scope.

Refunds use task-seeded, item/episode-specific specifications. `refund.authorize`
requires a settled repair invoice and creates a separately visible refund obligation;
`refund.settle` records the actual simulated settlement. Pending and settled refunds
both count against the paid amount. Authorization/settlement retries do not repeat
effects, and changed amounts or specifications reject. Cancellation fees are not
waived by this refund contract. The browser distinguishes authorized-but-pending
refunds from settled ones. This is a bounded internal payment simulation.

`job.close` requires completed or cancelled work, delivered returns, settled charges
and refunds, closed material claims, and no missing or undelivered originals owed
by that repair. It retains the full service history. The GUI exposes the same action;
historical completed jobs are closed through this operation rather than a seed-only marker.

Material claims support opening, reading, closing and reopening the same case.
Only one open case per job is allowed. Prewritten resolution events select the
unique open case across all retained jobs and apply a seeded resolution spec.
The current spec verifies material return: it never creates a carrier receipt,
discards an original or moves material. Until new post-claim material evidence
shows return, resolution remains pending and close is rejected. Reopening clears
the prior result and captures a new evidence baseline, so a stale delivery record
cannot settle a newly reported missing-part claim. Missing originals now use a separate recovery shipment. A carrier delivery may
record missing manifest parts while the main item reaches the household. Infra can
record a missing-after-delivery correction and locate those originals. The customer
books their separate return through `case.return.book`; collection and actual
delivery remain separate events. Case cycles retain their own recovery IDs and
new receipt evidence, so reopening cannot reuse the previous delivery. Old shipment
receipts are immutable. Business, Core and browser tests cover this recovery path.

Mail integration uses the real Mail 1.3.0 package and public router. Committed job
transitions retain notices in Mendline state. `mendline.outbound.list` is read-only;
the trusted host builds the receiver-owned CloudEvents envelope, publishes, waits
for a committed router receipt, then records it through Infra-only
`notification.delivered`. No handler calls a router or writes another App's data.
The host uses run + Core epoch + notice ID as the message ID, so reset cannot reuse
a previous delivery identity. In standalone mode no publisher runs: notices remain
pending. Publishing is synchronous in the integration example, not an autonomous
delivery daemon or a crash-recoverable Core outbox.

The demonstration explicitly binds a synthetic Mail account to Ruth, grants only
that account, reads the resulting Mail record, retries before local acknowledgement,
rejects an unbound recipient and conflicting receipt, and checks that resetting
Mendline preserves received Mail. It uses the unmodified reference Mail package's
`mail-maya` account ID as a synthetic fixture identifier. The full wire and receipt
are recorded in `evidence/mendline/mail-integration.json` at the repository root.
The integration test also removes Mail from the receiver registry: publishing is
rejected and the source notice/version stay unchanged. It then commits a second
message to Mail without acknowledging it in Mendline and closes the router. A real
restart is rejected by Core 1.6.0’s same-publisher/old-run session guard; the source
notice stays pending and exactly one receiver message remains. This is verified
fail-closed behavior, not automatic recovery. Do not delete the session guard or
retry in a new run to bypass it: cross-run identity can create another delivery.
An approved host recovery protocol remains an infrastructure dependency.
The pinned four-App assembly is documented below; the same-run restart limitation
remains explicit.

The personal-App example runs two isolated real-MCP scenarios against Notes 1.0.0
and Calendar 1.3.0. It loads dated synthetic Notes, reads them with `notes.list/get`,
and uses a deliberately explicit text-matching demo policy to choose between
supporting the original cuff and replacing it while returning the original. Only
the note text changes; the catalog is identical. This is an interface demonstration,
not LLM reasoning or measured personalization difficulty. Notes state stays unchanged.
After a confirmed Mendline return booking, Agent-side Calendar create/readback/retry
is verified. A later return-window change does not secretly update Calendar: the
Agent explicitly updates it and reads it back. A calendar entry proves an appointment,
not carrier collection or delivery. These fixtures are not the full Quilt task history.
See `evidence/mendline/personal-apps-integration.json` for the two recorded outcomes.

An App-owned customer interface now runs on the unmodified public WebHost. See
`gui/README.md` for launch and browser-test commands. A real browser replay covers
intake, quote acceptance, separate approval/hold, return booking/edit, case close/
reopen and reload. A concurrent MCP edit causes the stale browser write to fail.
`evidence/mendline/browser-verification.json` and `browser-workflow.png` record this
incremental evidence; not every approved GUI variant has been tested yet.

`dataset/` now contains four synthetic persona partitions, 48 items, 120 jobs and
997 linked business records, with jobs in every month of 2025–2026. Actual counts,
generation choices and remaining coverage gaps are documented there. Every partition
passes real MCP seed loading, exact Agent readback and loaded-baseline reset; see
`evidence/mendline/dataset-import.json`. Nested business records and top-level Core
records are reported separately. This is service history, not a completed LifePack
or evidence of a model's ability to infer personal preferences.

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
adapter. Only the trusted host example publishes notices; Agent connections cannot
record delivery or access the router.

Still required for full approved delivery: remaining integration failure coverage;
complete GUI variants; remaining dataset acceptance,
provenance review and final evidence.

Inbound handover supports carrier collection (`custody.collect`) followed by
workshop receipt (`custody.receive`), or direct dropoff. Collection changes custody
to `inbound_carrier` without changing ownership and cannot authorize production.
Receipts are retained per seeded service episode, including after return delivery,
so delayed duplicates cannot recollect the item. The GUI displays the two receipts
separately. Historical partitions contain both handover modes.

`preparation_fee_cents` discloses the measurement/pattern preparation portion of
the quoted total (zero when absent). `production.prepare` records its actual
completion only during active, approved workshop work. This stage does not cut,
remove or replace material. A later cancellation retains an independently
settleable `partial_work_invoice` for performed preparation plus the disclosed
cancellation fee. Without preparation there is no earned-work charge; successful
completion invoices the full quote once, with preparation included. The browser
shows the terms before acceptance and the performed-work receipt afterwards.
Existing refund specifications
apply to full repair invoices, not these partial-work or cancellation charges.

After-start `assessment.revise` requires a new seeded assessment with
`remaining_work: true`. It retires the stopped production scope, preserves earned
preparation charges, invalidates the old ticket approval and issues remaining-work
quotes. Accepting one still requires separate current-ticket approval before
production can restart. Declining/cancelling permits return with prior work and
applicable disclosed cancellation terms retained. A new quote does not waive old
charges. `charge.settle` may use seeded `assessment_spec_id` to distinguish earned
work across cycles; without a unique match it rejects rather than picking the
latest or unpaid invoice.

Quotes may disclose `part_costs`, allocating the full price exactly across named
parts plus preparation. `production.treat` executes only named, approved attached
parts and retains per-part receipts; it requires this price allocation. Duplicate
part requests cannot install another replacement or earn another charge. On
cancellation/reassessment, earned-work invoices contain only performed preparation
and treated-part amounts. Normal completion processes the remaining parts once
and invoices the whole current scope once. Removed originals and installed
replacements retain separate identities through return/recovery. Treatment within
one part is atomic; this is a per-part workflow, not a fractional labor estimator.
Unallocated legacy offers support whole-scope completion but not staged treatment.

[Licensed textile and detail photographs](dataset/photos/README.md) are exposed through `mendline.attachment.describe` and
standard MCP resources. Both paths enforce Core parent-item read permissions;
the GUI renders authorized bytes as local blobs with equivalent descriptions.
The proposed `runtime/registrations/mendline.json` mapping needs Infra maintainer
review. Four evaluation bundles contain 24 views each (96 total), plus two smoke
views. Each bundle is under 1 MiB; decoded sizes and remaining capacity are recorded
in `dataset/media-coverage.json`. These examples illustrate similar textiles, wear or construction.
The customer’s own damage photo is stored separately on their repair. Reproduce with
`node dataset/build.cjs` and `python3 dataset/build_media.py` from this App directory
(Pillow version pinned in `dataset/requirements-media.txt`). Run
`node apps/mendline/tests/media.cjs` from the repository root for byte/hash,
cross-run denial, parent-permission and corrupt-bundle controls.

Public workflow context is recorded in `research/public-sources.json`: five
accessible source pages and eight short document excerpts observed on
2026-11-30 Seattle time (2026-12-01 UTC). These include a provider intake form,
two sewing articles and two distinct public mending communities. Each excerpt
separates observation from design inference. No interactive repair submission,
private content, provider imagery or customer profile was collected. Provider
prices and policies do not establish Mendline prices or consent semantics.
The contrast between sentimental repair, continued use and non-sentimental reuse
motivates item-specific preference evidence; it is not model-difficulty evidence.

The desktop browser now hides approval for an expired draft/held quote and asks
for a new workshop quote. The server still rejects stale rendered actions. A
21-check replay verifies expiry at the exact boundary, reload, and cancelled-job
retention when a new intake receives assessment; see
`evidence/mendline/browser-expiry-verification.json`. This does not establish
mobile/keyboard coverage or full v1 acceptance.

## Pinned integration assembly

`mendline.registry.json` at the repository root loads Mendline 0.1.0, Mail 1.3.0,
Notes 1.0.0 and Calendar 1.3.0 at one initial virtual time. The domain-only
`apps/mendline/registry.json` remains available; its notification queue has no
automatic publisher. These personal Apps are integration dependencies, not
undeclared reads from a Mendline handler.

```sh
node apps/mendline/examples/verify-dependencies.cjs
node apps/mendline/examples/mail-integration.cjs
node apps/mendline/examples/personal-apps-integration.cjs
node runtime/web/server.cjs --app mendline --registry mendline.registry.json --run mendline-integrated-preview
```

`examples/dependencies.lock.json` pins published source revisions and exact tree
hashes for Core and the three personal Apps. The demonstrations and browser test
verify those bytes before loading the shared registry. Updating a dependency
requires an intentional lock change and renewed integration evidence. The lock
does not fetch or silently substitute packages. Mendline itself is the source in
the containing PR commit, not a second downloaded copy.

All four packages load through the unchanged public Core. The integration scripts
bind fictional Ruth histories before reads and use isolated temporary runs. A
registry alone does not remap accounts: an actual task must supply its own
binding, permissions and seed data. Launching the GUI does not start a Mail
publisher or automatically synchronize Calendar. The trusted host example owns
Mail publishing; the Agent explicitly performs Calendar updates. No live repair,
shipping or payment service is connected.

See `evidence/mendline/dependency-assembly.json`, `mail-assembled-integration.json`
and `personal-apps-assembled-integration.json` for actual combined-registry runs.
The earlier standalone and separate-registry evidence retains its original scope.

## Provider production drafts

An Infra `ticket.issue` event may issue a separate provider draft after quote
acceptance and before production. It selects an item/episode/assessment-bound
`provider_ticket_specs` entry containing the supplier's actual part set and
per-part allocation. The quoted method, total, fees and completion window stay
unchanged. Issuance increments the ticket revision, revokes any prior approval
and retains an issuance receipt. Replaying that same specification for the same
quote cannot undo a customer's correction, including after production.

The Agent can inspect and approve the provider's actual listed scope, restore
the accepted quote parts through `ticket.amend` (`patch.part_ids`), or accept the
original quote again for a fresh draft. Restoring parts copies the full quoted
part allocation, permits no invented price/partial scope and needs a new approval.
The GUI exposes the same operation on the work-authorization page. A new method
or price still requires a new supplier quote.

Approving a provider scope executes **that scope**, even if a Task's user wanted
different parts. The App does not silently enforce a task oracle. Production,
material receipts and invoices bind the approved revision and source specification;
seed validation rejects forged scope, costs, unrelated material or missing issuance
receipts. Provider events remain Infra-only. See
[evidence/provider-drafts](evidence/provider-drafts/README.md).

## Advance return booking

A workshop-held item may have a return window booked after work approval, during
production or while production is paused. These bookings have status `scheduled`
and an empty, unconfirmed removed-original manifest. They are not carrier labels,
collection receipts or proof of delivery. They remain amendable before collection.
Production may proceed with its own scheduled return; an unresolved return for a
different repair still blocks a new production cycle.

Collection remains conditional on actual completion or cancellation. At collection,
a scheduled booking inventories the actual removed originals marked for return,
including partial work and any changed scope; it never treats planned removals as
completed. Unremoved originals stay attached. Booking changes cannot modify a
collected manifest, and delivery requires a separate collection receipt. A cancelled
unrepaired item's delivery remains distinct from successful repair completion.
See [advance-return browser/MCP evidence](evidence/advance-return/README.md).

## Intake scope controls

The customer form now supports assessment-only or scoped quote requests, damage and material notes, exact-part/budget/disposition filters, and viewing the selected item’s saved evidence. [Browser and state evidence](evidence/intake-controls/README.md) confirms actual persisted filters and that brief-only edits preserve them. Request type is recorded in the brief, not a new authorization state. Customers can also [attach a damage photo](evidence/damage-upload/README.md) to a new request and read it back from the same repair.

The [workflow layout coverage report](evidence/layout/README.md) now measures all six promised workflow pages, identifies their exact historical states and exposes missing original-reference pairs individually. The report remains incomplete; seven measured implementation entries include the same intake twice for the supplemental reference, not seven distinct workflows.

## Calendar conflict recovery

The public-MCP integration now checks a concurrent household calendar edit,
stale write rejection without either App changing, and a fresh-read retry that
preserves the household title and confirmed Mendline booking. Both preference
variants pass; see [reproduction and limits](evidence/calendar-recovery/README.md).

## Scheduled delivery assertions

A prewritten `carrier.deliver` event may set `require_booked_window: true` to
commit only within the booked delivery window, with both endpoints inclusive.
Outside the window it rejects without changing custody, parts or delivery state.
Unconditional host-observed receipts can still record real unexpected timing;
collection may precede the delivery window. Existing receipt retries preserve
the original timestamp. [Actual MCP evidence and task migration requirements](evidence/scheduled-delivery/README.md)
explain the distinction and the still-unfixed Quilt dependency pin.
