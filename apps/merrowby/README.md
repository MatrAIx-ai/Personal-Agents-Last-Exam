# Merrowby passport renewal portal

Merrowby is a resettable, synthetic passport portal of a fictional national passport agency, seen from the account of one adult applicant. The applicant renews a passport book or card online and follows the application through its stages. The applicant can also change the mailing address, track delivery, book an urgent travel appointment at an agency office, and report a passport lost or stolen. The portal applies the agency's published rules. It knows nothing about the person's trips, visas, recent move or marriage, or where their documents are kept; Tasks supply those. Most of the difficulty comes from those personal facts meeting rules whose effects cannot be undone: submitting an online renewal cancels the old passport at once, and a lost or stolen report is final.

Approved scope: [environment proposal](../../proposals/environment/merrowby-passport-renewal.md), approved at commit `94acd9a395f8cc999bc1b8e1320d4dfedfb2aa6d`. Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 1.0.0. Interfaces: 23 MCP tools and a web GUI of fifteen pages served by the shared Web Host.

All records are synthetic. Every applicant, street, town, card number and email address is invented; email addresses end in `.example`; stored card numbers are masked and start with 9. Applicant photos are CC0 portraits of real stock models from Wikimedia Commons, each used only as the photo of a fictional applicant; `assets/portraits/sources.json` gives every photo's Commons page, author, licence and crop. The office map is a public-domain image from the USGS National Map. The home page and the "Related information" cards show CC0 photographs from Wikimedia Commons; `gui/public/photos/sources.json` gives each photo's Commons page, author and licence. The GUI follows the layout of the U.S. Department of State's public passport pages but keeps Merrowby's own name, wordmark, colours and wording. No seal, logo or text was copied.

## Status

Version 1 builds the approved plan: the 23 Agent tools, the seven Infra events with their selection rules, the exported rule functions with table tests at every boundary, the eight notice types delivered to the real Mail App through Infra's router, files read from the real Mail and Files Apps and attached to an application, the sixteen GUI pages served by the shared Web Host with browser tests, ordered screenshot sequences and a layout comparison with the State Department's pages, the evaluation dataset of 24 accounts with its coverage report, and the [evidence index](evidence/README.md).

Known gaps, named in the evidence index:

- The layout comparison against the State Department's pages passes with an average of 0.69 over ten pairs, but the `report` pair scores 0.05, and the comparison was measured on the live pages at the author's Chrome window size rather than at the planned 1440 by 900. See [evidence/layout/README.md](evidence/layout/README.md).
- Three published rules differ in kind from the plan and the plan's workflows are kept (see "Rule values and their sources").
- The dataset's shipment, carrier-scan and notice counts are below the plan's figures, which conflict with its own document count and with the approved carrier event; [data/evaluation/README.md](data/evaluation/README.md) gives the counts and the reasons.

## Run it

Node.js 18 or later is required, and nothing needs to be installed for the business tests. From this directory, using only this package:

```sh
npm test                  # node --test tests/business.test.cjs
npm run example           # the core trace for ap-2 and examples/scenario.json on the smoke fixture
npm run contracts:check   # tools.json and the App schemas match dev/contracts.cjs
npm run fixture:check     # the smoke fixture and its photo match scripts/fixture.cjs
npm run notices:check     # examples/notices.json, one checked notice of each type, matches scripts/notice-examples.cjs
npm run dataset:check     # data/evaluation/ and assets/evaluation/ match scripts/generate-dataset.cjs
npm run coverage          # rewrites data/evaluation/coverage.json and coverage.md
```

Against the public runtime, from this directory inside the public checkout:

```sh
npm run test:runtime      # the real Core in process: versions, replay, files, events, rollback and reset
npm run test:mail         # notices delivered to the real Mail 1.3.0 through Infra's router
npm run test:files        # files read from the real Mail and Files Apps and attached to an application
npm run test:evaluation   # every evaluation seed loaded with env.load_seed and read back
npm run test:web          # the Web Host: session, CSRF, refused Infra operations, shared state
npm run test:browser      # Chromium through Playwright: every page, control and failure path
npm run gui               # starts the GUI on the smoke fixture and prints its access link
npm run evidence          # reruns the Mail, Files and evaluation tests and rewrites their reports under evidence/
npm run validation        # runs every script above and app:verify, and writes evidence/reports/validation.md
```

The browser test needs the repository's pinned Playwright (`npm ci` at the repository root, then `npx playwright install chromium`).

From the repository root:

```sh
npm run app:verify -- --app apps/merrowby --output .artifacts/merrowby-verify.json
```

`registry.local.json` lets the package start on its own, without a change to the root `apps.registry.json`. Open the Infra connection first and then the Agent connection, with the same run and state directory:

```sh
node runtime/mcp-server.cjs --app merrowby --role infra --registry apps/merrowby/registry.local.json --run demo --state-dir .state
node runtime/mcp-server.cjs --app merrowby --role agent --registry apps/merrowby/registry.local.json --run demo --state-dir .state
```

## How it behaves

Every tool and event handler first calls `derive(data, now)` in `src/derive.cjs`. It computes every value that depends on time from the stored records and the current virtual time: a document's travel validity (`valid`, `expired`, `cancelled`, `reported` or `cancelled_unclaimed`) and whether it is in the applicant's hands; an application's `draft_expired` and `closed_incomplete` states and its estimated dates; and whether a correction deadline, a hold or an appointment's change window is open. These values are never stored, so a read changes nothing, and a grader can import the same function through `plugin.cjs`. The same module exports the selection rules that Infra events use.

Business time comes only from `ctx.virtual_now` and from each event's `at`. Every window in days counts local dates in the account's IANA time zone: "within N days after a date" runs to the end of the Nth local day after it, so a window keeps its length across a daylight-saving change. The appointment cutoff counts elapsed hours. Amounts are whole US cents. No money moves: fees and counter payments are records only, and no fee is refunded.

Objects created by tools take IDs from per-kind counters (`ap-3`, `apt-1`, `rp-1`, `pay-1`). Objects created by events take IDs from separate counters written with an `e` (`ap-e1`, `pay-e1`, `cr-e1`, `sh-e1`, `doc-e1`, `sl-e1`). A replay therefore produces the same IDs, and tool IDs never clash with event IDs. The last four digits of a new document number and of a tracking number come from a SHA-256 of the event's ID and the kind. Every application, document, appointment and the account keep an append-only history: the time, the tool or event, its cause (`request:<request_id>`, `event:<event_id>` or `seed`) and the fields it changed. Reads add nothing to it.

`validateSeed` in `src/model.cjs` runs on every seed and after every commit. It refuses a stored derived value, a fee that differs from the rules, payments that do not add up, dates out of order or after the current time, a cancelled document with no corresponding submission or visit, a shipment for a product that was not ordered, a lagging ID counter, a notice whose ID does not match its content, and more than one open online application, open appointment or office application in process. A seed with no applications, no card or no appointments is valid. Data kept by a run is therefore always itself a loadable seed.

## Rule values and their sources

`merrowby.rules.get` returns every rule value and states every rule in words. The values of the shipped seeds are in `scripts/published.cjs`. The approved plan asks that fees, rules, processing times, offices and hours follow the State Department's published facts, with each value's URL and access date, and that the traces and tests be recomputed where a published value differs from the plan's illustrative one. The pages were read in a browser on 2026-12-28; `rules.sources` lists each page and the facts taken from it.

| Rule | Plan's illustrative value | Shipped value | Source |
| :--- | :--- | :--- | :--- |
| Book, card, expedite, fast return | $118.00, $34.00, $58.00, $18.40 | $130.00, $30.00, $60.00, $26.87 | Passport fees page |
| Next departure at least | more than 40 days after submission | 42 days (6 weeks) after submission | Renew online page |
| Routine and expedited decision | 49 and 21 days | 42 and 21 days (upper end of 4-6 and 2-3 weeks) | Processing times page |
| Standard and fast delivery | 7 and 2 days | 14 and 3 days (up to 2 weeks; 1-3 days) | Processing times page |
| Correction deadline in the seeds | 30 days | 90 days | Renew online and respond-to-a-letter pages |
| Urgent appointment window | 15 days, 30 with a visa | 14 days, 28 with a visa | Make an appointment page |
| Counter payment at a visit | $176.00 | $190.00 (book and expedite) | Passport fees page |
| Offices | invented | Chicago, Minneapolis, Dallas and New Orleans, with their published streets and opening hours under Merrowby's own office names | Agency pages |
| Validity, 15-year limit, age 16 at issue | as planned | unchanged; they agree with the published ten-year passport that expired less than five years ago | Card and book, renew online pages |
| Hold period, draft expiry, change cutoff | 60 days, 90 days, 3 hours | unchanged; not published | none |
| Photo file | JPEG, 2 to 200 KiB | unchanged; sized to Core's 1 MiB asset budget (the published limit is 54 KB to 10 MB) | Upload a photo page |

Three published rules differ in kind from the approved plan, and the plan's workflows are kept: the State Department's online renewal does not allow a name change, cannot be expedited, and requires an age of 25 or more with a passport expiring within one year. Removing the name document, expedited service and upgrade workflows would change the approved scope, so Merrowby keeps them as the plan describes. This is recorded for the reviewer.

With these values the core traces of the plan read as follows on the smoke fixture (book `doc-1` issued on 14 May 2017, no card, 3 March 2027 in `America/Chicago`). A check for a book and a first card with routine service and no departure is eligible for $160.00, with a decision estimated by 14 April and delivery by 28 April; with a departure on 5 April it fails with `travel_too_soon`, and an urgent appointment can be booked from 22 March. Draft `ap-2`, a book and a card with expedited service and fast return, costs $246.87; a submission with 16000 cents returns `fee_mismatch` and leaves `doc-1` valid. A photo correction requested on 10 March with a deadline of 8 June, answered on 12 March, moves the estimated decision from 24 to 26 March. After approval on 19 March, the book is mailed on 22 March by fast delivery (expected 25 March) and the card by standard post (expected 5 April). Slots released at the Chicago office on 22 March for 10:30 and 11:00 on Thursday 25 March can be booked for a departure on 5 April, not for one on 8 April without a visa; cancelling at 08:00 that day is too late.

## Agent tools

Write tools take `expected_version` and `request_id`. Core checks the version and returns the first result for a repeated `request_id` with the same arguments. An unknown ID returns `not_found`. A request that does not match the input schema returns Core's `invalid_arguments`. No tool returns stored file bytes; reads give each file's name, type, size and SHA-256, so the package needs no resource-access registration.

| Tool | Effect | Main App errors |
| :--- | :--- | :--- |
| `merrowby.account.get` | Read the applicant, time zone, address on file, contact email and masked cards. | none |
| `merrowby.rules.get` | Read every rule value, its source and every rule in words. | none |
| `merrowby.documents.list` | List books and cards with dates, stored status, derived validity, in hand, travel covered and latest shipment. | none |
| `merrowby.eligibility.check` | Check a renewal: every failed condition, fee lines, estimates, documents cancelled and the first urgent booking date. | `invalid_value`, `invalid_address` |
| `merrowby.application.start` | Start a draft with the name and address on file. | `application_exists`, `not_eligible` |
| `merrowby.application.update` | Save changes to a draft. | `draft_expired`, `application_closed`, `invalid_address`, `invalid_value`, `not_available` |
| `merrowby.application.photo.set` | Attach a JPEG photo, or answer a photo correction. | `photo_invalid`, `respond_closed`, `application_closed`, Core's `invalid_attachment` and `invalid_bundle` |
| `merrowby.application.name_document.set` | Attach a name document of 1 to 4 PDF or JPEG files, or answer a name document correction. | `name_document_mismatch`, `name_change_not_supported`, `invalid_value`, `respond_closed` |
| `merrowby.application.submit` | Submit an eligible draft; cancels each replaced document at once and records the payment. | `not_eligible`, `photo_missing`, `name_document_missing`, `name_document_mismatch`, `acknowledgement_required`, `card_expired`, `fee_mismatch` (with the total) |
| `merrowby.application.discard` | Discard a draft, including an expired one. | `application_closed` |
| `merrowby.application.upgrade` | Add expedited service, fast return or both before approval. | `already_expedited`, `already_fast_return`, `not_available`, `too_late_to_change`, `fee_mismatch`, `card_expired` |
| `merrowby.application.update_address` | Change an open application's address until approval, or ask for a returned document to be mailed again during its hold. | `address_locked`, `remail_window_closed`, `invalid_address` |
| `merrowby.applications.list` | List applications with fees, payments, statuses, history, corrections, file metadata, estimates, shipments and scans. | none |
| `merrowby.application.get` | Read one application in the same form. | `not_found` |
| `merrowby.profile.update` | Change the address or email on file; open applications keep their own address. | `invalid_address`, `invalid_value` |
| `merrowby.offices.list` | List offices with town, time zone, services and opening hours. | none |
| `merrowby.slots.search` | Search open released slots of an office for up to 31 local dates. | `invalid_value` |
| `merrowby.appointment.book` | Book an urgent travel appointment. | `not_urgent` (with the first date), `slot_after_departure`, `slot_taken`, `appointment_exists`, `office_application_open` |
| `merrowby.appointment.reschedule` | Move the appointment to another open slot. | `too_late_to_change`, `appointment_closed`, and the booking errors |
| `merrowby.appointment.cancel` | Cancel the appointment. | `too_late_to_change`, `appointment_closed` |
| `merrowby.appointments.list` | List appointments with office, travel declarations, status, change deadline and outcome. | none |
| `merrowby.document.report` | Report a document in hand lost or stolen; final. | `confirmation_required`, `not_delivered`, `already_reported`, `invalid_value` |
| `merrowby.outbound` | Read recorded notices as CloudEvents in Mail's wire shape, all or after a notice ID. | `not_found` for an unknown `after` |

The Agent connection has no Infra operation. `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and `env.advance_time` are on the Infra connection only. `fixtures/policies.json` has a read-only `scenario` profile and a `sandbox` profile that allows every tool; Tasks supply their own policy.

## Infra events

Events use the runtime shape `{event_id, at, operation, payload}`. Core rejects a payload that does not match `schemas/events.schema.json` with `invalid_arguments`, a time that moves backwards with `invalid_event`, and a reused `event_id` with different content with `idempotency_conflict`. A rejected event changes no data, no file and no clock. Events name no application, appointment, shipment or document, because the Agent's choices decide which exist. Each event selects its record by a fixed rule, and returns `no_match`, naming the selector, when nothing matches.

| Event | Selects | Effect | Rejected with |
| :--- | :--- | :--- | :--- |
| `merrowby.agency.status_changed` | the open online application (never a draft) | `in_process` from `submitted`; `approved` from `submitted` or `in_process`, with a notice | `no_match`, `invalid_transition` |
| `merrowby.agency.correction_requested` | the open online application | `action_required` with correction `cr-eN` and its deadline; a notice that does not name the item | `no_match`, `invalid_transition`, `invalid_value` |
| `merrowby.agency.documents_mailed` | the open online application | From `approved`: one new document and shipment per ordered kind (book by the paid delivery, card by standard post); from `mailed`: mails again each returned document with a request; a notice per shipment | `no_match`, `invalid_transition` |
| `merrowby.carrier.shipment_updated` | the shipment of the named kind in transit for the open online application | a scan; `delivered` puts the document in hand and may complete the application; `returned_to_agency` starts the hold, with a notice | `no_match`, `invalid_transition`, `invalid_value` |
| `merrowby.office.slots_released` | the named office | slots `sl-eN` in the order given, inside opening hours | `invalid_value`, `not_found` |
| `merrowby.office.visit_recorded` | the open appointment | `no_show` closes it; `attended` creates office application `ap-eN` with counter payment `pay-eN`, cancels the current book if still valid and supersedes a submitted online application | `no_match`, `invalid_value` |
| `merrowby.office.document_collected` | the office application in process | a new book issued on `ready_on`, in hand; the office application completes | `no_match`, `invalid_value` |

## Notices and Mail

Merrowby records eight notice types: renewal submitted, service upgraded, correction requested, application approved, document mailed, document returned, appointment booked or changed, and document reported lost or stolen. `merrowby.outbound` returns them as CloudEvents valid against Mail's wire schema (`schemas/router-message.schema.json`, a byte-identical copy of Mail's). No notice names a document number. `infra/sender.cjs` is the host-side step that reads new notices on an Agent connection and publishes them with `router.publish` on Infra's publisher connection; Merrowby's handlers never publish.

## Layout

| Path | Contents |
| :--- | :--- |
| `src/` | Rule functions, derived values and selection, eligibility, tools, events, notices, views and seed checks |
| `dev/contracts.cjs` | Generates `tools.json` and the seed, event and state schemas |
| `scripts/` | Published rule values, name-document PDFs, the portrait pool and its one-time import, the fixture writer, the dataset generator and the coverage report |
| `fixtures/`, `assets/fixture/` | Smoke fixture, binding, clock, policies and the fixture photo |
| `assets/portraits/` | The 25 CC0 portraits, two crops each, with `sources.json` |
| `data/evaluation/`, `assets/evaluation/` | The evaluation dataset of 24 accounts |
| `gui/` | The web page and controller, see [gui/README.md](gui/README.md) |
| `infra/` | The notice sender and router configurations |
| `tests/` | Business suites, the App-only harness and real-runtime integration tests |
| `evidence/` | The evidence index, GUI sequences, layout plan, dataset readback and integration reports |
