# PaleAir review evidence

Evidence for PaleAir 1.0.0 with the M4 data and M5 web-page work (Core API 1.2.0, runtime 1.6.0). Every item below is produced by a command in this repository; the reports in `runs/` are the output of the last run before the commit. Rerun the commands to check them; run IDs, wall-clock times and router record IDs change on every run, business results and file hashes do not.

## Review baseline

The [approved proposal](../../../proposals/environment/paleair-airline-booking.md) is unchanged from `147137da48e0`. The GUI captures use `45ef59e31ba4` with the public Host and [acceptance checklist](../../../docs/review/app-implementation-checklist.md) at upstream `43bb3f3ab2cf`. The [December 22 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-7939024960) requested changes to downloaded documents and the flight status map.

- The shared document renderer now omits benchmark wording. Tests inspect receipt and boarding pass bytes and check files delivered to Mail. Itinerary and boarding pass downloads use flight numbers and booked dates. Transaction times are converted before labeling them in local city time, including a bag payment that falls on February 6 in Alvora while the account clock still reads February 5.
- [Desktop](gui/status-desktop.png), [narrow](gui/status-narrow.png) and [phone](gui/status-phone.png) status pages show the same flight. Two unmodified NASA Earth Observatory images cover all routes. The route arrow illustrates direction. Coordinates for fictional airports are approximate. [Sources and reuse terms](../data/dataset.json) include both original image requests, checksums and the coordinate source.
- Human review of data quality and licensing remains pending. Infra owns review of the existing sibling registry and the Host response to malformed percent encoding. No runtime or proposal edits are included.

### [December 30 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-8214976723)

The [browser tests](../tests/gui-browser.cjs) use Chromium 141.0.7390.37 with Playwright 1.56.1 on the public Host, Node 22.24.0. The first six new regressions failed on `05a0d9058a85` and passed after the fixes. The additional reset check also failed before the session guard. The cases below use the synthetic account. Fixture tests start on February 15, 2027 at 08:00 Harbor City time at 1280 × 900 unless noted.

| Decision or interruption | Starting state and action | Expected result | Observed result and evidence |
| --- | --- | --- | --- |
| Flight canceled without an offer | On February 18 cancel PA301 on QKTQNF. Inspect My trips, seats, details, confirmation, change and cancel before preview. Confirm and reload. | Keep the ticket status separate, suppress seat selection and offer the unused fare back without a fee. | Passed. The pages name PA301 and the refund destination. MCP shows one $297.32 refund and zero net paid, with no new credit. |
| Offer expires on a round trip | Cancel the outbound with an offer, visit seats, then advance the open cancellation page to February 20 at noon. | Keep return seats available and restore normal fare rules at expiry. | Passed. The outbound offer disappears and the preview returns Standard travel credit. Hold release and checked-in pass invalidation have separate live tests. |
| Checkout history | Select Leo, his credit and Mastercard for PA218 on February 22. Visit Account twice and go Back, review again and buy. | Keep all three choices. Apply $234.25 to the $293.03 ticket and charge $58.78 after approval. | Passed. The browser request, pending hold, ticket name, single charge and applied credit match. |
| Changed identity | Edit Leo from MCP during an account visit, then remove Grace with her quote open. | Require explicit reselection and keep the valid card. | Passed. Neither action silently selects Ana. The [business test](../tests/booking.test.cjs) rejects a stale confirmation without state changes and accepts an unrelated preview. |
| Session reset | Reset after review, issue the same preview number for a different traveler and click Purchase in the old tab. | No purchase or retry in the new session. | Passed. Reload is required, the new version stays unchanged and the page returns to price review. |
| Destination directory | Load the evaluation seed, choose the first and last cities, the hub and Frankfurt at 390, 768, 860, 861 and 1280 px. | One column through 860 px, then two. A visible, unobscured action with distinct airports. | Passed. Keyboard and pointer checks compare the heading, layout, hit target and search destination. |
| Exploratory touch pass | Evaluation seed from January 11. At 390 × 844 use Back and Forward through Account, buy a January 22 ticket for Grace, save 32A, abandon a change and cancellation preview, check in, then cancel PA214 through Infra. | Preserve the choices, charge once and refund the original card after the airline cancellation. | Passed. MCP showed a $271.58 Mastercard payment and an equal refund with zero net paid. The browser reported no errors. Frankfurt was also checked by touch at 390, 768 and 1280 px. |

The exploratory pass ran on the implementation working tree before commit. The captures below use the clean implementation revision. Browser coverage uses emulated viewports and touch in Chromium. Firefox, Safari and physical handsets were not run. Human review remains pending.

### [December 29 review (UTC)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-8176480557)

The [browser regression](../tests/gui-browser.cjs) loads `data/seed.json` through the Host. At 390, 768 and 1280 px it opens a trip from the past trips list and a fare from flight results. It checks the exact scroll offset and the visibility of the opened row after Back, then checks Forward and a second Back after scrolling again. A desktop case visits the same list twice and checks that rapid history navigation keeps those positions separate.

### [December 27 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-8117067490)

- [Browser tests](../tests/gui-browser.cjs) book from Stonebay across midnight and compare three notice times from three different offsets. They exercise unsaved search filters, traveler edits, switching forms and removing another traveler. On the evaluation seed the past trips list and the released booking 6CABLB fit at 390, 768 and 1280 px.
- [Check-in tests](../tests/travelday.test.cjs) cancel a flight after check-in. The canceled flight loses its boarding pass while the other flight retains the same PDF. A live browser also checks the download disappears and the MCP request fails.
- [Notice tests](../tests/notices.test.cjs) distinguish cancellation during a bank hold from expiry and compare the mailed receipt to the download. The PDF tests exercise Latin and Chinese names with [local transliteration data](../src/documents/anyascii/README.md). The [Mail run](runs/mail-delivery.json) includes delivery of the hold and release notices to the same traveler.

## Scope of this version

- **Interfaces: MCP and web pages.** The 33 Agent tools are the business interface. Web pages for a person (`gui/`, specified in [`gui/DESIGN.md`](../gui/DESIGN.md)) run on the public Host and call the same tools through its MCP bridge; their tests, workflow sequences and screenshots are in section 5, and the layout comparison with united.com in section 6.
- **Data: real-source (`mixed`) flights and updates loaded directly into `data/seed.json`.** 1,400 U.S. DOT BTS operated flights (2025-01 through 2026-08, labeled `mixed` for filled-in fares, seats, aircraft placeholder and runtime gate) with 313 BTS delays and cancellations (labeled `mixed` for filled-in `updated_at`), plus 589 united.com nonstop observations (2026-12 and 2027-01, labeled `mixed` for filled-in seats, runtime gate, `netBase()` fare conversion/missing brand fares on 290 flights, and synthesized partner `operating_number` on 57 codeshares), are loaded directly into `data/seed.json` (79.1 % of all loaded records and 95.2 % of loaded flights are `mixed` from real sources; 21 of 24 months carry real-source loaded records; section 4). PaleAir's generated network flights and Ana's personal trips/bookings/payments are labeled `synthetic`.
- **Mail notices: delivered.** PaleAir's notices reach a real Mail 1.3.0 instance through Messaging on both channels (section 3).
- **Calendar: not exercised.** A delivered ICS creates no Calendar event; the Agent imports it with Calendar's own `calendar.import_ics`. The business tests parse PaleAir's ICS with Calendar's importer when the repository supplies it.

## Delivery evidence index

In the layout of the [submission evidence contract](../../../docs/submission-evidence.md#delivery-evidence-index). The Reference screenshots column links each workflow's scored united.com pairs in the [layout comparison](layout/README.md) (section 6), whose HTML report shows each pair side by side, or gives the reason a page has none; the Implemented column links the workflow's ordered sequence in [`demos/`](demos/README.md) and the page states in [`gui/`](gui/) (section 5). "Real MCP" names what `tests/mcp.cjs` (section 2) calls; `app:verify` adds the verifier's read and write cases and the scenario event.

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 Search and fare detail | Required; PaleAir 1.0.0, runtime 1.6.0 | [layout: home 0.97, results 0.84, details 0.90; run 0.72 -> pass](layout/README.md) | [sequence W1](demos/README.md#w1-search-and-fare-details); [home](gui/home-desktop.png), [results](gui/results-desktop.png), [flight details](gui/results-details-desktop.png), [fare comparison](gui/results-compare-desktop.png) | `tests/search.test.cjs`. Real MCP: `flights.search` from HBC to PNR lists PA216 with a Standard fare; `fares.get` and `bookings.preview` quote the price the search showed | No dependency | N/A | Passed |
| W2 Booking and the bank | Required | [layout: review 0.76; run 0.72 -> pass](layout/README.md); confirmation N/A: shown only after a real purchase ([help pages](layout/README.md#pages-with-no-scored-pair)) | [sequence W2](demos/README.md#w2-booking-and-the-bank); [review and pay](gui/review-desktop.png), [confirmation](gui/confirmation-desktop.png) | `tests/booking.test.cjs`. Real MCP: a Mastercard hold reads `on_hold` at 89:59 minutes and `ticketed` at 90:00 | Mail row: ticketing and hold notices delivered | N/A | Passed |
| W3 Manage a trip | Required | [layout: seats 0.22; run 0.72 -> pass](layout/README.md); My trips, trip details and account N/A: need a real booking or sign-in ([help pages](layout/README.md#pages-with-no-scored-pair)) | [sequence W3](demos/README.md#w3-manage-a-trip-details-bags-and-seats); [trip details](gui/trip-details-desktop.png), [seats](gui/seats-desktop.png), [ticket correction](gui/trip-correction-desktop.png), [split](gui/trip-split-desktop.png), [account](gui/account-desktop.png) | `tests/manage.test.cjs`. Real MCP: `trips.get`; a stale `alerts.set` is refused. `app:verify` write case: `alerts.set` | No dependency | N/A | Passed |
| W4 Changes, cancellation, credit | Required | N/A: change and cancel need a real booking ([help pages](layout/README.md#pages-with-no-scored-pair)) | [sequence W4](demos/README.md#w4-change-and-cancel-with-travel-credit); [change](gui/change-desktop.png), [change price](gui/change-preview-desktop.png), [cancel](gui/cancel-desktop.png) | `tests/changes.test.cjs`. Real MCP: free cancellation one second before 24 hours and the fare rule at 24 hours; a rejected `cancel.confirm` changes nothing | Mail row: a paid change (new receipt PDF and the new flight's ICS) and a cancellation delivered | N/A | Passed |
| W5 Disruptions and offers | Required | N/A: the offer appears only on a disrupted real booking ([help pages](layout/README.md#pages-with-no-scored-pair)) | [sequence W5](demos/README.md#w5-disruption-and-paleairs-offer); [offer](gui/offer-desktop.png); the delay on [trip details](gui/trip-details-desktop.png) and [flight status](gui/status-desktop.png) | `tests/disruptions.test.cjs` (including `listed_only: true` for Task #544). Real MCP: a schedule change with an offer through `env.apply_event`; the offer is open one second before `expires_at` and `offer_expired` at it. `app:verify`: the scenario gate change | Mail row: schedule change delivered with its updated ICS | N/A | Passed |
| W6 Check-in | Required | [layout: flight status 0.65; run 0.72 -> pass](layout/README.md); check-in N/A: needs a real booking within 24 hours of departure ([help pages](layout/README.md#pages-with-no-scored-pair)) | [sequence W6](demos/README.md#w6-check-in-and-flight-status); [check-in open](gui/checkin-desktop.png), [checked in](gui/checkin-done-desktop.png) | `tests/travelday.test.cjs`. Real MCP: rejected one second before the window, commits at 24 hours; `flown` and `no_show` at departure | No dependency | N/A | Passed |
| Access, versions and time | Required | N/A | N/A | Real MCP: the Agent sees 33 tools and no `env.*` operation, and `env.advance_time` is denied to it; stale versions are refused; rejections change nothing; events and the clock cannot go backwards. `app:verify`: 49 checks | No dependency | N/A | Passed |
| Mail notices through Messaging | Delivered optional; Mail 1.3.0 (`examples/apps/mail`), Messaging from `runtime/messaging` | N/A | N/A | `tests/notices.test.cjs` (all 11 notice types against Mail's wire schemas); `tests/mail-delivery.cjs` | Section 3: committed messages in Ana's mailbox, attachment SHA-256 equal to PaleAir's bytes; duplicate retry, `idempotency_conflict`, `recipient_not_authorized` and the `receiver_lifecycle_changed` halt | N/A | Passed, including an unconfirmed acknowledgement after Mail commits |
| Calendar import of the itinerary ICS | Not a delivered integration: the Agent imports with Calendar's `calendar.import_ics` | N/A | N/A | Business tests parse PaleAir's ICS with Calendar's importer when the repository has it | No Calendar state is checked | N/A | Outside the delivered scope |
| Task data (`examples/task-data/`) | Delivered; runtime 1.6.0 | N/A | N/A | `tests/contracts.test.cjs`: byte copies of the fixture, declared record count. Real MCP: `env.validate_bundle` and `env.load_seed` | No dependency | N/A | Passed |
| Evaluation dataset, 2025 to 2026 | Required for the Environment track; dataset 2.1.0 | N/A | N/A | `tests/dataset.test.cjs`. Real MCP: `data/` passes `env.validate_bundle` and loads with `env.load_seed` | No dependency | [`data/coverage.md`](../data/coverage.md): counted strictly from `data/seed.json` (America/Denver), 600 distinct dates in window; **2,302 / 2,910 (79.1 %) `mixed`** from real sources (1,400 BTS flights + 313 BTS delays/cancellations + 589 united.com flights; 95.2 % of loaded flights; 21 of 24 months; 608 `synthetic`); every filled-in/transformed field named per partition; no generator pattern found ([`data/anchor/`](../data/anchor/README.md), section 4) | Automated checks pass; human review pending |
| Two connections and married groups (Task #210) | Seed settings, off in the fixture | N/A | N/A | `tests/connections.test.cjs`: married two-connection search, booking and change; crossed itineraries refused; the fixture's one-connection limit | No dependency | N/A | Passed |
| Web pages (GUI following united.com) | Delivered, M5 | [layout 0.72 over 6 pairs -> pass](layout/README.md); 8 pages N/A with reasons and help pages ([`layout/`](layout/README.md)) | [`demos/`](demos/README.md): the six workflows in order; [`gui/`](gui/): 19 page states at 390, 768 and 1280 px, with `manifest.json` | `tests/gui-host.test.cjs`, `tests/gui-browser.cjs` (44 workflows in a real browser over the Host's MCP bridge, including real `data/seed.json` checks), `tests/gui-design.cjs` (section 5) | Same trips as MCP: a booking made on the pages reads the same over MCP, and Agent writes and Infra events appear on open pages | N/A | Pages, tests, sequences and layout pass; human review of the pages pending |

## 1. Business tests and package verification

| Command (from the repository root) | Result | Report |
| --- | --- | --- |
| `node --test apps/paleair/tests/*.test.cjs` | 281 executions passed with no skips in the full repository. The glob runs the 130 business cases twice, once via the aggregate file and once through the component files. Together with 21 format and Host cases, that is 151 distinct tests. | console |
| `node --test apps/paleair/tests/business.test.cjs` | 130 tests pass: six workflows with the Task #142, #210 and #544 (`listed_only`) additions, contracts, task-data copies and verifier cases, Mail wire messages for every notice type, dataset, and the regression tests from the business-logic and release reviews (`tests/review-fixes.test.cjs`) | console |
| `npm run app:verify -- --app apps/paleair --output .artifacts/paleair.json` | 49 checks pass, run on the package alone (no other App present, so the Mail schema-copy test is skipped there) | [`runs/app-verify.json`](runs/app-verify.json); its package hash covers the package as it was just before that report was saved into it |
| `npm run contracts:check` | CloudEvents and receiver-owned payload copies match | console |
| `npm test` | 22 of 22 repository stages pass | `.artifacts/summary.json` |

The workflow-to-test map is in the [package README](../README.md#workflow-to-test-map).

## 2. Loading and time boundaries over real MCP

`node apps/paleair/tests/mcp.cjs --output .artifacts/paleair-mcp.json` starts PaleAir through the public runtime, with Infra and Agent on separate MCP connections, and moves the clock only with `env.advance_time`. 25 checks pass ([`runs/mcp-boundaries.json`](runs/mcp-boundaries.json)). First, Infra checks with `env.validate_bundle` and loads with `env.load_seed` the 2025–2026 dataset in `data/` (54 trips) and then `examples/task-data/` (8 trips); `env.reset` then restores the task data, which equals the fixture. The Agent then finds the flight it books with `flights.search` (HBC to PNR on 2027-02-23, PA216), and `fares.get` and `bookings.preview` quote the Standard price the search showed. The time boundaries:

| Boundary or rule | One second before | At the boundary |
| --- | --- | --- |
| Bank approval of a Mastercard hold (90 minutes) | reads `on_hold` | reads `ticketed` with its charge; the raw snapshot is unchanged and `derive.deriveTrip` gives graders the same status |
| Free cancellation (24 hours after ticketing) | `free_24h`, full card refund | the Standard fare rule applies |
| Rebooking offer `expires_at` | offer `open` | accepting it is rejected (`offer_expired`) |
| Check-in window (24 hours before the delayed departure) | `outside_checkin_window` | check-in commits |
| Departure | coupons read `booked` | checked-in traveler `flown`, the other `no_show` |

Also checked: the Agent sees 33 tools and no `env.*` operation, and its `env.advance_time` call returns `permission_denied`; a stale `expected_version` is refused; a rejected business call (`not_found`) changes neither data nor version; an event dated before the App clock is rejected (`invalid_event`); the clock cannot move backwards (`invalid_time`).

## 3. Mail notices through Messaging

`node apps/paleair/tests/mail-delivery.cjs --output .artifacts/paleair-mail.json` ([`runs/mail-delivery.json`](runs/mail-delivery.json)).

- **Participants:** PaleAir 1.0.0 (this package, copied into a disposable registry), Mail 1.3.0 (`examples/apps/mail`), Messaging from `runtime/messaging`, one run and one state directory.
- **Contracts:** PaleAir's `messaging.publishes` in `contribution/contribution.json`, matching Mail's receive declarations: `channel.email` (`urn:pale:email-message:2`, `org.pale.mail.notification.v1`) and `channel.email.attachments` (`urn:pale:email-attachments-message:1`, `org.pale.mail.attachments.v1`). The package's copies of Mail's two wire schemas are byte-identical to Mail's (`tests/contracts.test.cjs`).
- **Direction and binding:** PaleAir account `paleair-ana` (owner `person-ana`) publishes; Infra grants Mail account `mail-ana` (owner `person-ana`) each channel separately. Notices address `{"kind": "person_ref", "id": "person-ana"}`.
- **Initial states:** PaleAir's fixture in the sandbox profile at 2027-02-15T08:00:00-07:00; an empty mailbox for Ana loaded into Mail at the same time.
- **Sender:** `scripts/notice-sender.cjs`, run by Infra. It reads notification records from its own `env.snapshot`, builds each message with the package's pure builder (`src/notify-builder.cjs`), moves Mail's clock to the notice's time when Mail is behind, publishes in order, and keeps a per-epoch cursor that advances only on a committed receipt. It never writes into PaleAir.

Results of the saved run:

| Step | PaleAir record | CloudEvents ID | Outcome in Mail |
| --- | --- | --- | --- |
| Agent books T8VV42 (Visa, ticketed) | `ntf-11` | `paleair-ana-e2-ntf-11` | committed; unread message "Your PaleAir trip T8VV42 is ticketed" with `receipt-T8VV42-R1.pdf` (SHA-256 `095a9752…`, equal to `paleair.receipts.get`) and `itinerary-T8VV42-PA216-20270223.ics` |
| Agent books 58QACU (Mastercard, on hold) | `ntf-12` | `paleair-ana-e2-ntf-12` | committed; text message "Your PaleAir booking 58QACU is on hold" |
| Infra applies `paleair.schedule.changed` at 2027-02-16 09:00 | `ntf-13` | `paleair-ana-e2-ntf-13` | next pass moves Mail's clock to 09:00 and delivers only this notice; found with `mail.search`; carries the updated ICS |
| Agent changes T8VV42 to PA214 at 09:30 (charged $62.91) | `ntf-14` | `paleair-ana-e2-ntf-14` | committed; "Your PaleAir trip T8VV42 has changed" with the new `receipt-T8VV42-R2.pdf` (SHA-256 `a4fa5929…`, equal to `paleair.receipts.get` for that receipt) and `itinerary-T8VV42-PA214-20270223.ics` for the new flight |
| Agent cancels 58QACU (ticketed after the bank approved its hold) | `ntf-15` | `paleair-ana-e2-ntf-15` | committed; text message "Your PaleAir trip 58QACU is canceled" |
| Agent books ZMYSS8 on PA220 (Amex, on hold) | `ntf-16` | `paleair-ana-e2-ntf-16` | Mail receives the hold notice |
| Infra cancels PA220 before ticketing | `ntf-17` | `paleair-ana-e2-ntf-17` | Mail receives the release notice confirming no charge. A second delivery pass finds no new message. |
| Identical retry of `ntf-11` | | same | duplicate; the first receipt is returned, no new message |
| Same ID, edited body | | same | rejected, `idempotency_conflict`; Mail unchanged |
| Notice with files, run granted text only | | new ID | rejected, `recipient_not_authorized`; Mail has no record |
| Mail reset after binding, then a gate change | `ntf-18` | `paleair-ana-e2-ntf-18` | halted, `receiver_lifecycle_changed`; the cursor stays at `ntf-17`; Mail has no record |

Every attachment read back with `mail.attachment.get` has the SHA-256 of the bytes PaleAir rendered. PaleAir's version and data are the same before and after each dispatch pass.

A separate run checks three failures using the same two Apps. The [delivery report](runs/mail-delivery.json) records them under `delivery_failures`. Changing the attachment limit in a disposable publisher schema returns `incompatible_contract`. Addressing an unbound person returns `recipient_unavailable`. Neither attempt changes Mail or advances the sender cursor.

For the last case the test drops the acknowledgement after Mail commits the first booking notice. Messaging returns `unknown` and `receiver_unconfirmed`. The sender stops before writing a cursor. Retrying returns `run_halted`. Mail’s `env.event_status` confirms the original event ID, with exactly one matching inbox record. PaleAir’s state and version remain unchanged. This demonstrates delivery and recovery checks without inferring that the traveler read or acted on the message.

## 4. Evaluation dataset, 2025 to 2026

[`data/coverage.md`](../data/coverage.md) reports records strictly from the loaded `data/seed.json` by month, record kind, source and label.

- **Mixed (`bts-ontime`, loaded in `data/seed.json`):** 1,400 U.S. DOT BTS operated flights (70/month across 2025-01 through 2026-08 on the 11 domestic anchor routes; filled-in `fares`, `seats`, aircraft placeholder `"Unspecified mainline aircraft"` / `"Unspecified regional aircraft"` and runtime default `gate`) plus 313 BTS delays (>= 15 min) and cancellations in `flight_state` (filled-in `updated_at` set to scheduled departure time; CC0-1.0, [`data/anchor/bts-2025-2026.json`](../data/anchor/bts-2025-2026.json)).
- **Mixed (`united-anchor`, loaded in `data/seed.json`):** 589 nonstop flight observations read from public united.com pages on 2026-12-08 (2026-12 and 2027-01 departures, [`data/anchor/`](../data/anchor/README.md)), each with its page URL, read time and page SHA-256; labeled `mixed` for filled-in `seats` (all 589 flights), runtime default `gate`, `netBase()` pre-tax fare conversion and unobserved/derived brand `fares` (290 flights without an observed basic fare: 109 missing basic only, 4 flexible-only missing basic & standard, 171 economy-lowest-only missing standard & flex, 6 with no fare shown), and synthesized `operating_number` on 57 partner codeshares (52 SkyWest `OO*`, 5 Lufthansa `LH*`).
- **Synthetic (`calibrated-network` and `generated`):** 101 generated PaleAir flights referenced by Ana's past trips and 507 synthetic account records (trips, tickets, check-ins, payments, credits, offers and disruptions). No generated flight is labeled real or mixed.
- **Loaded real + mixed share:** **2,302 / 2,910 (79.1 %)** real or mixed overall (0 pure real, 2,302 mixed; **95.2 %** of loaded flights, **95.4 %** of loaded status updates, **21 of 24 months** carrying real-source loaded records; 2026-09 through 2026-11 fall in BTS's 2–3 month reporting lag).

The same report checks the generator for repeated values, fixed intervals and repeated text, and for fares and seats left that do not move with the departure time or the day; it finds none.

`tests/dataset.test.cjs` checks:

- that `data/` matches its generator and the report;
- that every month of the window is covered and labeled as the proposal states;
- that the anchor and calibration match their files;
- that each of the 15 photographs matches its recorded bytes, SHA-256 and license, with one photograph per fictional airport and demo aircraft model;
- that both local maps match the source hashes and the endpoints of each scheduled route fit in view;
- that the dataset loads and reads back.

With PaleAir in a runtime registry, Core's own loader (`runtime/core/data-cli.cjs pack`) loads the package: 54 records, automated quality checks pass, human review pending.

## 5. Web pages

The pages in `gui/` are served by the public Host (`runtime/web/server.cjs`); how to open them is in the [package README](../README.md#web-pages).

| Command (from `apps/paleair`; Playwright from the repository's `npm ci`) | Result |
| --- | --- |
| `npm run test:gui` | Formatting and Host tests (21); 44 browser workflows over the Host's MCP bridge: booking and the bank hold (including live tab-title updates on approval and release), price and seat changes while reviewing, two browsers racing for the last seat, lost answers and double clicks, Agent writes and Infra events on open pages, time passing (holds, the 24-hour window, departures), seats, changes, cancellation, offers (including `listed_only` and `round_trip_only`), check-in, flight status, account, ticket corrections and splits, real `data/seed.json` flight Details (without aircraft photo) and BTS status, maps for Denver to Portland and Frankfurt, cross-day receipts, phone size, untrusted text; design rules on every page at 390, 768 and 1280 px (no sideways scrolling, one h1 and ordered headings, named controls, errors announced, 44 px primary controls) |
| `node apps/paleair/scripts/gui-screenshots.cjs --out apps/paleair/evidence/gui` (from the repository root) | 19 page states at three widths in [`gui/`](gui/); [`gui/manifest.json`](gui/manifest.json) records the App commit, Host, browser, viewports, run, the run's clock and each shot's address |
| `node apps/paleair/scripts/gui-demos.cjs` (from the repository root) | The ordered sequence of each of the six workflows in [`demos/`](demos/README.md): the starting state, the control used, the confirmation and the outcome, with cancel, refused and stale cases; each step names what was expected and observed and the MCP calls the page made, and each outcome is read back over MCP with its version |

The screenshots show a synthetic run: Run A's clock (Mon, Feb 15, 2027, 8:00 AM Harbor City time), trips booked by the Agent over MCP, a delay with a gate change, and a schedule change with PaleAir's offer, applied as Infra events.

## 6. Layout comparison with united.com

[`layout/README.md`](layout/README.md) has the method, the commands and every page's URL and capture time on both sides.

- **Scored pairs:** `gui-layout-compare` measured six PaleAir pages and the matching united.com pages at the same 1512 × 772 window: home (0.97), results (0.84), details (0.90), seats (0.22), review (0.76), flight status (0.65). Average **0.72** over 6 pairs, pass mark 0.50: **pass** ([report](layout/README.md), [text](layout/layout-compare.txt)). The remaining differences are explained in the README's first table.
- **N/A pages:** the eight pages united.com shows only after a real purchase, with a real booking or when signed in are N/A with that reason, and are compared by hand with united.com's public help pages for each step: confirmation, My trips, trip details, change, cancel, PaleAir's offer, check-in, account.
- **Privacy:** no account, traveler, payment or contact data was entered on united.com. Personal data on the reference pictures is blacked out.
