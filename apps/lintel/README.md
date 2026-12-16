# Lintel

Lintel is a resettable rental search and tenancy portal for PALE tasks. It is an invented product: the workflows follow common rental-search and resident-portal conventions (reference: Zillow Rentals), and every listing, landlord, address, price and rule in it is made up.

This is **version 0.2.0**, milestones M1 to M3 of the scope in [`proposals/environment/rental-marketplace.md`](../../proposals/environment/rental-marketplace.md). It covers all eight workflows: search, saved searches, tours, applications, lease reading, renewal, landlord offers and notice to vacate. The remaining work is listed at the end.

- App `lintel` 0.2.0, Core API 1.2.0, built and checked on public runtime 1.6.0.
- MCP only. This version has no GUI, no media assets, no external service and no dependency on another App. The Mail and Calendar integrations are deferred and not claimed here; see [Not in this version](#not-in-this-version).
- Node.js 18 or newer. Nothing to install.

## Run it

App-only business tests and a walkthrough, from this folder and with nothing else:

```sh
cd apps/lintel
npm test          # 31 business tests
npm run example   # one scenario event, then a tour booked end to end
```

On the public runtime, from the repository root:

```sh
npm run app:verify -- --app apps/lintel --output .artifacts/lintel.json
node apps/lintel/tests/runtime.check.cjs --output .artifacts/lintel-runtime.json
```

Start the App yourself (two terminals, same run and state folder):

```sh
node apps/lintel/service.cjs --role infra --run demo --state-dir .state --initial-profile sandbox
node apps/lintel/service.cjs --role agent --run demo --state-dir .state
```

Each speaks MCP over stdio. The Agent connection lists Lintel's tools. The Infra connection lists only Core's `env.*` operations.

## What works

| Workflow | Tools | Events |
| :--- | :--- | :--- |
| Search | `lintel.listings.search`, `lintel.listings.get`, `lintel.policies.get` (reads) | `lintel.listing.upsert`, `lintel.listing.withdraw` |
| Tours | `lintel.tours.slots`, `lintel.tours.list`, `lintel.tours.book.preview` (reads); `lintel.tours.book.confirm`, `lintel.tours.reschedule`, `lintel.tours.cancel` (writes) | `lintel.tour.slot_take`, `lintel.tour.cancel_by_landlord` |
| Applications | `lintel.applications.list`, `lintel.applications.get`, `lintel.applications.submit.preview`, `lintel.payments.schedule` (reads); `lintel.applications.start`, `lintel.applications.update`, `lintel.applications.submit.confirm`, `lintel.applications.withdraw` (writes) | `lintel.application.set_status` |
| Lease | `lintel.lease.get` (read) | none |
| Saved searches | `lintel.saved_searches.list`, `lintel.alerts.list` (reads); `lintel.saved_searches.create`, `lintel.saved_searches.delete` (writes) | `lintel.listing.upsert` feeds their alerts |
| Renewal | `lintel.renewal.get`, `lintel.renewal.accept.preview` (reads); `lintel.renewal.request_terms`, `lintel.renewal.accept.confirm`, `lintel.renewal.decline` (writes) | `lintel.renewal.issue_offer`, `lintel.renewal.answer_terms` |
| Landlord offers | `lintel.offers.list` (read); `lintel.offers.respond` (write) | `lintel.offer.issue` |
| Notice to vacate | `lintel.notice.preview` (read); `lintel.notice.confirm`, `lintel.notice.withdraw` (writes) | none |
| Notifications | `lintel.notifications.list` (read) | none |

33 tools: 18 reads and 15 writes, and all 8 planned events. Reads return `status: ok` and never change data. Writes take `request_id` and `expected_version` and return `committed` with the new version. A refusal returns its status with `applied: false` and changes nothing.

### Rules worth knowing

- **Quotes.** The four `*.preview` tools are reads. Each returns a quote: the terms at `ctx.virtual_now`, with `quoted_at`. The matching `*.confirm` takes the quote back unchanged, recomputes it at its own time, and commits only if the terms still match. Otherwise it returns `quote_changed`. Nothing is stored by a preview and a quote has no expiry.
- **Exclusive slots.** A tour slot is `open`, `booked` by this account, `taken` by another renter, or `closed` by the landlord. A slot taken between quote and confirm gives `slot_unavailable`.
- **Fee charged once.** Submitting charges the listing's application fee and adds one ledger entry. A fee paid in the last 30 days (`rules.application_fee_window_days`) covers further applications, so the next submit quotes 0 and adds no entry.
- **Renewal.** The landlord's offer arrives with `lintel.renewal.issue_offer`. The renter can ask for terms that are not on offer (`lintel.renewal.request_terms`, one waiting request at a time); `lintel.renewal.answer_terms` grants them as a new option or declines. Accepting an option sets the lease's `next_term`, with its rent, dates, break clause and early-termination charge. Declining, or letting `respond_by` pass, applies the lease's stated default: month to month at `month_to_month_rent`, or the tenancy ends with the term.
- **Landlord offers.** `lintel.offer.issue` offers to convert the lease to a longer term. Accepting it before `respond_by` moves the lease's end date, appends an amendment line to the lease text and credits the incentive once as an `incentive_credit` ledger entry. It is refused while a renewal's next term is agreed or notice has been given.
- **Notice to vacate.** The quote gives the earliest end date the notice period allows, the earliest one without a charge (the end of the committed term, or the break clause's date when there is one), and the charge for the date asked. Confirming marks the lease `notice_given`. A notice can be withdrawn for `notice_withdrawal_days` after it was given and before its end date; the lease is then `active` again.
- **Saved searches.** A listing is a pending match for a saved search when it matches and was posted or changed after the search's last digest (or its creation). `lintel.alerts.list` shows those matches and the digests so far. A digest is one `saved_search.digest` notification, at most one a day per search, due at `rules.digest_hour_local` (08:00) in the account's time zone after the first pending match.
- **Time.** Lintel has no scheduler and accepts no clock event. Reads derive anything time-dependent from `ctx.virtual_now` without storing it: a tour whose start has passed reads as `completed`, a renewal offer past `respond_by` reads as `lapsed` with the lease showing its default, a landlord offer reads as `expired`, a lease past its notice end date reads as `ended`, past slots are not offered, and the fee window and the renewal window follow the clock. Every write and event first stores what has fallen due, in the same commit. A digest is stored with the time it fell due and names the write or event that stored it as its cause.
- **Notifications.** A confirm, reschedule, cancel, submit, status change, renewal offer, answer to a terms request or landlord offer adds one notification record in the same commit, and a digest is added as above. `lintel.notifications.list` returns them. Lintel does not deliver them and keeps no delivery status.
- **Grading evidence.** Each record a tool writes stores the `request_id` of that write, and each notification names the request or event that caused it, so a grader can join `env.snapshot` data to the agent's own call records.
- **IDs.** A new record takes the next number after the highest of its type (`tour-000006` after the fixture's five tours). Records are closed, never removed, so the same seed and the same calls give the same data.

### Refusal statuses

`not_found`, `invalid_state`, `slot_unavailable`, `quote_changed`, `listing_withdrawn`, `missing_documents`, `already_submitted`, `deadline_passed`, `already_responded`, `notice_too_short`, `no_lease` (from the lease, renewal, offer and notice tools without a tenancy), and `invalid_arguments` for a patch, saved search or terms request that is empty or contradicts itself. Core adds `permission_denied`, `stale_version`, `idempotency_conflict` and `invalid_event`.

## Data

- `fixtures/minimal.json` is one renter account in a fictional metro, with history from January 2025: the search that found 48 Linden Ave (two tours, an approved application and an 18-month lease from February 2025), the May 2026 move to 12 Tannery Row (two tours, an approved application and the current lease from August 2026, now with an open renewal offer), an application turned down in April 2027, a tour on 5 June 2027 and a draft that still lacks a pay stub. It holds 17 listings (12 listed, 5 from earlier moves and withdrawn), 3 landlords, 48 tour slots, 5 tours, 4 applications, 3 fees, the renewal offer `rnw-0001` (open until 30 June 2027) and 12 notifications. `fixtures/clock.json` starts the clock on 8 June 2027.
- The fixture is written by `scripts/build-fixture.cjs`. The catalog and the two leases are hand-authored templates. Everything a tool or event can produce (listings and their tour slots, tours, applications, fees, the renewal offer and notifications) comes from replaying the scripted history through Lintel's own handlers, each step at its own virtual time with its own request or event ID, so those records are what Lintel itself stores. No randomness, no model output, no collected data, no reference-product data. See `contribution/dataset.json`, and `node scripts/fixture-dates.cjs` for the fixture's dates by month.
- This fixture is a smoke fixture. The evaluation dataset covering 2025-01-01 through 2026-12-31 is planned with the generator in the last milestone.
- A Task loads its own account and history with `env.load_seed` using `schemas/seed.schema.json`. `validateSeed` rejects dangling references, impossible dates, a booked slot with no tour, two tours on one slot, two open applications for one listing, two current leases, a next term from a renewal the lease did not accept, two notices in force on one lease, and a lease whose status disagrees with its notice.
- `fixtures/policies.json` has the two profiles Core requires. `scenario` allows every read plus `lintel.applications.update`, limited to application `app-000004` (the draft) and its `documents` field. `sandbox` allows every tool.
- Landlord and agent records can carry a `person_id` or a Contacts ID, and an application document can carry a Files ID, when a Task seeds one. Lintel stores these as references and reads nothing from another App.

## Generated files

`scripts/definitions.cjs` is the single source for record shapes, event payloads and the tool catalog. `npm run build` writes `schemas/seed.schema.json`, `schemas/events.schema.json`, `tools.json` and the fixture from it. A business test fails if any of them is out of date. `schemas/state.schema.json` and the asset, bundle, dataset, quality and resources schemas are the runtime's provided copies. After changing the tool list, run `node runtime/sdk/sync.cjs` from the repository root so `contribution/contribution.json` lists the same operations.

## Evidence

The delivery evidence index, with the saved reports, is [`evidence/README.md`](evidence/README.md).

| Check | Command | Result on runtime 1.6.0 |
| :--- | :--- | :--- |
| Business tests, App only | `npm test` | 31 of 31 pass. One success and the refusals for each workflow, every event, time-derived cases, seed validation, the fixture's history, determinism, and seeded random walks over all 33 tools and 8 events that re-check every invariant after each step. |
| Public verifier | `npm run app:verify -- --app apps/lintel` | Passed: package and contracts load, real MCP discovery and read, Agent cannot call Infra operations, history load and rejection, event commit, retry and conflict, reset to baseline. |
| Lintel on real MCP | `node apps/lintel/tests/runtime.check.cjs` | 42 of 42 pass: policy profiles and constraints, duplicate and stale requests, events, the virtual clock, a saved-search digest stored by the first write after it fell due, a renewal answered by event and accepted, a landlord offer refused and declined, a notice with its charge, a Task-style seed, reset, and two instances in one run. |

| Workflow | Business tests (`tests/business.test.cjs`) |
| :--- | :--- |
| Search | "search: filters find the listing...", "search: unknown listing is not_found..." |
| Tours | "tours: preview then confirm...", "tours: a slot another renter took...", "tours: reschedule and cancel...", "tours: once the start has passed...", "tours: the landlord can cancel..." |
| Applications | "applications: submit charges the fee once...", "applications: missing documents...", "applications: status moves by event...", "listing withdrawal cancels booked tours..." |
| Lease | "lease: terms, renewal window and rent dates...", "lease: an account with no tenancy..." |
| Saved searches | "saved searches: a matching listing shows as new...", "saved searches: no digest without a write..." |
| Renewal | "renewal: ask for a break clause...", "renewal: after respond_by the offer reads lapsed...", "renewal: decline applies the default...", "renewal events: issue and answer check..." |
| Landlord offers | "landlord offers: accepting before respond_by...", "landlord offers: after respond_by the offer reads expired..." |
| Notice to vacate | "notice: the quote gives the earliest dates...", "notice: leaving inside an agreed term costs its charge..." |

## Where this differs from the proposal text

- `quote_changed` carries the current quote inside its message. Core builds every refusal from a status and a message only, so a refusal cannot return structured data. The preview tool returns the same quote in structured form.
- `lintel.listing.upsert` accepts an optional `slots` list so a task can post a listing together with its tour slots. The proposal's example without `slots` is still valid and is `examples/scenario.json`.
- The proposal does not say how long a notice can be withdrawn. Leases carry `notice_withdrawal_days` (14 in the fixture, stated in the lease text), and a notice can be withdrawn until that many days after it was given and before its end date.
- A next term records its break clause and early-termination charge (`break_clause_after_months`, `early_termination_fee`), so the notice quote can price leaving inside a renewed term. The proposal's example ("12 months at 1,190 with a break clause after 6 months") needs both.
- A landlord offer converts the lease to the offered term counted from the lease's start date, and is refused while a renewal's next term is already agreed, so the two never set conflicting terms. One renewal offer and one landlord offer can be open on a lease at a time, and one terms request can wait on a renewal offer at a time.
- A digest's `cause` is the write or event that stored it, since the digest itself is driven by the clock.

## Not in this version

Planned in the proposal and not implemented yet:

1. Mail integration (M4), deferred: the `messaging.publishes` declaration for Mail's `channel.email`, the outbound adapter that turns a notification record into the wire message, and the integration run against Mail. Nothing in this version claims delivery to Mail.
2. Calendar integration (M4), deferred: `lintel.tours.export_ics` and the import run against Calendar.
3. App-owned pages following the `apps/notes` convention and Zillow Rentals' layout, with reference and implemented screenshots, layout scores, ordered workflow sequences and browser tests, as recorded on PR #39.
4. The evaluation dataset covering 2025-01-01 through 2026-12-31, with its monthly coverage report and provenance, and the full validation report. Per the review of 11 December, listings are to come from real Zillow Rentals pages, anonymised, with the renter's own records synthetic.

Also out of scope: real payments, lease signing, joint applications, landlord-facing tools and media assets.

## License and provenance

MIT, see `LICENSE`. All data is invented. No Zillow code, assets, listings or data are used, and no code, schema or data from any real rental platform. Fees, deadlines and policies are benchmark rules, not statements about any real product.
