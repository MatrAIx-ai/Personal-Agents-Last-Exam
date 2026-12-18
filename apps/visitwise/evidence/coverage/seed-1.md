# Visitwise seed-1: coverage

Written by `tools/coverage.cjs` (do not edit by hand). Every Agent-visible number below was counted through the App's Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file. Hours and closures are counted from the seed file (an Agent sees only the open slots computed from them).

## Seed and count

| Item | Value |
| :--- | :--- |
| Seed file | `apps/visitwise/seeds/seed-1.json` (scheduled events: `seeds/seed-1.events.json`, 5) |
| Bytes / SHA-256 | 1,363,091 / `f66a4fcacb8458240ac20eaa29c2ab212e5c647e0f4d1eda132988bc6ea63b26` |
| Generator | `tools/generate-seeds.cjs --seed 1 (mulberry32, seed visitwise-seed-1)` |
| Clock (`virtual_now`) | 2026-11-18T09:00:00-08:00 |
| Time zone (all local dates) | America/Los_Angeles |
| Report window | 2025-01-01 to 2026-12-31 (730 days) |
| Core `env.load_seed` `loaded` | 3,956 objects = 3,956 seed records; stored snapshot equals the seed: true |
| Provenance bundle | `visitwise-seed-1` (contribution/dataset.json re-scoped to the seed), Core automated check: pass |
| Agent reads | `specialties.list` 1, `plans.list` 1, `household.get` 1, `appointments.list` 4, `notices.list` 1, `providers.get` 279, `reviews.list` 379, `practices.get` 69, `search` 56 (registry `visitwise.registry.json`) |

Cross-checks (Agent view against the seed file):

- pass: Core's env.load_seed `loaded` = App objects = seed records
- pass: stored snapshot equals the seed
- pass: provenance bundle passes Core's automated check
- pass: providers by id (providers.get)
- pass: listed_since per provider (providers.get)
- pass: accepted plans per provider (providers.get)
- pass: locations per provider (providers.get)
- pass: review count per provider = summary + detailed (providers.get)
- pass: detailed reviews per provider (reviews.list total)
- pass: reviews by id (reviews.list, every page)
- pass: reviews by month (reviews.list submitted_at, Los Angeles date)
- pass: practices by id (practices.get)
- pass: locations by id (practices.get)
- pass: policy versions and intake questions per practice (practices.get)
- pass: providers per practice (practices.get)
- pass: practice size band (practices.get)
- pass: carriers and plans (plans.list)
- pass: household people and coverages (household.get)
- pass: saved providers (household.get)
- pass: holds (household.get; none in the seed, the agent makes them at run time)
- pass: household clock (household.get today)
- pass: appointments by id (appointments.list, every patient, when all)
- pass: appointments by status (appointments.list)
- pass: appointments by month (appointments.list start, Los Angeles date)
- pass: notices by id (notices.list)
- pass: providers per specialty (specialties.list provider_count)
- pass: every specialty has at least 5 providers in the default search (search)
- pass: proposal search example: pediatrics, 90034, 5 miles, cobaltcare-ppo-silver, Mandarin, Sat 2026-11-21 (search)
- pass: results page: pediatrics near 90034 with the household plan gives 25 to 45 (search)

## Counts against the approved plan

The approved proposal (`proposals/environment/visitwise.md`, "Synthetic data and assets") gives these counts per seed.

| Item | Plan | Seed-1 | Why |
| :--- | :--- | :--- | :--- |
| Providers | about 140 | 279 (277 CMS-derived, 2 invented) | The search needs at least 5 providers in every one of the 25 specialty filters (most specialties take 9, so the plan, language and availability filters have providers left to narrow) and 39 pediatricians so the 90034 results page with the household plan shows 25 to 45. |
| Practices | 55 | 69 | Under the revised real-data scope each provider is one real CMS clinician in one real CMS group, and k >= 3 with the roster rule (a group of 4 or more is never shown in full at a ZIP; providers per practice capped by size band) keeps few providers per group, so they spread over more real groups and addresses. |
| Locations | 65 | 120 | Each is a real address of its CMS group (ZIP and mailing city kept, street moved), at most 2 per provider and 5 per practice; more groups bring more addresses. |
| Carriers and plans | 12 and 36 | 12 and 36 | As planned. |
| Dated verified reviews | about 1,200 | 1,201 | As planned. |
| Household appointments | 60 to 80 | 77 | As planned. |
| Seed size | under the 2 MiB cap (about 1.5 MiB) | 1,363,091 bytes (1.30 MiB) | Cap met. |

## Headline

- 279 providers (277 CMS-derived, 2 invented dentists) in 69 practices at 120 locations, across 28 ZIPs of the `la-westside` slice; every one of the 25 specialties has at least 5 providers by primary specialty and 5 in the default search.
- 563 weekly-hours templates and 1,420 closures or extra hours; 12 carriers and 36 plans, 1,895 provider-plan acceptance rows.
- 1,201 detailed reviews (from 2025-01-05 to 2026-11-18); review summaries total 33,728 all-time ratings.
- The household (4 people): 77 visits (62 completed, 4 cancelled by patient, 2 cancelled by practice, 2 rescheduled, 2 no show, 5 booked), 4 fees, 171 notices.
- Distinct local dates over all dated fields (deduplicated): 919, from 2015-01-05 to 2027-01-01; 663 of the 730 days of the window.

## Record kinds: real, mixed, filled and synthetic

Labels are those of `evidence/data/labels.json` (`tools/real-data.cjs`; format and reasons in `evidence/data/record-kinds.md`). "Published by Zocdoc" kinds are synthetic because Zocdoc's terms forbid collecting them.

| Kind | Records | Real | Mixed | Filled | Synthetic | By source | Date field |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- | :--- |
| `providers` (public) | 279 | 0 | 277 | 0 | 2 | `cms-ndf-2026-12-04` 277, `seed-generator` 2 | `listed_since` |
| `practices` (public) | 69 | 0 | 67 | 0 | 2 | `cms-ndf-2026-12-04` 67, `seed-generator` 2 | - |
| `locations` (public) | 120 | 0 | 118 | 0 | 2 | `cms-ndf-2026-12-04` 118, `seed-generator` 2 | - |
| `carriers` (published by Zocdoc) | 12 | 0 | 0 | 0 | 12 | `seed-generator` 12 | - |
| `plans` (published by Zocdoc) | 36 | 0 | 0 | 0 | 36 | `seed-generator` 36 | - |
| `templates` (published by Zocdoc) | 563 | 0 | 0 | 0 | 563 | `seed-generator` 563 | - |
| `exceptions` (published by Zocdoc) | 1,420 | 0 | 0 | 0 | 1,420 | `seed-generator` 1,420 | `date` |
| `reviews` (published by Zocdoc) | 1,201 | 0 | 0 | 0 | 1,201 | `seed-generator` 1,201 | `submitted_at` |
| `patients` | 4 | 0 | 0 | 0 | 4 | `seed-generator` 4 | - |
| `appointments` | 77 | 0 | 0 | 0 | 77 | `seed-generator` 77 | `start` |
| `fees` | 4 | 0 | 0 | 0 | 4 | `seed-generator` 4 | `created_at` |
| `notices` | 171 | 0 | 0 | 0 | 171 | `seed-generator` 171 | `created_at` |
| `holds` | 0 | 0 | 0 | 0 | 0 |  | - |
| `slot_overrides` | 0 | 0 | 0 | 0 | 0 |  | - |
| **All records** | 3,956 | 0 | 462 | 0 | 3,494 |  |  |

The total equals Core's `loaded` (3,956). Real-derived share: 11.7% of all records; 98.7% of the directory kinds (providers, practices, locations).

## By month (local dates, America/Los_Angeles)

One date field per source. Columns: providers listed (`listed_since`), plan acceptance starts (`accepted_plans[].from`), household coverage starts, practice policy versions, hours templates (`from`), closures and extra hours (`date`), reviews (`submitted_at`), household visits (`start`), fees and notices (`created_at`).

| Month | Listed | Plan from | Coverage from | Policy from | Hours from | Closures | Reviews | Visits | Fees | Notices | Distinct dates |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| before 2025 | 200 | 1,200 | 0 | 69 | 387 | 0 | 0 | 0 | 0 | 0 | 255 |
| 2025-01 | 1 | 7 | 4 | 0 | 1 | 15 | 35 | 2 | 0 | 5 | 23 |
| 2025-02 | 4 | 26 | 0 | 0 | 8 | 11 | 36 | 3 | 0 | 3 | 23 |
| 2025-03 | 2 | 20 | 0 | 3 | 3 | 10 | 38 | 3 | 0 | 11 | 27 |
| 2025-04 | 4 | 33 | 0 | 0 | 8 | 9 | 39 | 7 | 0 | 17 | 29 |
| 2025-05 | 4 | 22 | 0 | 0 | 6 | 20 | 38 | 4 | 0 | 5 | 27 |
| 2025-06 | 6 | 39 | 0 | 8 | 19 | 9 | 36 | 3 | 0 | 7 | 26 |
| 2025-07 | 6 | 42 | 0 | 0 | 12 | 24 | 36 | 1 | 0 | 3 | 27 |
| 2025-08 | 3 | 23 | 0 | 0 | 5 | 15 | 47 | 2 | 0 | 4 | 29 |
| 2025-09 | 5 | 42 | 0 | 3 | 17 | 24 | 44 | 4 | 0 | 8 | 30 |
| 2025-10 | 5 | 51 | 0 | 0 | 10 | 8 | 43 | 5 | 0 | 13 | 29 |
| 2025-11 | 2 | 16 | 0 | 0 | 2 | 39 | 53 | 1 | 0 | 2 | 26 |
| 2025-12 | 2 | 24 | 0 | 0 | 2 | 33 | 35 | 3 | 0 | 7 | 26 |
| 2026-01 | 4 | 36 | 1 | 3 | 15 | 23 | 54 | 2 | 0 | 5 | 30 |
| 2026-02 | 5 | 48 | 0 | 0 | 12 | 7 | 49 | 4 | 1 | 13 | 28 |
| 2026-03 | 4 | 43 | 0 | 0 | 14 | 6 | 62 | 4 | 0 | 7 | 30 |
| 2026-04 | 3 | 41 | 0 | 0 | 5 | 18 | 52 | 2 | 0 | 5 | 29 |
| 2026-05 | 5 | 39 | 0 | 0 | 7 | 18 | 72 | 4 | 1 | 7 | 29 |
| 2026-06 | 1 | 16 | 0 | 0 | 12 | 10 | 48 | 4 | 0 | 7 | 25 |
| 2026-07 | 4 | 36 | 0 | 2 | 6 | 29 | 53 | 2 | 1 | 7 | 30 |
| 2026-08 | 3 | 25 | 0 | 4 | 5 | 20 | 94 | 3 | 0 | 7 | 30 |
| 2026-09 | 4 | 40 | 0 | 4 | 5 | 30 | 80 | 2 | 0 | 6 | 29 |
| 2026-10 | 2 | 26 | 0 | 0 | 2 | 13 | 83 | 6 | 1 | 15 | 31 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 348 | 74 | 3 | 0 | 7 | 27 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 447 | 0 | 3 | 0 | 0 | 23 |
| after 2026 | 0 | 0 | 0 | 0 | 0 | 234 | 0 | 0 | 0 | 0 | 1 |
| **Total** | 279 | 1,895 | 5 | 96 | 563 | 1,420 | 1,201 | 77 | 4 | 171 | 919 (dedup.) |

## Dates per field

| Field | Records | In the window | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | ---: | :--- | :--- |
| `providers.listed_since` | 279 | 79 | 268 | 2015-01-05 | 2026-10-15 |
| `providers.accepted_plans[].from` | 1,895 | 695 | 280 | 2019-01-01 | 2026-10-15 |
| `household.patients[].coverages[].from` | 5 | 5 | 2 | 2025-01-01 | 2026-01-01 |
| `practices.policy_versions[].from` | 96 | 27 | 12 | 2023-01-01 | 2026-09-01 |
| `templates.from` | 563 | 176 | 102 | 2024-07-01 | 2026-10-15 |
| `exceptions.date` | 1,420 | 1,186 | 251 | 2025-01-01 | 2027-01-01 |
| `reviews.submitted_at` | 1,201 | 1,201 | 555 | 2025-01-05 | 2026-11-18 |
| `appointments.start` | 77 | 77 | 72 | 2025-01-14 | 2026-12-19 |
| `fees.created_at` | 4 | 4 | 4 | 2026-02-25 | 2026-10-06 |
| `notices.created_at` | 171 | 171 | 144 | 2025-01-13 | 2026-11-17 |
| **All (deduplicated)** |  |  | 919 | 2015-01-05 | 2027-01-01 |

## The household by month

| Month | Visits | By status | By patient | Fees | Notices |
| :--- | ---: | :--- | :--- | ---: | ---: |
| 2025-01 | 2 | 2 completed | pat-001 1, pat-004 1 | 0 | 5 |
| 2025-02 | 3 | 3 completed | pat-001 1, pat-002 1, pat-003 1 | 0 | 3 |
| 2025-03 | 3 | 3 completed | pat-001 1, pat-002 1, pat-004 1 | 0 | 11 |
| 2025-04 | 7 | 5 completed, 1 cancelled by patient, 1 cancelled by practice | pat-001 2, pat-002 4, pat-004 1 | 0 | 17 |
| 2025-05 | 4 | 4 completed | pat-001 3, pat-002 1 | 0 | 5 |
| 2025-06 | 3 | 3 completed | pat-001 1, pat-003 1, pat-004 1 | 0 | 7 |
| 2025-07 | 1 | 1 completed | pat-001 1 | 0 | 3 |
| 2025-08 | 2 | 2 completed | pat-001 1, pat-003 1 | 0 | 4 |
| 2025-09 | 4 | 1 cancelled by patient, 1 rescheduled, 2 completed | pat-001 2, pat-002 2 | 0 | 8 |
| 2025-10 | 5 | 5 completed | pat-001 1, pat-002 1, pat-003 2, pat-004 1 | 0 | 13 |
| 2025-11 | 1 | 1 completed | pat-003 1 | 0 | 2 |
| 2025-12 | 3 | 3 completed | pat-003 1, pat-004 2 | 0 | 7 |
| 2026-01 | 2 | 2 completed | pat-001 2 | 0 | 5 |
| 2026-02 | 4 | 3 completed, 1 no show | pat-001 2, pat-002 1, pat-004 1 | 1 | 13 |
| 2026-03 | 4 | 4 completed | pat-001 2, pat-003 1, pat-004 1 | 0 | 7 |
| 2026-04 | 2 | 2 completed | pat-002 1, pat-003 1 | 0 | 5 |
| 2026-05 | 4 | 1 cancelled by patient, 2 completed, 1 rescheduled | pat-002 2, pat-004 2 | 1 | 7 |
| 2026-06 | 4 | 4 completed | pat-001 1, pat-002 1, pat-003 1, pat-004 1 | 0 | 7 |
| 2026-07 | 2 | 1 completed, 1 no show | pat-001 1, pat-002 1 | 1 | 7 |
| 2026-08 | 3 | 3 completed | pat-002 1, pat-003 1, pat-004 1 | 0 | 7 |
| 2026-09 | 2 | 2 completed | pat-001 1, pat-002 1 | 0 | 6 |
| 2026-10 | 6 | 1 cancelled by patient, 4 completed, 1 cancelled by practice | pat-001 2, pat-002 1, pat-003 2, pat-004 1 | 1 | 15 |
| 2026-11 | 3 | 1 completed, 2 booked | pat-001 2, pat-004 1 | 0 | 7 |
| 2026-12 | 3 | 3 booked | pat-001 1, pat-002 1, pat-003 1 | 0 | 0 |
| **Total** | 77 |  |  | 4 | 171 |

## Providers listed, by month: observed in CMS, filled, synthetic

A provider counts from its `listed_since`. "Observed" months are those from the CMS release that first lists the clinician in Los Angeles County (quarterly archives 2025-01-16 to 2026-10-15; "2025-01" means January 2025 or earlier); "filled" months are before that release; the 2 invented dentists are synthetic.

| Month | Listed | Observed in CMS | Filled | Synthetic |
| :--- | ---: | ---: | ---: | ---: |
| 2025-01 | 201 | 198 | 1 | 2 |
| 2025-02 | 205 | 198 | 5 | 2 |
| 2025-03 | 207 | 198 | 7 | 2 |
| 2025-04 | 211 | 208 | 1 | 2 |
| 2025-05 | 215 | 208 | 5 | 2 |
| 2025-06 | 221 | 208 | 11 | 2 |
| 2025-07 | 227 | 224 | 1 | 2 |
| 2025-08 | 230 | 224 | 4 | 2 |
| 2025-09 | 235 | 224 | 9 | 2 |
| 2025-10 | 240 | 238 | 0 | 2 |
| 2025-11 | 242 | 238 | 2 | 2 |
| 2025-12 | 244 | 238 | 4 | 2 |
| 2026-01 | 248 | 246 | 0 | 2 |
| 2026-02 | 253 | 246 | 5 | 2 |
| 2026-03 | 257 | 246 | 9 | 2 |
| 2026-04 | 260 | 257 | 1 | 2 |
| 2026-05 | 265 | 257 | 6 | 2 |
| 2026-06 | 266 | 257 | 7 | 2 |
| 2026-07 | 270 | 266 | 2 | 2 |
| 2026-08 | 273 | 266 | 5 | 2 |
| 2026-09 | 277 | 266 | 9 | 2 |
| 2026-10 | 279 | 277 | 0 | 2 |
| 2026-11 | 279 | 277 | 0 | 2 |
| 2026-12 | 279 | 277 | 0 | 2 |

## Specialties

Seeded = providers whose primary specialty it is; shown = `specialties.list` `provider_count` (primary or shown secondary specialty); search = `visitwise.search` with the specialty only (home ZIP 90034, the next 7 days) and with the household plan cobaltcare-ppo-silver; CMS = distinct clinicians in the slice (primary / any) and in Los Angeles County (primary), release 2026-12-04. The k columns count the CMS-derived providers by the step that made k >= 3.

| Specialty | Seeded | Shown | Search | With plan | CMS slice | CMS county | As published | Secondary hidden | Ten-year band | No band | Invented |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `family-medicine` | 16 | 16 | 16 | 15 | 561 / 609 | 3,235 | 0 | 16 | 0 | 0 | 0 |
| `internal-medicine` | 16 | 41 | 41 | 28 | 886 / 1,869 | 3,931 | 5 | 10 | 0 | 1 | 0 |
| `pediatrics` | 39 | 44 | 44 | 37 | 103 / 205 | 318 | 7 | 12 | 14 | 6 | 0 |
| `obgyn` | 12 | 12 | 12 | 10 | 225 / 234 | 819 | 0 | 12 | 0 | 0 | 0 |
| `dermatology` | 12 | 12 | 12 | 10 | 168 / 172 | 514 | 0 | 12 | 0 | 0 | 0 |
| `dentistry` | 5 | 5 | 5 | 2 | 9 / 9 | 71 | 0 | 0 | 0 | 3 | 2 |
| `psychiatry` | 10 | 10 | 10 | 9 | 323 / 330 | 1,086 | 0 | 10 | 0 | 0 | 0 |
| `psychology` | 9 | 9 | 9 | 9 | 305 / 305 | 1,002 | 0 | 9 | 0 | 0 | 0 |
| `therapy-counseling` | 12 | 12 | 12 | 10 | 398 / 398 | 2,344 | 0 | 12 | 0 | 0 | 0 |
| `ophthalmology` | 9 | 9 | 9 | 7 | 149 / 150 | 740 | 0 | 7 | 2 | 0 | 0 |
| `optometry` | 9 | 9 | 9 | 9 | 128 / 130 | 944 | 0 | 9 | 0 | 0 | 0 |
| `cardiology` | 10 | 10 | 10 | 8 | 241 / 276 | 737 | 5 | 4 | 0 | 1 | 0 |
| `orthopedics` | 10 | 10 | 10 | 2 | 186 / 210 | 663 | 0 | 10 | 0 | 0 | 0 |
| `ent` | 9 | 9 | 9 | 5 | 101 / 104 | 324 | 0 | 9 | 0 | 0 | 0 |
| `gastroenterology` | 9 | 9 | 9 | 5 | 167 / 179 | 453 | 0 | 9 | 0 | 0 | 0 |
| `podiatry` | 9 | 9 | 9 | 8 | 98 / 99 | 579 | 0 | 8 | 1 | 0 | 0 |
| `urology` | 9 | 9 | 9 | 4 | 114 / 116 | 351 | 0 | 9 | 0 | 0 | 0 |
| `neurology` | 9 | 9 | 9 | 8 | 263 / 281 | 640 | 0 | 9 | 0 | 0 | 0 |
| `allergy-immunology` | 9 | 9 | 9 | 7 | 34 / 42 | 118 | 0 | 4 | 2 | 3 | 0 |
| `endocrinology` | 9 | 12 | 12 | 6 | 98 / 112 | 239 | 0 | 0 | 6 | 3 | 0 |
| `rheumatology` | 9 | 9 | 9 | 5 | 94 / 103 | 215 | 1 | 0 | 4 | 4 | 0 |
| `pulmonology` | 9 | 10 | 10 | 9 | 113 / 146 | 321 | 1 | 1 | 1 | 6 | 0 |
| `physical-therapy` | 9 | 9 | 9 | 6 | 491 / 491 | 2,146 | 0 | 9 | 0 | 0 | 0 |
| `chiropractic` | 9 | 9 | 9 | 6 | 68 / 69 | 563 | 0 | 0 | 6 | 3 | 0 |
| `nurse-practitioner` | 11 | 11 | 11 | 9 | 1,036 / 1,036 | 4,713 | 0 | 11 | 0 | 0 | 0 |
| **All** | 279 |  |  |  | 6,973 |  | 19 | 192 | 36 | 30 | 2 |

Re-identification rule: Stratified by primary specialty (quotas in QUOTA, pediatrics first, then the scarcest), one provider per CMS clinician, one CMS group per practice, at most 2 addresses per provider and 5 per practice; providers per practice capped by the group-size band {"1":1,"2-5":3,"6-20":4,"21-100":6,"100+":18} and, for groups of 4 or more, strictly fewer than the group's clinicians at each ZIP (a group of 2 or 3 is kept whole where its other members pass, which puts a few specialties above quota); every provider matches at least 3 Los Angeles County clinicians on its shown fields (fallbacks in order: primary specialty only; ten-year band; primary specialty only, ten-year band; no band; primary specialty only, no band). Zocdoc's own counts are not available (layout reference only; nothing queried); the CMS slice count stands in.

## Plan §2 state at the clock and layout states

- Upcoming visits: `appt-0073` (pat-001, prv-0025, 2026-11-19T08:30:00-08:00); `appt-0074` (pat-004, prv-0234, 2026-11-24T10:40:00-08:00); `appt-0075` (pat-001, prv-0083, 2026-12-03T10:40:00-08:00); `appt-0076` (pat-002, prv-0278, 2026-12-10T13:30:00-08:00); `appt-0077` (pat-003, prv-0114, 2026-12-19T09:00:00-08:00).
- The saved provider's only open slot this week is taken by the scheduled event `evt-vw-seed1-002` at 2026-11-18T11:42:00-08:00 (`slot:prv-0211:loc-0102:in_person:20261120T1000`).
- Acceptance of cobaltcare-ppo-silver ending next month: `prv-0083` (to 2026-12-15).
- Provider page: `prv-0011`, a pediatrician with 24 detailed reviews and 2 locations.
- Task 1 Mandarin-speaking pediatricians with Saturday hours: M1 `prv-0234`, M2 `prv-0100`, M3 `prv-0037`, M4 `prv-0236`, M5 `prv-0034`, M6 `prv-0030`.
- Search example (pediatrics, 90034, 5 miles, cobaltcare-ppo-silver, Mandarin, 2026-11-21): 4 (`prv-0100`, `prv-0236`, `prv-0037`, `prv-0234`); for Mia (her own plan): 3 (`prv-0100`, `prv-0034`, `prv-0234`). Results page (pediatrics near 90034 with the plan): 37.
- Scheduled events: `evt-vw-seed1-001` slot.opened at 2026-11-18T10:05:00-08:00; `evt-vw-seed1-002` slot.closed at 2026-11-18T11:42:00-08:00; `evt-vw-seed1-003` slot.closed at 2026-11-18T13:10:00-08:00; `evt-vw-seed1-004` slot.opened at 2026-11-19T07:45:00-08:00; `evt-vw-seed1-005` slot.closed at 2026-11-19T16:20:00-08:00.

## Gaps

- Past closures: Closures before the clock are stored only for the household's 13 providers (their history routes around them); past slots are never shown, so other providers' past closures would be invisible. From the clock on, every provider has its holidays, vacations and other closures.
- After 2026-11-18T09:00:00-08:00: the household's booked visits (to 2026-12-19), closures and plan changes; no reviews, fees or past notices (by design).
- Before the window: listed_since, plan acceptance and hours start before 2025 for providers already listed then (filled dates; see provider presence).
- Thin by source: dentistry: 3 CMS dentists pass k >= 3, 2 invented; reviews are a detailed sample per provider; each provider's all-time count and averages are in review_summary.
- Months with no dated record at all: none.

## Commands

```sh
cd apps/visitwise
node tools/generate-seeds.cjs --seed 1 --check
node tools/coverage.cjs --check
node tools/real-data.cjs --check
```
