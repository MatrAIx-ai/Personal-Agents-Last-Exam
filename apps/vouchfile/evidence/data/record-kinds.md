# Record kinds: Vouchfile

Vouchfile is a synthetic dossier and confidential-letter service. Interfolio Dossier is an interaction reference only.

Collected: N/A. The approved design (`proposals/environment/vouchfile.md`, Section 4) collects nothing and makes all data synthetic. Seeds: the six applicants of `datasets/evaluation/` (`rhea`, `idris`, `noor`, `tavish`, `mirela`, `kofi`), each `<applicant>/seed.json`. Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York. Seed clock: 2027-01-01 00:00 in New York for all six.

Format: the `env-real-data` skill (`skills/env/skills/env-real-data`). `npm run real-data` writes `real-data.json` and `labels.json`, and `npm run real-data:check` compares them with the seeds. `real-data-report.md` and `real-data-report.html` are the output of the skill's `check_real_data.py`.

| Record kind | Public? | `public_fields` | `identifying_fields` | Time-sensitive? | Source ID | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- | --- |
| documents | no | `[]` | `[]` | no | `generated` | | 25 | 0 / 0 / 0 / 25 | the applicant's own application documents |
| writers | no | `[]` | `[]` | no | `generated` | | 37 | 0 / 0 / 0 / 37 | invented people at invented institutions, with `.example` addresses |
| letter requests | no | `[]` | `[]` | no | `generated` | | 98 | 0 / 0 / 0 / 98 | the applicant's requests, messages and reminders |
| letters | no | `[]` | `[]` | no | `generated` | | 71 | 0 / 0 / 0 / 71 | the record that a confidential letter was uploaded, never its content |
| programs | no | `[]` | `[]` | no | `generated` | | 57 | 0 / 0 / 0 / 57 | the recipients the applicant listed in the account; see "Programs" below |
| deliveries | no | `[]` | `[]` | no | `generated` | | 68 | 0 / 0 / 0 / 68 | the packets the applicant sent and the program offices' answers |
| notices | no | `[]` | `[]` | no | `generated` | | 245 | 0 / 0 / 0 / 245 | messages the service sent this applicant |

The check reads arrays at the top level of a seed, so it does not count these parts of the same records. They are synthetic too, and the leak scan covers them:

| Part | Public? | `public_fields` | `identifying_fields` | Time-sensitive? | Source ID | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- | --- |
| applicant | no |  |  | no | `generated` | | 6 | 0 / 0 / 0 / 6 | the account owner: name, address, time zone. Invented |
| document versions | no |  |  | no | `generated` | | 49 | 0 / 0 / 0 / 49 | file name, size, SHA-256 and time; the files say they are synthetic |
| letter versions | no |  |  | no | `generated` | | 77 | 0 / 0 / 0 / 77 | upload time and page count |
| reminders | no |  |  | no | `generated` | | 49 | 0 / 0 / 0 / 49 | the times the applicant reminded a writer |
| delivery statuses | no |  |  | no | `generated` | | 96 | 0 / 0 / 0 / 96 | the program offices' answers |

Programs: names, requirements and deadlines of real fellowships and degree programs are public facts, so this kind could have been grounded in public sources. The approved design makes programs, foundations and universities fictional and collects nothing, so none was. In the App a program is an entry in one applicant's account, with the requirements and the time it was listed there, and it is declared private for that reason. If the reviewer prefers real programs, that is a change of the data plan.

How the seeds were chosen: nothing was selected from a collection. Each seed is one applicant's whole history, replayed through the App's handlers by `scripts/generate-dataset.cjs`, and all six are delivered. The package's default seed is `tavish`.

Record IDs repeat across the seeds (each account has its own `doc-1`), so `labels.json` holds one label per ID; it is `synthetic` for all of them.

Leak scan: its phone pattern also matches a run of ten digits inside a hash. Notice IDs are therefore written in letters, and a generated file whose hash holds such a run gets a build number.

The dated-record counts by month are in [`../../datasets/evaluation/coverage.md`](../../datasets/evaluation/coverage.md).
