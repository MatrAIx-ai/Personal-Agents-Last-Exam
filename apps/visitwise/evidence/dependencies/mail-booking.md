# Mail notices: Visitwise to Mail 1.3.0

Two notices travel from Visitwise to Mail, and four ways of refusing one leave Mail as it was:

- **A booking notice.** A booking made through the Visitwise Agent connection writes one `booking_confirmed` notice.
- **A plan-change notice.** The example event `visitwise.provider.plan_dropped`, applied by Infra, writes one `plan_changed` notice for the booked visit it affects. The event is made up; it says nothing about what the practice or the insurer did.

Infra publishes the notice through the real Messaging Router to the real Mail 1.3.0, and the Mail Agent reads it back. Every step runs on the real Core over MCP stdio; nothing is mocked. All six traces are in [`mail-booking.traces.json`](mail-booking.traces.json).

Each trace reports three outcomes apart, because they are separate commits:

1. **Visitwise.** `visitwise.appointments.book` commits the visit and its notice in one revision, or `env.apply_event` commits the plan change, the flag on the visit and its notice in one revision.
2. **Delivery.** `router.publish` answers `committed`, `rejected` with a code, or `unknown`.
3. **Mail.** The Mail Agent reads the message with `mail.get`.

Delivery never changes Visitwise: the visit stays `booked` whatever the Router answers.

## Versions

| Item | Value |
| :--- | :--- |
| Runtime | public runtime 1.6.0, Core API 1.2.0, Messaging Router config schema 2 (`trusted-stdio`) |
| Mail | `examples/apps/mail` 1.3.0, receiver of `channel.email` (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`) |
| Visitwise | `apps/visitwise` 3.0.0, which only publishes to `channel.email` (`contribution/contribution.json`) |
| Wire schema | `schemas/router-message.schema.json`, the same bytes as Mail's copy (checked in `tests/mcp/mail.test.cjs`) |
| Code commit | `c9592b19ebec1b390c5e3edd00a1ddd6e8211507`, a clean clone |
| Package sha256 | `cb9447876e1dd97b911f70ab9bf33f6861092f30a5827553cf5f4d99bd839935` (`app:verify` on Node 22 and 18, 88 of 88 checks) |
| Node | v22.24.0 for the traces, in `node:22-bookworm` without a network, on 2027-01-01. `tests/mcp/mail.test.cjs` also passes on v18.20.8 |

## Commands (repository root)

```sh
node apps/visitwise/examples/deliver-to-mail.cjs allowed                   # or plan_changed | no_grant | mail_absent | unknown_ack | incompatible_contract
node apps/visitwise/examples/deliver-to-mail.cjs plan_changed trace.json   # also writes the trace
node --test apps/visitwise/tests/mcp/mail.test.cjs                         # the contract and all six cases, 8 tests
```

Each run has a fresh temporary state folder and a fixed run id (`vw-mail-<case>`). It opens Mail as Infra and as Agent, Visitwise as Infra and as Agent, and the Router (`runtime/messaging/service.cjs`) as the publisher `visitwise`. Infra loads an empty mailbox into Mail and `fixtures/minimal.json` into Visitwise, both with `env.load_seed`.

## Who is who, and the Router's configuration

`fixtures/binding.json` serves both Apps. `person-patient-001`, the account holder and the guardian of Mia and Leo, owns `visitwise/acct-patient-001` and `mail/mail-patient-001`. The other three people of the household own no account. All of them are invented.

```json
{"schema_version": 2, "registry": "visitwise.registry.json",
 "publishers": [{"app_id": "visitwise", "account_id": "acct-patient-001", "owner_person_id": "person-patient-001",
   "package_root": "apps/visitwise", "contribution_ref": "contribution/contribution.json",
   "allowed_recipients": [{"app_id": "mail", "account_id": "mail-patient-001", "channel": "channel.email"}]}],
 "authentication": {"mode": "trusted-stdio"}}
```

At the start of every case Visitwise is at `{epoch: 2, revision: 0}` with 17 visits and 31 notices, Mail at `{epoch: 2, revision: 0}` with no message, and both clocks read `2026-12-19T09:00:00-08:00`.

## Allowed: a booking notice, delivered once

| Step | Result |
| :--- | :--- |
| `visitwise.search` | `pediatricians` at the practice `prac-coral-clinics`, for Mia (`pat-003`); the first result is `prv-z12637` |
| `visitwise.slots.hold` | `hold-0001` on `slot:prv-z12637:loc-bhagifhdgi:in_person:20261222T1430` |
| `visitwise.appointments.book` | `appt-0018` is `booked`, notice `ntc-0032`, Visitwise at `{epoch: 2, revision: 2}` |
| `router.publish` | `committed`: Mail at `{epoch: 2, revision: 1}`, applied at `2026-12-19T09:00:00-08:00` by Mail's clock |
| `mail.get` | the message below |

| Id | Value |
| :--- | :--- |
| Notice | `ntc-0032`, to `person-patient-001` |
| CloudEvent `id`, `source`, `subject` | `evt-vw-ntc-0032-de67cc85`, `urn:pale:app:visitwise:account:acct-patient-001`, `appt-0018` |
| `router.publish` `request_id` | `visitwise-ntc-0032-e2` (notice and Visitwise epoch) |
| Router event and Mail message | `router-ac4c0b00236ef94e1230733fc3510e04` |

| Field in Mail | Observed |
| :--- | :--- |
| `from`, `to` | `visitwise@pale.example`, `["mail-patient-001@pale.example"]` |
| `subject` | `Visit booked with Dr. Parisa Khorsandi, MD` |
| `body` | the notice's text, word for word. Neither the visit reason nor an intake answer is in it (`privacy` in the trace: 3 strings looked for, none found) |
| `folder`, `read` | `inbox`, `false` |
| `received_at` | `2026-12-19T09:00:00-08:00` |
| `thread_id` | the CloudEvent id |

| Sent again | Router's answer |
| :--- | :--- |
| The same `request_id` and message | `duplicate: true`, the same event |
| The same CloudEvent under a new `request_id` | `duplicate: true` |
| The same `request_id` with an edited body | `rejected`, `idempotency_conflict` |

Afterwards Mail has one message, and Visitwise is still at `{epoch: 2, revision: 2}`.

## Plan change: a notice about a booked visit, delivered once

| Step | Result |
| :--- | :--- |
| `env.apply_event` | `evt-vw-example-0003` of `examples/events.json` at `2026-12-19T09:40:00-08:00`: `prv-1689201543` is no longer listed for `aetna-ppo` from 2026-12-27. Committed; Visitwise at `{epoch: 2, revision: 1}` |
| The visit it affects | `appt-0017`, Leo's (`pat-004`) on `2026-12-29T08:00:00-08:00`, stays `booked` and is flagged `out_of_network_after_change`. No other visit is |
| `visitwise.notices.list` | one `plan_changed` notice, `ntc-0032`, to `person-patient-001` |
| `env.advance_time` on Mail | Mail's clock moves to the event's time, so the message is received when Visitwise wrote it ([`docs/runtime-time.md`](../../../../docs/runtime-time.md)) |
| `router.publish` | `committed`: Mail at `{epoch: 2, revision: 2}`, applied at `2026-12-19T09:40:00-08:00` |

| Id | Value |
| :--- | :--- |
| CloudEvent `id`, `subject` | `evt-vw-ntc-0032-95da273c`, `appt-0017` |
| `router.publish` `request_id` | `visitwise-ntc-0032-e2` |
| Router event and Mail message | `router-9482a313bea9db60821dd3c4114c2f61` |

The message's subject is `Plan change for an upcoming visit`. Its body is the notice's text: "Dr. Kevin Hong, MD is no longer listed on Visitwise for your plan, Aetna PPO, from December 27, 2026. Leo's visit on Tue, Dec 29, 2026 at 8:00 AM PT stays booked. Please check with your plan before the visit." It names no visit reason: the trace looks for the reason's label, its id and the written answers (4 strings) in the message and in Mail's copy and finds none.

The three retries get the same answers as above. Afterwards Mail has one message, and Visitwise is still at `{epoch: 2, revision: 1}`.

## Refused or unknown: Mail unchanged, the booking stands

In every row Mail stays at `{epoch: 2, revision: 0}` with no message, `appt-0018` stays `booked` with its one notice, and Visitwise stays at `{epoch: 2, revision: 2}`.

| Case | How it is made | Router's answer |
| :--- | :--- | :--- |
| `no_grant` | `allowed_recipients: []` | `rejected`, `recipient_not_authorized` |
| `mail_absent` | the Router's registry is `examples/registry.calendar.json`, which has no Mail | `rejected`, `recipient_unavailable` |
| `incompatible_contract` | the Router runs from a throw-away copy where Visitwise's copy of the wire schema was edited, so its digest differs from Mail's | `rejected`, `incompatible_contract` |
| `unknown_ack` | the Router's Mail process, its only child, is stopped with `SIGKILL` before publishing | `unknown`, `receiver_unconfirmed`, `stop_run: true`; the next publish gets `halted`, `run_halted` |

In `unknown_ack` Mail has no message, but the Router cannot know that, so the trace says `delivery: unknown`.

Core also refuses to start Visitwise without Mail 1.3.0, whether Mail is missing from the registry or there in another version (`tests/mcp/mail.test.cjs`).

## Not covered

- Real email, remote sign-in and a durable outbox. The Router is the trusted local stdio bridge.
- The other notices (reminder, reschedule, cancellation, changes by the practice) travel the same way. `tests/mcp/mail.test.cjs` checks every outbound message against Mail's contract; only the two above are delivered here.
- Each App has its own clock. The harness moves Mail's to an event's time before publishing that event's notice; nothing keeps the two together by itself.
