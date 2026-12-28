# Record kinds: Keyhollow, mirroring the Bitwarden web vault

Collected: 300 Philadelphia sign-in sites on 2026-12-27; Have I Been Pwned's public list of breaches on 2026-12-14; the 2fa.directory list, Bitwarden's equivalent domain groups and Bitwarden's pricing pages on 2026-12-27. Seeds: `data/evaluation/family/seed.json` (the default seed), `data/evaluation/roommates/seed.json` and `data/evaluation/alone/seed.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: `America/New_York`. Every seed's clock is 2026-12-31T18:00:00-05:00.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Sites (`sites`) | yes | no | `sites-philadelphia`, each site's own sign-in address | 300 | 223 distinct, 322 rows | 322 / 0 / 0 / 0 | |
| Breaches (`breaches`) | yes | no | `hibp-breaches`, https://haveibeenpwned.com/api/v3/breaches | 1,062 | 53 distinct, 99 rows | 99 / 0 / 0 / 0 | |
| Two-step directory entries (`two_step_directory`) | yes | no | `2fa-directory`, https://api.2fa.directory/v3/totp.json | 1,295 | 59 distinct, 106 rows | 106 / 0 / 0 / 0 | |
| Equivalent domain groups (`equivalent_domains`) | yes | no | `bitwarden-server`, `StaticStore.cs` in bitwarden/server at 5b1d1c0b | 22 | 22 in each seed | 66 / 0 / 0 / 0 | |
| Plans (`plans`) | yes | yes | `bitwarden-pricing`, https://bitwarden.com/pricing/ | 5 | 5 in each seed | 15 / 0 / 0 / 0 | |
| Vault items and their revisions (`items`) | no | no | | | 354 | 0 / 0 / 0 / 354 | a household's vault items and their secrets exist only inside its account |
| Folders (`folders`) | no | no | | | 20 | 0 / 0 / 0 / 20 | the account holder's own folders |
| Sends (`sends`) | no | no | | | 16 | 0 / 0 / 0 / 16 | Sends the account holder created, with their own texts and files |
| Emergency access, both sections (`trusted_contacts`, `granted_access`) | no | no | | | 12 | 0 / 0 / 0 / 12 | the account holder's emergency access exists only inside the account |
| Organizations with members, shared folders, groups, policies, billing and event logs (`organizations`) | no | no | | | 3 | 0 / 0 / 0 / 3 | the household's organization and its history exist only inside the account |
| Devices, generator history and notices (`devices`, `generator_history`, `notices`) | no | no | | | 13, 546, 78 | 0 / 0 / 0 / 637 | the account holder's own devices, generated values and messages |
| Breached accounts and password exposures (`breached_accounts`, `password_exposures`) | no | no | | | 8, 8 | 0 / 0 / 0 / 16 | which invented addresses are in which real breach, and how often invented passwords appear in the password list |

The three seeds hold some of the same public records: every seed holds all 22 equivalent domain groups and all five plans, and the households share many sites, such as Amazon. "In the seed" gives both the distinct records and the rows across the three seeds. Members, shared folders, groups, policies, billing and event logs sit inside each organization, so the manifest counts them with `organizations`; `data/evaluation/coverage.md` counts each of them by month.

Local collection, per record kind: the counts by source and by month, pages, raw files and their total size, collection dates and the SHA-256 of the sorted raw file list are in `real-data.json`, written by `collect_stats.py` from the author's raw folder and the parsed file `scripts/dataset-sources.cjs --parsed` writes there. A breach counts in the month Have I Been Pwned added it; the other kinds count in their collection month. The raw folder stays on the author's machine.

Public business facts are declared in `public_fields`: each site's name, category, domain and sign-in address; each breach's name, title, domain, description, logo address, attribution and disclosure address; each directory entry's name, domain and its documentation, recovery and service addresses and notes; each equivalent domain group's name; each plan's name. `identifying_fields` is empty in every kind, because no record holds a non-public identifier; the contributor's scan therefore searched zero terms. Breach descriptions and directory notes are shipped as published under their licences (CC BY 4.0 and MIT, `text_policy: licensed`); a plan's features are the short feature names on its card (`facts-only`). The pages show each site's icon as Bitwarden's icon service serves it and each breach's logo as Have I Been Pwned publishes it; `gui/public/site-icons/manifest.json` records each picture's source address and hash.

Each label is keyed by the record's ID, as the check reads them. A site, a breach and a two-step entry can share a name (Dropbox is all three), so two-step entries are labelled by their domain and equivalent domain groups by Bitwarden's type number, the `id_field` the manifest names for those kinds.

How the seed was chosen from the local collection: `scripts/dataset-sources.cjs` chooses, per household, the sites its logins, its people's other accounts and the vaults it may view in an emergency belong to, with at least five rows per site category across the three seeds; every Have I Been Pwned breach whose domain is one of those sites' domains or shares a Bitwarden global equivalent domain group with one, and the breaches of other services that the household's invented addresses are linked to; the two-step directory entries the Inactive two-step login report finds for its logins; every equivalent domain group; and every plan. An address is linked to a breach only when an account behind it is older than the breach. Every record keeps its fields as published. The selection is written to `scripts/dataset-sources.json`, which the generator reads.

The product's own count for the same query: 1,062 breaches on Have I Been Pwned's list (2026-12-14), which the Data breach report reads; 1,295 services on 2fa.directory's authenticator list (2026-12-27), which the Inactive two-step login report reads; 22 global equivalent domain groups in Bitwarden's server code, which Domain rules lists; five plans on Bitwarden's pricing pages. Bitwarden publishes no list of sites, so the count beside the seeds' sites is the collected list of 300.

Advisory notes and exceptions: every public kind is fully real in every month. The seeds hold almost no sensitive breaches (0% against 9% of the list), because the breaches of the households' sites and linked services are mainstream services; the two-step entries over-represent banking, retail, health and government services and leave out cryptocurrency, hosting and domain services, which no household uses. Plans are time-sensitive and were collected four days before the clock.

The check's two evidence errors at this commit come from the check itself, not from the records:

- It compares the real rows of all seeds with the local collection, so a record that two or three seeds hold counts two or three times: 322 site rows against 300 collected sites, 66 group rows against 22 groups, and 15 plan rows against 5 plans. Counted once each, the seeds hold 223 sites, 22 groups and 5 plans.
- Its scan cannot exempt a public value inside a list. Each login keeps its websites in `login.uris`, so the 1,288 saved websites it reports (in the items, their revisions and the vaults shown in an emergency) are each an exact copy of a seeded site's `login_url`. The manifest declares them in `public_references` with list paths (`login.uris[].uri`), which the check ignores today; `tests/suite-datasets.cjs` checks that every saved website is a seeded sign-in address or an address on the household's own computer (`http://localhost`). A copy of the check that reads list paths and counts each real record once passes on these seeds.

The full-window coverage is in `../../data/evaluation/coverage.md`, and the loading evidence is in `../dataset/readback.json`.
