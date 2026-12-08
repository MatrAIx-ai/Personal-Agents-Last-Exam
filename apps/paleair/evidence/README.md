# PaleAir review evidence

Evidence for the first runnable version (package 1.0.0, Core API 1.2.0, runtime 1.6.0). Every item below is produced by a command in this repository; the reports in `runs/` are the output of the last run before the commit. Rerun the commands to check them; run IDs, wall-clock times and router record IDs change on every run, business results and file hashes do not.

## Scope of this version

- **Interfaces: MCP and web pages.** The 33 Agent tools are the business interface. Web pages for a person (`gui/`, specified in [`gui/DESIGN.md`](../gui/DESIGN.md)) run on the public Host and call the same tools through its MCP bridge; their tests and screenshots are in section 5. The united.com reference screenshots and the `gui-layout-compare` report that proposal revision `319d1db` plans for M5 are not done yet, so the Reference screenshots column is N/A, and the Implemented column links screenshots of page states, not yet ordered workflow sequences.
- **Mail notices: delivered.** PaleAir's notices reach a real Mail 1.3.0 instance through Messaging on both channels (section 3).
- **Calendar: not exercised.** A delivered ICS creates no Calendar event; the Agent imports it with Calendar's own `calendar.import_ics`. The business tests parse PaleAir's ICS with Calendar's importer when the repository supplies it.

## Delivery evidence index

In the layout of the [submission evidence contract](../../../docs/submission-evidence.md#delivery-evidence-index). Reference screenshots of united.com are planned for M5, so that column is N/A in every row; the Implemented column links the web page states captured in [`gui/`](gui/) (section 5). "Real MCP" names what `tests/mcp.cjs` (section 2) calls; `app:verify` adds the verifier's read and write cases and the scenario event.

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 Search and fare detail | Required; PaleAir 1.0.0, runtime 1.6.0 | N/A | [home](gui/home-desktop.png), [results](gui/results-desktop.png), [flight details](gui/results-details-desktop.png), [fare comparison](gui/results-compare-desktop.png) | `tests/search.test.cjs`. Real MCP: `flights.search` from HBC to PNR lists PA216 with a Standard fare; `fares.get` and `bookings.preview` quote the price the search showed | No dependency | N/A | Passed |
| W2 Booking and the bank | Required | N/A | [review and pay](gui/review-desktop.png), [confirmation](gui/confirmation-desktop.png) | `tests/booking.test.cjs`. Real MCP: a Mastercard hold reads `on_hold` at 89:59 minutes and `ticketed` at 90:00 | Mail row: ticketing and hold notices delivered | N/A | Passed |
| W3 Manage a trip | Required | N/A | [trip details](gui/trip-details-desktop.png), [seats](gui/seats-desktop.png), [ticket correction](gui/trip-correction-desktop.png), [split](gui/trip-split-desktop.png), [account](gui/account-desktop.png) | `tests/manage.test.cjs`. Real MCP: `trips.get`; a stale `alerts.set` is refused. `app:verify` write case: `alerts.set` | No dependency | N/A | Passed |
| W4 Changes, cancellation, credit | Required | N/A | [change](gui/change-desktop.png), [change price](gui/change-preview-desktop.png), [cancel](gui/cancel-desktop.png) | `tests/changes.test.cjs`. Real MCP: free cancellation one second before 24 hours and the fare rule at 24 hours; a rejected `cancel.confirm` changes nothing | Mail row: a paid change (new receipt PDF and the new flight's ICS) and a cancellation delivered | N/A | Passed |
| W5 Disruptions and offers | Required | N/A | [offer](gui/offer-desktop.png); the delay on [trip details](gui/trip-details-desktop.png) and [flight status](gui/status-desktop.png) | `tests/disruptions.test.cjs`. Real MCP: a schedule change with an offer through `env.apply_event`; the offer is open one second before `expires_at` and `offer_expired` at it. `app:verify`: the scenario gate change | Mail row: schedule change delivered with its updated ICS | N/A | Passed |
| W6 Check-in | Required | N/A | [check-in open](gui/checkin-desktop.png), [checked in](gui/checkin-done-desktop.png) | `tests/travelday.test.cjs`. Real MCP: rejected one second before the window, commits at 24 hours; `flown` and `no_show` at departure | No dependency | N/A | Passed |
| Access, versions and time | Required | N/A | N/A | Real MCP: the Agent sees 33 tools and no `env.*` operation, and `env.advance_time` is denied to it; stale versions are refused; rejections change nothing; events and the clock cannot go backwards. `app:verify`: 49 checks | No dependency | N/A | Passed |
| Mail notices through Messaging | Delivered optional; Mail 1.3.0 (`examples/apps/mail`), Messaging from `runtime/messaging` | N/A | N/A | `tests/notices.test.cjs` (all 11 notice types against Mail's wire schemas); `tests/mail-delivery.cjs` | Section 3: committed messages in Ana's mailbox, attachment SHA-256 equal to PaleAir's bytes; duplicate retry, `idempotency_conflict`, `recipient_not_authorized` and the `receiver_lifecycle_changed` halt | N/A | Passed; the `unknown` outcome after a lost acknowledgement is left to Messaging's own tests |
| Calendar import of the itinerary ICS | Not a delivered integration: the Agent imports with Calendar's `calendar.import_ics` | N/A | N/A | Business tests parse PaleAir's ICS with Calendar's importer when the repository has it | No Calendar state is checked | N/A | Outside the delivered scope |
| Task data (`examples/task-data/`) | Delivered; runtime 1.6.0 | N/A | N/A | `tests/contracts.test.cjs`: byte copies of the fixture, declared record count. Real MCP: `env.validate_bundle` and `env.load_seed` | No dependency | N/A | Passed |
| Evaluation dataset, 2025 to 2026 | Required for the Environment track | N/A | N/A | `tests/dataset.test.cjs`. Real MCP: `data/` passes `env.validate_bundle` and loads with `env.load_seed` | No dependency | [`data/coverage.md`](../data/coverage.md): America/Denver dates, 292 distinct dates in the window, all synthetic (section 4) | Automated checks pass; human review pending; the real November 2026 anchor and the photographs are planned for M4 |
| Two connections and married groups (Task #210) | Seed settings, off in the fixture | N/A | N/A | `tests/connections.test.cjs`: married two-connection search, booking and change; crossed itineraries refused; the fixture's one-connection limit | No dependency | N/A | Passed |
| Web pages (GUI following united.com) | Delivered pages; layout comparison planned for M5 (proposal `319d1db`) | N/A (united.com pairs pending) | [`gui/`](gui/): 19 page states at 390, 768 and 1280 px, with `manifest.json` | `tests/gui-host.test.cjs`, `tests/gui-browser.cjs` (30 workflows in a real browser over the Host's MCP bridge), `tests/gui-design.cjs` (section 5) | Same trips as MCP: a booking made on the pages reads the same over MCP, and Agent writes and Infra events appear on open pages | N/A | Pages and tests pass; the `gui-layout-compare` report and ordered workflow sequences remain for M5 |

## 1. Business tests and package verification

| Command (from the repository root) | Result | Report |
| --- | --- | --- |
| `node --test apps/paleair/tests/business.test.cjs` | 108 tests pass: six workflows with the Task #142 and #210 additions, contracts, task-data copies and verifier cases, Mail wire messages for every notice type, dataset, and the 20 regression tests from the business-logic review (`tests/review-fixes.test.cjs`) | console |
| `npm run app:verify -- --app apps/paleair --output .artifacts/paleair.json` | 49 checks pass, run on the package alone (no other App present, so the Mail schema-copy test is skipped there) | [`runs/app-verify.json`](runs/app-verify.json); its package hash covers the package as it was just before that report was saved into it |
| `npm run contracts:check` | CloudEvents and receiver-owned payload copies match | console |
| `npm test` | 22 of 22 repository stages pass | `.artifacts/summary.json` |

The workflow-to-test map is in the [package README](../README.md#workflow-to-test-map).

## 2. Loading and time boundaries over real MCP

`node apps/paleair/tests/mcp.cjs --output .artifacts/paleair-mcp.json` starts PaleAir through the public runtime, with Infra and Agent on separate MCP connections, and moves the clock only with `env.advance_time`. 25 checks pass ([`runs/mcp-boundaries.json`](runs/mcp-boundaries.json)). First, Infra checks with `env.validate_bundle` and loads with `env.load_seed` the 2025–2026 dataset in `data/` (55 trips) and then `examples/task-data/` (8 trips); `env.reset` then restores the task data, which equals the fixture. The Agent then finds the flight it books with `flights.search` (HBC to PNR on 2027-02-23, PA216), and `fares.get` and `bookings.preview` quote the Standard price the search showed. The time boundaries:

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
| Agent books T8VV42 (Visa, ticketed) | `ntf-11` | `paleair-ana-e2-ntf-11` | committed; unread message "Your PaleAir trip T8VV42 is ticketed" with `receipt-T8VV42-R1.pdf` (SHA-256 `d28471f2…`, equal to `paleair.receipts.get`) and `itinerary-T8VV42-seg-12.ics` |
| Agent books 58QACU (Mastercard, on hold) | `ntf-12` | `paleair-ana-e2-ntf-12` | committed; text message "Your PaleAir booking 58QACU is on hold" |
| Infra applies `paleair.schedule.changed` at 2027-02-16 09:00 | `ntf-13` | `paleair-ana-e2-ntf-13` | next pass moves Mail's clock to 09:00 and delivers only this notice; found with `mail.search`; carries the updated ICS |
| Agent changes T8VV42 to PA214 at 09:30 (charged $48.38) | `ntf-14` | `paleair-ana-e2-ntf-14` | committed; "Your PaleAir trip T8VV42 has changed" with the new `receipt-T8VV42-R2.pdf` (SHA-256 `413fbe2f…`, equal to `paleair.receipts.get` for that receipt) and `itinerary-T8VV42-seg-14.ics` for the new flight |
| Agent cancels 58QACU (ticketed after the bank approved its hold) | `ntf-15` | `paleair-ana-e2-ntf-15` | committed; text message "Your PaleAir trip 58QACU is canceled" |
| Identical retry of `ntf-11` | | same | duplicate; the first receipt is returned, no new message |
| Same ID, edited body | | same | rejected, `idempotency_conflict`; Mail unchanged |
| Notice with files, run granted text only | | new ID | rejected, `recipient_not_authorized`; Mail has no record |
| Mail reset after binding, then a gate change | `ntf-16` | `paleair-ana-e2-ntf-16` | halted, `receiver_lifecycle_changed`; the cursor stays at `ntf-15`; Mail has no record |

Every attachment read back with `mail.attachment.get` has the SHA-256 of the bytes PaleAir rendered. PaleAir's version and data are the same before and after each dispatch pass.

What this shows and what it does not: PaleAir's commit, the receiver's commit (the router's `committed` receipt) and the recipient's view (Ana's Mail Agent reading the message and files) are checked separately. It does not show that the user acted on a notice, and it does not cover the `unknown` result after a lost acknowledgement, which Messaging's own tests cover.

## 4. Evaluation dataset, 2025 to 2026

[`data/coverage.md`](../data/coverage.md) reports records by month and source; `tests/dataset.test.cjs` checks that `data/` matches its generator and the report, that every month of the window is covered, and that the dataset loads and reads back. With PaleAir in a runtime registry, Core's own loader (`runtime/core/data-cli.cjs pack`) loads the package: 55 records, automated quality checks pass, human review pending.

## 5. Web pages

The pages in `gui/` are served by the public Host (`runtime/web/server.cjs`); how to open them is in the [package README](../README.md#web-pages).

| Command (from `apps/paleair`; Playwright from the repository's `npm ci`) | Result |
| --- | --- |
| `npm run test:gui` | Formatting and Host tests (20); 30 browser workflows over the Host's MCP bridge: booking and the bank hold, price and seat changes while reviewing, two browsers racing for the last seat, lost answers and double clicks, Agent writes and Infra events on open pages, time passing (holds, the 24-hour window, departures), seats, changes, cancellation, offers, check-in, flight status, account, ticket corrections and splits, phone size, untrusted text; design rules on every page at 390, 768 and 1280 px (no sideways scrolling, one h1 and ordered headings, named controls, errors announced, 44 px primary controls) |
| `node apps/paleair/scripts/gui-screenshots.cjs --out apps/paleair/evidence/gui` (from the repository root) | 19 page states at three widths in [`gui/`](gui/); [`gui/manifest.json`](gui/manifest.json) records the App commit, Host, browser, viewports, run, the run's clock and each shot's address |

The screenshots show a synthetic run: Run A's clock (Mon, Feb 15, 2027, 8:00 AM Harbor City time), trips booked by the Agent over MCP, a delay with a gate change, and a schedule change with PaleAir's offer, applied as Infra events.
