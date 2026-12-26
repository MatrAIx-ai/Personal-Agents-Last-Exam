# Record kinds: Keyhollow, mirroring the Bitwarden web vault

Collected: Have I Been Pwned's public list of breaches on 2026-12-14, and the public page of each breach drawn into a dataset. Seed: `data/evaluation/family/seed.json`, `data/evaluation/roommates/seed.json` and `data/evaluation/alone/seed.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: `America/New_York`. Every seed's clock is 2026-12-31T18:00:00-05:00.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Breach reports (`breaches`) | yes | no | `hibp-breaches`, https://haveibeenpwned.com/api/v3/breaches | 1,062 | 19 | 19 / 0 / 0 / 0 | |
| Members and their status history (`members`) | no | no | | | 15 | 0 / 0 / 0 / 15 | a household's own membership exists only inside its account |
| Vaults and access history (`vaults`) | no | no | | | 17 | 0 / 0 / 0 / 17 | shared vaults and who may see them exist only inside the account |
| Items and their revisions (`items`) | no | no | | | 406 items, 1,527 revisions | 0 / 0 / 0 / 406 | vault contents are private secrets, and none of the author's real passwords may appear |
| Share links and their views (`links`, `link_views`) | no | no | | | 35 links, 41 views | 0 / 0 / 0 / 76 | links and their recipients exist only inside the account |
| Reveals (`reveals`) | no | no | | | 155 | 0 / 0 / 0 / 155 | each reveal records a member's private purpose |
| Emergency arrangements and requests (`emergency`) | no | no | | | 6 arrangements, 12 requests | 0 / 0 / 0 / 18 | trusted contacts and their requests exist only inside the account |
| Activity rows (`activity`) | no | no | | | 1,716 | 0 / 0 / 0 / 1,716 | the organization's own history, derived from the records above |
| Notices (`notices`) | no | no | | | 78 | 0 / 0 / 0 / 78 | messages to the bound member about the records above |

Local collection, per record kind: the counts by source and by month, pages, raw files and their total size, collection dates and the SHA-256 of the sorted raw file list are in `real-data.json`, written by `collect_stats.py`. The raw list and pages name real sites, so they stay on the author's machine.

Leak scan: `collect_stats.py` searches the three seeds for every breach's name, title and domain from the whole list, and runs with `--min-term 6`. Names shorter than six characters are therefore matched as whole words, because several are parts of ordinary words or of invented names in the seeds. Names and titles of one or two letters are left out, because such tokens occur in random passwords; their domains are still searched.

How the seed was chosen from the local collection: the candidates are the breaches that occurred on or after 2025-01-01 and were added to the list by the dataset clock, leaving out entries flagged fabricated, spam list, malware, stealer log, sensitive or retired; `scripts/breach-sources.cjs` writes their dates and data types, and nothing else, to `scripts/breach-candidates.json`. Each household story has six or seven breach slots with a report month and whether the breach exposes passwords. `scripts/generate-dataset.cjs` fills each slot with the unused candidate nearest to that month that matches on passwords, with at most one breach per month in a dataset, no breach in two datasets and ties broken by the fixed seed. Each record keeps the breach date, the time the breach was added to the list (as the report time, in `America/New_York`) and the data types as published, written in lowercase with underscores. Its site becomes the story's invented `.example` site, and its source label is "Have I Been Pwned".

The product's own count for the same query: not applicable, since the Bitwarden web vault does not list breaches. Have I Been Pwned listed 1,062 breaches on 2026-12-14, and 139 of them meet the candidate rule.

Advisory notes and exceptions: breach reports are real in every month that has one. The seeds hold a larger share of breaches that exposed passwords (13 of 19) than the candidates (23 of 139), because each story needs logins that a breach exposes. Every other kind is private and synthetic, as the plan states. The full-window coverage is in `../../data/evaluation/coverage.md`, and the loading evidence is in `../dataset/readback.json`.
