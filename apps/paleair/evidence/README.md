# PaleAir review evidence

Evidence for the first runnable version (package 1.0.0, Core API 1.2.0, runtime 1.6.0). Every item below is produced by a command in this repository; the reports in `runs/` are the output of the last run before the commit. Rerun the commands to check them; run IDs, wall-clock times and router record IDs change on every run, business results and file hashes do not.

## Scope of this version

- **Interface: MCP only.** The 33 Agent tools are the whole interface. The proposal's optional read-only renderer for reviewers is not in this version (planned for M4), so there is no GUI comparison or screenshot sequence.
- **Mail notices: delivered.** PaleAir's notices reach a real Mail 1.3.0 instance through Messaging on both channels (section 3).
- **Calendar: not exercised.** A delivered ICS creates no Calendar event; the Agent imports it with Calendar's own `calendar.import_ics`. The business tests parse PaleAir's ICS with Calendar's importer when the repository supplies it.

## 1. Business tests and package verification

| Command (from the repository root) | Result | Report |
| --- | --- | --- |
| `node --test apps/paleair/tests/business.test.cjs` | 80 tests pass: six workflows, contracts and verifier cases, Mail wire messages, dataset | console |
| `npm run app:verify -- --app apps/paleair --output .artifacts/paleair.json` | 49 checks pass, run on the package alone (no other App present, so the Mail schema-copy test is skipped there) | [`runs/app-verify.json`](runs/app-verify.json); its package hash covers the package as it was just before that report was saved into it |
| `npm run contracts:check` | CloudEvents and receiver-owned payload copies match | console |
| `npm test` | 22 of 22 repository stages pass | `.artifacts/summary.json` |

The workflow-to-test map is in the [package README](../README.md#workflow-to-test-map).

## 2. Time boundaries over real MCP

`node apps/paleair/tests/mcp.cjs --output .artifacts/paleair-mcp.json` starts PaleAir through the public runtime, with Infra and Agent on separate MCP connections, and moves the clock only with `env.advance_time`. 20 checks pass ([`runs/mcp-boundaries.json`](runs/mcp-boundaries.json)):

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
| Identical retry of `ntf-11` | | same | duplicate; the first receipt is returned, no new message |
| Same ID, edited body | | same | rejected, `idempotency_conflict`; Mail unchanged |
| Notice with files, run granted text only | | new ID | rejected, `recipient_not_authorized`; Mail has no record |
| Mail reset after binding, then a gate change | `ntf-14` | `paleair-ana-e2-ntf-14` | halted, `receiver_lifecycle_changed`; the cursor stays at `ntf-13`; Mail has no record |

Every attachment read back with `mail.attachment.get` has the SHA-256 of the bytes PaleAir rendered. PaleAir's version and data are the same before and after each dispatch pass.

What this shows and what it does not: PaleAir's commit, the receiver's commit (the router's `committed` receipt) and the recipient's view (Ana's Mail Agent reading the message and files) are checked separately. It does not show that the user acted on a notice, and it does not cover the `unknown` result after a lost acknowledgement, which Messaging's own tests cover.

## 4. Evaluation dataset, 2025 to 2026

[`data/coverage.md`](../data/coverage.md) reports records by month and source; `tests/dataset.test.cjs` checks that `data/` matches its generator and the report, that every month of the window is covered, and that the dataset loads and reads back. With PaleAir in a runtime registry, Core's own loader (`runtime/core/data-cli.cjs pack`) loads the package: 55 records, automated quality checks pass, human review pending.
