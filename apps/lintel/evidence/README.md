# Lintel 0.1.0: delivery evidence for the first version

This is the evidence index for the first version of the plan approved in PR #39 (proposal file at `4da935d`), in the format of [`docs/submission-evidence.md`](../../../docs/submission-evidence.md).

**Scope.** The first version is MCP only: search, tours, applications and lease reading, with their five events and notification records (19 of the 34 planned tools). There is no GUI in this version, so there are no reference or implemented screenshots. The App-owned pages, the Mail and Calendar integrations and the evaluation dataset covering 2025-01-01 through 2026-12-31 are deferred to later milestones, as recorded on the PR, and nothing here claims them.

**Versions.** Lintel 0.1.0 (Core API 1.2.0) on the public runtime 1.6.0 at `main` `6933c43`, tested with Node.js 22.23.5 and 24.22.3 on Linux. The App commit is the one named in the `/submit-implementation` comment on PR #39.

## Rerun

From the repository root:

```sh
(cd apps/lintel && npm test)
npm run app:verify -- --app apps/lintel --output .artifacts/lintel.json
node apps/lintel/tests/runtime.check.cjs --output .artifacts/lintel-runtime.json
node apps/lintel/scripts/fixture-dates.cjs
```

Saved outputs are in [`reports/`](reports): the business test run (`business-tests.node22.txt`), the public verifier (`app-verify.node22.json`, `app-verify.node24.json`), the real-MCP runtime check (`runtime-check.node22.json`, `runtime-check.node24.json`) and the fixture's date report (`fixture-dates.json`). The verifier's `package_sha256` in those reports, `848eaa1f0213dbb016d8e4ddfca664160490e7709b829037b8c5045af4237edd`, is the digest of `apps/lintel` without this `evidence/` folder. The digest covers every file in the package, so a rerun on the full package reports a different value.

## Index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Search | Delivered, MCP only. Lintel 0.1.0, runtime 1.6.0 | N/A: MCP-only first version | After the scenario event posts `lst-0142`, `lintel.listings.search` with rent, bedroom, pet and move-in filters returns `lst-0109`, `lst-0105`, `lst-0142`, `lst-0110` by rent and changes nothing. `lintel.listings.get` on an unknown ID is `not_found`. A withdrawn listing leaves search and reads as withdrawn. | Business: the two "search:" tests. Runtime: "search finds the new listing" after a task event. | N/A: no dependency | Smoke fixture, [`fixture-dates.json`](reports/fixture-dates.json) | Passed |
| Tours | Delivered, MCP only | N/A: MCP-only first version | `lintel.tours.book.preview` then `lintel.tours.book.confirm` stores a confirmed tour, books the slot and adds one notification. A slot taken between quote and confirm is `slot_unavailable`; changed terms are `quote_changed`. Reschedule and cancel move the slot and raise the sequence. After its start a tour reads as completed, and the next write stores it. The landlord can cancel by event. | Business: the five "tours:" tests. Runtime: confirm, duplicate `request_id`, `idempotency_conflict`, `stale_version`, `slot_unavailable` between quote and confirm, and the clock checks. | N/A | Smoke fixture | Passed |
| Applications | Delivered, MCP only | N/A: MCP-only first version | Start, update documents, preview and confirm charge the listing's fee once, with one ledger entry and one `application.received` notification. A second application within 30 days quotes 0 and adds no entry. Missing documents, a double submit, a withdrawn listing and bad patches are refused and change nothing. Status moves by event; withdrawing a listing closes undecided applications and keeps the fee. | Business: the three "applications:" tests and the listing-withdrawal test. Runtime: the `scenario` profile allows `lintel.applications.update` only for `app-000004` and its `documents` field. | N/A | Smoke fixture | Passed |
| Lease reading | Delivered, MCP only | N/A: MCP-only first version | `lintel.lease.get` returns the current lease (`lease-0002`), its renewal window derived from the clock and its terms; `lintel.payments.schedule` lists rent dates. An account with no tenancy returns `no_lease`; a fixed term that has run out reads as ended. | Business: the two "lease:" tests. | N/A | Smoke fixture | Passed |
| Notification records | Delivered as records only | N/A | Every confirm, reschedule, cancel, submit and status change adds one notification record in the same commit; `lintel.notifications.list` reads them. Lintel delivers nothing and keeps no delivery status. | Business: the tours and applications tests check the notification each write adds. Runtime: "one tour.confirmed notification names the tour and the request". | N/A: Mail delivery is deferred | Smoke fixture | Passed |
| History, seed and reset | Delivered | N/A | The fixture's history starts in January 2025 and is replayed through Lintel's own handlers: two tours and an approved application for 48 Linden Ave (lease from February 2025), two tours and an approved application for 12 Tannery Row (lease from August 2026), an application turned down in April 2027, a tour on 5 June 2027 and a draft. `validateSeed` rejects dangling references, impossible dates, a slot held by two tours, two open applications for one listing and two current leases. A Task-style seed loads with `env.load_seed`; reset returns to it in two consecutive runs; a second instance in the same run keeps its own data. | Business: "history a Task loads is checked..." and "the fixture carries history from January 2025...". Runtime: the `env.load_seed`, reset and second-instance checks. Verifier: "Infra loads history, relationships and assets", "Invalid history is rejected" and "Reset restores the loaded business baseline". | N/A | [`fixture-dates.json`](reports/fixture-dates.json): 92 dated records on 28 distinct dates from 2025-01-02 to 2027-06-13, counted in America/New_York, all synthetic | Passed |
| Policies and the Infra boundary | Delivered | N/A | The `scenario` profile lists every read and one constrained write; the `sandbox` profile lists all 19 tools. Core's `env.*` operations are not on the Agent connection and refuse when guessed. | Runtime: the seven policy checks. Verifier: "Agent discovery excludes administrative tools" and "Agent cannot call env.*" for each Infra operation. | N/A | N/A | Passed |
| Mail integration | Deferred, not claimed | N/A | None in this version: no `messaging.publishes` declaration, no outbound adapter. | None | Not run | N/A | Not run: deferred to a later milestone |
| Calendar integration | Deferred, not claimed | N/A | None in this version: no `lintel.tours.export_ics`. | None | Not run | N/A | Not run: deferred to a later milestone |
| App-owned pages | Deferred, not claimed | Planned with the pages | None in this version | None | N/A | N/A | Not run: added delivery work recorded on PR #39 |
| Evaluation dataset, 2025-01-01 to 2026-12-31 | Deferred, not claimed | N/A | None in this version | None | N/A | The smoke fixture is sparse by design: 22 of the 30 months from January 2025 to June 2027 have no records. | Not run: the generator and its monthly coverage report come in the last milestone |

The README's [Where this differs from the proposal text](../README.md#where-this-differs-from-the-proposal-text) lists the three places where the implementation departs from the proposal's wording.
