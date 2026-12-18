# Record kinds: Northlake Patient Portal, mirroring MyChart

Collected: 2026-12-14. Seeds: `fixtures/minimal.json`, `fixtures/profiles/diabetes.json`, `fixtures/profiles/fracture.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles.

Counts are over the three seeds together.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| providers | yes | no | `cms-doctors-and-clinicians`, `cms-facility-affiliation` | 741 | 184 | 0 / 150 / 0 / 34 | 34: the providers of the three charts, authored with the visits, messages, claims and prescriptions that name them |
| clinics | yes, but not collectable | no | | | 9 | 0 / 0 / 0 / 9 | names, hours and parking notes appear only on a health system's own site, whose terms forbid automated access and limit copying to personal use; federal data has practice addresses only, which must not ship |
| slots | no | no | | | 13,339 | 0 / 0 / 0 / 13,339 | generated availability on an invented calendar |
| appointments, waitlist | no | no | | | 54 | all synthetic | the patient's own chart |
| threads | no | no | | | 26 | all synthetic | the patient's own chart |
| claims, payments, statements | no | no | | | 130 | all synthetic | the patient's own chart |
| results, medications, immunizations | no | no | reference facts checked against `nlm-rxnorm`, `openfda-drug-labels`, `cdc-cvx`, `medlineplus-medical-tests` | | 55 | all synthetic | the patient's own chart; see "Reference facts" below |

The clinics row is listed as `public: false` in `real-data.json`, because the check has no state for a kind that is
published but may not be collected. The reason field there says the same as this row.

Local collection, providers: 741 clinicians read from one raw file (the CMS national file, 902 MB, 3,621,155 rows), all
on 2026-12-14; the file's SHA-256 is in every `mixed` label and the file list hash is in `real-data.json`.

How the seed was chosen from the local collection: ten clinicians per specialty, 50 in all. Internal Medicine,
Orthopedics and Cardiology are drawn from the 872 clinicians CMS lists as affiliated with one hospital. That list has
one dermatologist and no physical therapists, so those two specialties are drawn from every clinician the same file
lists in the four towns around the hospital. Within a specialty, the clinicians with a published credential and
graduation year are ordered by a salted SHA-256 of their identifier and the first ten are taken, so the pick follows
no field. `scripts/build-directory.cjs` does all of it and `scripts/directory.json` is its output.

What is real in a `mixed` provider record: specialty, credentials, the years-in-practice band and the telehealth
sentence in the bio, and whether the clinic is the main campus (the practice is in the hospital's own town). What is
invented: the name, networks, rating and review count, accepting new patients, languages and the interest the bio
names. Federal data carries none of those.

The source's own counts beside the App's (CMS release of 2026-10-30, read 2026-12-14):

| Specialty | Source count | Drawn from | In each seed |
| --- | ---: | --- | ---: |
| Internal Medicine | 97 | clinicians affiliated with the hospital | 13 |
| Orthopedics | 25 | clinicians affiliated with the hospital | 12 |
| Cardiology | 13 | clinicians affiliated with the hospital | 11 |
| Dermatology | 54 | clinicians in the four towns | 12 |
| Physical Therapy | 552 | clinicians in the four towns | 12 |

Every clinic filter holds at least ten providers (main campus 32, Eastbank 15, West Hills 13 in the default seed).

## Reference facts the chart names

| Fact | Checked against | Result |
| --- | --- | --- |
| 12 medication names and strengths | RxNorm through RxNav | 12 of 12 exist as written; no change |
| Dosing sentences | openFDA drug labels | two spot-checked; our own wording throughout |
| 6 vaccine names | CDC vaccine code list (CVX) | the 2025 seasonal influenza entries said "quadrivalent"; the list records the trivalent form as the one in use since the 2024/2025 season, so they now say "trivalent" |
| Lipid panel and hemoglobin A1c ranges | MedlinePlus medical test pages | agree |
| Metabolic panel, eGFR, albumin/creatinine ratio, ECG intervals | MedlinePlus pages give no numbers | not confirmed against an open source; typical laboratory ranges |

Advisory notes and exceptions: the default seed's five specialties each hold at least eleven providers. The two further
profiles add four specialties with one provider each (Endocrinology, Diabetes Education, Optometry, Urgent Care); each
is the single provider that patient's story needs. Not collected, and why: provider languages, ratings, bios, accepting
new patients, clinic hours, plans and network status, schedulable visit types, and the billing office's hours, policy
and fee are published only on a health system's own site. The full-window coverage report is `evidence/coverage.md`.
