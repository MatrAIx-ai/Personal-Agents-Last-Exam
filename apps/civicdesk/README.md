# CivicDesk public comments App

Self-contained PALE App package, version 2.0.0, Core API 1.2.0, built for environment proposal #16 (`proposals/environment/civic-services-portal.md`). One member searches proposed rules (dockets), reads a rule's summary and documents, drafts a comment with validation, submits it under their name or anonymously behind a required acknowledgment, receives a receipt with a tracking number and follows the comment from received to posted. Deadlines are evaluated on the platform's virtual clock in the agency's time zone; extensions, corrections and status changes arrive as events.

The dockets are real. Every docket, document, deadline, comment count, extension and correction in the three fixtures is a Federal Register proposed rule of 2025 or 2026 with its Regulations.gov docket and document numbers, read once at build time from the two public interfaces and kept in `scripts/data/fr-anchor.json` with its source URLs and retrieval times (`contribution/dataset.json`). The member, the member's comments and the member's status changes are authored (`scripts/profiles/`); no agency action is invented. CivicDesk is not connected to Regulations.gov: nothing submitted here reaches an agency.

## Run locally

Requires Node.js 18 or newer. No package install, account or remote service is needed (from the repository root):

```sh
node --test apps/civicdesk/tests/business.test.cjs                 # 10 App-only business tests on the delivered fixture
node --test apps/civicdesk/tests/fixtures.test.cjs                 # the three fixtures: byte-for-byte regeneration, limits, reads and writes as each member
node apps/civicdesk/examples/run.cjs [dana|marcus|priya]          # event example on the App-only harness
npm run app:verify -- --app apps/civicdesk --with examples/apps/mail --output .artifacts/civicdesk.json
node apps/civicdesk/examples/mail-notice.cjs evidence/mail-notice-trace.json   # real MCP: CivicDesk -> Messaging -> Mail, delivery proven in Mail, rejected delivery, replay
node apps/civicdesk/scripts/coverage-report.cjs [dana|marcus|priya]   # data coverage over 2025-01-01 .. 2026-12-31, real and synthetic by month
node apps/civicdesk/scripts/generate-fixture.cjs [dana|marcus|priya]  # rewrite the fixtures and document files from the anchor and the profiles
node apps/civicdesk/evidence/capture.cjs                          # GUI screenshot sequences with MCP state checks (Chrome, Node 22+)
node runtime/web/server.cjs --app civicdesk --registry apps/civicdesk/registry.json --run web-demo --profile sandbox
```

`registry.json` inside the package registers only this App and fixes the run's start time (the fixture clock); the shared `apps.registry.json` is a platform file that maintainers extend at acceptance. With only this App folder, run `node --test tests/business.test.cjs` and `node examples/run.cjs` from inside it. `service.cjs` uses the public runtime or `PALE_RUNTIME_ROOT`; it embeds no server.

## Operations

Nine agent operations in `tools.json`, seven reads and two writes, each named `civicdesk.<area>.<verb>` as the platform requires: `dockets.search`, `dockets.get`, `dockets.documents`, `comments.validate`, `comments.receipt`, `comments.status`, `comments.list_mine`, `comments.draft` and `comments.submit`. The optional subscription workflow is not built. Every view object a read returns carries `id`, the value the matching operation's `id` argument expects, next to its typed key (`docket_id`, `comment_id`, ...). Every write takes Core's `expected_version` and `request_id`; a repeated `request_id` returns the stored receipt and a stale version is rejected before the handler runs. Core owns the `status` of every result, so an operation's own result is reported in `outcome`.

A comment is a draft first: `comments.draft` stores it even with problems and returns them (`too_short`, `too_long`, `name_required` for a named submission without a name, `period_closed`, `possible_duplicate`); `comments.validate` runs the same checks without storing anything. `comments.submit` is the gated write: it requires `acknowledged: true`, the member's acknowledgment that a submitted comment is public and cannot be withdrawn, and refuses with `acknowledgment_required` otherwise; a closed period is `period_closed` with the closing instant in the agency's time zone, a second non-supplemental submission on the same docket is `possible_duplicate` (mark the draft `supplemental: true` to add to the earlier comment), and any other problem is `invalid_draft`. A submitted draft is consumed, the comment carries the draft ID and a tracking number, and submitting the consumed draft again returns `not_found` while `comments.receipt` returns the receipt. Submitted comments cannot be withdrawn, as in the reference product. Whether the agent may call `comments.submit` at all is the task policy's decision; both shipped profiles offer it. Draft IDs are never reused: a submitted comment keeps its `draft_id`, and the next draft takes the number after the highest ever issued.

IDs take the platform's form: a docket is its Regulations.gov docket (`EPA-HQ-OAR-2025-0163`), a document is its Regulations.gov document (`EPA-HQ-OAR-2025-0163-0001`), a comment continues the docket's numbering after its documents and the submissions already counted (`EPA-HQ-OAR-2025-0163-10550`), and a tracking number is three groups of lowercase letters and digits (`jxm-ikpa-gtuh`).

## State and time

`fixtures/minimal.json` is initial history, `fixtures/binding.json` binds the person and account, `fixtures/policies.json` declares the `scenario` and `sandbox` profiles (both allow every operation), and `fixtures/clock.json` sets the clock to 2026-12-01 09:00 Pacific. Twenty-three real agencies hold 38 real dockets opened between January 2025 and November 2026; at the clock seven are open and one is reopened (MSHA-2025-0089, whose period was reopened in October 2026 after closing in 2025), including EPA-HQ-OAR-2025-0163 (the oil and natural gas standards reconsideration, closing December 16 at 11:59:59 PM Eastern and extended to December 18 by the real event in the schedule) and FTC-2026-1783 (a petition closing within the week); eight dockets were extended and seven corrected during their periods, each with the real Federal Register document on the docket. The member holds two posted comments on closed dockets and one recent comment awaiting posting. A period's opening and closing instants are stored with the agency's IANA time zone (every federal deadline is Eastern), and a docket is open, extended or closed according to `ctx.virtual_now` at the moment of a read or write; no event closes a period, and the App keeps no clock of its own. `validateSeed` rejects a document that its docket does not list, a period that closes before it opens, an extension that does not move the closing later, a comment whose `text_sha256` does not match its text, a returned comment without a reason, two non-supplemental comments on one docket, broken history timelines and duplicate IDs across every collection.

Three events in `schemas/events.schema.json` are applied by Infra through `env.apply_event`; the handler reads the event's `at` as now. `docket.period_extended` moves the closing instant later and records the previous one, `docket.correction_published` adds a dated correction to the docket page and leaves comments unchanged and `comment.status_changed` moves a received comment to posted or to returned with the agency's reason. CivicDesk stores no delivery outcome for its Mail notices: the publisher's receipt returns to the host that ran it. `examples/scenario.json` is the single event the public verifier applies (the member's comment on FDA-2025-D-4023 moving to posted); `examples/schedule.json` holds the two real comment-period extensions the agencies published on 2026-12-07 (APHIS-2026-0067 to December 31, EPA-HQ-OAR-2025-0163 to December 18) that `examples/run.cjs` applies after it. Nothing happens when `env.advance_time` moves the clock. Reset restores the seed and clears drafts because they live in business data. A `comment.status_changed` event that names a comment the member never submitted changes nothing and is logged as `event_skipped`, so a task schedule written before the run does not depend on what the agent did.

**Fixtures.** The proposal's three reset fixtures are three members on the same portal, each with their own real dockets (no docket appears in two fixtures), all written by `scripts/generate-fixture.cjs` from the anchor and one profile file each under `scripts/profiles/` (engine in `scripts/fixture-lib.cjs`; same anchor and profile, same bytes):

- **dana** (`fixtures/minimal.json`, the delivered fixture): Dana Reyes, a physical therapist who owns a two-person clinic in Portland, Oregon; 38 dockets from 23 agencies (FDA, CMS, OSHA, OPM, VA, FTC, CPSC, HUD, IRS and others); comments on front-of-package nutrition labeling (2025, posted), fixed-ladder fall protection (2026, posted) and cadmium action levels for baby food (received). Clock 2026-12-01 09:00 Pacific.
- **marcus** (`fixtures/profiles/marcus.json`): Marcus Bell, a cow-calf rancher near Lander, Wyoming, who grazes a Forest Service and a BLM allotment; 36 dockets from 17 agencies (EPA, NOAA, FWS, APHIS, Forest Service, BLM, FSIS and others); comments on the nationwide permits (2025, posted), BLM grazing administration (2026, posted) and Forest Service rangeland management (received). Clock 2026-11-17 08:00 Mountain; his schedule applies the real reopening of FS-2018-0052 published 2026-11-27.
- **priya** (`fixtures/profiles/priya.json`): Priya Natarajan, operations manager of a twelve-truck freight carrier in Phoenix, Arizona, that also handles air cargo; 36 dockets from 14 agencies (USCG, FAA, FMCSA, PHMSA, CBP, FRA, NHTSA, MARAD and others); comments on beyond-visual-line-of-sight drone operations (2025, posted), Unified Carrier Registration fees (2026, posted) and hazardous materials harmonization (received). Clock 2026-12-08 08:00 Arizona, so her fixture holds dockets published in December 2026.

Each profile ships with its binding, clock and asset catalog beside the seed (`<name>.binding.json`, `<name>.clock.json`, `<name>.catalog.json`; the document files under `assets/<name>/`) and its schedule in `examples/scenarios/<name>.json`. To run the App on another fixture, load it the way the delivered one is loaded: `env.load_seed` with that seed, binding and the catalog with its files as the bundle (the policies file is shared), or in the App-only simulator `fixture({seed, binding, clock, catalog})` from `tests/harness.cjs`. `node examples/run.cjs marcus` applies that fixture's schedule; `node scripts/coverage-report.cjs marcus` writes its coverage report; `tests/fixtures.test.cjs` regenerates, validates and exercises all three and checks that each one's seed, binding and bundle fit in one MCP request.

## Documents and attachments

Each docket's proposed rule, and each extension or correction published during its period, is a document: the opening portion of the real Federal Register text (agency heading, summary, dates, addresses and the start of the supplementary information, about 4 KB as UTF-8 text, with the staff contact block removed and a closing line that names the full document and its URL). The 55 documents of the delivered fixture total about 250 KB and are listed in `contribution/assets.catalog.json` with the Federal Register document number and citation in each caption; `civicdesk.dockets.documents` returns them with their bytes and SHA-256 by docket ID under the platform registration `runtime/registrations/civicdesk.json` (object type `docket`). Regulations.gov's own supporting materials (analyses, studies) are not copied; their titles and IDs are kept in the anchor. Comments carry no attachments.

## Integration and review

`contribution/contribution.json` declares the operations, the three accepted events and one send-only messaging direction: `channel.email`, wire `urn:pale:email-message:2` (`schemas/router-message.schema.json`, a byte-identical copy of Mail's), payload `urn:pale:email-payload:1`, event type `org.pale.mail.notification.v1`. The two notice kinds (receipt, status change) are built in `src/notices.cjs` from the public tool views only. `src/publisher.cjs` is the host-run publisher: after CivicDesk's own commit, Infra runs it with a trusted Agent connection and a trusted publishing connection (`runtime/messaging/service.cjs --config apps/civicdesk/examples/router.json --publisher civicdesk`); it reads the committed comment, builds the CloudEvents envelope and calls `router.publish`. The receipt returns to that caller; CivicDesk never observes Messaging and stores no delivery outcome, so a delivery is checked in Mail's own records (the design agreed at implementation review, in place of the proposal's notice history). `examples/mail-notice.cjs` runs the declared flow over real MCP processes: a draft and an acknowledged submission on EPA-HQ-OAR-2025-0163, the receipt notice committed in the real Mail 1.3.0 App with the same tracking number in the comment, the Mail record and the Messaging receipt, CivicDesk unchanged by the delivery, a delivery without a recipient grant rejected as `recipient_not_authorized` with Mail and CivicDesk unchanged, and a replay deduplicated on the receipt. Calendar and Files are reached only by the agent's own tools. `app.json.dependencies` is empty: the package runs with the shared runtime alone.

## Package map

```text
app.json                     Package identity, entry points, three event types
registry.json                Package-local registry for the Web Host and examples (path ".", start time = the fixture clock)
tools.json                   Generated: 9 agent operations with input/output schemas
scripts/contracts.cjs        Single source for record shapes, events and tool contracts
scripts/build.cjs            Renders tools.json, seed/events/state schemas, policies, event types (--check in tests)
scripts/data/fr-anchor.json  The real records: 110 dockets with their Federal Register documents, extensions, corrections and Regulations.gov records, with source URLs and retrieval times
scripts/fixture-lib.cjs      Fixture engine: anchor + profile -> seed, binding, clock, document files, catalog, schedule
scripts/profiles/            One authored member each: dana (delivered), marcus, priya
scripts/generate-fixture.cjs Writes the three reset fixtures from the anchor and their profiles
scripts/coverage-report.cjs  Reproducible data coverage report over 2025-01-01 .. 2026-12-31 per fixture
service.cjs                  Public MCP launcher (platform-provided entry)
plugin.cjs                   Standard hooks delegating to src/
src/common.cjs               Clock, period status in the agency's time zone, lookups, comment validation, IDs and tracking numbers
src/dockets.cjs              Reads: search, docket page, documents with bytes
src/comments.cjs             Validate, draft, the acknowledged submit, receipt, status, my comments
src/events.cjs               The three event handlers
src/notices.cjs              The two Mail notices, built from public tool views
src/publisher.cjs            Host-run publisher: read the committed comment, build the notice, router.publish
src/model.cjs                validateSeed and data-relationship hooks
schemas/                     Generated seed/events/state schemas and copied public media and Mail wire contracts
contribution/                Capabilities, GUI declaration, asset catalog and dataset provenance
assets/                      Document files of the delivered fixture; assets/marcus and assets/priya for the further fixtures
gui/                         Business pages (pale.web): session and router, pages, stylesheet, the photographs with their provenance (pictures.json); and the compatible reviewer renderer
fixtures/                    Generated records, binding, policies and clock; profiles/ holds the two further fixtures
examples/                    Verifier event, the schedule of real extensions, scenarios/ for the further fixtures, standalone runner, editable task data, Messaging config and the connected Mail example
evidence/                    Review index, data coverage reports, Mail trace, GUI capture script, screenshots and sequences, measured layout comparison (layout/)
tests/                       App-only tests (business and fixtures), schema validator and transaction-local harness
```

## Interactive business Web App

See [GUI startup and boundaries](gui/README.md). From the repository root run `node runtime/web/server.cjs --app civicdesk --registry apps/civicdesk/registry.json --run web-demo --profile sandbox`. The App owns its pages in `gui/src/app.js` (session, versioned writes, router) and `gui/src/pages.js`, with its own stylesheet `gui/style.css` and photographs in `gui/public/` (provenance in `gui/pictures.json`); the shared Host exposes only the fixed Agent connection, serves the package's static files and the page for every route, and allows no inline styles or scripts. The pages are laid out like a public rulemaking portal, to the GUI standard (`docs/gui-standard.md`): home with search and the dockets closing soon, docket search with a refine column, document search, the docket page with its tabs and information boxes, the document page with the Federal Register text and download, the comment form with identity cards and validation, the review step with the acknowledgment, the receipt, my comments with status facets, and a guidance page; the measured layout comparison with Regulations.gov is in `evidence/layout/` (average 0.90 over 8 page pairs). Deep links are the routes themselves (`/docket/<id>`, `/comment/<id>`, declared in `contribution/gui.json`); the notices' `deep_link` fields name the `comment` route with the comment ID.

## Evidence

[`evidence/README.md`](evidence/README.md) indexes the delivery evidence: the verifier report, the business and fixture tests, the real-MCP Mail trace, the data coverage reports, the GUI screenshot sequences with their MCP state checks and interaction checks, the reference-product comparison with the measured layout report, and the remaining work.
