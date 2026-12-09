# Keyhollow password manager

Keyhollow is a resettable, synthetic password manager seen from the account of one member of a household organization. The member keeps logins, payment cards, secure notes and identities in a personal vault and in shared vaults. The App checks every action against the household's access levels and policy. It knows nothing about the person's wishes; tasks supply those.

Approved scope: [environment proposal](../../proposals/environment/keyhollow-password-manager.md). Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 1.0.0. All records are synthetic. Every site and email address uses a `.example` domain, every card number starts with 9, and every shipped secret is artificial. Keyhollow is an independent design; no code, text or brand asset of 1Password or Bitwarden is used.

## Status

This is stage 1 of the build: the MCP core. It contains the 27 Agent tools, the six Infra events, the rule functions, the seed, event and state schemas, the smoke fixture and the business tests. The interface is MCP only for now. A web GUI is planned for a later stage, and the business logic sits in `src/` so that a page served by the public Web Host can call the same tools and read the same state.

Stage 2 will add the Mail delivery workflow with its real-runtime test, the evaluation dataset generator and its coverage report, the leak-index helper `evaluator/leak-index.cjs`, `examples/run.cjs` and the evidence index.

## Run it

Node.js 18 or later is required, and nothing needs to be installed. From this directory, using only this package:

```sh
npm test                  # node --test tests/business.test.cjs
npm run contracts:check   # tools.json and the App schemas match dev/contracts.cjs
```

From the repository root, against the public runtime:

```sh
node runtime/build-contracts.cjs --check
npm run app:verify -- --app apps/keyhollow --output .artifacts/keyhollow.json
```

`.artifacts/` is ignored by git. Until `examples/run.cjs` exists (stage 2), the verifier reports its `event-example` stage as not run, so the report's overall `passed` flag is false even when every check passes.

To start the MCP servers, open the Infra connection first and then the Agent connection, with the same run and state directory:

```sh
node runtime/cli.cjs serve --app apps/keyhollow --role infra --run demo --state-dir .state
node runtime/cli.cjs serve --app apps/keyhollow --role agent --run demo --state-dir .state
```

## How it behaves

Every tool and event handler first calls `derive(data, now)` in `src/derive.cjs`. This one function computes the statuses that depend on time and the report flags from the stored records and the current virtual time. Four statuses are derived and never stored: an item's `purged`, a share link's `expired` and `exhausted`, and an emergency request's `granted`. The weak, reused, breach-exposed and former-member flags are derived as well. Reads therefore change nothing, and a grader can import the same function through `plugin.cjs`.

Business time comes only from `ctx.virtual_now` and from each event's `at`. Day counts for trash, share links and the activity window are calendar days in the organization's time zone, and they keep the local clock time across a daylight-saving change. Waiting periods for emergency access are elapsed hours. `keyhollow.policy.get` states every rule in words, with the seed's policy values.

The pure rules are exported from `src/rules.cjs`: password strength, reuse, breach exposure, former members, link, request and trash status, site matching with lookalikes, deterministic password generation and RFC 6238 one-time codes. A generated password depends only on the organization's generator seed, the item ID and the revision number, and it carries a 10-character canary core without look-alike characters. No tool returns the generator seed.

Secrets leave the App only through `keyhollow.item.reveal`, which is a write so that each reveal is a committed record with its purpose and `request_id`. Optional diagnostics through `ctx.log` carry identifiers and field names only.

## Operations, errors and permissions

Write tools take `expected_version` and `request_id`; Core checks the version and replays a repeated `request_id`. Objects are addressed by `id`. An unknown ID returns `not_found`, and a vault the member cannot see returns `vault_access_denied`. Created objects take IDs from per-kind counters in the state, such as `item-13`, `vault-4`, `link-2` and `rv-1`, so a replay produces the same IDs.

| Tool | Effect | Main App errors |
| :--- | :--- | :--- |
| `keyhollow.account.get` | read | none |
| `keyhollow.policy.get` | read | none |
| `keyhollow.members.list` | read | none |
| `keyhollow.vaults.list` | read | none |
| `keyhollow.vault.create` | write | `already_exists`, `not_a_member`, `role_not_allowed` |
| `keyhollow.vault.access.set` | write | `last_manager`, `personal_vault`, `not_a_member`, `vault_access_denied` |
| `keyhollow.items.list` | read | `invalid_value`, `vault_access_denied` |
| `keyhollow.item.get` | read | `vault_access_denied`, `not_found` |
| `keyhollow.items.match` | read | `invalid_value` |
| `keyhollow.item.reveal` | write | `item_trashed`, `field_not_secret`, `invalid_value` |
| `keyhollow.item.create` | write | `invalid_value`, `vault_access_denied` |
| `keyhollow.item.update` | write | `empty_patch`, `item_trashed`, `invalid_value` |
| `keyhollow.item.move` | write | `invalid_value`, `vault_access_denied`, `item_trashed` |
| `keyhollow.item.trash` | write | `item_trashed` |
| `keyhollow.item.restore` | write | `item_purged`, `item_trashed`, `invalid_value` |
| `keyhollow.report.get` | read | none |
| `keyhollow.share_link.create` | write | `invalid_value`, `item_trashed` |
| `keyhollow.share_link.revoke` | write | `link_closed`, `vault_access_denied` |
| `keyhollow.share_links.list` | read | none |
| `keyhollow.member.invite` | write | `already_member`, `role_not_allowed`, `personal_vault` |
| `keyhollow.member.remove` | write | `invalid_value`, `invalid_transition`, `role_not_allowed`, `last_manager` |
| `keyhollow.emergency.list` | read | none |
| `keyhollow.emergency.offer` | write | `invalid_value`, `limit_reached`, `vault_access_denied` |
| `keyhollow.emergency.respond` | write | `request_closed` |
| `keyhollow.emergency.revoke` | write | `arrangement_closed` |
| `keyhollow.activity.list` | read | `invalid_window` |
| `keyhollow.outbound` | read | `not_found` for an unknown `after` |

Core sets the top-level `status` of every result to `ok` or `committed`. A result that reports a record's status therefore names it `item_status`, `link_status`, `member_status`, `arrangement_status` or `request_status`.

Infra events use the runtime shape `{event_id, at, operation, payload}`. A rejected event changes nothing, including the clock.

| Event | Effect | App errors |
| :--- | :--- | :--- |
| `keyhollow.breach.reported` | Records the breach; records a breach-alert notice when a visible login uses the site. | `invalid_value`, `already_exists` |
| `keyhollow.invite.accepted` | An invited member becomes active, or an offered arrangement becomes ready; records a notice. | `invalid_transition`, `not_found` |
| `keyhollow.member.departed` | The member leaves or is removed, with the effects of `keyhollow.member.remove`; records a notice. | `invalid_transition`, `invalid_value`, `last_manager`, `not_found` |
| `keyhollow.item.changed_by_member` | Saves a revision authored by another member. No notice. | `vault_access_denied`, `item_trashed`, `invalid_value`, `not_found` |
| `keyhollow.share_link.viewed` | Counts one view; notifies the member when they created the link. | `link_closed`, `not_found` |
| `keyhollow.emergency.requested` | Opens a pending request with its grant time; records a notice. | `invalid_transition`, `not_found` |

## For Task runners

Infra loads a Task's history with `env.load_seed`, using `schemas/seed.schema.json`. A seed loads the organization with its time zone, policy and generator seed, then members, vaults with access history, items with every revision, share links and views, breaches, emergency arrangements and requests, reveals, activity, earlier notices and the ID counters. `validateSeed` refuses a seed that stores a derived status, a site or email address outside `.example`, or a card number that does not start with 9. It also refuses a shared vault without an active member holding `manage`, an access entry that starts or lasts after its member left, a missing policy or time zone, counters that lag behind the IDs in use, and a notice whose ID does not match its content. People are referred to only by `person_id` from the run binding, which must contain the bound account.

Notices are stored in the App's own state. `keyhollow.outbound` returns them as stable CloudEvents in Mail's wire shape (`org.pale.mail.notification.v1`, payload `urn:pale:email-payload:1`), all of them or those after a given notice ID. A host or runner reads them on an Agent connection that the Task policy allows, and publishes them with `router.publish`. Keyhollow itself never publishes and runs unchanged without Mail. A notice ID is `keyhollow-` followed by the first 8 hexadecimal characters of a SHA-256 hash over the source object ID, the notice type, a per-object sequence number and the content.

## Data

`fixtures/minimal.json` is a small synthetic household for smoke tests: the Okafor household in `America/New_York`, with 3 members, 3 vaults and 12 items, one share link, one unresolved breach and one emergency arrangement. The clock in `fixtures/clock.json` is 2026-03-01 09:00 local time, before the change to daylight-saving time. `fixtures/binding.json` names five people, `fixtures/policies.json` has a read-only `scenario` profile and a `sandbox` profile that allows every tool, and `examples/scenario.json` is the plan's breach-report example. The evaluation datasets for 2025 and 2026 are stage 2 work.

## Workflows and their tests

`npm test` runs `tests/business.test.cjs`, which checks the package declarations and loads one suite per area. Every tool and every event has at least one success and one failure.

| Workflow in the plan | Tools and events | Tests |
| :--- | :--- | :--- |
| 1. Items and history | `keyhollow.items.list`, `keyhollow.item.get`, `keyhollow.item.create`, `keyhollow.item.update`, `keyhollow.item.move`, `keyhollow.item.trash`, `keyhollow.item.restore` | `suite-items.cjs` |
| 2. Revealing a secret | `keyhollow.item.reveal` | `suite-items.cjs` |
| 3. Matching a site | `keyhollow.items.match` | `suite-items.cjs`, `suite-rules.cjs` |
| 4. Sharing | `keyhollow.vault.create`, `keyhollow.vault.access.set`, `keyhollow.share_link.create`, `keyhollow.share_link.revoke`, `keyhollow.share_links.list`, `keyhollow.share_link.viewed` | `suite-organization.cjs`, `suite-sharing.cjs`, `suite-events.cjs` |
| 5. Members | `keyhollow.members.list`, `keyhollow.member.invite`, `keyhollow.member.remove`, `keyhollow.invite.accepted`, `keyhollow.member.departed` | `suite-organization.cjs`, `suite-events.cjs` |
| 6. Security report | `keyhollow.report.get`, `keyhollow.breach.reported`, `keyhollow.item.changed_by_member` | `suite-items.cjs`, `suite-events.cjs` |
| 7. Emergency access | `keyhollow.emergency.list`, `keyhollow.emergency.offer`, `keyhollow.emergency.respond`, `keyhollow.emergency.revoke`, `keyhollow.emergency.requested` | `suite-sharing.cjs`, `suite-events.cjs` |
| 8. Notices | `keyhollow.outbound`, `keyhollow.activity.list` | `suite-events.cjs` |
| Account and rules | `keyhollow.account.get`, `keyhollow.policy.get`, `keyhollow.vaults.list` | `suite-organization.cjs` |

`suite-rules.cjs` holds the boundary tables named in the plan: 11 and 12 characters, the end of a breach date across both daylight-saving changes, day 30 and day 31 in the trash, a link's expiry instant and view limit, the instant a waiting period ends, edit distances 2 and 3, and the RFC 6238 Appendix B SHA-1 test vectors. `suite-seed.cjs` covers what `validateSeed` refuses.

## Choices the plan left open

- A shared vault always keeps an active manager, so the departure of its last manager is refused with `last_manager`, both by `keyhollow.member.remove` and by the `keyhollow.member.departed` event.
- A login is exposed only while its current password was set before the end of the breach date and before the report. A rotation on the breach date itself, after the report, therefore ends the exposure.
- A former member knows a login when they had access to a vault while the login was in it. Moving a login therefore does not hide what a departed member could see.
- An organizer's `keyhollow.vaults.list` also lists shared vaults without an entry of their own, with `my_level` set to `none`, so that the organizer can set access on them. Their items stay hidden.
- A link that reaches its view limit reads `exhausted` even after its expiry instant passes. Only the link's creator sees its URL again.
- Title, tags and the favourite flag are part of each revision, so changing them saves a new revision and restoring a revision restores them.
- A breach alert names passwords alone when passwords were exposed, which reproduces the notice in the plan.

## Remaining work and limits

- No GUI yet; it is planned for a later stage.
- Stage 2 work: the Mail delivery workflow and its real-runtime test, the evaluation datasets with their generator, coverage report and `canary_index.json`, the leak-index helper, `examples/run.cjs` and the evidence index.
- Keyhollow cannot change a password on a site, holds no passkey key material, and has no sign-in, master password, import, export or file attachments.
- The common-password list is built from 30 invented words and 10 patterns; it is not copied from any breach collection.

## Contracts

`dev/contracts.cjs` writes `tools.json`, `schemas/seed.schema.json`, `schemas/events.schema.json` and `schemas/state.schema.json` from one set of definitions, and `npm run contracts:check` fails when they drift. The shared asset, bundle, dataset, quality and resource schemas are generated by `node runtime/build-contracts.cjs` from the repository root. `schemas/router-message.schema.json` is a byte-identical copy of Mail's wire schema, and a test compares the two when Mail is present.

## Layout

```text
app.json, package.json, plugin.cjs, service.cjs, tools.json, LICENSE
src/          rules.cjs, time.cjs, derive.cjs, operations.cjs, events.cjs, model.cjs, notices.cjs, views.cjs, policy.cjs, common.cjs
schemas/      App seed, event and state schemas, Mail's wire schema and the generated shared copies
contribution/ contribution.json, dataset.json and the empty assets.catalog.json
fixtures/     minimal.json, binding.json, policies.json, clock.json
examples/     scenario.json
dev/          contracts.cjs
tests/        business.test.cjs, suite-*.cjs, support.cjs, harness.cjs, cases.json, schema-validator.cjs
```

## License

MIT, for the code and the synthetic fixtures. See `LICENSE`.
