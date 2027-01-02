# Record kinds: Porchlight, mirroring the ShiftCare Family Portal

The reference product is the ShiftCare Family Portal, which replaced AxisCare after the reviewer's item 1 on PR #224 (2026-12-16); see the package README's differences table.

Collected: N/A, every kind is private and synthetic. Seeds: the 32 households of `datasets/evaluation/` (`okafor`, `brandt`, `quintero`, `nakagawa`, `delgado`, `whitfield`, `abernathy`, `petrosyan`, `mwangi`, `kowalski`,
`tran`, `hollis`, `castillo`, `bergstrom`, `washington`, `patel`, `mcallister`, `silva`, `goldberg`, `yazzie`, `oconnor`, `haddad`, `kim`, `russo`, `jackson`, `fischer`, `delacruz`, `novak`, `laurent`, `sandoval`, `whitaker`, `olsen`), each
`<household>/seed.json`. Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Chicago (`real-data.json`).
Seed clock: 2026-12-28 08:00 in Chicago for all 32.

Format: the `env-real-data` skill on `main` (`skills/env/skills/env-real-data`). Manifest `real-data.json` and one label
per record in `labels.json` (both written by `node scripts/real-data.cjs`, checked by `--check`); report `real-data-report.md` and `real-data-report.html` (the skill's `check_real_data.py`).

Every kind is private, so `public_fields` is `[]` for every kind in `real-data.json`: the check allows public fields on
public kinds only ("private kinds may reference public facts but cannot declare public_fields"). `identifying_fields`
is `[]` for every kind: it names the non-public values of locally collected records, and nothing was collected. The
names and e-mail addresses in the seeds are invented (`people_fields` of family members and caregivers; every address
ends in `.example`), the pictures of people are generated (see Portraits below), and the photos attached to care notes are CC0 photographs (`picture_fields` of care notes; see
`pictures` in `real-data.json`). The documents' and messages' PDF files and the photos are files of the seeds: each seed's `assets/`,
described in its `catalog.json` (the record each file belongs to, its type, size and SHA-256); the photos come from
`datasets/photos/`, whose `index.json` lists each photo's creator and page.

| Record kind | Public? | `public_fields` | `identifying_fields` | Time-sensitive? | Source IDs / URLs | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- | --- |
| family members | no | `[]` | `[]` | no | `generated` | | 106 | 0 / 0 / 0 / 106 | the people of one family with access to its account, and their access settings |
| visits | no | `[]` | `[]` | no | `generated` | | 14,838 | 0 / 0 / 0 / 14,838 | the client's own visit schedule; no agency or portal publishes one |
| repeating services | no | `[]` | `[]` | no | `generated` | | 3,531 | 0 / 0 / 0 / 3,531 | the weekly pattern (weekday, last date, number of visits) a group of this client's visits belongs to |
| change requests | no | `[]` | `[]` | no | `generated` | | 575 | 0 / 0 / 0 / 575 | the family's own requests to the agency: new services, moves and extensions |
| care plan requests | no | `[]` | `[]` | no | `generated` | | 289 | 0 / 0 / 0 / 289 | the family's requests to change the care plan |
| substitute offers | no | `[]` | `[]` | no | `generated` | | 371 | 0 / 0 / 0 / 371 | offers the agency made to this family |
| time records | no | `[]` | `[]` | no | `generated` | | 13,807 | 0 / 0 / 0 / 13,807 | caregivers' check-in, check-out and tasks done at this client's home (the care log) |
| care notes | no | `[]` | `[]` | no | `generated` | | 5,323 | 0 / 0 / 0 / 5,323 | what the caregiver wrote after a visit, shared with the family or kept for the office |
| documents | no | `[]` | `[]` | no | `generated` | | 514 | 0 / 0 / 0 / 514 | care plans, assessments, receipts and letters the agency shared with this family |
| messages | no | `[]` | `[]` | no | `generated` | | 2,711 | 0 / 0 / 0 / 2,711 | messages between this family and the agency's office staff, some with a file (an appointment card) |
| disputes | no | `[]` | `[]` | no | `generated` | | 209 | 0 / 0 / 0 / 209 | the family's disputes of recorded hours |
| notices | no | `[]` | `[]` | no | `generated` | | 8,189 | 0 / 0 / 0 / 8,189 | notices the agency sent this family (the bell, and e-mail) |
| authorization periods | no | `[]` | `[]` | no | `generated` | | 113 | 0 / 0 / 0 / 113 | the weekly hours a payer authorized for this client |
| caregivers | no | `[]` | `[]` | no | `generated` | | 187 | 0 / 0 / 0 / 187 | the caregivers sent to this client, with the family's own marks; agencies do not publish their staff. Names invented |
| portraits | no | `[]` | `[]` | no | `portraits` | | 261 | 0 / 0 / 0 / 261 | pictures of the invented caregivers, office staff and clients, shown beside their names; generated, they show nobody who exists |
| account | no | | | no | `generated` | | 32 | 0 / 0 / 0 / 32 | the signed-in family member and the account's owner |
| client | no | | | no | `generated` | | 32 | 0 / 0 / 0 / 32 | the person receiving care: name, address, e-mail and phone (555-01xx), care notes and the demographic profile |
| agency policy and services | no | | | no | `generated` | | 32 | 0 / 0 / 0 / 32 | one agency's service terms with this client (notice hours, minimum visit, rate, dispute days) and its shift types. Invented agencies; the rules describe no real agency |
| authorization payer and reference | no | | | no | `generated` | | 32 | 0 / 0 / 0 / 32 | the payer and authorization number of this client |

The counts of the first fifteen kinds are `record_counts` in `real-data.json` and the table of
`real-data-report.md`. The last four kinds are single objects in each seed, not arrays; the check reads arrays only, so
they are rows here and in the note of `real-data.json`, and are not counted by the check. The read markers of the
conversations (`message_reads`: who has read each conversation, and how far) are state of the messages, not records of
their own, and carry no ID; the reactions are a field of the message they belong to. Both are synthetic.

Local collection, per record kind: none. No record was collected, so there are no collection statistics, raw-page
hashes or collection dates per kind. The photos attached to notes are a reused source, not records: 99 CC0
photographs from the WordPress Photo Directory, whose collection method and date are in `contribution/dataset.json`
(source `photos`). The skill: "Private-only synthetic datasets skip collection statistics, raw-page scans and
collection-date checks".

**Portraits.** The pictures of people are generated, and no page of the portal says so (the reviewer's comment on PR #224 of
2027-01-01, item 3). They are 163 pictures drawn by StyleGAN2, a network that draws faces of people who do not exist; no
photograph of a person was used as input. The author chose each from 2,000 generated faces to fit the person's age, sex and
family background; for 53 of them the age, sex or ethnic look was shifted inside the generator. Most caregivers and office staff and some clients
and family members have one; the others show the icon. One person has the same picture on every page and in every household of
the agency. `datasets/portraits/index.json` lists the person, the seed of the generator and the edits of each picture;
`scripts/portraits.py` makes them again. Model: `StyleGAN2_512_Cmul1_FFHQ_B12G4_scratch_800k.pth` of the GFPGAN release
v0.1.0 (github.com/TencentARC/GFPGAN, Apache-2.0; its StyleGAN2 part is under the NVIDIA Source Code License-NC, which
allows research and evaluation). The source is `portraits` in `contribution/dataset.json`, kind `synthetic`. A family
member's picture is their profile photo (`family[].photo`), not a record of its own.

How the seeds were chosen: there is no local collection to choose from. Each seed is the whole two-year history of one
invented family account, generated by `scripts/generate-dataset.cjs` (seed 20250101) and replayed through the App
handlers; all records of the 32 seeds are delivered. Record IDs repeat across the seeds (each account has its own
`v-1`); `labels.json` holds one label per ID, and the label is `synthetic` for every record. What each household holds
(family members and their access, care logs, shared notes and photos, documents, requests by year and status,
messages and notices by type) is in `datasets/evaluation/coverage.md`.

The product's own count for the same query: not applicable. No product page shows another family's records.

Advisory notes and exceptions:

- The check's built-in leak scan reads any run of ten digits as a phone number. A notice ID is `porchlight-` and 32
  consonants (one per hexadecimal digit of a SHA-256, `bcfhkmnqrstvwxyz`; package README, Notices), so no notice ID holds a
  digit run; `node scripts/real-data.cjs` stops if one would. Every phone number in the seeds is in 555-0100 to
  555-0199, and every e-mail address uses an `.example` domain. The scan finds nothing.
- Whether the records are realistic is a report of its own, [`distribution.md`](distribution.md): the dataset beside
  published figures, with links and a chart (`node scripts/dataset-distribution.cjs --check`).
- The full-window coverage and loading evidence is separate: `datasets/evaluation/coverage.md` (`npm run
  dataset:report:check`) and `tests/dataset.test.cjs`.

**The report.** `check_real_data.py` exits 0 and reports PASS (`real-data-report.md`). Its line "Collected sources (dataset.json): photos (2026-12-23)" lists the one source of kind `reused`, the CC0 photographs.
