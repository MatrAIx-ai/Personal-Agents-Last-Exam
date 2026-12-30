# Record kinds: Bellnote, mirroring the ParentSquare and PowerSchool parent workflows

Collected: N/A (private-only synthetic data; nothing was collected). Seed: `fixtures/reference.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles (in `real-data.json`).

Every record kind is private-only and synthetic. Most are a family's own records inside one guardian's account
(messages from school, forms, answers, absences, pickup lists, lunch purchases, payments), which no product
publishes. Three kinds would be published by a real school (its calendar and bell times, its menus, the names of
its staff), but the approved scope makes the district and its schools fictional ("the district, schools, staff,
families and policies are invented"; "Data and image collection: N/A, nothing is crawled or copied", in
[the approved proposal](../../../../proposals/environment/bellnote.md)), so there is no published record of them to keep. No
real data was added and no collection date is given. Sources: `authored` (the 2026–27 school year, hand-written)
and `generated` (the family's history from 2025-01-01, `scripts/history.cjs`, seed 20250101), both declared once
in [../../contribution/dataset.json](../../contribution/dataset.json) with `collection: null`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| schools (name, bell times, term, calendar, policy) | no (fictional school) | no | authored | – | 2 | 0 / 0 / 0 / 2 | a real school publishes its calendar and bell times; these schools are fictional by the approved scope |
| menu_days | no (fictional school) | no | authored, generated | – | 151 | 0 / 0 / 0 / 151 | a real cafeteria publishes its menu; this cafeteria is fictional by the approved scope |
| staff | no | no | authored | – | 4 | 0 / 0 / 0 / 4 | invented staff of a fictional school |
| people | no | no | authored, generated | – | 10 | 0 / 0 / 0 / 10 | the family's guardians and collectors as the school holds them; invented, phones in 555-01xx |
| children | no | no | authored | – | 3 | 0 / 0 / 0 / 3 | the account's own children; invented |
| guardian_links | no | no | authored | – | 6 | 0 / 0 / 0 / 6 | each guardian's rights per child; account-only |
| pickup_people | no | no | authored, generated | – | 8 | 0 / 0 / 0 / 8 | the people allowed to collect a child; account-only |
| restrictions | no | no | authored | – | 1 | 0 / 0 / 0 / 1 | a restriction the office holds; account-only |
| dismissal_changes | no | no | authored, generated | – | 35 | 0 / 0 / 0 / 35 | one-day changes to the way home; account-only |
| attendance | no | no | authored, generated | – | 147 | 0 / 0 / 0 / 147 | a child's attendance marks; account-only |
| absence_reports | no | no | authored, generated | – | 20 | 0 / 0 / 0 / 20 | the family's absence reports; account-only |
| forms | no | no | authored, generated | – | 28 | 0 / 0 / 0 / 28 | forms the school addressed to these children; account-only |
| form_responses | no | no | authored, generated | – | 37 | 0 / 0 / 0 / 37 | the guardians' answers and signatures; account-only |
| lunch_accounts | no | no | authored | – | 3 | 0 / 0 / 0 / 3 | the children's lunch accounts; account-only |
| lunch_transactions | no | no | authored, generated | – | 276 | 0 / 0 / 0 / 276 | purchases, top-ups and refunds; account-only |
| payment_methods | no | no | authored | – | 2 | 0 / 0 / 0 / 2 | the guardian's cards (last four digits only); account-only |
| payments | no | no | authored, generated | – | 34 | 0 / 0 / 0 / 34 | fees and top-ups paid; account-only |
| notifications | no | no | authored, generated | – | 122 | 0 / 0 / 0 / 122 | messages the school sent this guardian; account-only |
| activity | no | no | – | – | 0 | – | the account's activity log, empty in the seed |

The account-level objects `district` (the fictional district's name, time zone and top-up range) and `preferences`
(this guardian's email copies and default card) are single objects, not record arrays, so the check does not count
them; they are synthetic for the same reasons and the check's leak scan reads them with the rest of the seed.

Local collection: none (no raw pages; no collection statistics, local distributions or leak-scan terms).

How the seed was chosen: the seed is `fixtures/reference.json` in full; each record's source is `authored` when its
kind and ID are in `build({withHistory: false})` of `scripts/build-reference-fixture.cjs`, otherwise `generated`
(the same rule as [../dataset-coverage.md](../dataset-coverage.md)). `scripts/real-data-labels.cjs` writes
[labels.json](labels.json) from the fixture, and `npm test` checks that the committed file matches it.

The product's own count for the same query: N/A (no public kind).

Advisory notes and exceptions: none raised. The check passes with no evidence errors; its built-in scan of the seed
(phone numbers outside 555-01xx, email addresses outside example domains, links, and the product domains
`parentsquare.com` and `powerschool.com`) finds nothing. The full-window coverage and loading evidence is separate:
[../dataset-coverage.md](../dataset-coverage.md) and [../dataset-retrieval.md](../dataset-retrieval.md).

Report: [real-data-report.md](real-data-report.md) and [real-data-report.html](real-data-report.html), written by the
current-main check (`skills/env/skills/env-real-data/scripts/check_real_data.py`, upstream main 43bb3f3, merged into
this branch) at the commit named in the evidence index.

```sh
# from the repository root
node apps/bellnote/scripts/real-data-labels.cjs --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/bellnote --html apps/bellnote/evidence/data/real-data-report.html > apps/bellnote/evidence/data/real-data-report.md
```
