# Record kinds: Larkfield Health Plan, mirroring the UnitedHealthcare member app

Collected: 2026-12-12. Seeds: `fixtures/minimal.json` (the default seed, which the pages, the layout pairs and the workflow pictures show, clock 2026-11-18T12:00:00-05:00) and `dataset/full.json` (the delivery dataset, the whole window; a Task loads a selection of it, clock 2027-01-01T00:00:00-05:00). Window: 2025-01-01 to 2026-12-31. Counting time zone: America/New_York.

This page, `real-data.json`, `labels.json` and the two files in `seeds/` are written by `evidence/tools/real-data.cjs` from the delivered seeds and `dataset/COVERAGE.json`. The result of the check is in [real-data-report.html](real-data-report.html) and [real-data-report.md](real-data-report.md). The coverage of the window, the source files with their addresses and hashes, and the share by month are in [dataset/COVERAGE.md](../../dataset/COVERAGE.md).

| Record kind | Public? | Time-sensitive? | Source IDs and addresses | Collected locally | In the seeds | Real / mixed / filled / synthetic, both seeds | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | --- | --- |
| plan_terms | yes | no | `cms-exchange-puf`, https://www.cms.gov/marketplace/resources/data/public-use-files; `insurer-benefit-summaries`, https://www.uhc.com/ifp/ | 42 | 3 in each seed | 6 / 0 / 0 / 0 |  |
| provider | yes | no | `provider-registry`, https://npiregistry.cms.hhs.gov/ | 679 | 6 in each seed | 0 / 12 / 0 / 0 |  |
| drug_list | yes | no | `insurer-drug-list`, https://www.uhc.com/member-resources/pharmacy-benefits/prescription-drug-lists/individual-exchange | 2,045 | 1 in each seed | 2 / 0 / 0 / 0 |  |
| service | yes | no | `cms-exchange-puf`, https://www.cms.gov/marketplace/resources/data/public-use-files | 203 | 14 in each seed | 0 / 0 / 0 / 28 | Plain descriptions and invented fees. Published rates exist for real contracts, such as Medicare's fee schedules, a hospital's price file or an insurer's negotiated-rate files. Larkfield's contracts are invented, so its fees are too, as the review of December 12, 2026 accepts. In svc-semaglutide-1 the brand is the drug list's; the 1 mg pen and the four-week supply are the App's own detail. |
| pa_list | yes | no | `insurer-prior-authorization-list`, https://www.uhcprovider.com/content/dam/provider/docs/public/prior-auth/exchanges/UHC-Exchange-Plans-Advance-Notification-PA-Eff-12-1-26.pdf; `insurer-drug-list`, https://www.uhc.com/member-resources/pharmacy-benefits/prescription-drug-lists/individual-exchange | 55 | 3 in each seed | 2 / 2 / 0 / 2 | Therapy: The insurer's requirements in force from December 1, 2026 were searched from the first page to the last: none of their categories and entries is physical, occupational or other outpatient therapy, so no source supports this rule. The App keeps it because the approved proposal's example event requests a prior authorization for therapy. |
| member | no | no |  |  | 3 in each seed | 0 / 0 / 0 / 6 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| coverage | no | no |  |  | 9 in each seed | 0 / 0 / 0 / 18 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| accumulator | no | no |  |  | 9 in each seed | 0 / 0 / 0 / 18 | Running totals of the household's own synthetic claims, computed by the App from the real plan terms. |
| claim | no | no |  |  | 58 and 104 | 0 / 0 / 0 / 162 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| information_request | no | no |  |  | 21 and 29 | 0 / 0 / 0 / 50 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| eob | no | no |  |  | 55 and 105 | 0 / 0 / 0 / 160 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. Its amounts are computed by the App from the real plan terms and the synthetic fees. |
| prior_authorization | no | no |  |  | 4 and 12 | 0 / 0 / 0 / 16 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| appeal | no | no |  |  | 3 and 5 | 0 / 0 / 0 / 8 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| appeal_window | no | no |  |  | 7 and 8 | 0 / 0 / 0 / 15 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| grant | no | no |  |  | 3 in each seed | 0 / 0 / 0 / 6 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |
| notice | no | no |  |  | 201 and 336 | 0 / 0 / 0 / 537 | A member's own record: protected health information that a plan shows only in a signed-in member account, so none can be collected. |

Both seeds hold the same plan, providers, services, drug-list entry and rules, so the check counts each of these records twice. Where two numbers stand in a cell, the first is the fixture's. None of the public kinds is time-sensitive: plan terms, the drug list and the authorization rules hold for a year or until the next edition, and a registry entry holds until it is updated. None is a current price, fare or availability. A plan year is one record dated January 1, so the report shows no plan record in the other months; its terms hold for the whole year.

## What is real, record by record

| Record | Label | Kept as published | Changed, left out or invented |
| --- | --- | --- | --- |
| `plan-2025` | real | Deductible, out-of-pocket maximum, coinsurance and copays of 2025 | None in the record. The plan's name in the App is invented. |
| `plan-2026` | real | Deductible, out-of-pocket maximum, coinsurance and copays of 2026 | None in the record. The plan's name in the App is invented. |
| `plan-2027` | real | Deductible, out-of-pocket maximum, coinsurance and copays of 2027 | None in the record. The plan's name in the App is invented. |
| `pv-1` | mixed | Name, specialty, street, town and state | `kind` mapped by the App; `in_network` invented |
| `pv-2` | mixed | Name, specialty, street, town and state | `kind` mapped by the App; `in_network` invented |
| `pv-3` | mixed | Name, specialty, street, town and state | `kind` mapped by the App; `in_network` invented |
| `pv-4` | mixed | Name, specialty, street, town and state | `kind` mapped by the App; `in_network` invented |
| `pv-5` | mixed | Name, specialty, street, town and state | `kind` mapped by the App; `in_network` invented |
| `pv-6` | mixed | Name, specialty, street, town and state | `kind` mapped by the App; `in_network` invented |
| `drug-list-svc-semaglutide-1` | real | Brand, tier and marks | None in the record. The App adds the ingredient in brackets; the 1 mg pen and the four-week supply are its own detail. |
| `pa-rule-svc-physical-therapy` | synthetic | Nothing | The rule: no published list names outpatient therapy |
| `pa-rule-svc-arthroscopy` | mixed | That the service needs prior authorization | The age condition: 18 and older for most procedures of the entry, all those of the knee among them; the App's rule looks at no age |
| `pa-rule-svc-semaglutide-1` | real | That the service needs prior authorization | None in the record |
| the 14 services | synthetic | Nothing | Plain descriptions written for this package and invented fees |

## How the labels relate to `dataset/COVERAGE.md`

- The kinds, their names, the sources and the label of each public record are the same.
- A label here describes the stored record. The coverage report counts, month by month, what was in force, so it also shows where a published fact is carried back to earlier months (`filled`):

| Record kind | Records in force by month, as `dataset/COVERAGE.md` counts them |
| --- | --- |
| plan_terms | 2025-01 to 2026-12: 1 real |
| provider | 2025-01 to 2026-12: 6 mixed |
| drug_list | 2025-01 to 2025-12: 1 filled; 2026-01 to 2026-12: 1 real |
| service | 2025-01 to 2026-12: 14 synthetic |
| pa_list | 2025-01 to 2025-12: 2 filled, 1 synthetic; 2026-01 to 2026-11: 1 real, 1 filled, 1 synthetic; 2026-12: 1 real, 1 mixed, 1 synthetic |

- `page_sha256` is the hash of the collected file; for a provider, of the registry answer that holds its entry. Each entry can be looked up in the registry by its name, street and town.

## Local collection

| Record kind | Records | By source | By month | Raw files | Size in bytes | Collected | SHA-256 of the sorted raw file list |
| --- | --- | --- | --- | --- | --- | --- | --- |
| plan_terms | 42 | cms-exchange-puf 40, insurer-benefit-summaries 2 | 2025-01 13, 2026-01 13, 2027-01 16 | 5 | 3,720,475 | 2026-12-12 | `56d2178284d1fb4f1977a6c4ff417230ed3305bda42e9cf755eb96808951c0b0` |
| provider | 679 | provider-registry 679 | 2026-12 679 | 30 | 1,311,988 | 2026-12-12 | `103e661aa938cf58a91680c1fe3b795b1d6cbcaa68dbb29c6d516c4de4bb0d08` |
| drug_list | 2,045 | insurer-drug-list 2,045 | 2026-12 2,045 | 1 | 1,730,715 | 2026-12-12 | `aff998fc95ee9d3e962483bee657d48cf4521faf703a2bf610a9d59de6e2046e` |
| service | 203 | cms-exchange-puf 203 | 2025-01 68, 2026-01 68, 2027-01 67 | 3 | 36,421,389 | 2026-12-12 | `caa599e29a4157718e2fe93b9b51c597345323b9b782b3a29d26f9f999173706` |
| pa_list | 55 | insurer-prior-authorization-list 55 | 2026-12 55 | 1 | 922,833 | 2026-12-12 | `753a22f64bcae839eea43077e893be53d8afe75a15882ed6372a6fbd334457a6` |

What counts as one record:

- plan_terms: one record per medical plan and plan year: the insurer's plans for individuals in the household's state, in their standard on-Exchange variant, from the three Plan Attributes files, and the two Summaries of Benefits and Coverage of the plan used.
- provider: one record per organisation in the 30 registry answers; an organisation that several answers hold is counted once, under the shortest of them.
- drug_list: one record per entry of the January edition of the 2026 list.
- service: one record per benefit and plan year that the Benefits and Cost Sharing files give for the plan used: the published list of what the plan covers and at what cost share. No fee stands there, so the App's services stay synthetic.
- pa_list: one record per entry of the first column, Procedures and services, of the requirements effective December 1, 2026.

The month is the record's own start (a plan year), otherwise the month of collection. These files are 40 of the 44 in the coverage report; the other 4 are the updates of the drug list, which were read to see that none names the App's drug. The raw files stay on the contributor's machine.

How the seeds' records were chosen from the local collection: Plan terms: the one EPO of the reference product's insurer in the household's state that is offered in 2025, 2026 and 2027 with flat copays for primary care, specialist and therapy visits in each year; its first network tier, unchanged. Providers: six entries of the registry, each copied as printed, by the rule written in dataset/COVERAGE.md: active organisations last updated from 2015 to 2024 whose primary taxonomy is the one of a kind the App needs, without those whose name holds the last name of their registered official or a doctor's title, and those whose name states another kind; the five kinds from the one town queried that has them all with the most entries, the second hospital from another town; within a kind the first by the SHA-256 of a fixed salt and the registry number. Drug list: the one entry of the App's prior-authorization drug, OZEMPIC. Prior-authorization rules: the App's three services, each looked up in the published lists. Services: the App's own fourteen, written for this package. Both seeds hold the same public records. The counts at each step are in dataset/COVERAGE.md.

The product's own count: 40 plans in the CMS files for the same question (Plan Attributes files of 2025, 2026 and 2027: the insurer's medical plans for individuals in the household's state, standard on-Exchange variant; 2026-12-12), all of them collected. The registry gives at most 200 results for a query, and one of the 30 queries reached that limit, so it states no total for the providers. The two lists of the insurer state no number of entries.

## Advisory notes and exceptions

- service, 0% real or mixed: descriptions and fees are synthetic. Plain descriptions and invented fees. Published rates exist for real contracts, such as Medicare's fee schedules, a hospital's price file or an insurer's negotiated-rate files. Larkfield's contracts are invented, so its fees are too, as the review of December 12, 2026 accepts. In svc-semaglutide-1 the brand is the drug list's; the 1 mg pen and the four-week supply are the App's own detail. The kind stays marked public, so the share in the report's heading counts these records against the dataset.
- pa_list, 67% real or mixed: three rules, of which one has no source. The approved proposal names the therapy authorization in an example event, so the rule stays, labelled synthetic.
- provider.specialty, 36% away from the local collection: the six providers are one per role the household needs and a second hospital, not a sample of the directory.
- drug_list.tier, 83% away from the local collection: the App lists one drug, the one that needs prior authorization.
- No kind is a catalogue that the pages search or filter, so no filter field is declared.

## Drawn examples

The check draws up to three records from the hash of `labels.json`. Both seeds hold the same public records, so one record can be drawn twice and then has one picture. Each picture shows the saved original beside the stored record. The business facts stay visible. Covered are the official and the mailing address of a registry entry, and the procedure codes of the insurer's requirements, a licensed code set that the App does not use.

- [`pa-rule-svc-arthroscopy`](examples/pa-rule-svc-arthroscopy.png), mixed, from `insurer-prior-authorization-list`. `contribution/dataset.json` says that no page picture of this source is copied: that is how the dataset uses it, which copies facts only and holds no picture. This report shows one crop of the page, the table heading and one row, as evidence.
- [`pv-3`](examples/pv-3.png), mixed, from `provider-registry`.
- [`pv-5`](examples/pv-5.png), mixed, from `provider-registry`.

## Why the check reads the files in `seeds/`

The check expects every record kind as a list of records, each with an ID of its own. The delivered seeds keep the plan years as an object keyed by year, the authorization rules as a list of service IDs and the drug-list entry inside its service. The two files hold the same data, every record and every text of the delivered seed, with these changes of shape:

- `plan.years` is a list; each entry has `record_id` and `year_starts`, January 1 of its year.
- `plan.pa_services` is a list of records with `record_id` and `service_id`.
- The drug-list entry stands in its own list, `drug_list`, and no longer inside its service.
- `coverage`, `accumulators` and `windows` have a `record_id`, since the App identifies them by member and year or by target.
- `derived_from` and `derived_sha256` name the delivered seed and its hash.

`evidence/tools/real-data.cjs` turns each file back into its seed and stops if one value differs, so both leak scans read everything the delivered seeds hold. No App reads these files.

## Reproduce

From the repository root:

```sh
node apps/larkfield-health/evidence/tools/real-data.cjs --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/larkfield-health --html apps/larkfield-health/evidence/data/real-data-report.html > apps/larkfield-health/evidence/data/real-data-report.md
```
