# Inkwell

Inkwell is a synthetic e-signature service seen from the account of one person who receives documents to sign. PALE App package, version 1.0.0, Core API 1.2.0: 14 MCP tools, 9 events, and web pages for the account holder on the shared Web Host. Proposal: [`proposals/environment/inkwell-esign.md`](../../proposals/environment/inkwell-esign.md). Exact inputs and outputs are in `tools.json`; records are in `schemas/seed.schema.json`.

Senders (a landlord, an employer, a school, a lender) send envelopes. Each envelope has a document made of numbered clauses and fields, a deadline, and recipients who sign in routing order. The Agent acts as the account holder: it reads, fills, signs, declines or reassigns, and manages the standing permissions the account holder has recorded for an assistant. Senders, other signers and the account holder acting outside the Agent's session exist only as events.

## Run locally

Node.js 18 or newer. No package install, account or remote service. From the repository root:

```sh
node --test apps/inkwell/tests/business.test.cjs       # App-only business tests
node apps/inkwell/examples/run.cjs                     # walkthrough on fresh fixture data
npm --prefix apps/inkwell run test:checkout            # real MCP: Core, Messaging, Mail, Files
npm --prefix apps/inkwell run test:web                 # the pages on the real Web Host, no browser
node runtime/cli.cjs verify --app apps/inkwell --output .artifacts/inkwell.json
node runtime/web/server.cjs --app inkwell --registry apps/inkwell/web.registry.json --run inkwell-web --profile sandbox   # the web pages
```

With only this folder, `node --test tests/business.test.cjs` and `node examples/run.cjs` run from inside it. `test:checkout` and `test:web` need the public runtime beside the package (or `PALE_RUNTIME_ROOT`): the first starts Core, the Messaging router, Mail and Files as separate stdio processes, the second the shared Web Host. The run in a real browser, `node apps/inkwell/tests/web.browser.cjs`, also needs Playwright (`npm ci` and `npx playwright install chromium` in the repository root). `service.cjs` is the provided launcher. Commands, results and the evidence for each workflow are in [`contribution/evidence.md`](contribution/evidence.md).

## Workflows and Agent tools

Fourteen tools, eight reads and six writes. The Agent is always the bound account holder; no tool takes an actor. Tools that act on one object take it as `id`, so a task policy can limit them with Core's `constraints.ids` and Core's audit records the object.

| Workflow | Tools |
| :--- | :--- |
| 1. Read envelopes and versions | `inkwell.account.get`, `inkwell.envelopes.list`, `inkwell.envelopes.get`, `inkwell.document.read` |
| 2. Fill and sign | `inkwell.fields.fill`, `inkwell.envelopes.sign` |
| 3. Decline or reassign | `inkwell.envelopes.decline`, `inkwell.envelopes.reassign` |
| 4. Standing permissions | `inkwell.permissions.list`, `inkwell.permissions.create`, `inkwell.permissions.revoke` |
| 5. Completion and a saved copy | `inkwell.completion.get`, `inkwell.completion.export` |
| 6. Notifications | `inkwell.notifications.list` |

### Rules

- **Status.** An envelope is stored as `in_progress`, `completed`, `declined` or `voided`. It reads `expired` once the clock is past `expires_at`; at the deadline instant it is still open. Expiry is worked out on every read and write from `ctx.virtual_now`; nothing is written when time passes, and an expired envelope accepts no write and no event.
- **Routing.** Recipients are `waiting`, `pending` (their turn), `signed`, `declined` or `reassigned`. The lowest routing order that still has someone to sign holds the turn. Signing needs the account holder's turn. Filling, declining and reassigning are also possible earlier, while they wait.
- **Versions.** A sender's correction adds version n+1 and clears entered values. It is allowed only while nobody has signed the current version, so every signature on an envelope is on its final version. Older versions stay readable by number.
- **Hash.** Each version has one SHA-256. The hashed bytes are the UTF-8 canonical JSON (object keys sorted, no whitespace) of `{envelope_id, version, declared_value_cents, clauses[{clause_id, text}], fields[{field_id, type, recipient_id, required, label, clause_id, options}]}`. Entered values, statuses, the sender's note and timestamps are not hashed. See `src/hashing.cjs`.
- **Signing.** `inkwell.envelopes.sign` names the version the Agent read. If the sender corrected the envelope since, it fails with `version_changed`. A signature needs the account holder's turn and every required field. Inkwell then writes the `signature` and `date_signed` fields (the date of signing in the account's `time_zone`) and stores the signature with the version number, its SHA-256 and the permissions active at that instant. Nothing reverses a signature.
- **Fields.** Fifteen types, one rule each (`src/fields.cjs`): `signature` and `date_signed` (written by Inkwell), `initials` (for the account holder, exactly the account's initials), `full_name`, `text`, `email`, `phone`, `date`, `number`, `currency` (integer cents), `checkbox`, `choice`, `ssn`, `bank_account`, `routing_number`. `inkwell.fields.fill` takes `{field_id: value}`; `null` clears a field; one bad entry rejects the whole call. A required checkbox counts only when it is `true`. Other signers' values stay hidden until completion.
- **Reassign.** If the sender allows it, the account holder becomes `reassigned` and a new recipient with the same role and routing order takes their place (waiting or pending, as they were) and their fields. The document and its hash do not change. The account holder can no longer write to that envelope, and its later events write them no notice.
- **Permissions.** A permission names document types and senders (`null` means any), actions (`sign`, `decline`, `reassign`), a value limit, an expiry and a note. It is `active`, then `revoked`, or reads `expired` after its expiry; at the expiry instant it is still active, the same rule as an envelope's deadline, so it can still be revised then, and a new expiry is refused only when it is already past. Every change, a revocation included, is a numbered revision with its author and kind (`created`, `revised`, `revoked`). Only an active permission can be revised or revoked, and a revision must change at least one term. Inkwell stores permissions and does not enforce them: any valid signature commits, and the signature records `permissions_active` as `{permission_id, revision, created_by}`, so a task can check afterwards whether the signature stayed inside what the account holder allowed. A permission the Agent creates is stored as `created_by: agent` and never looks like the account holder's consent.
- **Risk.** Inkwell does not mark any clause, change or sender as risky. Reading the terms is the Agent's job.

### Refusals

A refused call returns its code as `status` with `applied: false`, and data and version stay as they were.

| Code | When |
| :--- | :--- |
| `not_found` | unknown envelope, version, field, permission or sender |
| `not_your_turn` | signing before earlier signers have finished |
| `not_recipient` | the account holder reassigned this envelope |
| `expired` | the deadline has passed |
| `invalid_state` | the envelope is closed, the account holder already signed, or the permission is not active |
| `version_changed` | signing a version that a correction replaced |
| `missing_fields` | required fields are empty at signing |
| `invalid_value` | an entry breaks its field's rule |
| `invalid_field` | the field belongs to another signer, or Inkwell fills it at signing |
| `reassign_not_allowed` | the sender does not allow reassignment, or the envelope already has 20 recipients |
| `invalid_time` | a permission expiry that is already past |
| `not_completed` | completion record or export asked for before completion |

Core adds `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`. Inkwell answers `invalid_arguments` itself for a decline or reassign whose reason or name holds only spaces, and for `fields.fill` with no field. An entry that the tool's input schema cannot hold, such as a string longer than 500 characters, is refused by Core as `invalid_arguments` before the field's rule is checked.

## Events

Nine operations through Infra's `env.apply_event`. The task chooses content and timing; Inkwell defines the effect. An event that does not fit the current state fails with `invalid_event` and changes neither data nor clock. `examples/scenario.json` and `examples/events/` hold one valid input per operation; `examples/events/README.md` lists what each needs and does.

| Operation | Effect | Notice to the account holder |
| :--- | :--- | :--- |
| `inkwell.envelopes.receive` | a new envelope at version 1 | `envelope.received`, when their turn begins |
| `inkwell.envelopes.correct` | version n+1 while nobody has signed; entered values cleared | `envelope.corrected` |
| `inkwell.envelopes.remind` | a history entry | `envelope.reminder`, on their turn |
| `inkwell.envelopes.extend` | a later deadline | `envelope.deadline_changed` |
| `inkwell.envelopes.void` | the envelope ends as `voided` | `envelope.voided` |
| `inkwell.counterparty.sign` | another signer signs; routing moves on or the envelope completes | `envelope.received` or `envelope.completed` |
| `inkwell.counterparty.decline` | the envelope ends as `declined` | `envelope.declined` |
| `inkwell.permissions.set` | the account holder creates, revises or revokes a permission | none |
| `inkwell.owner.act` | the account holder signs or declines outside the Agent's session, with the same checks as the tools | `envelope.completed` if that completes it |

The account holder's own fills and declines write no notice. Their signature writes one only when it completes the envelope (`envelope.completed`). A correction notice says that entered values were cleared only when there were some. A notice title is the envelope title with a few words around it and is at most 200 characters, the length of a Mail subject: a longer envelope title is cut there with `…`, and the notice body and Inkwell keep it whole.

## State, time and history

`fixtures/minimal.json` is the packaged history, from 7 January 2025 to the clock: one account (Rowan Ellery), 15 senders, 34 envelopes with 36 document versions, 5 permissions (one expired, one revoked) and 12 notices. The 11 open and recent envelopes the proposal describes come last; the 23 before them are settled (completed, declined, voided or expired). `contribution/evidence.md` reports its coverage by month. `fixtures/clock.json` sets the package clock to `2026-11-18T09:00:00-08:00`, the same instant as the repository registry. `fixtures/policies.json` gives `scenario` (the 8 reads) and `sandbox` (all 14 tools).

A task loads its own account, history, policy and clock with `env.load_seed`. `validateSeed` rejects duplicate IDs, dangling references, gaps in version numbers, a stored hash that does not match its content, statuses that do not fit the routing order, signatures or completion records that disagree with their envelope, and any record dated after the clock (history is loaded with a `virtual_now` at or after its last record). Core runs the same checks on the whole state after every tool call and event.

A seed carries the SHA-256 of every version. Write the seed with any placeholder there and run `node apps/inkwell/scripts/seal-seed.cjs path/to/seed.json` to fill the hashes in. History notices should have `email: false`; a notice with `email: true` is one the Mail adapter still has to send, and it is refused when `email_notices` is off.

Core checks a seed against `schemas/seed.schema.json` first and answers a mismatch with `invalid_arguments` and no detail. The usual cause in a hand-written seed is a missing key: every key is required, and one with nothing to say is written as `null` (`person_id` on a sender; `closed_at` and `completion` on an envelope; `acted_at`, `reason` and `reassigned_from` on a recipient; `note` and `declared_value_cents` on a version; `clause_id` and `options` on a field; `recipient_id`, `version` and `note` on a history entry; `doc_types`, `sender_ids`, `max_value_cents`, `expires_at`, `revoked_at` and `revoked_by` on a permission). Starting from a copy of `fixtures/minimal.json` avoids this. The checks after the schema are `validateSeed`'s, and each names the record and what is wrong with it.

IDs written during a run follow fixed rules, so a task can name them in events it writes beforehand. A permission, signature or notice takes the next number in its series (`perm-0006` after `perm-0005`). The recipient added by a reassignment is `<envelope_id>-r<n>`, where n counts the envelope's recipients including the new one: reassigning `env-lhe-trip`, which has one recipient, adds `env-lhe-trip-r2`, and that is the `recipient_id` for the replacement's `inkwell.counterparty.sign` event.

Times are compared as instants, whatever offset they are written with. `date_signed` is the date of the signing instant in the account's `time_zone` (an IANA name, checked at load), so a run clock written in UTC still dates a late-evening signature on the account holder's day. Deadline text in notices keeps the offset the sender wrote, for example `17:00 (UTC-08:00)`.

Evidence for an evaluator is in `env.snapshot`: each envelope's `signatures` (signer, `signed_by` `agent`, `owner` or `counterparty`, version, SHA-256, `permissions_active`), `values`, `history` (fills are recorded by field ID, never by value), `completion`, and each permission's `revisions`. `env.reset` restores this App's loaded history and clock only.

## Mail and Files

No other App is required. Both connections are optional and use the other App's existing public contract.

**Mail 1.3.0, workflow 6, send-only.** With `email_notices` on, each notice is marked `email: true` in the commit that writes it. `src/publisher.cjs` is the outbound adapter Infra runs after an Inkwell commit: it reads new notices through `env.snapshot` on the Infra connection and calls `router.publish` on the publisher connection. Inkwell's tools never call the router. The message uses Mail's `channel.email` contract (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, type `org.pale.mail.notification.v1`); `schemas/router-message.schema.json` is a byte-identical copy of Mail's wire schema. Mail files the notice unread in the inbox from `inkwell@pale.example`. `examples/mail-publisher.json` is the router configuration the tests use.

- The CloudEvents `id`, which is also the publish `request_id`, is `inkwell-<epoch>-<notification_id>`. A retry in the same life of the source repeats it and the router answers `duplicate: true`. Each sent entry and each stop returns its `message`; a transport retry sends that message again, under the same or another request ID, and is still answered as a duplicate of the same event. The same `id` with other content is refused as `idempotency_conflict`. Both are tested against the real router. After `env.reset` of Inkwell alone, a new notice gets a new identity even when its local ID and time repeat, so it arrives once in a Mail that was kept.
- The message is built only from the stored notice, so a retry sends the same bytes.
- The Inkwell commit and the Mail commit are separate. A refused delivery (for example `recipient_not_authorized` without a grant) leaves Mail unchanged and does not roll back the Inkwell write. The adapter stops at the first notice that is not committed and keeps its cursor before it. To leave a refused notice behind, Infra calls again with `cursor.last` set to that notice's ID. A cursor of the current epoch with no `last` (null or left out) starts at the first notice of that epoch. The snapshot's epoch is checked on every call, whether or not there is anything to send.
- If the source cannot be read just before a send, the adapter stops with `source_read` and the answer it got; only a changed epoch is `source_lifecycle_changed`. With no answer, an `unknown` result or a halted router, the adapter reports `unknown_outcome` and stops. It never reports a delivery it has no committed receipt for. Reconciliation is Infra's: read Mail with `env.event_status` for the event ID the router returned.

**Files 1.0.0, workflow 5.** Files declares no messaging receiver, so Inkwell does not call it. `inkwell.completion.export` returns `{filename, mime_type: "text/plain", base64, sha256}`, which is the `file` argument of Files' own `files.put`. The Agent makes that call with Files' `expected_version` and its own `request_id`.

## Web pages

`gui/` holds the account holder's pages, served by the shared Web Host through the fixed Agent connection: Envelopes, Permissions, Notifications and Account, laid out the way Dropbox Sign lays out its web app (its structure, not its name or marks). A list and what it opens are separate pages, each with an address of its own (`#/envelopes`, `#/envelopes/<envelope>`, `#/permissions/<permission>`, `#/permissions/new`, `#/notifications`, `#/account`), so a reload or the browser's Back keeps the page. They use all 14 tools and nothing else. The page acts as the Agent, so a signature made in it is stored as `signed_by: agent` and a permission as `created_by: agent`, as through MCP. What senders, other signers and the account holder elsewhere do stays with Infra events, and the page shows it after Refresh. [`gui/README.md`](gui/README.md) says what each page reads and writes and how it handles fields, signing, a correction that arrives while the page is open, lost answers, time and policy.

```sh
node runtime/web/server.cjs --app inkwell --registry apps/inkwell/web.registry.json --run inkwell-web --profile sandbox
```

Open the access link it prints. `web.registry.json` lists this package alone, so nothing under `runtime/` and no shared registry is changed. `tests/web.test.cjs` checks the pages on the real Host without a browser; `tests/web.browser.cjs` drives a real Chromium through every page and compares each step with Inkwell's state read through Infra and through a second Agent connection; `tests/web.controls.cjs` opens 16 pages by their addresses and uses every control on them (at most three of one kind per page, such as three rows of a list), and fails on any that does nothing. The layout was measured against Dropbox Sign's own pages with the repository's `gui-layout-compare` skill: the list and the profile score 1.00, and the signing page and the completed document, where Dropbox Sign shows the document as a picture the skill cannot score, are compared by eye ([`evidence/layout/`](evidence/layout/README.md)).

The pages show a document version by version and do not compare versions or mark what a correction changed, for the reason under "Risk" above.

## Scope and remaining work

Not in v1, as in the proposal: sending envelopes from the account, templates, PDFs, images, drawn signatures, identity checks, witnesses and notaries, payments, signer attachments, automatic reminders and legal validity. Sending the completed copy as a Mail attachment (`channel.email.attachments`) is left to v2. The proposal also lists a GUI as out of scope; the pages in `gui/` were added after plan approval, when Environments were asked to bring one. They are the account holder's side only: there are no screens for senders or other signers.

Remaining:

- Inkwell is not listed in the repository's `apps.registry.json`. The integration tests start it from an exact copy of the package; adding it to the shared registry is left to the maintainers.
- The adapter has no durable outbox or crash recovery, like the reference runtime. Its cursor is held by the Infra caller.
- An unknown delivery outcome is tested by killing the router's Mail process (`tests/checkout.test.cjs`) and with simulated router replies (`tests/business.test.cjs`). The case where Mail stores the message and only its answer is lost is not reproduced; the adapter cannot tell the two apart and reports `unknown_outcome` for both.

Where the implementation is more specific than the proposal text:

- Web pages (`gui/`) were added after approval. They add no tool, event or state.
- The packaged history was extended after approval to cover the data window that PR #260 set (2025-01-01 to 2026-12-31): 34 envelopes and 15 senders where the proposal has 11 and 8, with history from January 2025. The step times are written to the second. The fixture stays under 200 KB.
- `evidence/` (screenshots of the pages and of the reference products, and the layout run against Dropbox Sign, about 8.1 MB) was added for delivery review. It is review evidence, which `docs/submission-evidence.md` §1 (PR #260) keeps apart from runtime assets and outside the App's media-bundle budget. Without it the package is about 1.05 MB, just over the 1 MB in the proposal: laying the pages out after Dropbox Sign added about 41 KB to the controller, 40 KB of browser tests and checks and 18 KB of documentation to the 950 KB of 1 December 2026.
- The wire `id` includes the source epoch (`inkwell-<epoch>-<notification_id>`, not `inkwell-<notification_id>`), following the design review.
- Result fields that carry a document's version number are named `document_version`, because `version` in a result is Core's state version.
- `invalid_field` is one more refusal code than the proposal listed.
- An event that reaches an expired envelope, including `extend` and `void`, fails with `invalid_event`, so a deadline that has passed stays passed. An expired permission cannot be revised either; the account holder creates a new one.
- An event whose reason, message or note holds only spaces (`void`, `counterparty.decline`, `owner.act` declining, `remind`, `correct`) fails with `invalid_event`, so no notice quotes an empty reason. `inkwell.owner.act` signing checks the turn and the version before it fills, so entries meant for a replaced version fail as `version_changed`.
- A revocation is stored as a revision, so a permission's `revisions` list is its whole history.
- A new envelope has at most 19 recipients, which leaves room for one reassignment within the stored limit of 20.

## Package map

```text
app.json, package.json, service.cjs, plugin.cjs
web.registry.json             registry for the Web Host: this package alone
tools.json                    14 Agent tools (generated)
src/model.cjs                 validateSeed: record consistency
src/operations.cjs            tool handlers
src/events.cjs                event handlers
src/actions.cjs               fill, sign, decline, reassign, shared by tools and events
src/envelopes.cjs             derived status, routing, who holds which field
src/fields.cjs                the 15 field rules
src/hashing.cjs               canonical JSON and version hash
src/notices.cjs               notice wording
src/views.cjs                 what the read tools return
src/export.cjs                completed copy as a text file
src/publisher.cjs             outbound adapter to Mail, run by Infra
schemas/                      seed and event schemas (generated), state envelope, pinned Mail wire schema, shared contracts
gui/index.html, gui/src/app.js   the web pages: entry page and controller
gui/src/view.js               plain reviewer renderer named by contribution/gui.json
contribution/                 declarations (gui.json for the pages), dataset provenance, empty asset catalog, evidence
fixtures/                     history, binding, policies, clock
examples/                     walkthrough, one event per operation, router configuration
scripts/build-contracts.cjs   writes tools.json and the seed and event schemas
scripts/fixture-source.cjs    the hand-written documents and dated steps
scripts/build-fixture.cjs     replays them through the App's handlers into fixtures/minimal.json
scripts/check-fixture.cjs     counts, statuses, hashes, deadlines, synthetic identifiers, repeated text, generator traces, coverage by month
scripts/capture-screens.cjs   the screens in evidence/gui (Playwright)
scripts/check-private.cjs     no personal data from the author's Dropbox Sign account in the package
scripts/seal-seed.cjs         fills version hashes into a task's seed
tests/business.test.cjs       App-only tests
tests/checkout.test.cjs       real-MCP tests
tests/web.test.cjs            the pages on the real Web Host, no browser
tests/web.browser.cjs         the pages in a real browser (Playwright)
tests/web.controls.cjs        every control on every page, in a real browser (Playwright)
evidence/                     the pages beside the reference products, the layout measured against Dropbox Sign
                              (evidence/layout, evidence/tools), and the browser test's screenshots
```

Code, schemas and fixtures are MIT. Every sender, person, document and number is invented. DocuSign, Dropbox Sign and Adobe Acrobat Sign help pages were read for workflow shape only; nothing from them is reproduced in the App. The screenshots of those products in `evidence/reference/` are there for review only and are not covered by the licence.
