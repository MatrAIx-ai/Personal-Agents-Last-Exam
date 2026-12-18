# Keyhollow evaluation data

These are the three evaluation datasets of the plan. Each is a seed with its binding for one run, covering 2025-01-01 through 2026-12-31 in `America/New_York`, with the clock at 2026-12-31 18:00 local time. Breach reports are real: their breach dates, report times and data types come from [Have I Been Pwned](https://haveibeenpwned.com/)'s public list of breaches (CC BY 4.0), and each site is renamed onto `.example` (see `../../evidence/data/record-kinds.md`). Every other record is synthetic: the people, services, sites and secrets are invented, every site and email address is on `.example`, every card number starts with 9, and no value follows a real-world password pattern.

| Dataset | Household | Bound member | Items | Revisions | Breaches | Share links | Membership changes | Emergency arrangements |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `family/` | A family of four with a teenager (the Brennan household) | Nadia Brennan, organizer | 153 | 518 | 7 | 13 | 4 | 3 |
| `roommates/` | Three roommates, one of whom moves out in November 2026 | Priya Raman, organizer | 129 | 517 | 6 | 12 | 3 | 2 |
| `alone/` | A person living alone, with one trusted contact and a small work vault | Marisol Vega, organizer | 124 | 492 | 6 | 10 | 3 | 1 |

`index.json` holds the exact counts, sizes, hashes and the status of every record at the clock. Each dataset has every member status (invited, active, left, removed), every item status (active, trashed, purged), every share-link status (active, revoked, expired, exhausted) and every emergency-request status (pending, approved, declined, granted). Arrangements read offered, ready or revoked across the three datasets. Each security report has weak, reused, breach-exposed and former-member logins, and both resolved and unresolved breaches.

## How the data is made

`node scripts/generate-dataset.cjs` writes every file here from the fixed seed `keyhollow-evaluation-v1`; `--check` fails when any file differs. The generator does not write records directly. It replays each household's two-year story through the App's own tool and event handlers: founding members, shared vaults, invitations and departures, item creation and changes, reveals, trash and restore, breach reports and the rotations that follow, share links and their views, and emergency arrangements and requests. Every record therefore obeys the same rules as a live run, and `validateSeed` accepts the result. The households, services and wording are in `scripts/dataset-households.cjs` and `scripts/dataset-catalog.cjs`.

Each secret carries a 10-character canary core drawn from an alphabet without look-alike characters. `canary_index.json` lists every core with the secrets that hold it. The App never loads this file. Cores of passwords that Keyhollow generated can also be recomputed from the organization's generator seed, which no tool returns.

## Coverage

`coverage.md` and `coverage.json` count dated records by month and record type, with the number of distinct dates and the first and last dates. Every month of the window has records in each dataset: at least 16 dated records and at least one activity row visible to the bound member. There are 387, 395 and 380 distinct local dates. A few share-link expiries and one grant time per dataset fall after the window; they are listed separately as scheduled instants.

## Loading

Infra loads a dataset with `env.load_seed`, passing `seed.json` as `data`, `binding.json` as `binding` and the time in `clock.json` as `virtual_now`. `tests/evaluation.integration.cjs` does this for all three on the public runtime, with a bundle that carries the provenance in `contribution/dataset.evaluation.json`, and reads each month back through `keyhollow.activity.list`. Its last output is in `evidence/dataset/readback.json`.
