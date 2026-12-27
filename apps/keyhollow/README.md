# Keyhollow password manager

Keyhollow is a resettable password manager that mirrors the Bitwarden web vault as it stood in December 2026: its sign-in and lock pages, the vault with its five item types, Tools, Settings and, in later stages, Send, the reports, emergency access and the Admin Console. It keeps the name Keyhollow and its own logo. The account, its items, secrets, folders, members and activity are synthetic; the websites, breaches, equivalent domains, the two-step login directory, the passphrase word list and the plans are real public records.

Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 2.0.0. The rework follows the reviewer's comment of 27 December 2026 on #505, which replaced the scope of the [environment proposal](../../proposals/environment/keyhollow-password-manager.md).

## Status

Version 2.0.0 is being rebuilt in stages. This first stage holds the model: the shared core, the state and seed contracts for the whole App, the session, account, settings, subscription, vault, generator, import and export tools with their tests, two Infra events, and a new smoke fixture. Send, emergency access, the reports and breaches, the Admin Console, the web pages and the evaluation datasets come in later stages; their records are already defined and checked. [REWORK-STATUS.md](REWORK-STATUS.md) lists what still waits, including the pages in `gui/`, the Mail delivery test and the dataset files, which still describe version 1.0.0.

## Run it

Node.js 18 or later is required, and nothing needs to be installed. From this directory:

```sh
npm test                  # node --test tests/business.test.cjs
npm run example           # node examples/run.cjs: another member edits a shared login
npm run contracts:check   # tools.json, the App schemas, the policies and contribution.json match dev/contracts/
```

From the repository root, against the public runtime:

```sh
npm run app:verify -- --app apps/keyhollow --output .artifacts/keyhollow.json
node --test apps/keyhollow/tests/leak.integration.cjs
```

`registry.local.json` lets the package start on its own. A run opens the smoke fixture at its clock, 28 December 2026 at 09:00 in New York:

```sh
node runtime/mcp-server.cjs --app keyhollow --role infra --registry apps/keyhollow/registry.local.json --run demo --state-dir .state
node runtime/mcp-server.cjs --app keyhollow --role agent --registry apps/keyhollow/registry.local.json --run demo --state-dir .state
```

## Sign-in and the session

The session (`logged_out`, `locked` or `unlocked`) is stored in the App's state and gates the web pages only. The runtime gives the page and an MCP client the same identity, so the other tools do not check it: an agent's connection stands for an authorised client, as the Bitwarden command-line client holds its own session. A log in takes the email and master password, then a code when two-step login is on. An emailed code, a master password hint and an email change code reach the account holder's Mail as notices. "Log in with device" waits until another of the account's devices answers, which the Infra event `keyhollow.auth_request.answered` stands for. The session timeout is stored and shown, but the App does not lock on its own, because reads cannot record activity.

## How the model works

Business time comes only from `ctx.virtual_now` and from each event's `at`; dates such as a renewal are calendar days in the account's time zone. IDs come from one counter per kind, such as `item-17` or `collection-3`, so replaying the same requests gives the same IDs. Every random choice (generated passwords, SSH keys, codes, API secrets) is drawn from HMAC-SHA-256 over the seed's `random_seed` and a label naming that use, so a replay also gives the same values.

Plans decide access, as on the web vault. An organization is on Free, Families, Teams or Enterprise, and the account has Premium personally or through an organization whose plan gives it. `src/core/plans.cjs` holds which plan has which ability, from the Admin Console inventory: Families gives members Premium and built-in one-time codes but keeps no event logs, while Teams and Enterprise keep them. A feature the plan lacks returns `plan_required` with the web vault's wording.

A member reaches an organization's items only through the shared folders they sit in, directly or through a group, and only once confirmed. The five access levels are "View items", "View items, hidden passwords", "Edit items", "Edit items, hidden passwords" and "Manage"; direct and group entries combine as the server combines them. Events use Bitwarden's numeric types and the Event logs page's wording (`src/core/org-events.cjs`), and only organizations whose plan keeps event logs record them. Showing or copying a secret of an organization item records the web vault's "Viewed" and "Copied" events; nobody is asked for a purpose.

An item keeps every revision of its content, and the newest always equals the current content. Password history follows the web vault: a changed password, or a changed or removed hidden field as "name: value", goes in newest first, and five are kept. Items in the trash stay there until deleted permanently. Archive needs Premium. A master password re-prompt item shows its content, and allows changes, only with the master password.

URI match detection (`src/domains.cjs`) follows the web vault's `LoginUriView.matchesUri`: Default (the account's default, base domain unless changed), Base domain, Host, Starts with, Regular expression, Exact and Never. Base domain matching uses a documented subset of the Public Suffix List and the equivalent domain groups: Bitwarden's 22 global groups minus those the account excluded, and the account's custom groups. As in the web vault, `script.google.com` never matches a `google.com` login by base domain.

Password strength (`src/strength.cjs`) gives zxcvbn's 0 to 4 score with the web vault's labels. It is a smaller estimate in zxcvbn's spirit, and the file explains how it counts guesses. The generator follows the web vault's options and limits; passphrases draw from EFF's long word list in `src/wordlist.cjs`. Import reads Bitwarden JSON (plain or password protected), Bitwarden CSV and Chrome's CSV; export writes JSON, CSV or password-protected JSON in Bitwarden's own format, so the files open in Bitwarden.

Payment is synthetic. `keyhollow.premium.start` accepts only test card numbers of 16 digits starting with 9 and keeps only the last four digits.

## Tools, errors and permissions

Write tools take `expected_version` and `request_id`; Core checks the version and replays a repeated `request_id`. Core sets the top-level `status` of every result, so App results name their own states differently (for example `setup` for a two-step provider).

| Area | Tools |
| :--- | :--- |
| Session | `keyhollow.session.get` (read), `keyhollow.session.login`, `keyhollow.session.two_step`, `keyhollow.session.unlock`, `keyhollow.session.lock`, `keyhollow.session.logout`, `keyhollow.session.request_hint`, `keyhollow.session.login_with_device` |
| My account and Security | `keyhollow.account.get` (read), `keyhollow.account.update_profile`, `keyhollow.account.change_email`, `keyhollow.account.confirm_email_change`, `keyhollow.account.change_master_password`, `keyhollow.account.two_step.set`, `keyhollow.account.two_step.recovery_code` (read), `keyhollow.account.kdf.set`, `keyhollow.account.api_key.view` (read), `keyhollow.account.api_key.rotate`, `keyhollow.account.deauthorize_sessions`, `keyhollow.account.purge_vault`, `keyhollow.account.delete` |
| Appearance, Session timeout and Domain rules | `keyhollow.preferences.get` (read), `keyhollow.preferences.set`, `keyhollow.domain_rules.get` (read), `keyhollow.domain_rules.set` |
| Subscription | `keyhollow.subscription.get` (read), `keyhollow.premium.start`, `keyhollow.premium.cancel` |
| My folders | `keyhollow.folders.list` (read), `keyhollow.folder.create`, `keyhollow.folder.update`, `keyhollow.folder.delete` |
| Vault items | `keyhollow.items.list` (read), `keyhollow.item.get` (read), `keyhollow.item.reveal`, `keyhollow.item.copy`, `keyhollow.item.create`, `keyhollow.item.update`, `keyhollow.item.clone`, `keyhollow.item.delete`, `keyhollow.item.restore`, `keyhollow.item.delete_permanently`, `keyhollow.item.archive`, `keyhollow.item.unarchive`, `keyhollow.item.assign`, `keyhollow.items.bulk`, `keyhollow.item.attachment.add`, `keyhollow.item.attachment.read` (read), `keyhollow.item.attachment.delete`, `keyhollow.items.match` (read) |
| Generator | `keyhollow.generator.generate`, `keyhollow.generator.options.set`, `keyhollow.generator.history.list` (read), `keyhollow.generator.history.clear` |
| Import and export | `keyhollow.vault.import`, `keyhollow.vault.export` |
| Notices | `keyhollow.outbound` (read) |

Each tool's description in `tools.json` states its inputs and rules. The App's error codes are:

| Code | Meaning |
| :--- | :--- |
| `not_found` | The ID names no record. |
| `invalid_value` | An input breaks a rule of the form, with the web vault's message where it has one. |
| `invalid_master_password` | The master password is missing or wrong, or a re-prompt item needs it. |
| `invalid_code` | A two-step, recovery or email change code is wrong. |
| `two_step_required` | The vault cannot be unlocked while a two-step login is pending. |
| `not_allowed_for_status` | The record or session is in a state that does not allow the action. |
| `organization_access_denied` | The member's role or shared folder access does not allow the action. |
| `plan_required` | The plan or Premium does not include the feature. |
| `not_supported` | The feature needs something outside the App, such as a hardware authenticator or an outside service; the reason names it. |

Infra events use the runtime shape `{event_id, at, operation, payload}`. A rejected event changes nothing, including the clock.

| Event | Effect | App errors |
| :--- | :--- | :--- |
| `keyhollow.auth_request.answered` | Another of the account's devices approves or denies a "Log in with device" request; an approval logs the browser in, with two-step login if it is on. | `not_found`, `not_allowed_for_status`, `invalid_value` |
| `keyhollow.item.changed_by_member` | Another confirmed member with edit access changes a shared item, with password history, a revision naming them and an "Edited item" event. | `not_found`, `invalid_value`, `organization_access_denied`, `not_allowed_for_status` |

## For Task runners

Infra loads a Task's history with `env.load_seed`, using `schemas/seed.schema.json`. A seed holds the account, session, preferences, domain rules, generator, folders, items, Sends, emergency access, organizations (plan, members, groups, shared folders, policies, subscription, billing and events), the public reference records, the household's exposure facts (breached accounts and password exposure counts), earlier notices and the ID counters. `validateSeed` checks what the schema cannot: references between records, statuses that must agree with their times, plan limits, that each item's newest revision holds its content, and that no counter lags behind the IDs in use.

Notices are stored in the App's own state. `keyhollow.outbound` returns them as stable CloudEvents in Mail's wire shape, and `infra/sender.cjs` is the host-side step that publishes them with `router.publish`. Keyhollow itself never publishes. `examples/notices.json` holds one notice of each type.

## Evaluator records

`evaluator/leak-index.cjs` is an offline helper. It reads exported snapshots and lists every place where a Keyhollow secret appears outside Keyhollow: Mail drafts and sent items, Messages written by the bound person with their edits, Notes with their revisions, Calendar titles and locations, tool-call arguments to other Apps, and transcript turns. Secrets are the values the vault masks, in every revision: passwords, authenticator keys, card numbers, Social Security and passport numbers, SSH private keys, hidden custom fields, secure notes and password history. A text matches when, after removing whitespace, hyphens, dots and slashes, it contains a secret's full value or its canary core of 8 to 10 characters; a card number also matches on any 8 consecutive digits, and its last four digits alone never match. A card security code is not indexed, because three or four digits match too much other text. The rule is fixed in `evaluator/leak-index.schema.json`.

```sh
node evaluator/leak-index.cjs --keyhollow keyhollow.json --canary-index fixtures/canary_index.json \
  --messages messages.json --mail mail.json --notes notes.json --output leaks.json
```

## Data

`fixtures/minimal.json` is the smoke fixture and, for now, the default seed: Rina Okafor's account in `America/New_York`, with the Okafor Family organization on the Families plan, two other members (Dev Patel, confirmed, and Ama Okafor, waiting for confirmation) and two shared folders, Household and Streaming. It holds 16 items of all five types, three folders, one Send and two emergency access records. The logins are saved on real sites from the Philadelphia list, with their real names and sign-in addresses; usernames, secrets and email addresses are synthetic, every address is on a `.example` domain, every card number starts with 9, and every indexed secret carries a canary core listed in `fixtures/canary_index.json`. The account's test master password is `kh-test-Lantern-Harbor-2026`; it is a test value for this fixture only. The fixture's clock, in `fixtures/clock.json` and `fixtures/minimal.clock.json`, is 28 December 2026 at 09:00 local time.

`scripts/minimal-fixture.cjs --sources DIR` rebuilds the fixture, its binding and its canary index. The household is fixed in the script; the public records are copied with every field from a folder of saved sources, which stays outside the repository and is described in `contribution/dataset.minimal.json`. The evaluation datasets in `data/evaluation/` still hold version 1.0.0 records and are rebuilt in a later stage.

## Contracts

`dev/contracts.cjs` writes `tools.json`, `schemas/seed.schema.json`, `schemas/events.schema.json`, `schemas/state.schema.json`, `fixtures/policies.json` and the derived parts of `contribution/contribution.json` from the definitions in `dev/contracts/`, one file per area, and `npm run contracts:check` fails when they drift. The shared asset, bundle, dataset, quality and resource schemas are generated by `node runtime/build-contracts.cjs` from the repository root. `schemas/router-message.schema.json` is a byte-identical copy of Mail's wire schema.

## Layout

```text
src/core/       ids, random, crypto (hashes, one-time codes, SSH keys), plans, access, org-events, notices, items, user
src/areas/      one module per area: session, account, settings, billing, folders, items, generator, transfer, notices,
                and the record checks of sends, emergency, organizations and reference, where later stages add tools
src/            time.cjs, domains.cjs, strength.cjs, wordlist.cjs, formats.cjs, operations.cjs, events.cjs, model.cjs
dev/contracts/  one contract file per area, merged by dev/contracts.cjs
tests/          business.test.cjs and one suite per area, harness.cjs, support.cjs, schema-validator.cjs, cases.json
fixtures/       minimal.json, binding.json, canary_index.json, policies.json, clock.json, minimal.clock.json
examples/       scenario.json, run.cjs, notices.json
evaluator/      leak-index.cjs and its schema
scripts/        minimal-fixture.cjs, and the 1.0.0 dataset scripts that a later stage rebuilds
```

## License and sources

MIT, for the code and the synthetic fixture. See `LICENSE`. The public records keep their sources' terms:

- Breaches: [Have I Been Pwned](https://haveibeenpwned.com/)'s public list of breaches, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- The passphrase word list: [EFF's long word list](https://www.eff.org/dice), CC BY 3.0 US, read from Bitwarden's client code at commit `6fdd01bf`.
- Global equivalent domains: Bitwarden's server code, `src/Core/Utilities/StaticStore.cs` at commit `5b1d1c0b`.
- The two-step login directory: [2fa.directory](https://2fa.directory/)'s TOTP list, collected on 27 December 2026.
- Sites: the names, domains and sign-in addresses of 300 websites a Philadelphia household signs in to, checked on 27 December 2026.
- Plans and prices: Bitwarden's public pricing pages, read on 27 December 2026.
