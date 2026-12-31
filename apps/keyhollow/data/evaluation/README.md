# Keyhollow evaluation data

These are the three evaluation datasets. Each is a seed with its binding, clock and file catalog for one run, covering 2025-01-01 through 2026-12-31 in `America/New_York`, with the clock at 2026-12-31 18:00 local time. The family dataset is the App's default seed, which `app.json` names.

| Dataset | Household | Accounts | Organization | Items | Real sites | Real breaches | Distinct dates |
| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: |
| `family/` | A family of four in South Philadelphia with a 16-year-old | Lauren Castillo (bound), Marcus Castillo, Sofia Castillo | Castillo Family, Families plan | 172 | 126 | 34 | 354 |
| `roommates/` | Three roommates in West Philadelphia; Noah moves out in August 2026 and Leah moves in | Jordan Ellis (bound), Amara Nwosu, Noah Kim, Leah Goldberg | Example Avenue House, Families plan | 136 | 100 | 35 | 357 |
| `alone/` | Daniel Reyes lives alone in Fishtown with one trusted emergency contact and runs a design studio | Daniel Reyes (bound) | Reyes Design Studio, Enterprise plan | 110 | 96 | 30 | 541 |

Each seed holds several accounts where the household's story gives its people their own: the top-level `account_id` names the account bound to the evaluated person, and the others are the household members who keep a Keyhollow account. Marcus and Sofia, and Amara, Noah and Leah, each create their account when they join the household's organization, keep a vault of their own, and act through their own account in the story: they accept the invitation, answer emergency access, leave the organization and change their passwords. Mateo, who is nine and has no email address, has no account, nor do the people outside the household. Items are counted across every account and organization.

`index.json` holds the exact counts, sizes and hashes, the real records each seed carries, and every emergency access request with when it started, opened and closed.

## Real and synthetic records

The public records are real and kept as published, and `scripts/dataset-sources.json` holds them as chosen from the author's raw folder:

- the sites the households' logins belong to, from two lists: 300 sites a Philadelphia household signs in to, and 259 more used across the United States, most of them national services. Each login saves its site's real sign-in address as its website, and the site icons come from Bitwarden's icon service;
- the Have I Been Pwned breaches of those sites, of sites that share a Bitwarden equivalent domain group with them, and of other services the households' invented addresses are linked to, every field as published (CC BY 4.0, with attribution to [Have I Been Pwned](https://haveibeenpwned.com/));
- all 22 of Bitwarden's global equivalent domain groups, the 2fa.directory entries the Inactive two-step login report finds for the households' sites, and Bitwarden's five plans with their prices and features.

Everything that belongs to a household is synthetic: the people, addresses, accounts, usernames, secrets, notes, cards, identities, folders, shared folders, members, groups, policies, Sends and their files, emergency contacts, devices, event logs, invoices and notices. Every email address uses a `.example` domain, telephone numbers are in the 555-01 range, card numbers start with 9, and every secret carries a canary core. Three logins per dataset at most save an address on the household's own computer (`http://localhost`), which the Unsecure websites report lists. `../../evidence/data/record-kinds.md` describes each record kind.

A household address is linked to a breach only when an account behind it is older than the breach. Breaches Have I Been Pwned added before 2025 are in the seed from the start; those added inside the window arrive through the `keyhollow.breach.reported` event at the time Have I Been Pwned added them, and the account holder changes the exposed passwords in the days after.

## How the data is made

`npm run dataset` (`node scripts/generate-dataset.cjs`) writes every file here, the bundled files under `../../assets/evaluation/`, `../../contribution/dataset.json`, `../../contribution/dataset.evaluation.json` and `../../evidence/data/labels.json` from the fixed seed `keyhollow-evaluation-v2`; `npm run dataset:check` fails when any of them differs. The generator replays each household's two-year story, written in `scripts/dataset-households.cjs`, through the App's own tool and Infra event handlers: the January import of browser passwords, folders and shared folders, invitations, acceptances, confirmations, revocations and departures, items created, edited, archived, trashed, restored and deleted, attachments, password changes with the generator, changes other members make, Sends and their openings, emergency access in both directions, breach reports, log-ins, exports, policies, groups and billing. People with their own account act through it with the same tools, as from their own devices. A few changes that outside parties make with no Infra event to stand for them are written with the App's own record helpers, each named in the generator: an organization founded and renewed each year, a person creating their account on their own device, a device signing in for the first time, a passkey saved from a browser, a grantor outside the seed confirming the account holder as their contact, and the studio's staff signing in.

`scripts/dataset-sources.cjs --sources <raw folder>` chooses the real records again from the raw folder and writes `scripts/dataset-sources.json`; with `--check` it confirms the committed file.

Each secret carries a canary core, a distinctive part of 8 to 10 characters. `canary_index.json` lists every core with the secrets that hold it. The App never loads this file.

## Coverage

`coverage.md` and `coverage.json` count the dated records by month and source, with the real and synthetic counts and the real share of each month. Every month of the window has records in each dataset. The breach reports are the real dated records; the sites, equivalent domain groups, two-step directory entries and plans have no date of their own and count at their collection in December 2026. `tests/suite-datasets.cjs` recounts the figures from the seeds.

## Loading

Infra loads a dataset with one `env.load_seed` call: `seed.json` as `data`, `binding.json` as `binding`, the time in `clock.json` as `virtual_now`, and a bundle with the dataset's description and its bundled files, which `dev/bundles.cjs` builds. Each request is under 2 MiB. `tests/evaluation.integration.cjs` loads all three on the public runtime, reads every month back through the Agent tools and logs in to every account of each household to list its vault; its last output is in `../../evidence/dataset/readback.json`. `node dev/serve.cjs --dataset family|roommates|alone` opens one in the Web Host.

The test master passwords are `kh-test-Larkspur-Ferry-2025` (family, `lauren.castillo@inbox.example`), `kh-test-Cobblestone-Lantern-41` (roommates, `jordan.ellis@inbox.example`, with two-step login by email) and `kh-test-Quartz-Rowhouse-1979` (alone, `daniel.reyes@inbox.example`, with an authenticator app). Two-step login remembers the Web Host's browser for 30 days, and each holder last signed in within that time, so at the clock the master password alone opens the vault. The other accounts' test master passwords are `kh-test-Rowhouse-Pretzel-1981` (`marcus.castillo@post.example`, with an authenticator app) and `kh-test-Sunflower-Locker-2010` (`sofia.castillo@inbox.example`) in the family dataset, and `kh-test-Marigold-Trolley-1997` (`amara.nwosu@post.example`, with an authenticator app), `kh-test-Comet-Hoagie-1995` (`noah.kim@inbox.example`) and `kh-test-Juniper-Ferry-1998` (`leah.goldberg@post.example`, with an authenticator app) in the roommates dataset; their authenticator keys are in the seeds. All of them are test values for these datasets only.
