# Visitwise seed-1: coverage

Written by `tools/coverage.cjs` (do not edit by hand). Every Agent-visible number below was counted through the App's Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file. Hours and closures are counted from the seed file (an Agent sees only the open slots computed from them).

## Seed and count

| Item | Value |
| :--- | :--- |
| Seed file | `apps/visitwise/seeds/seed-1.json` (scheduled events: `seeds/seed-1.events.json`, 5) |
| Bytes / SHA-256 | 1,590,912 / `c9a0391fd04d679ec99e8efe6b3ce8f073ecbb8cc57fae4c5d51912f97b00e15` |
| Generator | `tools/generate-seeds.cjs --seed 1 (mulberry32, seed visitwise-seed-1)` |
| Clock (`virtual_now`) | 2026-11-18T09:00:00-08:00 |
| Time zone (all local dates) | America/Los_Angeles |
| Report window | 2025-01-01 to 2026-12-31 (730 days) |
| Core `env.load_seed` `loaded` | 4,425 objects = 4,425 seed records; stored snapshot equals the seed: true |
| Provenance bundle | `visitwise-seed-1` (contribution/dataset.json re-scoped to the seed), Core automated check: pass |
| Agent reads | `specialties.list` 1, `plans.list` 1, `household.get` 1, `appointments.list` 4, `notices.list` 1, `providers.get` 285, `reviews.list` 393, `practices.get` 149, `search` 56 (registry `visitwise.registry.json`) |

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
| Practices | 55 | 149 | Each provider is one real CMS clinician. k >= 3 under the published rule on every displayed fact and the roster rule (a practice showing several providers of one CMS group must match at least 3 county groups) leave almost every real group with one provider per practice, so providers of different groups of one size band are combined into invented composite practices of 2 to 5 (labeled synthetic); each provider keeps its own real addresses. |
| Locations | 65 | 315 | Each is a real address of a provider's CMS group (ZIP and mailing city kept, street invented), at most 2 per provider and 5 per practice; providers of a composite practice share a location only within one ZIP and city, so more providers bring more addresses. |
| Carriers and plans | 12 and 36 | 12 and 36 | As planned. |
| Dated verified reviews | about 1,200 | 1,359 | As planned. |
| Household appointments | 60 to 80 | 77 | As planned. |
| Seed size | under the 2 MiB cap (about 1.5 MiB) | 1,590,912 bytes (1.52 MiB) | Cap met. |

## Headline

- 285 providers (283 CMS-derived, 2 invented dentists) in 149 practices at 315 locations, across 28 ZIPs of the `la-westside` slice; every one of the 25 specialties has at least 5 providers by primary specialty and 5 in the default search.
- 581 weekly-hours templates and 1,432 closures or extra hours; 12 carriers and 36 plans, 1,973 provider-plan acceptance rows.
- 1,359 detailed reviews (from 2025-01-01 to 2026-11-18); review summaries total 40,876 all-time ratings.
- The household (4 people): 77 visits (62 completed, 4 cancelled by patient, 2 cancelled by practice, 2 rescheduled, 2 no show, 5 booked), 4 fees, 171 notices.
- Distinct local dates over all dated fields (deduplicated): 985, from 2015-01-09 to 2027-01-01; 656 of the 730 days of the window.

## Record kinds: real, mixed, filled and synthetic

Labels are those of `evidence/data/labels.json` (`tools/real-data.cjs`; format and reasons in `evidence/data/record-kinds.md`). "Published by Zocdoc" kinds are synthetic because Zocdoc's terms forbid collecting them; keeping them synthetic is proposed in the PR and the reviewer has not yet answered.

| Kind | Records | Real | Mixed | Filled | Synthetic | By source | Date field |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- | :--- |
| `providers` (public) | 285 | 0 | 283 | 0 | 2 | `cms-ndf-2026-12-04` 283, `seed-generator` 2 | `listed_since` |
| `practices` (public) | 149 | 0 | 73 | 0 | 76 | `seed-generator` 76, `cms-ndf-2026-12-04` 73 | - |
| `locations` (public) | 315 | 0 | 313 | 0 | 2 | `cms-ndf-2026-12-04` 313, `seed-generator` 2 | - |
| `carriers` (published by Zocdoc) | 12 | 0 | 0 | 0 | 12 | `seed-generator` 12 | - |
| `plans` (published by Zocdoc) | 36 | 0 | 0 | 0 | 36 | `seed-generator` 36 | - |
| `templates` (published by Zocdoc) | 581 | 0 | 0 | 0 | 581 | `seed-generator` 581 | - |
| `exceptions` (published by Zocdoc) | 1,432 | 0 | 0 | 0 | 1,432 | `seed-generator` 1,432 | `date` |
| `reviews` (published by Zocdoc) | 1,359 | 0 | 0 | 0 | 1,359 | `seed-generator` 1,359 | `submitted_at` |
| `patients` | 4 | 0 | 0 | 0 | 4 | `seed-generator` 4 | - |
| `appointments` | 77 | 0 | 0 | 0 | 77 | `seed-generator` 77 | `start` |
| `fees` | 4 | 0 | 0 | 0 | 4 | `seed-generator` 4 | `created_at` |
| `notices` | 171 | 0 | 0 | 0 | 171 | `seed-generator` 171 | `created_at` |
| `holds` | 0 | 0 | 0 | 0 | 0 |  | - |
| `slot_overrides` | 0 | 0 | 0 | 0 | 0 |  | - |
| **All records** | 4,425 | 0 | 669 | 0 | 3,756 |  |  |

The total equals Core's `loaded` (4,425). Real-derived share: 15.1% of all records; 89.3% of the directory kinds (providers, practices, locations): providers 283 of 285, practices 73 of 149, locations 313 of 315.

Practices: 73 of one CMS group, or a clinician who bills alone (`mixed`; 72 of them show one provider), 74 composite practices (`synthetic`: invented groupings of single providers from different CMS groups, whose only CMS-derived fact is the size band those groups share) and 2 invented dentists' practices.

## By month (local dates, America/Los_Angeles)

One date field per source. Columns: providers listed (`listed_since`), plan acceptance starts (`accepted_plans[].from`), household coverage starts, practice policy versions, hours templates (`from`), closures and extra hours (`date`), reviews (`submitted_at`), household visits (`start`), fees and notices (`created_at`).

| Month | Listed | Plan from | Coverage from | Policy from | Hours from | Closures | Reviews | Visits | Fees | Notices | Distinct dates |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| before 2025 | 275 | 1,754 | 0 | 149 | 513 | 0 | 0 | 0 | 0 | 0 | 328 |
| 2025-01 | 0 | 0 | 4 | 0 | 0 | 17 | 64 | 2 | 0 | 5 | 29 |
| 2025-02 | 0 | 0 | 0 | 0 | 0 | 12 | 45 | 3 | 0 | 3 | 24 |
| 2025-03 | 0 | 8 | 0 | 9 | 0 | 10 | 59 | 3 | 0 | 11 | 28 |
| 2025-04 | 0 | 8 | 0 | 0 | 0 | 9 | 42 | 7 | 0 | 17 | 28 |
| 2025-05 | 1 | 18 | 0 | 0 | 1 | 20 | 46 | 4 | 0 | 5 | 26 |
| 2025-06 | 0 | 6 | 0 | 11 | 12 | 9 | 37 | 3 | 0 | 7 | 28 |
| 2025-07 | 2 | 23 | 0 | 0 | 3 | 27 | 44 | 1 | 0 | 3 | 25 |
| 2025-08 | 0 | 7 | 0 | 0 | 0 | 15 | 58 | 2 | 0 | 4 | 30 |
| 2025-09 | 1 | 11 | 0 | 9 | 10 | 24 | 71 | 4 | 0 | 8 | 27 |
| 2025-10 | 0 | 6 | 0 | 0 | 0 | 8 | 60 | 5 | 0 | 13 | 28 |
| 2025-11 | 0 | 10 | 0 | 0 | 0 | 40 | 65 | 1 | 0 | 2 | 29 |
| 2025-12 | 0 | 10 | 0 | 0 | 0 | 32 | 51 | 3 | 0 | 7 | 27 |
| 2026-01 | 0 | 8 | 1 | 7 | 12 | 19 | 79 | 2 | 0 | 5 | 28 |
| 2026-02 | 1 | 16 | 0 | 0 | 2 | 9 | 61 | 4 | 1 | 13 | 27 |
| 2026-03 | 2 | 22 | 0 | 0 | 14 | 6 | 60 | 4 | 0 | 7 | 30 |
| 2026-04 | 0 | 5 | 0 | 6 | 0 | 18 | 55 | 2 | 0 | 5 | 29 |
| 2026-05 | 1 | 14 | 0 | 0 | 1 | 18 | 64 | 4 | 1 | 7 | 29 |
| 2026-06 | 1 | 10 | 0 | 0 | 11 | 10 | 44 | 4 | 0 | 7 | 25 |
| 2026-07 | 1 | 15 | 0 | 4 | 2 | 28 | 47 | 2 | 1 | 7 | 26 |
| 2026-08 | 0 | 10 | 0 | 7 | 0 | 20 | 70 | 3 | 0 | 7 | 28 |
| 2026-09 | 0 | 3 | 0 | 7 | 0 | 30 | 93 | 2 | 0 | 7 | 30 |
| 2026-10 | 0 | 9 | 0 | 0 | 0 | 13 | 66 | 6 | 1 | 14 | 27 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 374 | 78 | 3 | 0 | 7 | 26 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 427 | 0 | 3 | 0 | 0 | 22 |
| after 2026 | 0 | 0 | 0 | 0 | 0 | 237 | 0 | 0 | 0 | 0 | 1 |
| **Total** | 285 | 1,973 | 5 | 209 | 581 | 1,432 | 1,359 | 77 | 4 | 171 | 985 (dedup.) |

## Dates per field

| Field | Records | In the window | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | ---: | :--- | :--- |
| `providers.listed_since` | 285 | 10 | 271 | 2015-01-09 | 2026-07-09 |
| `providers.accepted_plans[].from` | 1,973 | 219 | 280 | 2019-01-01 | 2026-10-01 |
| `household.patients[].coverages[].from` | 5 | 5 | 2 | 2025-01-01 | 2026-01-01 |
| `practices.policy_versions[].from` | 209 | 60 | 13 | 2023-01-01 | 2026-09-01 |
| `templates.from` | 581 | 68 | 45 | 2024-07-01 | 2026-07-09 |
| `exceptions.date` | 1,432 | 1,195 | 252 | 2025-01-01 | 2027-01-01 |
| `reviews.submitted_at` | 1,359 | 1,359 | 580 | 2025-01-01 | 2026-11-18 |
| `appointments.start` | 77 | 77 | 72 | 2025-01-14 | 2026-12-19 |
| `fees.created_at` | 4 | 4 | 4 | 2026-02-25 | 2026-10-05 |
| `notices.created_at` | 171 | 171 | 146 | 2025-01-13 | 2026-11-17 |
| **All (deduplicated)** |  |  | 985 | 2015-01-09 | 2027-01-01 |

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

## Providers listed, by month: listing date from a CMS release, filled, synthetic

A provider counts from its `listed_since`, as the page shows it. A date after 2025-01-16 comes from the CMS release that first lists the clinician in Los Angeles County (quarterly archives 2025-01-16 to 2026-10-15); a date before 2025 is filled (drawn from the shown graduation band); the 2 invented dentists are synthetic. Nothing hidden, such as the release behind a filled date, is counted.

| Month | Listed | From a CMS release | Filled | Synthetic |
| :--- | ---: | ---: | ---: | ---: |
| 2025-01 | 275 | 0 | 273 | 2 |
| 2025-02 | 275 | 0 | 273 | 2 |
| 2025-03 | 275 | 0 | 273 | 2 |
| 2025-04 | 275 | 0 | 273 | 2 |
| 2025-05 | 276 | 1 | 273 | 2 |
| 2025-06 | 276 | 1 | 273 | 2 |
| 2025-07 | 278 | 3 | 273 | 2 |
| 2025-08 | 278 | 3 | 273 | 2 |
| 2025-09 | 279 | 4 | 273 | 2 |
| 2025-10 | 279 | 4 | 273 | 2 |
| 2025-11 | 279 | 4 | 273 | 2 |
| 2025-12 | 279 | 4 | 273 | 2 |
| 2026-01 | 279 | 4 | 273 | 2 |
| 2026-02 | 280 | 5 | 273 | 2 |
| 2026-03 | 282 | 7 | 273 | 2 |
| 2026-04 | 282 | 7 | 273 | 2 |
| 2026-05 | 283 | 8 | 273 | 2 |
| 2026-06 | 284 | 9 | 273 | 2 |
| 2026-07 | 285 | 10 | 273 | 2 |
| 2026-08 | 285 | 10 | 273 | 2 |
| 2026-09 | 285 | 10 | 273 | 2 |
| 2026-10 | 285 | 10 | 273 | 2 |
| 2026-11 | 285 | 10 | 273 | 2 |
| 2026-12 | 285 | 10 | 273 | 2 |

## Specialties

Seeded = providers whose primary specialty it is; shown = `specialties.list` `provider_count` (primary or shown secondary specialty); search = `visitwise.search` with the specialty only (home ZIP 90034, the next 7 days) and with the household plan cobaltcare-ppo-silver; CMS = distinct clinicians in the slice (primary / any) and in Los Angeles County (primary), release 2026-12-04.

| Specialty | Seeded | Shown | Search | With plan | CMS slice | CMS county | Invented |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `family-medicine` | 16 | 16 | 16 | 14 | 561 / 609 | 3,235 | 0 |
| `internal-medicine` | 15 | 36 | 36 | 24 | 886 / 1,869 | 3,931 | 0 |
| `pediatrics` | 46 | 46 | 46 | 35 | 103 / 205 | 318 | 0 |
| `obgyn` | 12 | 12 | 12 | 9 | 225 / 234 | 819 | 0 |
| `dermatology` | 12 | 12 | 12 | 9 | 168 / 172 | 514 | 0 |
| `dentistry` | 5 | 5 | 5 | 4 | 9 / 9 | 71 | 2 |
| `psychiatry` | 10 | 10 | 10 | 9 | 323 / 330 | 1,086 | 0 |
| `psychology` | 9 | 9 | 9 | 8 | 305 / 305 | 1,002 | 0 |
| `therapy-counseling` | 12 | 12 | 12 | 8 | 398 / 398 | 2,344 | 0 |
| `ophthalmology` | 9 | 9 | 9 | 4 | 149 / 150 | 740 | 0 |
| `optometry` | 9 | 9 | 9 | 7 | 128 / 130 | 944 | 0 |
| `cardiology` | 9 | 9 | 9 | 6 | 241 / 276 | 737 | 0 |
| `orthopedics` | 10 | 10 | 10 | 10 | 186 / 210 | 663 | 0 |
| `ent` | 9 | 9 | 9 | 9 | 101 / 104 | 324 | 0 |
| `gastroenterology` | 9 | 9 | 9 | 7 | 167 / 179 | 453 | 0 |
| `podiatry` | 9 | 9 | 9 | 6 | 98 / 99 | 579 | 0 |
| `urology` | 9 | 9 | 9 | 7 | 114 / 116 | 351 | 0 |
| `neurology` | 9 | 9 | 9 | 7 | 263 / 281 | 640 | 0 |
| `allergy-immunology` | 9 | 9 | 9 | 5 | 34 / 42 | 118 | 0 |
| `endocrinology` | 9 | 12 | 12 | 8 | 98 / 112 | 239 | 0 |
| `rheumatology` | 9 | 9 | 9 | 8 | 94 / 103 | 215 | 0 |
| `pulmonology` | 9 | 9 | 9 | 8 | 113 / 146 | 321 | 0 |
| `physical-therapy` | 10 | 10 | 10 | 7 | 491 / 491 | 2,146 | 0 |
| `chiropractic` | 9 | 9 | 9 | 0 | 68 / 69 | 563 | 0 |
| `nurse-practitioner` | 11 | 11 | 11 | 10 | 1,036 / 1,036 | 4,713 | 0 |
| **All** | 285 |  |  |  | 6,973 |  | 2 |

Re-identification rule: Stratified by primary specialty (quotas in QUOTA, pediatrics first, then the scarcest, spread over ZIPs and groups), one provider per CMS clinician, at most 2 addresses per provider and 5 per practice; providers per practice capped by the group-size band {"1":1,"2-5":3,"6-20":4,"21-100":6,"100+":18} and, for groups of 4 or more, strictly fewer than the group's clinicians at each ZIP (a group of 2 or 3 is kept together where its other members pass, which puts a few specialties above quota). A CMS-derived provider's page shows its displayed key: the shown specialty set, credential class, gender, shown graduation band, the ZIP and mailing city of every shown address (and how many there are), the practice-size band, video visits yes or no and, where it is shown, the CMS release in which the clinician is first listed. Fallbacks, in order: fill the listing date (drawn before 2025 from the shown band only) instead of showing the release, show the primary specialty only, widen the band to ten years, drop the band; each step first with two addresses, then with one. Video status and ZIPs are never changed. Because this generator and the CMS file are public, k is counted under the rule: replaying it for every eligible clinician of the slice, at least 3 distinct clinicians get exactly the same displayed key (a clinician whose class would hold fewer takes the next fallback, or is left out). Which fallback a provider took is not published. Roster rule: where a practice shows two or more providers drawn from one CMS group, at least 3 Los Angeles County groups each hold different clinicians that the rule shows with every member's displayed key (so the same size band, ZIPs and cities); where that fails, the group's providers are split over separate practices. Composite practices: providers left alone in their practice by the roster rule, from different CMS groups of one size band (not solo clinicians), are combined into invented practices of 2 to 5 providers, within the size band's cap (neighboring ZIPs first); a composite holds at most one provider of any CMS group, so it shows no real roster, and each provider keeps its own displayed key. Fallback totals over the 283 CMS-derived providers (never per provider or per specialty; a provider can take more than one step): as published 188, listing date filled 41, secondary specialties hidden 15, ten-year band 19, one of several addresses shown 39. Smallest k under the rule: 3 (providers by k: 3: 141, 4: 75, 5: 23, 6: 20, 7: 5, 8: 1, 10+: 18); smallest plain county k: 3; smallest roster k: 3. No Zocdoc count was recorded (part of the exception we proposed in the PR, which the reviewer has not yet answered); the CMS slice count stands in.

## Plan §2 state at the clock and layout states

- Upcoming visits: `appt-0073` (pat-001, prv-0025, 2026-11-19T08:30:00-08:00); `appt-0074` (pat-004, prv-0234, 2026-11-24T10:40:00-08:00); `appt-0075` (pat-001, prv-0083, 2026-12-03T10:40:00-08:00); `appt-0076` (pat-002, prv-0278, 2026-12-10T13:30:00-08:00); `appt-0077` (pat-003, prv-0114, 2026-12-19T09:00:00-08:00).
- The saved provider's only open slot this week is taken by the scheduled event `evt-vw-seed1-002` at 2026-11-18T11:42:00-08:00 (`slot:prv-0146:loc-0173:in_person:20261119T1110`).
- Acceptance of cobaltcare-ppo-silver ending next month: `prv-0083` (to 2026-12-15).
- Provider page: `prv-0011`, a pediatrician with 24 detailed reviews and 2 locations.
- Task 1 Mandarin-speaking pediatricians with Saturday hours: M1 `prv-0234`, M2 `prv-0100`, M3 `prv-0037`, M4 `prv-0236`, M5 `prv-0034`, M6 `prv-0030`.
- Search example (pediatrics, 90034, 5 miles, cobaltcare-ppo-silver, Mandarin, 2026-11-21): 4 (`prv-0100`, `prv-0236`, `prv-0037`, `prv-0234`); for Mia (her own plan): 3 (`prv-0100`, `prv-0034`, `prv-0234`). Results page (pediatrics near 90034 with the plan): 35.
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
