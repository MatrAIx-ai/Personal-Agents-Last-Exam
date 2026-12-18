# Visitwise seed-1: coverage

Written by `tools/coverage.cjs` (do not edit by hand). Every Agent-visible number below was counted through the App's Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file. Hours and closures are counted from the seed file (an Agent sees only the open slots computed from them).

## Seed and count

| Item | Value |
| :--- | :--- |
| Seed file | `apps/visitwise/seeds/seed-1.json` (scheduled events: `seeds/seed-1.events.json`, 5) |
| Bytes / SHA-256 | 1,587,409 / `4ec5615d121607162073dbe8791ffbe47cb19afaa6e1c9ba05debd38344ec6be` |
| Generator | `tools/generate-seeds.cjs --seed 1 (mulberry32, seed visitwise-seed-1)` |
| Clock (`virtual_now`) | 2026-11-18T09:00:00-08:00 |
| Time zone (all local dates) | America/Los_Angeles |
| Report window | 2025-01-01 to 2026-12-31 (730 days) |
| Core `env.load_seed` `loaded` | 4,430 objects = 4,430 seed records; stored snapshot equals the seed: true |
| Provenance bundle | `visitwise-seed-1` (contribution/dataset.json re-scoped to the seed), Core automated check: pass |
| Agent reads | `specialties.list` 1, `plans.list` 1, `household.get` 1, `appointments.list` 4, `notices.list` 1, `providers.get` 285, `reviews.list` 392, `practices.get` 149, `search` 56 (registry `visitwise.registry.json`) |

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
| Providers | about 140 | 285 (283 CMS-derived, 2 invented) | The search needs at least 5 providers in every one of the 25 specialty filters (most specialties take 9, so the plan, language and availability filters have providers left to narrow) and 46 pediatricians so the 90034 results page with the household plan shows 25 to 45. |
| Practices | 55 | 149 | Each provider is one real CMS clinician. k >= 3 on every displayed fact and the roster rule (a practice showing several providers of one CMS group must match at least 3 real county groups) leave almost every real group with one provider per practice, so providers of different groups of one size band are combined into composite practices of up to 5; each provider keeps its own real addresses. |
| Locations | 65 | 334 | Each is a real address of a provider's CMS group (ZIP and mailing city kept, street invented), at most 2 per provider and 5 per practice; providers of a composite practice share a location only within one ZIP and city, so more providers bring more addresses. |
| Carriers and plans | 12 and 36 | 12 and 36 | As planned. |
| Dated verified reviews | about 1,200 | 1,285 | As planned. |
| Household appointments | 60 to 80 | 77 | As planned. |
| Seed size | under the 2 MiB cap (about 1.5 MiB) | 1,587,409 bytes (1.51 MiB) | Cap met. |

## Headline

- 285 providers (283 CMS-derived, 2 invented dentists) in 149 practices at 334 locations, across 28 ZIPs of the `la-westside` slice; every one of the 25 specialties has at least 5 providers by primary specialty and 5 in the default search.
- 598 weekly-hours templates and 1,475 closures or extra hours; 12 carriers and 36 plans, 1,960 provider-plan acceptance rows.
- 1,285 detailed reviews (from 2025-01-01 to 2026-11-18); review summaries total 39,213 all-time ratings.
- The household (4 people): 77 visits (62 completed, 4 cancelled by patient, 2 cancelled by practice, 2 rescheduled, 2 no show, 5 booked), 4 fees, 171 notices.
- Distinct local dates over all dated fields (deduplicated): 988, from 2015-01-09 to 2027-01-01; 666 of the 730 days of the window.

## Record kinds: real, mixed, filled and synthetic

Labels are those of `evidence/data/labels.json` (`tools/real-data.cjs`; format and reasons in `evidence/data/record-kinds.md`). "Published by Zocdoc" kinds are synthetic because Zocdoc's terms forbid collecting them; keeping them synthetic is proposed in the PR and the reviewer has not yet answered.

| Kind | Records | Real | Mixed | Filled | Synthetic | By source | Date field |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- | :--- |
| `providers` (public) | 285 | 0 | 283 | 0 | 2 | `cms-ndf-2026-12-04` 283, `seed-generator` 2 | `listed_since` |
| `practices` (public) | 149 | 0 | 147 | 0 | 2 | `cms-ndf-2026-12-04` 147, `seed-generator` 2 | - |
| `locations` (public) | 334 | 0 | 332 | 0 | 2 | `cms-ndf-2026-12-04` 332, `seed-generator` 2 | - |
| `carriers` (published by Zocdoc) | 12 | 0 | 0 | 0 | 12 | `seed-generator` 12 | - |
| `plans` (published by Zocdoc) | 36 | 0 | 0 | 0 | 36 | `seed-generator` 36 | - |
| `templates` (published by Zocdoc) | 598 | 0 | 0 | 0 | 598 | `seed-generator` 598 | - |
| `exceptions` (published by Zocdoc) | 1,475 | 0 | 0 | 0 | 1,475 | `seed-generator` 1,475 | `date` |
| `reviews` (published by Zocdoc) | 1,285 | 0 | 0 | 0 | 1,285 | `seed-generator` 1,285 | `submitted_at` |
| `patients` | 4 | 0 | 0 | 0 | 4 | `seed-generator` 4 | - |
| `appointments` | 77 | 0 | 0 | 0 | 77 | `seed-generator` 77 | `start` |
| `fees` | 4 | 0 | 0 | 0 | 4 | `seed-generator` 4 | `created_at` |
| `notices` | 171 | 0 | 0 | 0 | 171 | `seed-generator` 171 | `created_at` |
| `holds` | 0 | 0 | 0 | 0 | 0 |  | - |
| `slot_overrides` | 0 | 0 | 0 | 0 | 0 |  | - |
| **All records** | 4,430 | 0 | 762 | 0 | 3,668 |  |  |

The total equals Core's `loaded` (4,430). Real-derived share: 17.2% of all records; 99.2% of the directory kinds (providers, practices, locations).

## By month (local dates, America/Los_Angeles)

One date field per source. Columns: providers listed (`listed_since`), plan acceptance starts (`accepted_plans[].from`), household coverage starts, practice policy versions, hours templates (`from`), closures and extra hours (`date`), reviews (`submitted_at`), household visits (`start`), fees and notices (`created_at`).

| Month | Listed | Plan from | Coverage from | Policy from | Hours from | Closures | Reviews | Visits | Fees | Notices | Distinct dates |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| before 2025 | 272 | 1,695 | 0 | 149 | 528 | 0 | 0 | 0 | 0 | 0 | 321 |
| 2025-01 | 0 | 0 | 4 | 0 | 0 | 17 | 61 | 2 | 0 | 5 | 28 |
| 2025-02 | 0 | 0 | 0 | 0 | 0 | 14 | 51 | 3 | 0 | 3 | 25 |
| 2025-03 | 0 | 11 | 0 | 9 | 0 | 10 | 50 | 3 | 0 | 11 | 25 |
| 2025-04 | 0 | 9 | 0 | 0 | 0 | 9 | 34 | 7 | 0 | 17 | 30 |
| 2025-05 | 1 | 22 | 0 | 0 | 1 | 21 | 46 | 4 | 0 | 5 | 26 |
| 2025-06 | 0 | 8 | 0 | 11 | 11 | 9 | 36 | 3 | 0 | 7 | 27 |
| 2025-07 | 2 | 20 | 0 | 0 | 3 | 29 | 49 | 1 | 0 | 3 | 28 |
| 2025-08 | 0 | 4 | 0 | 0 | 0 | 15 | 65 | 2 | 0 | 4 | 30 |
| 2025-09 | 1 | 14 | 0 | 9 | 11 | 25 | 63 | 4 | 0 | 8 | 28 |
| 2025-10 | 1 | 13 | 0 | 0 | 3 | 8 | 54 | 5 | 0 | 13 | 28 |
| 2025-11 | 0 | 11 | 0 | 0 | 0 | 37 | 64 | 1 | 0 | 2 | 27 |
| 2025-12 | 0 | 9 | 0 | 0 | 0 | 31 | 45 | 3 | 0 | 7 | 26 |
| 2026-01 | 0 | 5 | 1 | 7 | 9 | 21 | 71 | 2 | 0 | 5 | 29 |
| 2026-02 | 1 | 16 | 0 | 0 | 2 | 11 | 44 | 4 | 1 | 13 | 28 |
| 2026-03 | 2 | 24 | 0 | 0 | 12 | 6 | 62 | 4 | 0 | 7 | 28 |
| 2026-04 | 0 | 16 | 0 | 6 | 0 | 18 | 57 | 2 | 0 | 5 | 29 |
| 2026-05 | 1 | 19 | 0 | 0 | 1 | 19 | 56 | 4 | 1 | 7 | 29 |
| 2026-06 | 1 | 11 | 0 | 0 | 10 | 10 | 43 | 4 | 0 | 7 | 25 |
| 2026-07 | 2 | 21 | 0 | 4 | 5 | 31 | 57 | 2 | 1 | 7 | 29 |
| 2026-08 | 1 | 12 | 0 | 7 | 2 | 20 | 65 | 3 | 0 | 7 | 31 |
| 2026-09 | 0 | 4 | 0 | 7 | 0 | 31 | 76 | 2 | 0 | 7 | 29 |
| 2026-10 | 0 | 16 | 0 | 0 | 0 | 15 | 58 | 6 | 1 | 14 | 31 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 388 | 78 | 3 | 0 | 7 | 27 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 439 | 0 | 3 | 0 | 0 | 23 |
| after 2026 | 0 | 0 | 0 | 0 | 0 | 241 | 0 | 0 | 0 | 0 | 1 |
| **Total** | 285 | 1,960 | 5 | 209 | 598 | 1,475 | 1,285 | 77 | 4 | 171 | 988 (dedup.) |

## Dates per field

| Field | Records | In the window | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | ---: | :--- | :--- |
| `providers.listed_since` | 285 | 13 | 268 | 2015-01-09 | 2026-08-10 |
| `providers.accepted_plans[].from` | 1,960 | 265 | 282 | 2019-01-01 | 2026-10-01 |
| `household.patients[].coverages[].from` | 5 | 5 | 2 | 2025-01-01 | 2026-01-01 |
| `practices.policy_versions[].from` | 209 | 60 | 13 | 2023-01-01 | 2026-09-01 |
| `templates.from` | 598 | 70 | 48 | 2024-07-01 | 2026-08-10 |
| `exceptions.date` | 1,475 | 1,234 | 256 | 2025-01-01 | 2027-01-01 |
| `reviews.submitted_at` | 1,285 | 1,285 | 564 | 2025-01-01 | 2026-11-18 |
| `appointments.start` | 77 | 77 | 72 | 2025-01-14 | 2026-12-19 |
| `fees.created_at` | 4 | 4 | 4 | 2026-02-25 | 2026-10-06 |
| `notices.created_at` | 171 | 171 | 146 | 2025-01-13 | 2026-11-17 |
| **All (deduplicated)** |  |  | 988 | 2015-01-09 | 2027-01-01 |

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
| 2026-09 | 2 | 2 completed | pat-001 1, pat-002 1 | 0 | 7 |
| 2026-10 | 6 | 1 cancelled by patient, 4 completed, 1 cancelled by practice | pat-001 2, pat-002 1, pat-003 2, pat-004 1 | 1 | 14 |
| 2026-11 | 3 | 1 completed, 2 booked | pat-001 2, pat-004 1 | 0 | 7 |
| 2026-12 | 3 | 3 booked | pat-001 1, pat-002 1, pat-003 1 | 0 | 0 |
| **Total** | 77 |  |  | 4 | 171 |

## Providers listed, by month: observed in CMS, filled, synthetic

A provider counts from its `listed_since`. "Observed" months are those from the CMS release that first lists the clinician in Los Angeles County (quarterly archives 2025-01-16 to 2026-10-15; "2025-01" means January 2025 or earlier); "filled" months are before that release; the 2 invented dentists are synthetic.

| Month | Listed | Observed in CMS | Filled | Synthetic |
| :--- | ---: | ---: | ---: | ---: |
| 2025-01 | 272 | 236 | 34 | 2 |
| 2025-02 | 272 | 236 | 34 | 2 |
| 2025-03 | 272 | 236 | 34 | 2 |
| 2025-04 | 272 | 239 | 31 | 2 |
| 2025-05 | 273 | 239 | 32 | 2 |
| 2025-06 | 273 | 239 | 32 | 2 |
| 2025-07 | 275 | 254 | 19 | 2 |
| 2025-08 | 275 | 254 | 19 | 2 |
| 2025-09 | 276 | 254 | 20 | 2 |
| 2025-10 | 277 | 260 | 15 | 2 |
| 2025-11 | 277 | 260 | 15 | 2 |
| 2025-12 | 277 | 260 | 15 | 2 |
| 2026-01 | 277 | 262 | 13 | 2 |
| 2026-02 | 278 | 262 | 14 | 2 |
| 2026-03 | 280 | 262 | 16 | 2 |
| 2026-04 | 280 | 269 | 9 | 2 |
| 2026-05 | 281 | 269 | 10 | 2 |
| 2026-06 | 282 | 269 | 11 | 2 |
| 2026-07 | 284 | 278 | 4 | 2 |
| 2026-08 | 285 | 278 | 5 | 2 |
| 2026-09 | 285 | 278 | 5 | 2 |
| 2026-10 | 285 | 283 | 0 | 2 |
| 2026-11 | 285 | 283 | 0 | 2 |
| 2026-12 | 285 | 283 | 0 | 2 |

## Specialties

Seeded = providers whose primary specialty it is; shown = `specialties.list` `provider_count` (primary or shown secondary specialty); search = `visitwise.search` with the specialty only (home ZIP 90034, the next 7 days) and with the household plan cobaltcare-ppo-silver; CMS = distinct clinicians in the slice (primary / any) and in Los Angeles County (primary), release 2026-12-04. The k columns count the CMS-derived providers by the step that made k >= 3 on the full displayed key (a provider can take more than one step: the listing date filled with any of the others).

| Specialty | Seeded | Shown | Search | With plan | CMS slice | CMS county | As published | Listing date filled | Secondary hidden | Ten-year band | No band | Invented |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `family-medicine` | 16 | 16 | 16 | 14 | 561 / 609 | 3,235 | 16 | 0 | 0 | 0 | 0 | 0 |
| `internal-medicine` | 15 | 37 | 37 | 25 | 886 / 1,869 | 3,931 | 15 | 0 | 0 | 0 | 0 | 0 |
| `pediatrics` | 46 | 46 | 46 | 37 | 103 / 205 | 318 | 11 | 27 | 7 | 7 | 0 | 0 |
| `obgyn` | 12 | 12 | 12 | 10 | 225 / 234 | 819 | 12 | 0 | 0 | 0 | 0 | 0 |
| `dermatology` | 12 | 12 | 12 | 10 | 168 / 172 | 514 | 12 | 0 | 0 | 0 | 0 | 0 |
| `dentistry` | 5 | 5 | 5 | 4 | 9 / 9 | 71 | 0 | 0 | 0 | 0 | 3 | 2 |
| `psychiatry` | 10 | 10 | 10 | 9 | 323 / 330 | 1,086 | 8 | 2 | 0 | 0 | 0 | 0 |
| `psychology` | 9 | 9 | 9 | 9 | 305 / 305 | 1,002 | 9 | 0 | 0 | 0 | 0 | 0 |
| `therapy-counseling` | 12 | 12 | 12 | 5 | 398 / 398 | 2,344 | 12 | 0 | 0 | 0 | 0 | 0 |
| `ophthalmology` | 9 | 9 | 9 | 6 | 149 / 150 | 740 | 7 | 2 | 0 | 0 | 0 | 0 |
| `optometry` | 9 | 9 | 9 | 7 | 128 / 130 | 944 | 8 | 1 | 0 | 0 | 0 | 0 |
| `cardiology` | 9 | 9 | 9 | 7 | 241 / 276 | 737 | 9 | 0 | 0 | 0 | 0 | 0 |
| `orthopedics` | 10 | 10 | 10 | 10 | 186 / 210 | 663 | 10 | 0 | 0 | 0 | 0 | 0 |
| `ent` | 9 | 9 | 9 | 8 | 101 / 104 | 324 | 9 | 0 | 0 | 0 | 0 | 0 |
| `gastroenterology` | 9 | 9 | 9 | 6 | 167 / 179 | 453 | 9 | 0 | 0 | 0 | 0 | 0 |
| `podiatry` | 9 | 9 | 9 | 7 | 98 / 99 | 579 | 4 | 1 | 0 | 4 | 0 | 0 |
| `urology` | 9 | 9 | 9 | 9 | 114 / 116 | 351 | 9 | 0 | 0 | 0 | 0 | 0 |
| `neurology` | 9 | 9 | 9 | 7 | 263 / 281 | 640 | 9 | 0 | 0 | 0 | 0 | 0 |
| `allergy-immunology` | 9 | 9 | 9 | 6 | 34 / 42 | 118 | 2 | 1 | 4 | 2 | 3 | 0 |
| `endocrinology` | 9 | 12 | 12 | 9 | 98 / 112 | 239 | 9 | 0 | 0 | 0 | 0 | 0 |
| `rheumatology` | 9 | 9 | 9 | 7 | 94 / 103 | 215 | 9 | 0 | 0 | 0 | 0 | 0 |
| `pulmonology` | 9 | 9 | 9 | 8 | 113 / 146 | 321 | 9 | 0 | 0 | 0 | 0 | 0 |
| `physical-therapy` | 10 | 10 | 10 | 9 | 491 / 491 | 2,146 | 10 | 0 | 0 | 0 | 0 | 0 |
| `chiropractic` | 9 | 9 | 9 | 3 | 68 / 69 | 563 | 0 | 0 | 0 | 6 | 3 | 0 |
| `nurse-practitioner` | 11 | 11 | 11 | 10 | 1,036 / 1,036 | 4,713 | 11 | 0 | 0 | 0 | 0 | 0 |
| **All** | 285 |  |  |  | 6,973 |  | 219 | 34 | 11 | 19 | 9 | 2 |

Re-identification rule: Stratified by primary specialty (quotas in QUOTA, pediatrics first, then the scarcest, spread over ZIPs and groups), one provider per CMS clinician, at most 2 addresses per provider and 5 per practice; providers per practice capped by the group-size band {"1":1,"2-5":3,"6-20":4,"21-100":6,"100+":18} and, for groups of 4 or more, strictly fewer than the group's clinicians at each ZIP (a group of 2 or 3 is kept together where its other members pass, which puts a few specialties above quota). Every CMS-derived provider's full displayed key (the shown specialty set, credential class, gender, shown graduation band, the ZIP and mailing city of every shown address, the practice-size band, video visits yes or no and, where it is shown, the CMS release in which the clinician is first listed) matches at least 3 Los Angeles County clinicians in the CMS file. Fallbacks, used only where needed, in order: listing date filled; primary specialty only; primary specialty only, listing date filled; ten-year band; ten-year band, listing date filled; primary specialty only, ten-year band; primary specialty only, ten-year band, listing date filled; no band; no band, listing date filled; primary specialty only, no band; primary specialty only, no band, listing date filled; each step first with both shown addresses, then with one. "Listing date filled" means the listing date is drawn before 2025 instead of from the release. Video status and ZIPs are never changed. Roster rule: where a practice shows two or more providers drawn from one CMS group, at least 3 real Los Angeles County groups of the same size band, with an address at every shown ZIP and city, each hold a different clinician matching every member's full displayed key; where that fails, the group's providers are split over separate practices. Composite practices: providers left alone in their practice by the roster rule, from different CMS groups of one size band (not solo clinicians), are combined into practices of up to 5 providers, within the size band's cap (neighbouring ZIPs first); a composite holds at most one provider of any CMS group, so it shows no real roster, and each provider keeps its own displayed key. Smallest k over the full displayed key: 3; smallest roster k: 3. No Zocdoc count was recorded (part of the exception we proposed in the PR, which the reviewer has not yet answered); the CMS slice count stands in.

## Plan §2 state at the clock and layout states

- Upcoming visits: `appt-0073` (pat-001, prv-0025, 2026-11-19T08:30:00-08:00); `appt-0074` (pat-004, prv-0234, 2026-11-24T10:40:00-08:00); `appt-0075` (pat-001, prv-0083, 2026-12-03T10:40:00-08:00); `appt-0076` (pat-002, prv-0278, 2026-12-10T13:30:00-08:00); `appt-0077` (pat-003, prv-0114, 2026-12-19T09:00:00-08:00).
- The saved provider's only open slot this week is taken by the scheduled event `evt-vw-seed1-002` at 2026-11-18T11:42:00-08:00 (`slot:prv-0146:loc-0187:in_person:20261118T1400`).
- Acceptance of cobaltcare-ppo-silver ending next month: `prv-0083` (to 2026-12-15).
- Provider page: `prv-0011`, a pediatrician with 24 detailed reviews and 2 locations.
- Task 1 Mandarin-speaking pediatricians with Saturday hours: M1 `prv-0234`, M2 `prv-0100`, M3 `prv-0037`, M4 `prv-0236`, M5 `prv-0034`, M6 `prv-0030`.
- Search example (pediatrics, 90034, 5 miles, cobaltcare-ppo-silver, Mandarin, 2026-11-21): 4 (`prv-0100`, `prv-0236`, `prv-0037`, `prv-0234`); for Mia (her own plan): 3 (`prv-0034`, `prv-0100`, `prv-0234`). Results page (pediatrics near 90034 with the plan): 37.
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
