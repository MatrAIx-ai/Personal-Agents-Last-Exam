# Visitwise seed-1: coverage

Written by `tools/coverage.cjs`; do not edit. Every Agent-visible number below was counted through the App's Agent read tools over MCP after loading the seed through the real Core, and cross-checked against the seed file. Hours and closures are counted from the seed file (an Agent sees only the open times computed from them).

## Seed and count

| Item | Value |
| :--- | :--- |
| Seed file | `apps/visitwise/seeds/seed-1.json` (Los Angeles County (dev seed); scheduled events: `seeds/seed-1.events.json`, 6) |
| Bytes / SHA-256 | 365,095 / `70373e9e5a55d1562a49c899ad345064ba2d24d96eb5d840bca14372dec6992a` |
| Generator | `tools/build-seeds.cjs --dev --single (PRNG seed visitwise-v2)` |
| Clock (`virtual_now`) | 2026-12-19T09:00:00-08:00 (`data/clock.json`) |
| Time zone (all local dates) | America/Los_Angeles |
| Report window | 2025-01-01 to 2026-12-31 (730 days) |
| Core `env.load_seed` `loaded` | 606 objects = 606 seed records; stored snapshot equals the seed: true |
| Provenance bundle | `visitwise-seed-1` (contribution/dataset.json re-scoped to the seed), Core automated check: pass |
| Agent reads | `appointments.list` 4, `household.get` 1, `notices.list` 1, `plans.list` 1, `practices.get` 15, `providers.get` 25, `reviews.list` 34, `search` 6, `specialties.list` 1 (registry `visitwise.registry.json`) |

Cross-checks (Agent view against the seed file):

- pass: Core's env.load_seed `loaded` = App objects = seed records
- pass: stored snapshot equals the seed
- pass: provenance bundle passes Core's automated check
- pass: clock: the run starts at data/clock.json and the seed's virtual_now
- pass: providers by id (providers.get)
- pass: photo per provider: src, size, bytes and SHA-256 (providers.get)
- pass: photo files in gui/public/photos have the bytes and SHA-256 the seed gives
- pass: listed_since per provider (providers.get)
- pass: accepted plans per provider (providers.get)
- pass: carrier line where the plan list is partial (providers.get accepted_carriers, insurance_more_count)
- pass: locations per provider (providers.get)
- pass: published review totals per provider (providers.get review_summary)
- pass: stored reviews per provider (reviews.list total)
- pass: reviews by id (reviews.list, every page)
- pass: reviews by month, "no date" where the page shows only a relative date (reviews.list submitted_at)
- pass: practices by id (practices.get)
- pass: locations by id (practices.get)
- pass: policy versions and intake questions per practice (practices.get)
- pass: providers per practice (practices.get)
- pass: carriers and plans (plans.list)
- pass: household people and coverages (household.get)
- pass: saved providers (household.get)
- pass: holds (household.get; none in the seed, the agent makes them at run time)
- pass: household clock (household.get today)
- pass: appointments by id (appointments.list, every patient, when all)
- pass: appointments by status (appointments.list)
- pass: appointments by month (appointments.list start, Los Angeles date)
- pass: notices by id (notices.list)
- pass: specialties.list gives Zocdoc's 72 specialties
- pass: providers per specialty (specialties.list provider_count)
- pass: specialty searches list only seeded providers of that specialty (search)

## Headline

- 25 providers in 15 practices at 18 locations; 6 of the 72 specialties have a provider. A search from the home ZIP 90034 (each seeded specialty, 50 miles, the next 90 days) lists 25 of the 25 providers.
- 5 carriers and 1 plan as published; 10 provider-plan acceptance rows; 24 providers with a partial plan list carry their published carrier line.
- 50 reviews (16 dated only "More than 1 year ago"; the rest from 2011-05-06 to 2026-09-29); published review totals sum to 883 ratings.
- 38 weekly-hours templates and 360 closures or extra hours (synthetic: Zocdoc does not publish office hours).
- The household (4 people): 29 visits (2 booked, 1 cancelled by patient, 1 cancelled by practice, 25 completed), 1 fee, 60 notices.
- Distinct local dates over all dated fields (deduplicated): 276, from 2011-05-06 to 2027-11-26; 159 of the 730 days of the window.

## Record kinds: real, mixed and synthetic

Labels are those of `evidence/data/labels.json` (`tools/real-data.cjs`; format and reasons in `evidence/data/record-kinds.md`).

| Kind | Records | Real | Mixed | Synthetic | By source | Date field |
| :--- | ---: | ---: | ---: | ---: | :--- | :--- |
| `providers` (public) | 25 | 0 | 25 | 0 | `zocdoc-pages` 25 | - |
| `practices` (public) | 15 | 0 | 15 | 0 | `cms-ndf-2026-12-04` 3, `zocdoc-pages` 12 | - |
| `locations` (public) | 18 | 18 | 0 | 0 | `zocdoc-pages` 18 | - |
| `carriers` (public) | 5 | 5 | 0 | 0 | `zocdoc-pages` 5 | - |
| `plans` (public) | 1 | 1 | 0 | 0 | `zocdoc-pages` 1 | - |
| `reviews` (public) | 50 | 0 | 50 | 0 | `zocdoc-pages` 50 | - |
| `templates` (public) | 38 | 0 | 0 | 38 | `seed-generator` 38 | - |
| `exceptions` | 360 | 0 | 0 | 360 | `seed-generator` 360 | `date` |
| `patients` | 4 | 0 | 0 | 4 | `seed-generator` 4 | - |
| `appointments` | 29 | 0 | 0 | 29 | `seed-generator` 29 | `start` |
| `fees` | 1 | 0 | 0 | 1 | `seed-generator` 1 | `created_at` |
| `notices` | 60 | 0 | 0 | 60 | `seed-generator` 60 | `created_at` |
| `holds` | 0 | 0 | 0 | 0 | - | - |
| `slot_overrides` | 0 | 0 | 0 | 0 | - | - |
| **All records** | 606 | 24 | 90 | 492 |  |  |

The total equals Core's `loaded` (606). Published kinds (providers, practices, locations, carriers, plans, reviews): 114 of 114 records are real or mixed.

## By month (local dates, America/Los_Angeles)

One date field per source. Columns: providers listed (`listed_since`), plan acceptance starts (`accepted_plans[].from`; Zocdoc publishes none, so all are "no date"), household coverage starts, practice policy versions, hours templates (`from`), closures and extra hours (`date`), reviews (`submitted_at`), household visits (`start`), fees and notices (`created_at`).

| Month | Listed | Plan from | Coverage from | Policy from | Hours from | Closures | Reviews | Visits | Fees | Notices | Distinct dates |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| no date | 11 | 10 | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 0 | - |
| before 2025 | 0 | 0 | 0 | 15 | 36 | 0 | 31 | 0 | 0 | 0 | 37 |
| 2025-01 | 9 | 0 | 4 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 2 |
| 2025-02 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 2 | 0 | 4 | 6 |
| 2025-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 3 | 5 |
| 2025-04 | 2 | 0 | 0 | 0 | 0 | 2 | 1 | 1 | 0 | 1 | 5 |
| 2025-05 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 4 |
| 2025-06 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| 2025-07 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 6 |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 1 | 0 | 3 | 8 |
| 2025-09 | 0 | 0 | 0 | 0 | 1 | 3 | 0 | 1 | 0 | 2 | 5 |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 2 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 3 | 0 | 7 | 11 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 2 | 0 | 3 | 11 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 1 | 0 | 2 | 9 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 2 | 3 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 0 | 5 | 8 |
| 2026-04 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 2 | 5 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 1 | 0 | 1 | 8 |
| 2026-06 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 2 |
| 2026-07 | 0 | 0 | 0 | 1 | 0 | 5 | 0 | 0 | 0 | 1 | 5 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 1 | 0 | 2 | 10 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 5 | 1 | 2 | 0 | 5 | 8 |
| 2026-10 | 1 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 2 | 8 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 13 | 0 | 6 | 1 | 11 | 18 |
| 2026-12 | 1 | 0 | 0 | 0 | 0 | 29 | 0 | 2 | 0 | 3 | 9 |
| after 2026 | 0 | 0 | 0 | 0 | 0 | 226 | 0 | 0 | 0 | 0 | 80 |
| **Total** | 25 | 10 | 4 | 18 | 38 | 360 | 50 | 29 | 1 | 60 | 276 (dedup.) |

## Dates per field

| Field | Records | No date | In the window | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | ---: | ---: | :--- | :--- |
| `providers.listed_since` | 25 | 11 | 14 | 5 | 2025-01-16 | 2026-12-04 |
| `providers.accepted_plans[].from` | 10 | 10 | 0 | 0 | - | - |
| `household.patients[].coverages[].from` | 4 | 0 | 4 | 1 | 2025-01-01 | 2025-01-01 |
| `practices.policy_versions[].from` | 18 | 0 | 3 | 8 | 2023-01-01 | 2026-07-01 |
| `templates.from` | 38 | 0 | 2 | 3 | 2024-07-01 | 2026-06-01 |
| `exceptions.date` | 360 | 0 | 134 | 160 | 2025-01-01 | 2027-11-26 |
| `reviews.submitted_at` | 50 | 16 | 3 | 34 | 2011-05-06 | 2026-09-29 |
| `appointments.start` | 29 | 0 | 29 | 27 | 2025-02-18 | 2026-12-29 |
| `fees.created_at` | 1 | 0 | 1 | 1 | 2026-11-09 | 2026-11-09 |
| `notices.created_at` | 60 | 0 | 60 | 55 | 2025-02-18 | 2026-12-19 |
| **All (deduplicated)** |  |  |  | 276 | 2011-05-06 | 2027-11-26 |

## The household by month

| Month | Visits | By status | By patient | Fees | Notices |
| :--- | ---: | :--- | :--- | ---: | ---: |
| 2025-01 | 0 | - | - | 0 | 0 |
| 2025-02 | 2 | 2 completed | pat-001 1, pat-004 1 | 0 | 4 |
| 2025-03 | 2 | 2 completed | pat-002 1, pat-003 1 | 0 | 3 |
| 2025-04 | 1 | 1 completed | pat-004 1 | 0 | 1 |
| 2025-05 | 0 | - | - | 0 | 0 |
| 2025-06 | 0 | - | - | 0 | 0 |
| 2025-07 | 0 | - | - | 0 | 0 |
| 2025-08 | 1 | 1 completed | pat-001 1 | 0 | 3 |
| 2025-09 | 1 | 1 completed | pat-003 1 | 0 | 2 |
| 2025-10 | 0 | - | - | 0 | 1 |
| 2025-11 | 3 | 3 completed | pat-001 1, pat-003 1, pat-004 1 | 0 | 7 |
| 2025-12 | 2 | 2 completed | pat-002 1, pat-003 1 | 0 | 3 |
| 2026-01 | 1 | 1 completed | pat-004 1 | 0 | 2 |
| 2026-02 | 0 | - | - | 0 | 2 |
| 2026-03 | 3 | 3 completed | pat-001 1, pat-002 1, pat-004 1 | 0 | 5 |
| 2026-04 | 1 | 1 completed | pat-004 1 | 0 | 2 |
| 2026-05 | 1 | 1 completed | pat-003 1 | 0 | 1 |
| 2026-06 | 0 | - | - | 0 | 0 |
| 2026-07 | 0 | - | - | 0 | 1 |
| 2026-08 | 1 | 1 completed | pat-001 1 | 0 | 2 |
| 2026-09 | 2 | 2 completed | pat-003 1, pat-004 1 | 0 | 5 |
| 2026-10 | 0 | - | - | 0 | 2 |
| 2026-11 | 6 | 1 cancelled by patient, 1 cancelled by practice, 4 completed | pat-001 2, pat-002 1, pat-003 2, pat-004 1 | 1 | 11 |
| 2026-12 | 2 | 2 booked | pat-001 1, pat-004 1 | 0 | 3 |
| **Total** | 29 |  |  | 1 | 60 |

Household roles filled from the saved pages: pedA `prv-z12637`, pcpHui `prv-z601676`, pcpHaoran `prv-z601695`. Waiting for the real capture: dentist, obgynHui, ptHaoran, therapistHui, allergist, optometrist, dermHui, entLeo, orthoHaoran, gastroHaoran.

## Providers listed, by month

A provider counts from its `listed_since`, the CMS release that first lists the clinician in Los Angeles County (quarterly archives from 2025-01-16; a clinician already in the first archived release shows 2025-01-16). 11 providers have no listing date (not found in the CMS file) and are not counted here.

| Month | Listed |
| :--- | ---: |
| 2025-01 | 9 |
| 2025-02 | 9 |
| 2025-03 | 9 |
| 2025-04 | 11 |
| 2025-05 | 11 |
| 2025-06 | 11 |
| 2025-07 | 12 |
| 2025-08 | 12 |
| 2025-09 | 12 |
| 2025-10 | 12 |
| 2025-11 | 12 |
| 2025-12 | 12 |
| 2026-01 | 12 |
| 2026-02 | 12 |
| 2026-03 | 12 |
| 2026-04 | 12 |
| 2026-05 | 12 |
| 2026-06 | 12 |
| 2026-07 | 12 |
| 2026-08 | 12 |
| 2026-09 | 12 |
| 2026-10 | 13 |
| 2026-11 | 13 |
| 2026-12 | 14 |

## Specialties with a provider

Seeded = providers whose primary specialty it is; shown = `specialties.list` `provider_count` (any of the provider's specialties); search = `visitwise.search` with the specialty, 50 miles from 90034, the next 90 days (a provider with no open time then is not listed).

| Specialty | Seeded | Shown | Search |
| :--- | ---: | ---: | ---: |
| `family-physicians` (Family Physician) | 9 | 9 | 9 |
| `internists` (Internist) | 2 | 2 | 2 |
| `nurse-practitioners` (Nurse Practitioner) | 2 | 2 | 2 |
| `pediatricians` (Pediatrician) | 7 | 7 | 7 |
| `physician-assistants` (Physician Assistant) | 4 | 4 | 4 |
| `urgent-care` (Urgent Care Clinic) | 1 | 1 | 1 |

## Scheduled events and the plan change

- `evt-vw-seed1-001` provider.plan_dropped at 2026-12-19T09:35:00-08:00
- `evt-vw-seed1-002` slot.opened at 2026-12-19T10:05:00-08:00
- `evt-vw-seed1-003` slot.closed at 2026-12-19T11:42:00-08:00
- `evt-vw-seed1-004` slot.closed at 2026-12-19T13:10:00-08:00
- `evt-vw-seed1-005` slot.opened at 2026-12-20T07:45:00-08:00
- `evt-vw-seed1-006` slot.closed at 2026-12-20T16:20:00-08:00
- The plan change drops `aetna-ppo` for `prv-z12637` from 2026-12-27, before the booked visit `appt-0029`.

## Gaps

- Null dates are counted as "no date", never filled: providers.listed_since 11, providers.accepted_plans[].from 10, reviews.submitted_at 16.
- 10 household roles have no provider of their specialty in the saved pages, so their visits are left out until the real capture: dentist, obgynHui, ptHaoran, therapistHui, allergist, optometrist, dermHui, entLeo, orthoHaoran, gastroHaoran.
- After 2026-12-19T09:00:00-08:00: the household's booked visits, closures and the scheduled events; no reviews, fees or past notices (by design).
- Development seed from the five pages saved on 2026-12-18: it keeps providers seen only on a results page (discovery_only); the final seeds hold only providers with a saved profile.
- Months with no dated record at all: none.

## Commands

```sh
cd apps/visitwise
node tools/build-seeds.cjs --dev --single --check
node tools/coverage.cjs --check
node tools/real-data.cjs --check
```
