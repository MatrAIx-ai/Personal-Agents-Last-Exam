# Vouchfile App

Vouchfile is a synthetic academic dossier and confidential-letter service, seen from one applicant's account. The applicant keeps application documents, asks writers for letters, and sends packets to programs. The applicant and their Agent can see the status and metadata of every letter but never its content.

Package version 1.0.0, Core API 1.2.0, public runtime 1.6.0. All data is synthetic. The approved design is [`proposals/environment/vouchfile.md`](../../proposals/environment/vouchfile.md); this package delivers the App, web pages for the applicant, the host workflow that delivers its notices to Mail, a workflow for the three optional connections (Contacts, Files, Calendar), the evaluation dataset and the evidence index ([`evidence/README.md`](evidence/README.md)). What is still missing is listed under [Not delivered here](#not-delivered-here).

## Run locally

The recorded evidence was made on Node.js v22.24.0. The business, runtime and dataset tests and the contract, dataset and data-report checks also pass on v18.20.8, v20.20.2 and v24.24.0. No package install, account or remote service.

```sh
# From this folder
npm test                    # business tests, plus real-Core tests when the public runtime is found
npm run test:business       # business tests only; these run with just this folder
npm run example             # walkthrough: a third letter arrives after the first delivery
npm run contracts:check     # tools.json and the seed, event and state schemas match scripts/generate-contracts.cjs
npm run contracts           # rewrite them after changing a field definition
npm run fixtures            # rebuild fixtures/smoke/, the policies and examples/ byte for byte
npm run test:mail           # Vouchfile notices delivered to the pinned Mail App through the router (slow; needs the public checkout)
npm run example:mail        # the same workflow as a script; npm run evidence:mail also rewrites evidence/mail-workflow/
npm run evidence:mail:check # rerun the workflow into a scratch directory and compare with evidence/mail-workflow/, ignoring wall-clock fields
npm run test:connections    # optional connections with the pinned Contacts, Files and Calendar Apps (needs the public checkout)
npm run example:connections # the same as a script; evidence:connections rewrites evidence/connections-workflow/, evidence:connections:check compares
npm run test:dataset        # evaluation dataset: reproducible, covered, loads through env.load_seed, queried through the Agent tools
npm run dataset:check       # datasets/evaluation/ is byte-identical to what scripts/generate-dataset.cjs writes
npm run real-data:check     # the data report's manifest and labels match the seeds
npm run dataset:report      # rewrite datasets/evaluation/coverage.md and coverage.json from the seed files
npm run test:all            # all five test files
npm run gui                 # the web pages on the public Web Host; prints an access link (needs the public checkout)
npm run test:gui            # browser test of the web pages; rewrites evidence/gui/ (needs python3 with Playwright, and Chrome)
npm run evidence:layout     # layout comparison with the reference service; rewrites evidence/layout/
npm run evidence:logs       # rerun the package commands and rewrite evidence/logs/ (slow)

# From the repository root
npm run app:verify -- --app apps/vouchfile --output .artifacts/vouchfile.json
node runtime/build-contracts.cjs --check
```

`tests/business.test.cjs` uses an App-only transaction stand-in (`tests/harness.cjs`). `tests/runtime.test.cjs` drives the real Core over MCP stdio and is skipped when this folder stands alone; set `PALE_RUNTIME_ROOT` to the public `runtime/` directory to run it elsewhere. The runtime writes its temporary copies under the system temporary directory; set `TMPDIR` to choose another place.

## Business rules

| Rule | Where it is enforced |
| --- | --- |
| A delivery is a snapshot: it holds exactly the document versions and letters chosen when it was sent. | `src/deliveries.cjs` copies the selection into the delivery record; no later tool or event writes to `documents`, `letters`, `requirements` or `deadline` of a delivery. |
| Letters are confidential: no tool or resource read returns letter bytes. | Letter bytes are attached to objects of type `letter`. `runtime/registrations/vouchfile.json` registers only `document`, so Core denies MCP resource reads and the App's own `ctx.assets.read` for letters. Letter views in `src/views.cjs` carry no asset ID, file name, size or hash. |
| The waiver is fixed at request time. | `vouchfile.request.create` requires `waived`; `vouchfile.request.update` answers `immutable_field` for any patch that names it. |
| Letters are chosen per delivery. | `vouchfile.delivery.preview` and `vouchfile.delivery.send` take `letter_ids`. |
| Reminders are rate-limited: none in the first 7 days after the request, then at most one every 7 days, none once the request is closed. | `vouchfile.request.remind`. A reminder only records its time. |
| A deadline is an instant in the program's time zone. | Programs store `deadline` with the UTC offset of `time_zone`; `src/timezone.cjs` checks that the two agree, and a send after that instant is `deadline_passed`. A send exactly at the deadline is in time. |

Eligibility for a new delivery is one rule, `letterIneligibility` in `src/views.cjs`, used by `vouchfile.letters.list` (`eligible_for_delivery`), `vouchfile.delivery.preview` and `vouchfile.delivery.send`: a letter is eligible when its request is `uploaded` and the file of its latest version is present. Letters of `declined` or `cancelled` requests and letters whose file is missing are not eligible. Archived documents and documents whose file is missing are rejected in the same way. A new delivery always takes the latest version of each chosen letter; earlier deliveries keep the version they were sent with.

## Web pages

The applicant's pages run on the public Web Host (`runtime/web/server.cjs`, `contribution/gui.json`, `pale.web` v1). `npm run gui` starts them on the default seed and prints the access link; `node scripts/gui-host.cjs --seed kofi` opens another account and `--profile scenario` a session that can only read. The pages hold no data and no rule of their own: they read through the Agent tools when they are drawn, and every change is an Agent write tool called with the version the page observed.

The reference is Interfolio Dossier, the product the approved design names. Each function on the left was opened in a free Dossier account on 2026-12-29 and 2026-12-30 (MST), except where the table says otherwise.

| Interfolio Dossier | Vouchfile page | Agent tool |
| --- | --- | --- |
| Home: counts, account card, search | `/`, with open programs and the latest notices | `account.get`, `requests.list`, `deliveries.list`, `programs.list`, `outbound` |
| Letters: list, status and title filters, sorting | `/letters` | `requests.list` |
| Request a Letter: existing or new contact, several recommenders, confidentiality, due date, message with `%RecommenderName%`, Preview Request | `/letters/new`; one request for each recommender | `request.create` |
| Re-send Request, with a confirmation | Send Reminder; the 7-day rule is shown | `request.remind` |
| View Details: details, history, "not been received" and "confidential" states | `/letters/:id` | `requests.list`, `letters.list` |
| Letter of a request that is not confidential: shown to the applicant | facts only; the approved design never shows a letter's content | `letters.list` |
| Editing a sent request: only its title | due date and message of an open request; Cancel Request | `request.update`, `request.cancel` |
| Materials: documents and letters in one list, search, filter, select and archive | `/materials` | `documents.list`, `requests.list`, `document.archive` |
| Add Files | Add File, PDF or text up to 16 KB; Add New Version | `document.add` |
| Document view: details, history, preview, download | `/materials/:id`, with every version | `document.get` |
| Archived Materials | `/materials/archive`; archiving is final in Vouchfile | `documents.list` |
| New Delivery (needs the paid Dossier Deliver plan; seen only behind its upgrade notice) | `/deliveries/new`, then choose documents, versions and letters, review the gaps, send | `programs.list`, `delivery.preview`, `delivery.send` |
| Deliveries (empty in a free account) | `/deliveries`, `/deliveries/:id` | `deliveries.list`, `delivery.get` |
| Find an Opportunity (real postings; opened, not used) | `/programs`, `/programs/:id` | `programs.list`, `program.get` |
| Help articles (separate site) | `/help` | `help.get` |

Not in Vouchfile, because the approved design has no such records: Letters to Write, paper request forms, general or specific recommendation type, supporting materials on a request, renaming a letter or document, tags, collections, sharing, video and web page materials, deleting a document, postal deliveries, payment.

## Agent tools

Write tools take `expected_version` and `request_id`. `invalid_arguments`, `invalid_attachment`, `invalid_bundle`, `idempotency_conflict`, `stale_version` and `permission_denied` come from Core. Exact inputs and outputs are in `tools.json`.

| Tool | Effect | Result | App failure codes |
| --- | --- | --- | --- |
| `vouchfile.account.get` | read | the applicant's name, address and time zone, and the service's current time | |
| `vouchfile.documents.list` | read | document metadata and versions | |
| `vouchfile.document.get` | read | one document and the bytes of one version (`version`, default latest); `file` is `null` when the bytes are missing or not permitted | `not_found` |
| `vouchfile.document.add` | write | new document (`title`, `kind`, `file`) or new version (`id`, `file`); PDF or UTF-8 text, at most 16384 bytes | `file_too_large`, `not_found`, `conflict` (archived) |
| `vouchfile.document.archive` | write | hidden from new deliveries, kept in old ones | `conflict` (already archived), `not_found` |
| `vouchfile.requests.list` | read | requests with status, waiver, reminders, history, `next_reminder_at` | |
| `vouchfile.letters.list` | read | letter metadata: writer, waiver, upload time and page count per version | |
| `vouchfile.request.create` | write | request `requested`, numbered per writer (`sequence`); notice recorded | `invalid_due_date` |
| `vouchfile.request.update` | write | message or due date of an open request | `immutable_field`, `request_closed`, `invalid_due_date`, `not_found` |
| `vouchfile.request.cancel` | write | request `cancelled` | `letter_already_uploaded`, `request_closed`, `not_found` |
| `vouchfile.request.remind` | write | reminder time recorded in the request | `reminder_rate_limited`, `request_closed`, `not_found` |
| `vouchfile.programs.list`, `vouchfile.program.get` | read | requirements, deadline, time zone, update policy | `not_found` |
| `vouchfile.delivery.preview` | read | resolved packet, requirement gaps, and `blocked_by`: the rule that would stop a send now | `not_found`, `invalid_selection` |
| `vouchfile.delivery.send` | write | immutable delivery `sent`; notice recorded | `invalid_selection`, `deadline_passed`, `updates_not_accepted`, `requirements_not_met` (checked in this order), `not_found` |
| `vouchfile.deliveries.list`, `vouchfile.delivery.get` | read | snapshot contents and program status history | `not_found` |
| `vouchfile.outbound` | read | recorded notices as CloudEvents, oldest first; `offset` skips notices already read | |
| `vouchfile.help.get` | read | the service's rules page | |

Three more codes exist as guards:

| Code | When | Reachable through the public Core |
| --- | --- | --- |
| `invalid_time` | a write or event is earlier than the last change of the record it touches | yes, when a Task loads history dated after its own clock |
| `unsupported_capability` | the host supplies no `ctx.assets` writer to `vouchfile.document.add` or to an upload or replacement event | no; Core always supplies it. Kept, as in Files, for other hosts |
| `unknown_tool` (tools), `invalid_event` (operations) | a hook is called with an undeclared name | no; Core answers `permission_denied` or `invalid_event` before calling the App |

`fixtures/policies.json` ships a read-only `scenario` profile and a `sandbox` profile that allows all writes. Tasks supply their own policy. Document bytes are readable only when the policy allows `vouchfile.document.get`.

## Infra events

Writers and programs are outside actors. Their actions arrive through `env.apply_event` at the time the Task chooses, in the shape `{event_id, at, operation, payload}`. A rejected event changes neither data nor clock.

| Operation | Payload | Effect | Rejected when |
| --- | --- | --- | --- |
| `vouchfile.writer.viewed` | `letter_request_id` | `requested` to `viewed` | unknown request `not_found`; not `requested` `invalid_transition` |
| `vouchfile.writer.uploaded` | `letter_request_id`, `file`, `pages` | request `uploaded`; letter stored; notice recorded | `not_found`; request not open `invalid_transition`; bad hash or format, or more than 16384 bytes, `invalid_attachment`; over budget `invalid_bundle` |
| `vouchfile.writer.declined` | `letter_request_id`, optional `reason` | request `declined`; notice recorded | `not_found`; request not open `invalid_transition` |
| `vouchfile.writer.replaced` | `letter_request_id`, `file`, `pages` | new letter version; earlier deliveries unchanged | `not_found`; request not `uploaded` `invalid_transition`; file errors as for upload |
| `vouchfile.program.status` | `delivery_id`, `status` (`received`, `complete`, `incomplete`), optional `reason` | appended to the delivery's status history | `not_found` |
| `vouchfile.program.updated` | `program_id` and any of `deadline`, `time_zone`, `accepts_updates`, `requirements` | program updated; existing deliveries unchanged | `not_found`; nothing to change, or a deadline whose offset does not match the time zone, `invalid_event` |

`examples/events/` holds one complete event per operation with real PDF bytes and hashes. They apply in file order to the shipped fixture. `examples/scenario.json` is the upload event the public verifier injects.

## Outbound notices and Mail

Vouchfile records a notice when a request is created, a letter is uploaded, a request is declined and a delivery is sent. Notices live in the App's own state. `vouchfile.outbound` returns them as CloudEvents in the wire format of Mail 1.3.0 (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, channel `channel.email`). `contribution/contribution.json` declares the matching `messaging.publishes` entry. `schemas/router-message.schema.json` is a byte-identical copy of `examples/apps/mail/schemas/router-message.schema.json` (SHA-256 `74d5a4b4…598b4f0`, checked by a test).

The App never publishes and never learns a receipt. A host that enables Mail reads new notices through `vouchfile.outbound` and calls `router.publish` on its own publisher connection. Without Mail, notices are recorded and nothing is sent. The recipient is `{kind: "person_ref", id: <owner person of the account>}`.

The host workflow is `examples/mail-workflow/run.cjs`. It starts Vouchfile, the pinned Mail 1.3.0 package and the router on the public runtime, reads new notices after every committed write or event, synchronizes the App clocks with `env.advance_time`, and publishes. `tests/mail-workflow.test.cjs` runs it for seven cases: delivered (all four notice types, read back from Mail's inbox), rejected grant, unknown recipient, duplicate publish, Mail not enabled, an unknown result with `stop_run`, after which the host stops and inspects Mail's event status and inbox, and a reset of Vouchfile alone, after which Mail still holds the notice and the repeated publish is answered as a duplicate. The recorded run and the reading of each case are in [`evidence/README.md`](evidence/README.md). The workflow needs this package at `apps/vouchfile` in the public checkout, because the router resolves its paths from the checkout root.

A notice ID is `vouchfile-` plus 32 letters: the first 32 hex characters, each written as a consonant, of the SHA-256 of the source object ID, the notice type, a per-object sequence number and the content. Reading a notice again gives the same ID; a later notice about the same object gets a new one. The App cannot read the state epoch, so after a reset the same action on the same object at the same time produces the same ID again. Case 7 of the Mail workflow shows what a host then sees: Mail is untouched by the reset, the wire message is byte-identical, and `router.publish` returns the first receipt with `duplicate: true`.

Dates in notice text are calendar dates of the instant in one fixed zone: the program's `time_zone` for delivery notices and the account's `applicant.time_zone` for the others. The same instant written with a different UTC offset gives the same text and the same ID. The CloudEvent `time` keeps the run clock's own spelling. `examples/notices/` holds one example per notice type, produced by the App from the example events.

## State, time and files

- One state per run and App instance; each instance holds one applicant account. The package's default seed is the evaluation seed `tavish` (`app.json`), at 2027-01-01 00:00 in New York. `fixtures/smoke/` is a small history for tests and examples (2026-12-02 09:00 in New York); load it with `loadSmoke` of `scripts/dataset-lib.cjs`.
- "Now" is `ctx.virtual_now`. Event handlers see the event's `at`.
- Documents are PDF or UTF-8 text, letters are PDF, each at most 16384 bytes. Files count against Core's budget of 64 assets and 1 MiB per instance.
- Core rejects two records that are equal except for their ID. Vouchfile therefore numbers the requests of each writer and the deliveries of each program (`sequence`), so equal actions at one clock value stay distinct records.
- Missing files. Document and letter versions carry `available`, which a Task sets to `false` when its bundle declares the asset missing.
  - Documents are checked for real: selection reads the bytes through `ctx.assets.read`, so a document the bundle declares missing is `invalid_selection` even when its record says `available: true`, and `vouchfile.document.get` returns `file: null`. If the task policy does not allow `vouchfile.document.get`, Core does not let the App read document bytes and only the flag is used.
  - Letters are not verified. The App can never read a letter asset, so `available` on a letter version must match the bundle; a letter the bundle declares missing while its record says `available: true` can still be selected.
- Optional `ctx.log` diagnostics carry object IDs and step names only.

## Optional connections: Contacts, Files, Calendar

The approved design lists Contacts 1.0.0, Files 1.0.0 and Calendar 1.3.0 as optional connections in version 1. They need no App code and no messaging: the Agent reads a value in one App and passes it to a tool of another. `examples/connections-workflow/run.cjs` shows each of them with the pinned packages (`apps/contacts`, `apps/files`, `examples/apps/calendar`, as pinned in `apps.registry.json`) on the public runtime; `tests/connections-workflow.test.cjs` runs it. Each App is loaded with an account of the fixture applicant through its own `env.load_seed`; every value crosses on agent-role connections.

| Connection | What the Agent does | What is checked |
| --- | --- | --- |
| Contacts to Vouchfile | `contacts.get`, then `vouchfile.request.create` with the contact's name and first address | the request and the new writer record in Vouchfile carry that name and address; Contacts is unchanged |
| Files to Vouchfile | `files.read`, then `vouchfile.document.add` with the file as read | the SHA-256 and the bytes are equal in Files, in Vouchfile's version record and in `vouchfile.document.get`; a wrong declared hash is `invalid_attachment` |
| Vouchfile to Calendar | `vouchfile.program.get`, then `calendar.create` for the hour before the deadline | `calendar.get` and `calendar.list` return the event; it ends at the program's deadline, in the program's time zone |

The recorded run is in `evidence/connections-workflow/`. These are demonstrations of the connections, not Tasks: nothing in Vouchfile depends on the other three Apps, and without them every Vouchfile tool works as before.

## Evaluation dataset

`datasets/evaluation/` holds the synthetic evaluation dataset for the window 2025-01-01 through 2026-12-31: six applicant accounts, one seed per App instance, 564 dated records in all, 319 without notices. `fixtures/smoke/` remains a smoke fixture.

- `scripts/generate-dataset.cjs` (seed 20250101) writes every file. It turns hand-written account outlines into dated timelines and replays them through the App's own handlers, so the records, notice IDs and hashes are the App's. Rerunning it reproduces the files byte for byte (`npm run dataset:check`).
- Each seed directory holds `seed.json`, `binding.json`, `dataset.json` (generation method, tool, seed and expected counts), `catalog.json`, `clock.json` and `assets/`, the layout of the runtime's task-data example. Load one with `env.load_seed` using `data`, `binding`, a `bundle` of the dataset, the catalog and the asset bytes, and `virtual_now` from `clock.json`; `loadSeed` in `scripts/dataset-lib.cjs` builds that payload. `app.json` names one of them, `tavish`, as the default; its dataset, catalog, files and clock are copied to `contribution/`, `assets/` and `fixtures/clock.json` by the same generator.
- Each seed uses 20 to 22 assets and at most 29332 bytes, inside the design's 24 assets per seed.
- `datasets/evaluation/coverage.md` is the coverage report, written by `scripts/dataset-report.cjs` from the seed files: counting rule (creation date in `America/New_York`), records by kind, all 24 months by kind and by seed, each total also without notices, distinct dates (266 of 730), earliest and latest dates (2025-01-06, 2026-12-25), gaps, delivery gaps and program status histories, and file hashes. A single account is seasonal; the monthly numbers hold for the six seeds together.
- Where the size targets come from: 400 to 600 dated records and at least 12 in every month are the author's own targets for meeting the date-window rule of [`docs/submission-evidence.md`](../../docs/submission-evidence.md). They are not numbers recorded as agreed with a maintainer. The fewest records in a month are 14 (2026-08). A notice never stands alone (it is created with a request, a first letter upload or a delivery, or belongs to a request already counted when a writer declines), so the report also counts without notices: there the fewest in a month are 8 (2026-02), below 12.
- Status and requirement combinations: every request status, complete and incomplete deliveries, updates, all three requirement gaps (`letters_missing`, `document_missing`, and `waiver_required` in 5 deliveries, where a letter that is not waived went to a program that requires waivers) and seven different program status histories, from no answer at all to `received`, `incomplete`, then `complete`. Three deliveries sent on or after 2026-12-15 are still only `received` at the end of the window.
- The public verifier (`npm run app:verify`) loads the default seed `tavish` and applies `examples/scenario.json` to it; it does not load the other five. The dataset is proven by this package's own checks: `npm run dataset:check`, `npm run dataset:report:check` and `tests/dataset.test.cjs`, which loads every seed on the public runtime and checks that the Agent read tools return the counts the report states.
- The data report, with the reason each record kind is synthetic, is [`evidence/data/record-kinds.md`](evidence/data/record-kinds.md).
- There is no captured real-site anchor data: Vouchfile has no source site. The approved design is a synthetic service with synthetic data only, so nothing was captured or collected.

Each seed is the account as it stands at the end of 2026. A Task with an earlier first session must select the records before its cutoff.

## Package map

```text
app.json, package.json       Identity, entry points, commands
tools.json                   19 Agent tools (generated by scripts/generate-contracts.cjs)
service.cjs, plugin.cjs      Provided launcher; thin export of the hooks
src/model.cjs                validateSeed and the asset-parent relationships
src/operations.cjs           Tool handlers
src/deliveries.cjs           Packet selection, requirement gaps, snapshot
src/events.cjs               Six event handlers
src/notices.cjs              Notice records and CloudEvents
src/views.cjs, help.cjs      Agent-facing views and the rules page
src/timezone.cjs, util.cjs   Deadline and time-zone checks, shared helpers
gui/                         Web pages: shell and router (app.js), helpers (lib.js), pages/, style, fonts (Public Sans, OFL), pictures
vouchfile.registry.json      Registry with this App only, for the web pages' Host
schemas/                     Seed, event and state schemas (generated); copied public contracts; pinned Mail wire schema
contribution/                Capability declaration, asset catalog, dataset provenance
assets/                      Files of the default seed (copied by scripts/generate-dataset.cjs)
fixtures/smoke/              Small synthetic history and its five files (generated by scripts/generate-fixtures.cjs)
examples/                    Walkthrough, six events, four notices
examples/mail-workflow/      Host workflow to Mail and its two router configurations
examples/connections-workflow/   Workflow for the optional Contacts, Files and Calendar connections
datasets/evaluation/         Evaluation dataset: six seeds, manifest, coverage report
scripts/generate-dataset.cjs, dataset-report.cjs, dataset-lib.cjs   Dataset generator, coverage report, shared counting rule
scripts/gui-host.cjs, layout-capture.cjs, layout_capture.py, gui-icons.py   Host of the web pages; layout comparison; the pages' pictures
scripts/check-evidence.cjs, capture-logs.cjs   Check mode for the recorded workflow evidence; writer of evidence/logs/
evidence/                    Evidence index, recorded Mail and connections workflow runs, logs of the package commands
tests/                       Business tests, real-Core tests, Mail workflow test, connections workflow test, dataset test, browser test (gui-browser.cjs, gui_browser.py), harness, verifier cases
.gitattributes               Keeps Git from converting line endings in byte-checked files
```

Platform file outside this folder: `runtime/registrations/vouchfile.json`, which maps `document` to `vouchfile.document.get` and needs Infra review. If it is not granted, `vouchfile.document.get` returns metadata only.

## Differences from the approved design

Every place where this package differs from, or adds to, `proposals/environment/vouchfile.md`:

| Topic | Approved design | This package | Reason |
| --- | --- | --- | --- |
| Web pages | MCP only in v1, no GUI | web pages for the applicant over the same Agent tools (see Web pages) | added after approval, so that the workflows can be followed in a browser beside the reference product. No tool, rule or record of the design changed for them |
| `vouchfile.account.get` | not listed | a read tool with the applicant's name, address, time zone and the service's current time | no other tool says whose account it is, in which zone its dates are read or what time it is |
| Notice ID | SHA-256 prefix of source object ID, notice type and content; example shows 8 hex characters | also hashes a per-object sequence number; 32 characters, written in letters | decided after approval; the App cannot read the state epoch, and an ID in letters holds no run of digits that reads as a phone number |
| Notice ID after a reset | the runner starts a new run | the same action on the same object at the same time gives the same ID again | follows from the formula; a host that keeps Mail across a Vouchfile reset will see a duplicate ID |
| Dates in notice text | not specified | calendar date in the program's zone (delivery) or the account's zone (others); the seed's `applicant` has a required `time_zone` | the text, and so the ID, must not depend on how an instant is written |
| `vouchfile.document.get` | returns the selected version | the field is `version_number` | Core overwrites a result field named `version` with the state version |
| Requests to one writer | no rule | each request has a per-writer `sequence`; deliveries have a per-program `sequence` | Core rejects records that are equal except for ID |
| `writer_name` in `request.create` | not specified | ignored when the address already belongs to a writer; the recorded name is kept | one writer record per address |
| Due date | not specified | a due date that is not later than now is `invalid_due_date`, in create and update | a request due in the past cannot be met |
| Deadline format | an instant in the program's time zone | `deadline` must carry the UTC offset of `time_zone` at that instant; otherwise the seed is `invalid_seed` and the event `invalid_event` | makes "17:00 in New York" checkable |
| Deadline boundary | "before the deadline", "after the deadline is rejected" | a send exactly at the deadline instant is in time | confirmed by the author |
| `vouchfile.program.updated` | `program_id`, changed deadline or requirements | also accepts `time_zone` and `accepts_updates`; a payload that changes nothing, or a deadline whose offset does not match the zone, is `invalid_event` | a deadline cannot change zone otherwise |
| Letter MIME type in events | bad format is `invalid_attachment` | a declared type other than `application/pdf` is `invalid_arguments` from the event schema; bytes that are not a PDF, a wrong hash and more than 16384 bytes are `invalid_attachment` | the schema admits only PDF |
| Missing files | affected letter or document cannot be selected | `available` field on versions; verified against the bundle for documents, not verifiable for letters (see State, time and files) | the App cannot read letter assets or the catalog |
| Selection | archived document or letter of a closed request is `invalid_selection` | also two versions of one document | a packet holds one version of a document |
| Archived documents | "a new version can be added instead" | adding a version to an archived document is `conflict`; add a new document | confirmed by the author |
| Letters on closed requests | not specified | a seed may hold a letter on a `declined` or `cancelled` request; it is never eligible | confirmed by the author |
| Confidentiality of run-time letters | resource-access check; seeded letter assets also declare an audience without `agent` | letters uploaded or replaced at run time are created by Core's `ctx.assets.add` with an Agent audience, so for them the missing `letter` registration is the only barrier | Core sets the audience; the App cannot change it |
| Emitted events | notices declared | `events.emits` is empty and the atomic outbox is `unsupported`; notices are declared only under `messaging.publishes` | the loader rejects an implemented emit or outbox |
| Mail wire schema copy | pinned, byte-identical copy | copied by hand and pinned by a hash test | `runtime/build-contracts.cjs` has a fixed list of copies that does not include new Apps |
| Extra result fields | not listed | `blocked_by` in preview, `next_reminder_at` and `sequence` on requests, `eligible_for_delivery` on letters, optional list filters | discoverability |
| Guard codes | not listed | `invalid_time`, `unsupported_capability`, `unknown_tool` (see Agent tools) | defensive |
| Registry | not specified | the App is not in `apps.registry.json` | decided by the author |
| Data | three seed files, one applicant account each, with 30 to 45 objects across the three (Section 4, "Synthetic data and assets") | one smoke fixture (`fixtures/smoke/`) plus six evaluation seeds under `datasets/evaluation/` with 94 to 110 records each, 564 dated records in all | the date-window rule of `docs/submission-evidence.md` postdates the design; the sizes are the author's own targets, not recorded as agreed with a maintainer. The default seed is the evaluation seed `tavish` |
| Optional connections (Contacts 1.0.0, Files 1.0.0, Calendar 1.3.0) | optional in v1; the Agent passes values between Apps | all three are demonstrated with the pinned packages by `examples/connections-workflow/run.cjs` (`contacts.get` to `vouchfile.request.create`, `files.read` to `vouchfile.document.add`, `vouchfile.program.get` to `calendar.create`); no App code was added for them | the design asks for no code; the workflow is evidence that the connections work with the pinned versions |

## Not delivered here

- A hosted deployment of the web pages: they run on the local public Web Host.
- Pictures of PDF pages: the document view writes out the text of a PDF whose page contents are stored uncompressed, as all delivered ones are; any other PDF is offered as a download.
- A cutoff option for the evaluation seeds: each seed is the full window, not a history as of a Task's first session.
- Human review of the dataset (realism, name collisions) and Infra review of `runtime/registrations/vouchfile.json` are open; see [`evidence/README.md`](evidence/README.md).

## License

MIT for code and all synthetic fixtures. No third-party assets, logos or copied text, except the Public Sans font in `gui/fonts/` (SIL Open Font License, `gui/fonts/OFL.txt`).
