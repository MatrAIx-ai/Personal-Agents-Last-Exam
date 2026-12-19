# Mail booking notice: Visitwise to Mail 1.3.0

What this shows: a booking made through the Visitwise Agent connection creates one notice record. Infra publishes
that notice through the real Messaging Router to real Mail 1.3.0, and the Mail Agent reads the record back. The
four refusal paths leave Mail unchanged and the booking in place. Every step runs on real Core over MCP stdio. No
response is injected or mocked.

Three outcomes are reported separately in every trace, because they are separate commits:

1. **Local commit (Visitwise).** `visitwise.appointments.book` commits the appointment and one `booking_confirmed`
   notice record in one Visitwise revision.
2. **Delivery (Messaging Router).** `router.publish` returns a receipt: `committed`, `rejected` with a code, or
   `unknown`.
3. **Recipient confirmation (Mail).** The Mail Agent reads the record with `mail.get`.

Delivery never changes Visitwise. The booking stays `booked` whatever the Router answers.

## Versions and revision

| Item | Value |
| :--- | :--- |
| Runtime | PALE public runtime 1.6.0, Core API 1.2.0, Messaging Router config schema 2 (`trusted-stdio`) |
| Mail | `examples/apps/mail` 1.3.0, the receiver of `channel.email` (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`) |
| Visitwise | `apps/visitwise` 1.0.0, a publish-only declaration of `channel.email` in `contribution/contribution.json` |
| Visitwise wire schema | `schemas/router-message.schema.json`, byte-identical to Mail's copy (checked in `tests/mcp/mail.test.cjs`) |
| Code commit | `env-proposal/visitwise` at `2583312df7647090d07d58a947533badfedd836f`, run in a clean clone checked out at that commit |
| Package sha256 | `3bfeb9ff7931dddd93fd5e8b56fa070c3c305abe95bac3113fcc3701a75d6d8a` (`app:verify` on Node 22 and Node 18, 53/53 checks) |
| Node | v22.24.0 (traces); `tests/mcp/mail.test.cjs` also passes on v18.20.8 (`node:18-bookworm`) |

The traces were made in that clone with the commands below, on 2026-12-19, and are kept in [`mail-booking.traces.json`](mail-booking.traces.json) with the commit and package sha256. Apart from timestamps, they are identical to the traces of the earlier commits. The run log is in [`../runs/ci-checks.log`](../runs/ci-checks.log), and the MCP test logs are in [`../runs/`](../runs/README.md).

## Commands (repository root)

```sh
node apps/visitwise/examples/deliver-to-mail.cjs allowed                # or no_grant | mail_absent | unknown_ack | incompatible_contract
node apps/visitwise/examples/deliver-to-mail.cjs allowed trace.json     # also writes the trace
node --test apps/visitwise/tests/mcp/mail.test.cjs                      # contract + all five cases, 7 tests
```

Each run uses a fresh temporary state directory and a fixed run id (`vw-mail-<case>`). It opens these connections:

- Mail Infra and Mail Agent. Infra loads the household mailbox with `env.load_seed`.
- Visitwise Infra and Visitwise Agent, starting from `fixtures/minimal.json` at `2026-11-18T09:00:00-08:00`.
- The Router: `runtime/messaging/service.cjs --config <tmp>/router.json --publisher visitwise --run <run> --state-dir <tmp>/state`.

All five traces are in [`mail-booking.traces.json`](mail-booking.traces.json).

## Binding and Router configuration

`fixtures/binding.json`, shared by both Apps:

| Person | Account |
| :--- | :--- |
| `person-patient-001` (account holder, Mia's guardian) | `visitwise/acct-patient-001`, `mail/mail-patient-001` |
| `person-patient-002`, `person-patient-003` (Mia), `person-patient-004` | none |

Router config, `allowed` case:

```json
{"schema_version": 2, "registry": "visitwise.registry.json",
 "publishers": [{"app_id": "visitwise", "account_id": "acct-patient-001", "owner_person_id": "person-patient-001",
   "package_root": "apps/visitwise", "contribution_ref": "contribution/contribution.json",
   "allowed_recipients": [{"app_id": "mail", "account_id": "mail-patient-001", "channel": "channel.email"}]}],
 "authentication": {"mode": "trusted-stdio"}}
```

The Router's Mail seed is `{account_id: "mail-patient-001", owner_person_id: "person-patient-001", address:
"mail-patient-001@pale.example", messages: []}`. It uses Mail's `fixtures/policies.json` and an empty asset bundle.

## Initial states (all cases)

| App | Version | State |
| :--- | :--- | :--- |
| Visitwise | `{epoch: 1, revision: 0}` | `fixtures/minimal.json`, `virtual_now` `2026-11-18T09:00:00-08:00`, 2 notices |
| Mail | `{epoch: 2, revision: 0}` (after `env.load_seed`) | `mail-patient-001`, 0 messages |

## Allowed: delivered once

Local commit:

| Step | Result |
| :--- | :--- |
| `visitwise.search` | pediatrics, `patient_id: pat-003` (Mia); first result `prv-003` (returning patient, in network) |
| `visitwise.slots.hold` | `hold-0001` on `slot:prv-003:loc-001:in_person:20261118T0930`, revision 1 |
| `visitwise.appointments.book` | `appt-0007` `booked` for `pat-003`, coverage `cov-004`, notice `ntc-0003`, Visitwise `{epoch: 1, revision: 2}` |

Correlation ids:

| Id | Value |
| :--- | :--- |
| Notice | `ntc-0003` (recipient `person-patient-001`, Mia's guardian) |
| CloudEvent `id` / `source` / `subject` | `evt-vw-ntc-0003-f98de2f9` / `urn:pale:app:visitwise:account:acct-patient-001` / `appt-0007` |
| `router.publish` `request_id` | `visitwise-ntc-0003-e1` (notice id + Visitwise epoch) |
| Router `event_id` = Mail record id | `router-074f63737b6579ca2901b2c50d9d90de` |

Delivery receipt: `status: committed`, target `mail/mail-patient-001`, Mail `version {epoch: 2, revision: 1}`,
`applied_at` `2026-11-18T09:00:00-08:00` (Mail's virtual clock).

Recipient confirmation (`mail.get` by the Mail Agent):

| Field | Observed |
| :--- | :--- |
| `id` | `router-074f63737b6579ca2901b2c50d9d90de` |
| `account_id` / `to` | `mail-patient-001` / `["mail-patient-001@pale.example"]` |
| `from` | `visitwise@pale.example` |
| `subject` | `Visit booked with Dr. Wenqi Tsao` |
| `body` | equal to the notice text; it contains no visit reason and no intake answer |
| `folder` / `read` | `inbox` / `false` |
| `received_at` | `2026-11-18T09:00:00-08:00` |
| `thread_id` | `evt-vw-ntc-0003-f98de2f9` (the CloudEvent id) |
| `version` | `{epoch: 2, revision: 1}` |

Retries:

| Retry | Router answer |
| :--- | :--- |
| Same `request_id` and message | `duplicate: true`, the same `event_id` |
| Same CloudEvent (`source` + `id`) under a new `request_id` | `duplicate: true` |
| Same `request_id` with an edited body | `rejected`, `idempotency_conflict` |

Afterwards Mail has exactly one message (revision 1). Visitwise is still `{epoch: 1, revision: 2}`: delivery wrote nothing to it.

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

In `unknown_ack` the Mail state shows no message. The Router still cannot know that, so the trace reports `delivery:
unknown`, not `not_delivered`. The Core layer also refuses to register Visitwise without Mail 1.3.0 (`Missing /
incompatible App dependency`), whether Mail is absent from the registry or pinned at another version
(`tests/mcp/mail.test.cjs`).

## Not covered here

- Reminder and change notices (M2).
- Real email delivery, remote authentication and a durable outbox. The Router is the trusted local stdio bridge.
- Mail and Visitwise run on separate virtual clocks. Mail stamps `received_at` with its own clock.
