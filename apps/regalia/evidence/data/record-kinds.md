# Record kinds: Regalia

Regalia is a synthetic graduate-degree portal of a fictional university. University graduate-college and thesis-deposit portals, such as ProQuest ETD Administrator, are interaction references only.

Collected: N/A. The approved design (`proposals/environment/regalia.md`, Section 4) collects nothing and makes all data synthetic; every record kind is private to one student's account. Seeds: the eight students of `datasets/evaluation/` (`amara`, `lukas`, `sofia`, `kenji`, `priyanka`, `tomasz`, `hannah`, `rafael`), each `<student>/seed.json`. Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Chicago. Seed clock: 2027-01-04 09:00 in Chicago for all eight.

Format: the `env-real-data` skill (`skills/env/skills/env-real-data`). `npm run real-data` writes the manifest `real-data.json` and the labels `labels.json`, and `npm run real-data:check` compares them with the seeds. `real-data-report.md` and `real-data-report.html` are the output of the skill's `check_real_data.py`.

| Record kind | Public? | `public_fields` | `identifying_fields` | Time-sensitive? | Source ID | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- | --- |
| people | no | `[]` | `[]` | no | `authored` | | 48 | 0 / 0 / 0 / 48 | invented faculty and outside members this student may name to a committee; they stand for no real person or directory. Names and `.example` addresses invented |
| documents | no | `[]` | `[]` | no | `authored` | | 21 | 0 / 0 / 0 / 21 | 8 dissertations before deposit, and 13 files of the applications (extra files and the reviewer's feedback); no university publishes them |
| committee proposals | no | `[]` | `[]` | no | `authored` | | 15 | 0 / 0 / 0 / 15 | the student's proposed committees and the office's decisions |
| defenses | no | `[]` | `[]` | no | `authored` | | 10 | 0 / 0 / 0 / 10 | the student's defense requests, their changes and results |
| submissions | no | `[]` | `[]` | no | `authored` | | 47 | 0 / 0 / 0 / 47 | 9 committee copies and 38 format submissions |
| delay requests | no | `[]` | `[]` | no | `authored` | | 4 | 0 / 0 / 0 / 4 | the student's requests to send the committee copy late |
| deposits | no | `[]` | `[]` | no | `authored` | | 6 | 0 / 0 / 0 / 6 | the student's deposit receipt and embargo choice |
| notices | no | `[]` | `[]` | no | `authored` | | 62 | 0 / 0 / 0 / 62 | messages the graduate office sent this student |

The check reads arrays at the top level of a seed, so it does not count these parts of the same seeds. They are synthetic too, and the leak scan covers them, because it reads every string of every seed:

| Part | Public? | `public_fields` | `identifying_fields` | Time-sensitive? | Source ID | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- | --- |
| document versions (`documents[].versions`) | no |  |  | no | `authored` | | 124 | 0 / 0 / 0 / 124 | each version's file name, size, SHA-256 and time; the PDFs are generated one-page files that say they are synthetic |
| member responses (`proposals[].responses`) | no |  |  | no | `authored` | | 59 | 0 / 0 / 0 / 59 | committee members' answers to one proposal |
| format reviews (`submissions[].review`) | no |  |  | no | `authored` | | 37 | 0 / 0 / 0 / 37 | the format reviewer's result and requested changes for one version |
| submission application (`application`) | no |  |  | no | `authored` | | 8 | 0 / 0 / 0 / 8 | the student's form, file list and messages. Phone numbers are in the reserved 555-01xx range; towns and addresses are invented |
| student | no |  |  | no | `authored` | | 8 | 0 / 0 / 0 / 8 | the account owner: name, address, program, degree. Invented |
| university | no |  |  | no | `authored` | | 8 | 0 / 0 / 0 / 8 | one invented university, Calderwood University, repeated in each seed |
| term | no |  |  | no | `authored` | | 8 | 0 / 0 / 0 / 8 | the invented university's deposit deadline and closure days for the student's term |

Public facts: none are used as records. Public graduate-college and thesis-deposit guides were read for plausibility only, and no text or image was copied. The graduate rules (21-day committee lock, 14-day copy deadline, business days) are illustrative and describe no real university.

How the seeds were chosen: nothing was selected from a collection. Each seed is one student's whole history, replayed through the App's handlers by `scripts/generate-dataset.cjs`, and all eight are delivered. The source `authored` is declared in `contribution/dataset.json` and, with the generator's parameters, in each seed's `dataset.json`.

Record IDs repeat across the seeds (each account has its own `doc-1`), so `labels.json` holds one label per ID; it is `synthetic` for all of them.

Leak scan: its phone pattern also matches a run of ten digits inside a hash. The first run reported ten such matches: nine in the SHA-256 of six generated PDFs and one in a notice ID, which is a hash of the notice text. None was a phone number. The generator now adds a build number to the last line of a PDF whose hash has such a run, and the punctuation of one office note (seed `rafael`) changed.

The dated-record counts by month are in [`../../datasets/evaluation/coverage.md`](../../datasets/evaluation/coverage.md).
