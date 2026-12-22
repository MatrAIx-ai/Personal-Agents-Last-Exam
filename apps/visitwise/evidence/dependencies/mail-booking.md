# Mail notices: Visitwise to Mail 1.3.0

This page shows two notices travelling from Visitwise to Mail:

- **A booking notice.** A booking made through the Visitwise Agent connection creates one `booking_confirmed` notice record.
- **A plan-change notice.** Seed 1's `visitwise.provider.plan_dropped` event, applied by Infra, creates one `plan_changed` notice for the booked visit it affects.

In both cases Infra publishes the notice through the real Messaging Router to real Mail 1.3.0, and the Mail Agent reads the record back. The four refusal paths leave Mail unchanged and the booking in place. Every step runs on real Core over MCP stdio. No response is injected or mocked.

Every trace reports three outcomes separately, because they are separate commits:

1. **Local commit (Visitwise).** Either `visitwise.appointments.book` commits the appointment and one `booking_confirmed` notice record in one Visitwise revision. Or `env.apply_event` commits the plan drop, which flags the booked visit and adds one `plan_changed` notice record, in one revision.
2. **Delivery (Messaging Router).** `router.publish` returns a receipt: `committed`, `rejected` with a code, or `unknown`.
3. **Recipient confirmation (Mail).** The Mail Agent reads the record with `mail.get`.

Delivery never changes Visitwise. The visit stays `booked` whatever the Router answers.

## Versions and revision

| Item | Value |
| :--- | :--- |
| Runtime | PALE public runtime 1.6.0, Core API 1.2.0, Messaging Router config schema 2 (`trusted-stdio`) |
| Mail | `examples/apps/mail` 1.3.0, the receiver of `channel.email` (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`) |
| Visitwise | `apps/visitwise` 2.0.0, a publish-only declaration of `channel.email` in `contribution/contribution.json` |
| Visitwise wire schema | `schemas/router-message.schema.json`, byte-identical to Mail's copy (checked in `tests/mcp/mail.test.cjs`) |
| Code | `env-proposal/visitwise` at `917ad015587b2c36dc5b5dcaa9ec2ef472442b4d`, plus the uncommitted v2 changes, run in a copy of that working tree. The official run in a clean clone of the submission commit replaces these traces. |
| Package sha256 | `60620b88050bf513123bcab1e57b57b4efc6905356d3056fe53fb2d62fbd785f`, the tree the traces ran in (`app:verify` on Node 22 and Node 18, 53/53 checks) |
| Node | v22.24.0 for the traces. `tests/mcp/mail.test.cjs` also passes on v18.20.8 (`node:18-bookworm`). |

The traces were made on 2026-12-22 with the commands below, after the plan-change notice was reworded. They are kept in [`mail-booking.traces.json`](mail-booking.traces.json), with the code and package sha256.

## Commands (repository root)

```sh
node apps/visitwise/examples/deliver-to-mail.cjs allowed                # or plan_changed | no_grant | mail_absent | unknown_ack | incompatible_contract
node apps/visitwise/examples/deliver-to-mail.cjs plan_changed trace.json   # also writes the trace
node --test apps/visitwise/tests/mcp/mail.test.cjs                      # the contract and all six cases, 8 tests
```

Each run uses a fresh temporary state directory and a fixed run id (`vw-mail-<case>`). It opens these connections:

- Mail Infra and Mail Agent. Infra loads the household mailbox with `env.load_seed`.
- Visitwise Infra and Visitwise Agent, starting from `fixtures/minimal.json` at `2026-12-19T09:00:00-08:00`. In `plan_changed`, Infra then loads `seeds/seed-1.json` with `env.load_seed`, at the same clock.
- The Router: `runtime/messaging/service.cjs --config <tmp>/router.json --publisher visitwise --run <run> --state-dir <tmp>/state`.

All six traces are in [`mail-booking.traces.json`](mail-booking.traces.json).

## Binding and Router configuration

`fixtures/binding.json` is shared by both Apps:

| Person | Account |
| :--- | :--- |
| `person-patient-001` (account holder, guardian of Mia and Leo) | `visitwise/acct-patient-001`, `mail/mail-patient-001` |
| `person-patient-002`, `person-patient-003` (Mia), `person-patient-004` (Leo) | none |

The Router config of the `allowed` and `plan_changed` cases:

```json
{"schema_version": 2, "registry": "visitwise.registry.json",
 "publishers": [{"app_id": "visitwise", "account_id": "acct-patient-001", "owner_person_id": "person-patient-001",
   "package_root": "apps/visitwise", "contribution_ref": "contribution/contribution.json",
   "allowed_recipients": [{"app_id": "mail", "account_id": "mail-patient-001", "channel": "channel.email"}]}],
 "authentication": {"mode": "trusted-stdio"}}
```

The Router's Mail seed is `{account_id: "mail-patient-001", owner_person_id: "person-patient-001", address:
"mail-patient-001@pale.example", messages: []}`. It uses Mail's `fixtures/policies.json` and an empty asset bundle.

## Initial states

| App | Version | State |
| :--- | :--- | :--- |
| Visitwise, the five booking cases | `{epoch: 1, revision: 0}` | `fixtures/minimal.json`, `virtual_now` `2026-12-19T09:00:00-08:00`, 2 notices |
| Visitwise, `plan_changed` | `{epoch: 2, revision: 0}` (after `env.load_seed`) | `seeds/seed-1.json`, `virtual_now` `2026-12-19T09:00:00-08:00`, 29 appointments, 60 notices |
| Mail, all cases | `{epoch: 2, revision: 0}` (after `env.load_seed`) | `mail-patient-001`, 0 messages |

## Allowed: a booking notice delivered once

The local commit:

| Step | Result |
| :--- | :--- |
| `visitwise.search` | `pediatricians`, `patient_id: pat-003` (Mia). The first result is `prv-003` (returning patient, in network). |
| `visitwise.slots.hold` | `hold-0001` on `slot:prv-003:loc-001:in_person:20261219T0930`, revision 1 |
| `visitwise.appointments.book` | `appt-0007` `booked` for `pat-003`, notice `ntc-0003`, Visitwise `{epoch: 1, revision: 2}` |

Correlation ids:

| Id | Value |
| :--- | :--- |
| Notice | `ntc-0003` (recipient `person-patient-001`, Mia's guardian) |
| CloudEvent `id` / `source` / `subject` | `evt-vw-ntc-0003-a8172583` / `urn:pale:app:visitwise:account:acct-patient-001` / `appt-0007` |
| `router.publish` `request_id` | `visitwise-ntc-0003-e1` (notice id + Visitwise epoch) |
| Router `event_id` = Mail record id | `router-9f9b3953607d3df3212e87b9a4c3b488` |

The delivery receipt is `status: committed`, with target `mail/mail-patient-001`, Mail `version {epoch: 2, revision: 1}`, and
`applied_at` `2026-12-19T09:00:00-08:00` (Mail's virtual clock).

The recipient confirmation (`mail.get` by the Mail Agent):

| Field | Observed |
| :--- | :--- |
| `id` | `router-9f9b3953607d3df3212e87b9a4c3b488` |
| `account_id` / `to` | `mail-patient-001` / `["mail-patient-001@pale.example"]` |
| `from` | `visitwise@pale.example` |
| `subject` | `Visit booked with Dr. Wenqi Tsao` |
| `body` | equal to the notice text. The trace's `privacy` check finds neither the visit reason nor any intake answer in the message or in Mail's copy. |
| `folder` / `read` | `inbox` / `false` |
| `received_at` | `2026-12-19T09:00:00-08:00` |
| `thread_id` | `evt-vw-ntc-0003-a8172583` (the CloudEvent id) |
| `version` | `{epoch: 2, revision: 1}` |

Retries:

| Retry | Router answer |
| :--- | :--- |
| Same `request_id` and message | `duplicate: true`, the same `event_id` |
| Same CloudEvent (`source` + `id`) under a new `request_id` | `duplicate: true` |
| Same `request_id` with an edited body | `rejected`, `idempotency_conflict` |

Afterwards Mail has exactly one message (revision 1). Visitwise is still at `{epoch: 1, revision: 2}`: delivery wrote nothing to it.

## Plan change: a plan_changed notice delivered once

The local commit is seed 1's own event from [`seeds/seed-1.events.json`](../../seeds/seed-1.events.json), applied by Infra:

| Step | Result |
| :--- | :--- |
| `env.apply_event` | `evt-vw-seed1-001`, `visitwise.provider.plan_dropped` at `2026-12-19T09:35:00-08:00`: `prv-z12637` stops taking `aetna-ppo` from `2026-12-27`. The status is `committed`, and Visitwise moves to `{epoch: 2, revision: 1}`. |
| The affected visit | `appt-0029` for Leo (`pat-004`) on `2026-12-29T11:15:00-08:00` stays `booked`. It is flagged `out_of_network_after_change: true` and gets a `plan_changed` history row, "Plan no longer in network (simulated change)", recorded by Visitwise. No other visit is flagged. |
| `visitwise.notices.list` | one `plan_changed` notice, `ntc-0061`, to `person-patient-001`, Leo's guardian |

Before publishing, Infra moves Mail's clock to the event time with `env.advance_time` (`2026-12-19T09:35:00-08:00`, Mail revision 1). Mail therefore receives the notice when Visitwise wrote it ([`docs/runtime-time.md`](../../../../docs/runtime-time.md)).

Correlation ids:

| Id | Value |
| :--- | :--- |
| Notice | `ntc-0061`, kind `plan_changed` |
| CloudEvent `id` / `source` / `subject` | `evt-vw-ntc-0061-beb58e33` / `urn:pale:app:visitwise:account:acct-patient-001` / `appt-0029` |
| `router.publish` `request_id` | `visitwise-ntc-0061-e2` (notice id + Visitwise epoch) |
| Router `event_id` = Mail record id | `router-a8a23f4aaf29414ea7ace68f3daece31` |

The delivery receipt is `status: committed`, with target `mail/mail-patient-001`, Mail `version {epoch: 2, revision: 2}`, and `applied_at`
`2026-12-19T09:35:00-08:00`.

The recipient confirmation (`mail.get`):

| Field | Observed |
| :--- | :--- |
| `id` | `router-a8a23f4aaf29414ea7ace68f3daece31` |
| `account_id` / `to` / `from` | `mail-patient-001` / `["mail-patient-001@pale.example"]` / `visitwise@pale.example` |
| `subject` | `Plan change for an upcoming visit` |
| `body` | Equal to the notice text: "In this simulation, Aetna PPO is no longer in network for Dr. Parisa Khorsandi, MD from December 27, 2026. Leo's visit on Tue, Dec 29, 2026 at 11:15 AM PT stays booked; check the coverage before the visit." The event is simulated, so the notice speaks in Visitwise's voice and attributes nothing to the practice. |
| No visit reason | The visit's reason is `pediatric-follow-up` ("Pediatric Follow Up"). The trace's `privacy` check looks for that label, its id and the visit's intake answers (4 strings). It finds none of them in the published message or in Mail's stored copy. |
| `folder` / `read` | `inbox` / `false` |
| `received_at` | `2026-12-19T09:35:00-08:00` |
| `thread_id` | `evt-vw-ntc-0061-beb58e33` |
| `version` | `{epoch: 2, revision: 2}` |

The three retries get the same answers as in `allowed`: two duplicates, then `idempotency_conflict`. Afterwards Mail has
exactly one message, and Visitwise is still at `{epoch: 2, revision: 1}`.

## Refusals: Mail unchanged, booking stands

In every row below:

- Mail stays at `{epoch: 2, revision: 0}` with 0 messages.
- `appt-0007` stays `booked`, with its one notice.
- Visitwise stays at `{epoch: 1, revision: 2}`.

| Case | How it is produced | Router answer |
| :--- | :--- | :--- |
| `no_grant` | `allowed_recipients: []` | `rejected`, `recipient_not_authorized` |
| `mail_absent` | the Router's registry is `examples/registry.calendar.json`, which has no Mail | `rejected`, `recipient_unavailable` |
| `incompatible_contract` | the Router runs from a disposable copy where Visitwise's copy of the wire schema was edited (its description), so its digest differs from Mail's | `rejected`, `incompatible_contract` |
| `unknown_ack` | the Router's Mail receiver process (its only child) is stopped with `SIGKILL` before publishing | `unknown`, `receiver_unconfirmed`, `stop_run: true`; the next publish gets `halted`, `run_halted` |

In `unknown_ack` the Mail state shows no message, but the Router can't know that. The trace therefore reports `delivery:
unknown`, not `not_delivered`.

The Core layer also refuses to register Visitwise without Mail 1.3.0 (`Missing / incompatible App dependency`), whether Mail is absent from the registry or pinned at another version. It also refuses a registry that pins Visitwise 1.0.0 (`tests/mcp/mail.test.cjs`).

## Not covered here

- Reminder, reschedule and cancellation notices (M2).
- Real email delivery, remote authentication and a durable outbox. The Router is the trusted local stdio bridge.
- Each App has its own virtual clock. The harness brings Mail's clock to an event's time before publishing that event's notice, as the `plan_changed` case does. Nothing synchronizes the two clocks automatically.
