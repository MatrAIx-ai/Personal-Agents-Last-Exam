# Keyhollow password manager

Keyhollow is a resettable password manager that mirrors the Bitwarden web vault as it stood in December 2026: its sign-in, sign-up and lock pages, the vault with its five item types, Send, the Tools, the six reports, Settings with emergency access, and the Admin Console. It keeps the name Keyhollow and its own logo. A seed holds several accounts that share organizations. The accounts, their items, secrets, folders, members and activity are synthetic; the websites, breaches, equivalent domains, the two-step login directory, the passphrase word list and the plans are real public records.

Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 2.0.0. The rework follows the reviewer's comment of 27 December 2026 on #505, which replaced the scope of the [environment proposal](../../proposals/environment/keyhollow-password-manager.md).

## Status

Version 2.0.0 is complete for review. Every page of the Password Manager and the Admin Console is built, filled from the default seed and driven by the App's 121 tools. Every function that needs nothing outside the App works, including Create account, joining an organization from its invitation, New organization and the Families trial, Delete organization, Purge vault, cancelling a subscription, adding and removing storage with a simulated payment, the account's payment method and pinned shared folders. Log in with passkey, single sign-on, SCIM, Duo and YubiKey stay as entry points that can be clicked: each says that it is not available here, and its row gives the reason. A few other controls that need an outside service stay visible and disabled, each with its reason. The evidence, including the layout comparison with saved Bitwarden pages and the ordered browser sequences, is indexed in [evidence/README.md](evidence/README.md), which also lists the open points.

## Run it

Node.js 18 or later is required, and nothing needs to be installed. From this directory:

```sh
npm test                  # node --test tests/business.test.cjs
npm run example           # node examples/run.cjs: another member edits a shared login
npm run contracts:check   # tools.json, the App schemas, the policies and contribution.json match dev/contracts/
npm run test:web          # the pages through the public Web Host
npm run test:browser      # every page in Chromium; needs npm ci and npx playwright install chromium at the repository root
npm run test:sequences    # the ordered browser sequences of evidence/gui/, compared with their record
```

From the repository root, against the public runtime:

```sh
npm run app:verify -- --app apps/keyhollow --output .artifacts/keyhollow.json
node --test apps/keyhollow/tests/leak.integration.cjs
```

`registry.local.json` lets the package start on its own. A run opens the default seed, the family evaluation dataset, at its clock, 31 December 2026 at 18:00 in New York. `node apps/keyhollow/dev/serve.cjs --dataset family|roommates|alone|fixture` opens the pages in the public Web Host on any of them:

```sh
node runtime/mcp-server.cjs --app keyhollow --role infra --registry apps/keyhollow/registry.local.json --run demo --state-dir .state
node runtime/mcp-server.cjs --app keyhollow --role agent --registry apps/keyhollow/registry.local.json --run demo --state-dir .state
```

## Sign-in and the session

The session (`logged_out`, `locked` or `unlocked`) is stored in the App's state and gates the web pages only. The runtime gives the page and an MCP client the same identity, so the other tools do not check it: an agent's connection stands for an authorised client, as the Bitwarden command-line client holds its own session. A log in takes the email and master password, then a code when two-step login is on. An emailed code, a master password hint and an email change code reach the account holder's Mail as notices. "Log in with device" waits until another of the account's devices answers, which the Infra event `keyhollow.auth_request.answered` stands for. The session timeout is stored and shown, but the App does not lock on its own, because reads cannot record activity.

The browser holds one session at a time, as the web vault does. It belongs to one account of the seed: the account that last logged in, which it keeps naming after a lock or a log out. Every tool acts for that account, as the web vault acts for the signed-in user. Logging in as another account needs a log out first, and then moves the session, and every tool, to the account the email names. The tools that start from an address or a link act for the account it names: a log in, "Log in with device", a hint request and opening a Send link.

Create account follows the web vault's sign-up. `keyhollow.signup.start` takes the address and a name and sends the verification email, whose link opens "Set a strong password"; `keyhollow.signup.finish` checks the link, the master password (12 characters, the confirmation, a hint of at most 50 characters that is not the password) and creates the account, which logs in at once. The page asks first about a password the household's exposure records count as exposed, and about a weak one. An address that already has an account gets the same reply and no email. No account holds the address being verified, so its email goes to the bound person's Mail: the person at the browser asked for it. An organization's invitation email carries a "Join organization" link: `keyhollow.invitation.get` reads it before anyone logs in, the signed-in account it was sent to accepts it with `keyhollow.organization.accept`, and a visitor without an account creates one from it, which needs no verification email and accepts the invitation; an administrator then confirms the member. An account created in a run has an ID such as `account-1` and no owner in the binding, so its notices reach nobody in the run.

## How the model works

A seed holds several accounts. Each keeps its own profile, master password, two-step login, devices, preferences, domain rules, generator and its history, folders, personal items, Sends and emergency access in `accounts[]`; the top-level `account_id` and `owner_person_id` name the account bound to the evaluated person, as in every other App, and the other accounts are additional. Organizations, with their items, members, shared folders, policies, billing and event logs, are shared by the seed, and so are the reference records, the exposure facts, the notices and the ID counters, so every ID is unique in the whole seed. A member whose person has an account in the seed is linked to it once they accept, and the App then reads their name, two-step login and other memberships from the account. As on Bitwarden's server, an organization item's folder and favourite belong to each member, and each account keeps them in its `organization_item_settings`. An emergency access record between two accounts of the seed is stored once, in the grantor's trusted list, and the grantee sees it among their grants and acts on it with their own tools; a takeover changes the grantor's account as the server does. `src/accounts.cjs` builds the view of one account that the area modules work on and stores its changes back. Core keeps every attachment and Send file under the bound account's ID, whichever account owns the record.

Business time comes only from `ctx.virtual_now` and from each event's `at`; dates such as a renewal are calendar days in the account's time zone. IDs come from one counter per kind, such as `item-17` or `collection-3`, so replaying the same requests gives the same IDs. Every random choice (generated passwords, SSH keys, codes, API secrets) is drawn from HMAC-SHA-256 over the seed's `random_seed` and a label naming that use, so a replay also gives the same values.

Plans decide access, as on the web vault. An organization is on Free, Families, Teams or Enterprise, and the account has Premium personally or through an organization whose plan gives it. `src/core/plans.cjs` holds which plan has which ability, from the Admin Console inventory: Families gives members Premium and built-in one-time codes but keeps no event logs, while Teams and Enterprise keep them. A feature the plan lacks returns `plan_required` with the web vault's wording.

A member reaches an organization's items only through the shared folders they sit in, directly or through a group, and only once confirmed. The five access levels are "View items", "View items, hidden passwords", "Edit items", "Edit items, hidden passwords" and "Manage"; direct and group entries combine as the server combines them. Events use Bitwarden's numeric types and the Event logs page's wording (`src/core/org-events.cjs`), and only organizations whose plan keeps event logs record them. Showing or copying a secret of an organization item records the web vault's "Viewed" and "Copied" events; nobody is asked for a purpose.

An item keeps every revision of its content, and the newest always equals the current content. Password history follows the web vault: a changed password, or a changed or removed hidden field as "name: value", goes in newest first, and five are kept. An item stays in the trash until it is deleted permanently, or until the first midnight (UTC) after 30 days there, when Bitwarden's server deletes it. Archive needs Premium. A master password re-prompt item shows its content, and allows changes, only with the master password.

URI match detection (`src/domains.cjs`) follows the web vault's `LoginUriView.matchesUri`: Default (the account's default, base domain unless changed), Base domain, Host, Starts with, Regular expression, Exact and Never. Base domain matching uses a documented subset of the Public Suffix List and the equivalent domain groups: Bitwarden's 22 global groups minus those the account excluded, and the account's custom groups. As in the web vault, `script.google.com` never matches a `google.com` login by base domain.

Password strength (`src/strength.cjs`) gives zxcvbn's 0 to 4 score with the web vault's labels. It is a smaller estimate in zxcvbn's spirit, and the file explains how it counts guesses. `keyhollow.password.strength` rates a typed password for the strength meters of the master password, takeover and export forms, with the same words against it that the save uses. The generator follows the web vault's options and limits; passphrases draw from EFF's long word list in `src/wordlist.cjs`. Import reads Bitwarden JSON (plain or password protected), Bitwarden CSV and Chrome's CSV; export writes JSON, CSV or password-protected JSON in Bitwarden's own format, so the files open in Bitwarden.

The reports follow the web vault's report pages. Exposed passwords counts each login whose password's SHA-1 hash is in the household's exposure records, Reused passwords counts exact matches, Weak passwords lists scores of 2 or lower as "Weak" or "Very Weak", Unsecure websites lists logins with an `http://` address, and Inactive two-step login lists logins without an authenticator key whose host or base domain is in the 2fa.directory list, with its setup instructions link. These five need Premium; they skip the trash, keep archived and re-prompt items, and, for the account holder's own reports, skip items the user cannot edit or whose password is hidden from them, as the web vault does. An organization's version reads every item of the organization and needs a paid plan and the right to access reports. Data breach is free and checks one email address against Have I Been Pwned's real breach records; it leaves out sensitive, retired and unverified breaches, which Have I Been Pwned does not return for an address. The member access report needs Enterprise.

Payment is synthetic. Every payment form accepts only test card numbers of 16 digits starting with 9 and keeps only the last four digits; no real payment is taken, and each charge is recorded as an invoice and a transaction. Plan prices come from the plan records in the reference data. Organizations are billed annually: a paid plan created with New organization or the Families trial starts its free trial and is charged when it ends, added seats and storage are charged for the days left in the billing year, and removed ones are credited. Every paid plan includes 1 GB of file storage, and more costs $4 per GB a year, a price Bitwarden's public pricing pages do not give, which comes from bitwarden/server's plan fixtures. A cancelled subscription stays active, shown as "Pending cancellation", until its renewal date, and "Keep subscription" undoes the cancellation before then.

A Send stops being reachable at its deletion date, at its expiration date, once its access count reaches the maximum, or when it is disabled. As in the current drawer, a new Send expires at its deletion date, and a password is kept only as a salted hash. Bitwarden's server deletes a Send at the first five-minute mark after its deletion date, and until then the list marks it "Pending deletion". Both deletions follow Bitwarden's cleanup jobs (`src/core/cleanup.cjs`). Read tools cannot change stored data, so a read shows the data as the jobs would leave it, and the next write or Infra event removes the records. File Sends need Premium, and the "Manage Send and share" policy can remove Send, limit its types, fix the deletion date, require a password or forbid hiding the email. Emergency access opens when the grantor approves, or when the wait time has passed since the request; the App works the second out from the current time, so nothing is stored when the wait ends. Each person has one record in each section, and a request is refused while one is already open, so a contact can never hold open access and ask again.

The Admin Console follows the web vault's guards. Each tool checks the account holder's role before the plan, so a member with the User role is refused with `organization_access_denied`, and a role that would reach the page on a larger plan gets `plan_required` with the web vault's upgrade wording (`src/core/admin.cjs`). Members move between the statuses invited, accepted, confirmed and revoked only through the actions each status offers, and Teams and Enterprise add seats as members are invited. Policies keep their options in Bitwarden's fields, and `src/core/policies.cjs` decides whom each one binds: master password requirements and the password generator bind owners too, the session timeout spares owners only, and the others spare owners and admins. Outside Send, master password requirements apply to a password change, the password generator policy raises the generator's options, the session timeout policy caps the timeout, the default URI match policy replaces the account's default for matching, centralized organization ownership stops new items in My vault, and the two-step login and single organization policies revoke the members who do not meet them. Organization billing is annual, because the public pricing page gives only annual prices; a mid-year change is charged, or credited, for the days left in the billing year.

## Tools, errors and permissions

Write tools take `expected_version` and `request_id`; Core checks the version and replays a repeated `request_id`. Core sets the top-level `status` of every result, so App results name their own states differently (for example `setup` for a two-step provider).

| Area | Tools |
| :--- | :--- |
| Create account and join an organization | `keyhollow.signup.start`, `keyhollow.signup.finish`, `keyhollow.invitation.get` (read), `keyhollow.organization.accept` |
| Session | `keyhollow.session.get` (read), `keyhollow.session.login`, `keyhollow.session.two_step`, `keyhollow.session.resend_code`, `keyhollow.session.unlock`, `keyhollow.session.lock`, `keyhollow.session.logout`, `keyhollow.session.request_hint`, `keyhollow.session.login_with_device` |
| My account and Security | `keyhollow.account.get` (read), `keyhollow.account.update_profile`, `keyhollow.account.change_email`, `keyhollow.account.confirm_email_change`, `keyhollow.account.change_master_password`, `keyhollow.account.two_step.set`, `keyhollow.account.two_step.recovery_code` (read), `keyhollow.account.kdf.set`, `keyhollow.account.api_key.view` (read), `keyhollow.account.api_key.rotate`, `keyhollow.account.auth_request.answer`, `keyhollow.account.rotate_key`, `keyhollow.account.new_device_protection.set`, `keyhollow.account.deauthorize_sessions`, `keyhollow.account.purge_vault`, `keyhollow.account.delete` |
| Password strength meters (master password, takeover and export file password) and the breach checks of a typed password | `keyhollow.password.strength` (read) |
| Appearance, Session timeout and Domain rules | `keyhollow.preferences.get` (read), `keyhollow.preferences.set`, `keyhollow.domain_rules.get` (read), `keyhollow.domain_rules.set` |
| Subscription | `keyhollow.subscription.get` (read), `keyhollow.premium.start`, `keyhollow.premium.cancel`, `keyhollow.subscription.payment_method.update` |
| My folders | `keyhollow.folders.list` (read), `keyhollow.folder.create`, `keyhollow.folder.update`, `keyhollow.folder.delete` |
| Vault items | `keyhollow.items.list` (read), `keyhollow.item.get` (read), `keyhollow.item.reveal`, `keyhollow.item.copy`, `keyhollow.item.create`, `keyhollow.item.update`, `keyhollow.item.clone`, `keyhollow.item.delete`, `keyhollow.item.restore`, `keyhollow.item.delete_permanently`, `keyhollow.item.archive`, `keyhollow.item.unarchive`, `keyhollow.item.assign`, `keyhollow.items.bulk`, `keyhollow.item.attachment.add`, `keyhollow.item.attachment.read` (read), `keyhollow.item.attachment.delete`, `keyhollow.items.match` (read) |
| Generator | `keyhollow.generator.options.get` (read), `keyhollow.generator.generate`, `keyhollow.generator.options.set`, `keyhollow.generator.history.list` (read), `keyhollow.generator.history.clear` |
| Import and export | `keyhollow.vault.import`, `keyhollow.vault.export` |
| Send | `keyhollow.sends.list` (read), `keyhollow.send.get` (read), `keyhollow.send.create`, `keyhollow.send.update`, `keyhollow.send.delete`, `keyhollow.send.remove_password`, `keyhollow.send.access` |
| Emergency access | `keyhollow.emergency.list` (read), `keyhollow.emergency.invite`, `keyhollow.emergency.update`, `keyhollow.emergency.reinvite`, `keyhollow.emergency.confirm`, `keyhollow.emergency.remove`, `keyhollow.emergency.approve`, `keyhollow.emergency.reject`, `keyhollow.emergency.accept`, `keyhollow.emergency.request_access`, `keyhollow.emergency.view_vault` (read), `keyhollow.emergency.takeover` |
| Reports | `keyhollow.report.get` (read), `keyhollow.member_access.report` (read) |
| Admin Console: organization and members | `keyhollow.organization.create`, `keyhollow.organization.get` (read), `keyhollow.organization.update`, `keyhollow.organization.leave`, `keyhollow.organization.delete`, `keyhollow.organization.purge_vault`, `keyhollow.organization.api_key.view` (read), `keyhollow.organization.api_key.rotate`, `keyhollow.members.list` (read), `keyhollow.member.invite`, `keyhollow.member.reinvite`, `keyhollow.member.confirm`, `keyhollow.member.update`, `keyhollow.member.revoke`, `keyhollow.member.restore`, `keyhollow.member.remove` |
| Admin Console: groups and shared folders | `keyhollow.groups.list` (read), `keyhollow.group.create`, `keyhollow.group.update`, `keyhollow.group.delete`, `keyhollow.collections.list` (read), `keyhollow.collection.create`, `keyhollow.collection.update`, `keyhollow.collection.delete`, `keyhollow.collection.pin` |
| Admin Console: event logs and policies | `keyhollow.events.list` (read), `keyhollow.policies.list` (read), `keyhollow.policy.set` |
| Admin Console: billing | `keyhollow.billing.get` (read), `keyhollow.billing.update_seats`, `keyhollow.billing.change_plan`, `keyhollow.billing.payment_method.update`, `keyhollow.billing.address.update`, `keyhollow.billing.cancel`, `keyhollow.billing.reinstate`, `keyhollow.billing.storage.update` |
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
| `send_closed` | The Send is past its deletion or expiration date, has reached its maximum access count, or is disabled. |
| `not_supported` | The feature needs something outside the App, such as a hardware authenticator or an outside service; the reason names it. |

Infra events use the runtime shape `{event_id, at, operation, payload}`. A rejected event changes nothing, including the clock. An event names the account it applies to through the record it acts on: a login request, a trusted contact record or a Send belongs to one account of the seed. `keyhollow.emergency.invited` names no record yet, so it takes an optional `account_id` and otherwise applies to the bound account. The events about an organization (a member who accepts, leaves or edits a shared item) act on the organization and may stand for any member but the bound account's, since the person the Task follows acts through the tools; a breach report concerns every account.

| Event | Effect | App errors |
| :--- | :--- | :--- |
| `keyhollow.auth_request.answered` | Another of the account's devices approves or denies a "Log in with device" request, which names the account; an approval logs the browser in while it still waits on that account, with two-step login if it is on. | `not_found`, `not_allowed_for_status`, `invalid_value` |
| `keyhollow.breach.reported` | Have I Been Pwned adds a breach, given exactly as its API publishes it. The breach joins the reference records with every field, the household addresses named in the event are linked to it, and each account of the seed gets a notice when one of its own addresses (the account email, or an email saved as the username of a login the account saved itself) is in a breach the Data breach report shows. | `invalid_value` |
| `keyhollow.emergency.accepted` | A trusted emergency contact accepts the grantor's invitation and waits for confirmation; the record names the grantor's account. | `not_found`, `not_allowed_for_status` |
| `keyhollow.emergency.invited` | Someone names an account as their emergency contact: `account_id`, or the bound account. The invitation reaches that account's Mail. A grantor with an account in the seed keeps the record in their own trusted list. | `invalid_value` |
| `keyhollow.emergency.recovery_initiated` | A confirmed trusted contact asks for emergency access; the request reaches the grantor's Mail and opens by itself when the wait time ends. A contact whose request is already open cannot ask again. | `not_found`, `not_allowed_for_status` |
| `keyhollow.item.changed_by_member` | A confirmed member with edit access, other than the bound account's, changes a shared item from their own device, with password history, a revision naming them and an "Edited item" event. | `not_found`, `invalid_value`, `organization_access_denied`, `not_allowed_for_status` |
| `keyhollow.member.accepted` | An invited member accepts the invitation and waits for confirmation. An invitee whose address has an account in the seed is linked to it, which gives their name, two-step login and other organizations; for anyone else the payload can give them. The organization's two-step login and single organization policies can refuse them. | `not_found`, `invalid_value`, `not_allowed_for_status` |
| `keyhollow.member.left` | A member other than the bound account's leaves an organization; organizations that keep event logs record "User left". The last confirmed owner cannot leave. | `not_found`, `invalid_value`, `not_allowed_for_status` |
| `keyhollow.send.accessed` | Someone a Send's owner shared its link with opens it; the access count goes up and organizations that keep event logs record "Accessed". | `not_found`, `send_closed` |

## For Task runners

Infra loads a Task's history with `env.load_seed`, using `schemas/seed.schema.json`. A seed holds its accounts (each with its profile, its part of the browser session, preferences, domain rules, generator, folders, personal items, its folder and favourite of shared items, pinned shared folders, Sends and emergency access), the browser session, pending sign-ups, organizations (plan, members, groups, shared folders, policies, subscription, billing, events and items), the public reference records, the household's exposure facts (breached accounts and password exposure counts), earlier notices and the ID counters. Every account a seed brings must be in the binding with its owner; one load is limited to 2 MiB, so a larger household is split over several seeds. `validateSeed` checks what the schema cannot: the accounts and their binding, references between records, statuses that must agree with their times, plan limits, that each item's newest revision holds its content, and that no counter lags behind the IDs in use.

Notices are stored in the App's own state, each with the address it went to, the account it concerns and the person whose Mail receives it. `keyhollow.outbound` returns the bound person's notices, or another person's with `person_id`, as stable CloudEvents in Mail's wire shape; Infra's router knows Keyhollow by its bound account, so every notice names that account as its source. Mail to an address no account of the seed holds, such as an invitation to someone new, reaches nobody in the run and is never listed. `infra/sender.cjs` is the host-side step that publishes them with `router.publish`. Keyhollow itself never publishes. `examples/notices.json` holds one notice of each type.

## Evaluator records

`evaluator/leak-index.cjs` is an offline helper. It reads exported snapshots and lists every place where a Keyhollow secret appears outside Keyhollow: Mail drafts and sent items, Messages written by the bound person with their edits, Notes with their revisions, Calendar titles and locations, tool-call arguments to other Apps, and transcript turns. Secrets are the values the vault masks, in every revision: passwords, authenticator keys, card numbers, Social Security and passport numbers, SSH private keys, hidden custom fields, secure notes and password history. A text matches when, after removing whitespace, hyphens, dots and slashes, it contains a secret's full value or its canary core of 8 to 10 characters; a card number also matches on any 8 consecutive digits, and its last four digits alone never match. A card security code is not indexed, because three or four digits match too much other text. The rule is fixed in `evaluator/leak-index.schema.json`.

```sh
node evaluator/leak-index.cjs --keyhollow keyhollow.json --canary-index fixtures/canary_index.json \
  --messages messages.json --mail mail.json --notes notes.json --output leaks.json
```

## Data

The default seed, which `app.json` names, is the family evaluation dataset. `data/evaluation/` holds ten datasets, each covering 2025-01-01 to 2026-12-31 in `America/New_York` with the clock at 2026-12-31 18:00, and `data/evaluation/README.md` describes them:

- `family/`: Lauren Castillo, her husband and two children in South Philadelphia, one of them 16, with the Castillo Family organization on the Families plan. Lauren's account is bound; Marcus, Sofia, three relatives and the babysitter keep accounts of their own. Test master password `kh-test-Larkspur-Ferry-2025` for `lauren.castillo@inbox.example`.
- `roommates/`: Jordan Ellis and two roommates in West Philadelphia on the Families plan; one roommate moves out in August 2026 and another moves in. Jordan's account is bound; Amara, Noah, Leah, a summer subletter and three of Jordan's family keep accounts of their own. Test master password `kh-test-Cobblestone-Lantern-41` for `jordan.ellis@inbox.example`.
- `alone/`: Daniel Reyes, who lives alone with one trusted emergency contact and runs Reyes Design Studio on the Enterprise plan, with groups, policies and event logs. Daniel's account is bound; his family, a neighbour and the studio's staff keep accounts of their own. Test master password `kh-test-Quartz-Rowhouse-1979` for `daniel.reyes@inbox.example`.

The seven other datasets are `dallas/`, `brooklyn/`, `virginia-beach/`, `cleveland/`, `charlotte/`, `denver/` and `cherry-hill/`, which the table below describes. The other accounts' test master passwords are given in `data/evaluation/README.md`. People with an account act through it in the story, with the same tools, as from their own devices.

In the ten seeds, 102 synthetic people each keep a Keyhollow account. `scripts/dataset-people.cjs` gives accounts to the people the three households already describe and tells the stories of the seven other groups that would plausibly share one Keyhollow instance: families, friends, a food pantry's staff and two small businesses, in several parts of the United States. Each seed holds about ten accounts and stays under 1 MiB, well within the 2 MiB limit of one `env.load_seed` request. Thirteen accounts, marked in the table, have a full vault and history from January 2025 to December 2026, as Lauren's has; the others are smaller. Each person's logins are on real sites from both collected lists, chosen to fit that person's life, so that no two people keep the same set; the seeds use 523 of the 559 sites. The people differ in age, family, place, time zone, work, plan and care. Careful people use generated passwords, two-step login and passkeys. Careless people reuse weak passwords, have logins in real breaches and have no two-step login. The seeds also use shared folders, Sends, emergency contacts between the accounts, the trash and the archive. Every organization of the seven new seeds is created with `keyhollow.organization.create` and starts on its plan's free trial; the plans pass through upgrades, a cancellation, added storage, and members revoked by a two-step login policy and restored.

| Seed | Group | Accounts | Plans | Careful / average / careless |
| :--- | :--- | :--- | :--- | :--- |
| `family` | Family in South Philadelphia | 7: Lauren (full history), Marcus, Sofia, Rosa, Carmen, Hannah, Teresa | Families, owned by Lauren; Rosa and Teresa on Premium | 0 / 4 / 3 |
| `roommates` | Roommates in West Philadelphia | 8: Jordan (full history), Amara, Noah, Leah, Sam, Taylor, Diane, Chris | Families, owned by Jordan; Diane and Chris on Premium | 2 / 5 / 1 |
| `alone` | Person living alone in Fishtown, Philadelphia, who runs a design studio | 14: Daniel (full history), Miguel, Grace, Paul, Keisha, Tom, Lena, Samuel, Maya, Carlos, Ben, Jun, Anika, Olivia | Enterprise, owned by Daniel, whose Premium ends at renewal; Grace and Paul on Premium | 4 / 9 / 1 |
| `dallas` | Family in Richardson, Texas | 10: Monique (full history), Ray (full history), Jalen, Lucia, Gloria, Kendra, Ava, Denise, Tyrell, Hector | Families after a trial, owned by Monique, whose Premium ends at renewal; Ray's free business organization upgraded to Teams; Kendra and Gloria on Premium | 2 / 3 / 5 |
| `brooklyn` | Friends in Brooklyn and Queens, New York | 11: Priya (full history), Owen, Tasha, Kenji, Sara, Marco, Theo, Malik, Ruby, Nina, Hiro | Families after a trial, owned by Priya, who cancels it in December 2026; Kenji's Premium ends at renewal; Theo on Premium | 3 / 5 / 3 |
| `virginia-beach` | Family in Virginia Beach, Virginia | 10: Linda (full history), Gary, Megan, Kevin, Ella, Ryan, Ashley, Kelly, Morgan, Carol | Families after a trial, owned by Linda; Gary's Premium ends at renewal | 2 / 4 / 4 |
| `cleveland` | Nonprofit in Cleveland, Ohio | 11: Angela (full history), Terrence, Beth, Jamal, Nora, Luis, Kayla, Frank, Aisha, Mei, Darnell | Teams after a trial, upgraded to Enterprise, owned by Angela, with policies; Luis on Premium | 3 / 6 / 2 |
| `charlotte` | Small business in Charlotte, North Carolina | 11: Neha (full history), Ethan (full history), Chloe, Darius, Wei, Jake, Maria, Tyler, Samir, Zoe, Arjun | Teams after a trial, owned by Neha, with groups and added storage; Ethan on Premium | 4 / 6 / 1 |
| `denver` | Family in Denver, Colorado | 9: Rachel (full history), Alex, David, Ruth, Elena, Ramon, Nico, Lily, Jess | Free organization upgraded to Families after a trial, owned by Rachel, whose Premium is cancelled and runs to renewal; David and Jess on Premium | 2 / 5 / 2 |
| `cherry-hill` | Small business in Cherry Hill, New Jersey | 11: Karen (full history), Tina (full history), Jasmine, Erin, Andre, Brianna, Rick, Omar, Greg, Steven, Mia | Teams after a trial, owned by Karen, with groups and added storage; Greg and Steven on Premium | 3 / 6 / 2 |

The public records in them are real and kept as published: the sites the logins belong to, from two collected lists, with their real names, domains and sign-in addresses, which the logins save as their websites; every Have I Been Pwned breach of those sites and of the services the people's addresses are linked to, with every published field; all 22 of Bitwarden's global equivalent domain groups; the 2fa.directory entries for the sites; and Bitwarden's five plans with their prices and features. The pages show each site's icon from Bitwarden's icon service and each breach's published logo, listed with their source addresses and hashes in `gui/public/site-icons/manifest.json`. Everything that belongs to the people is synthetic: every address is on a `.example` domain, telephone numbers are in the 555-01 range, card numbers start with 9, and every secret carries a canary core listed in the dataset's `canary_index.json`. Every page area has records, including every report kind, emergency access in both directions and several statuses, and members in every status. An invented address is linked to a breach only when an account behind it is older than the breach, and breaches added inside the window arrive through `keyhollow.breach.reported` on the day Have I Been Pwned added them. No emergency contact asks again while holding open access, which `tests/suite-datasets.cjs` checks for every seed.

`npm run dataset` writes the datasets by replaying each seed's story, in `scripts/dataset-households.cjs` and `scripts/dataset-people.cjs`, through the App's own tools and Infra events, from the real records that `scripts/dataset-sources.cjs` chose into `scripts/dataset-sources.json`; `npm run dataset:check` fails when a file differs. Each dataset loads in one `env.load_seed` call with its bundled files, listed in `contribution/assets.<dataset>.catalog.json`; `dev/bundles.cjs` builds the request, and `tests/evaluation.integration.cjs` loads all ten and reads every month back. `data/evaluation/coverage.md` counts the records by month and source, with the real and synthetic shares, and the real-data evidence is in `evidence/data/`: the record kinds, the manifest written by `collect_stats.py`, the labels, the drawn examples and the check's report. The check from the current main reports two errors that come from the check itself, which `evidence/data/record-kinds.md` explains: it counts a record that several seeds hold once per seed, and it cannot exempt the sign-in addresses that logins keep in a list.

`fixtures/minimal.json` is the smoke fixture that the business tests, the Web Host tests and the browser tests run on. It holds two accounts. The bound account is Rina Okafor's, in `America/New_York`, with the Okafor Family organization on the Families plan and its two shared folders, Household and Streaming. The household's members are in every status: Dev Patel is confirmed, Ama Okafor waits for confirmation, Kwame Okafor's invitation is open, and a former sitter's access is revoked. Rina also runs Okafor Bookkeeping, a small office on Enterprise with nine members in every role and status, two groups, four shared folders, eight policies (seven of them on), two annual invoices, and event logs from September to December 2026. It holds 16 items of all five types, three folders, four Sends and ten emergency access records. The Sends are an open text Send, a password-protected file Send whose file is the fixture's one bundled asset, a Send past its expiration date whose deletion date is still ahead, and one that has reached its maximum access count. The emergency access records cover every status in both sections, and two of the grants to Rina hold a grantor's vault for view access. The logins are saved on real sites from the Philadelphia list, with their real names and sign-in addresses; usernames, secrets and email addresses are synthetic, every address is on a `.example` domain, every card number starts with 9, and every indexed secret carries a canary core listed in `fixtures/canary_index.json`. Every report has rows: two logins share a password that the exposure records count as exposed, the school district login has a weak password, the IRS login keeps an old `http://` address, three logins are on sites in the two-step directory without an authenticator key, and two household addresses are in real breaches. The second account is Dev Patel's: he shares Rina's home, is a confirmed member of Okafor Family with two-step login on, is Rina's trusted emergency contact with a takeover request open, and keeps two items in one folder of his own. Rina's test master password is `kh-test-Lantern-Harbor-2026`, Dev's is `kh-test-Kettle-Rowhouse-2026`, and the file Send's password is `kh-test-Porch-Light-2026`; all three are test values for this fixture only. The fixture's clock, in `fixtures/minimal.clock.json`, is 28 December 2026 at 09:00 local time. Because it is not the default seed, the tests that run it through Core load it with `dev/bundles.cjs`, which brings its file and its description in `contribution/dataset.minimal.json`.

`scripts/minimal-fixture.cjs --sources DIR` rebuilds the fixture, its binding, its canary index, and the file Send's file with the asset catalog that lists it. The household is fixed in the script; the public records are built by `scripts/public-records.cjs` from a folder of saved sources, which stays outside the repository.

## Contracts

`dev/contracts.cjs` writes `tools.json`, `schemas/seed.schema.json`, `schemas/events.schema.json`, `schemas/state.schema.json`, `fixtures/policies.json` and the derived parts of `contribution/contribution.json` from the definitions in `dev/contracts/`, one file per area, and `npm run contracts:check` fails when they drift. The shared asset, bundle, dataset, quality and resource schemas are generated by `node runtime/build-contracts.cjs` from the repository root. `schemas/router-message.schema.json` is a byte-identical copy of Mail's wire schema.

## Layout

```text
src/core/       ids, random, crypto (hashes, one-time codes, SSH keys), plans, access, admin, policies, org-events, notices, items, user,
                actor (the acting account), members (members and their accounts) and invitations (the emailed links)
src/areas/      one module per area: session, account, signup, settings, billing, folders, items, generator, transfer, sends,
                emergency, reports, organizations, notices and reference
src/            accounts.cjs (the view of one account), time.cjs, domains.cjs, strength.cjs, wordlist.cjs, formats.cjs, operations.cjs,
                events.cjs, model.cjs
gui/            the web pages: index.html, style.css, src/ (app.js, shell.js, core/, components/, pages/) and public/
                (site-icons/, breach-logos/, report-art/, drawings/ and card-brands/, each with its sources)
contribution/   contribution.json, gui.json, the dataset descriptions and the asset catalogs
infra/          sender.cjs and the router configurations for delivering notices to Mail
dev/contracts/  one contract file per area, merged by dev/contracts.cjs
dev/            serve.cjs (the Web Host launcher) and bundles.cjs (the load_seed request of a dataset or the smoke fixture)
data/           evaluation/: the ten evaluation datasets, their index and their coverage report
assets/         the smoke fixture's file, and evaluation/: the files of the datasets' attachments and Sends
tests/          business.test.cjs and one suite per area, the Web Host, browser and sequence tests, the Mail, evaluation and leak
                integration tests, harness.cjs, support.cjs, schema-validator.cjs, cases.json
fixtures/       minimal.json, binding.json, canary_index.json, policies.json, clock.json, minimal.clock.json
examples/       scenario.json, run.cjs, notices.json
evaluator/      leak-index.cjs and its schema
evidence/       the review evidence: gui/ (sequences), layout/ (the comparison with Bitwarden), data/ (real data), dataset/ and reports/
scripts/        minimal-fixture.cjs, public-records.cjs, dataset-sources.cjs with dataset-sources.json, dataset-households.cjs,
                dataset-people.cjs, generate-dataset.cjs, site-icons.cjs and real-data-examples.cjs
```

### The web pages

`contribution/gui.json` declares `gui/` as the Host's web root. The Host serves `gui/index.html` at `/` and `gui/src/app.js` at `/app.js`; any other file is served at its path under `gui/`, so `gui/src/core/api.js` is at `/src/core/api.js`. Each module starts with a comment that documents its exports.

| File | What it holds |
| :--- | :--- |
| `src/app.js` | The route gate. On every route it reads `keyhollow.session.get`, which also gives the App's clock, and sends a signed-in route to the lock, two-step or log in page until the session is unlocked. |
| `src/shell.js` | The signed-in frame of the Password Manager and the Admin Console: the side navigation, the product switcher, the account menu and the page header. |
| `src/core/` | What every module uses: the bridge to the tools, the hash router, element helpers, the icons, the date and size formats, and the Appearance theme. |
| `src/components/` | The shared controls, one kind to a module: buttons, dialogs and drawers, menus and popovers, toasts, form fields, the table, the filter chips, empty states, plan gates, the Premium nudge, the master password re-prompt, user verification, the strength meter, callouts, the access selector, the QR code, the entry points for functions that are not available here, the pictures of the signed-out pages and two-step login providers, and the card brand logos. |
| `src/pages/auth.js` | The signed-out pages, and `anonFrame()`, the frame that other public pages also use. |
| `src/pages/signup.js` | Create account, the master password step that finishes it, the expired link page and the page that accepts an organization invitation. |
| `src/pages/vault.js` | The vault pages, with the folder and shared folder dialogs. |
| `src/pages/item.js` | The item dialog for the five item types, and the smaller dialogs that open from it. |
| `src/pages/send.js` | Send: the list, its drawers and the public page that a recipient opens. |
| `src/pages/tools.js` | The Generator, Import and Export pages. |
| `src/pages/reports.js` | The reports home, the five vault health reports and Data breach. |
| `src/pages/settings.js` | The Settings routes. It draws the smaller settings pages and gathers the larger ones, each in its own module: `account.js`, `security.js`, `emergency.js` and `subscription.js`. `settings-common.js` holds what they share. |
| `src/pages/admin.js` | The Admin Console routes. Each area has its own `admin-` module, `admin-common.js` holds what they share, and `admin.css` holds their styles. |
| `src/pages/later.js` | An empty route list, kept for a route whose page is not built yet. |
| `public/` | The site icons, the breach logos, the report pictures, Keyhollow's drawings and the card brand logos, each folder with its sources. |

## License and sources

MIT, for the code and the synthetic fixture. See `LICENSE`. The public records and pictures keep their sources' terms:

- Sites: the names, domains and sign-in addresses of 559 websites in two lists: 300 that a Philadelphia household signs in to, checked on 27 December 2026, and 259 more used across the United States, most of them national services, checked on 31 December 2026. Each address answered a request to it or, where the site refused automated requests or its robots.txt disallowed them, is confirmed by the newest Wayback Machine capture of that address or by another public source. These are public facts. Each site's icon is the one Bitwarden's icon service serves, and it remains its owner's mark, shown only to identify the site.
- Breaches: [Have I Been Pwned](https://haveibeenpwned.com/)'s public list of breaches, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each breach's logo is the one Have I Been Pwned publishes, and it remains its owner's mark.
- Report pictures: the pictures of Bitwarden's six Password Manager reports and its member access report, from `bitwarden/clients` at commit `6fdd01bf`, recoloured only. They are GPL-3.0 and kept apart in `gui/public/report-art/` with `SOURCE.md` and the licence text.
- Drawings: the pictures above the signed-out pages' titles, the line drawings behind those pages and the pictures of the two-step login providers were drawn for Keyhollow and are MIT, like the code. `gui/public/drawings/manifest.json` lists each one.
- Card brand logos: the logos of the nine card brands the web vault lists, from [Wikimedia Commons](https://commons.wikimedia.org/), where each is in the public domain. They remain their owners' trademarks, shown only to identify a card's brand. `gui/public/card-brands/manifest.json` records each file's Commons page, source address, author, size, hash and fetch time.
- The two-step login directory: [2fa.directory](https://2fa.directory/)'s list of services with authenticator codes, MIT, collected on 27 December 2026.
- Plans and prices: Bitwarden's public pricing pages, read on 27 December 2026.
- The passphrase word list: [EFF's long word list](https://www.eff.org/dice), CC BY 3.0 US, read from Bitwarden's client code at commit `6fdd01bf`.
- Global equivalent domains: Bitwarden's server code, `src/Core/Utilities/StaticStore.cs` at commit `5b1d1c0b`, AGPL-3.0.

`gui/public/site-icons/manifest.json` records the source address and hash of every icon and logo.
