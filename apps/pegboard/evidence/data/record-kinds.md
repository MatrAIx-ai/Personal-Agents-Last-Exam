# Record kinds: Pegboard, mirroring When I Work

Collected: N/A. Both seeds are private-only synthetic data; nothing was collected.
Seeds: `datasets/full-window/seed.json` (the delivered evaluation dataset, clock 2026-12-31T20:00:00-08:00) and `fixtures/minimal.json` (the
smoke-test fixture, clock 2026-11-21T18:00:00-08:00).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Los_Angeles (the workplace's).

| Record kind | Public? | Time-sensitive? | In the evaluation dataset | In the fixture | Real / mixed / filled / synthetic | Why it is private |
| --- | --- | --- | ---: | ---: | --- | --- |
| the team list (`people`) | no | no | 12 | 10 | 0 / 0 / 0 / 22 | a staff list exists only inside one workplace's account; every person is invented |
| schedule postings (`weeks`) | no | no | 107 | 4 | 0 / 0 / 0 / 111 | when a manager posted each week exists only inside one workplace's account |
| shifts, with their changes (`shifts`) | no | no | 3,417 | 168 | 0 / 0 / 0 / 3,585 | an employer's schedule exists only inside one workplace's account |
| the employee's unavailable times (`availability`) | no | no | 1 | 3 | 0 / 0 / 0 / 4 | the employee's own setting |
| time-off requests (`time_off`) | no | no | 20 | 5 | 0 / 0 / 0 / 25 | the employee's own requests and the manager's answers |
| cover, trade, release and pick-up requests (`handoffs`) | no | no | 85 | 14 | 0 / 0 / 0 / 99 | requests between employees, and the manager's decisions |
| the employee's notifications (`notifications`) | no | no | 259 | 16 | 0 / 0 / 0 / 275 | derived by the App's own rules from the records above |
| the activity log (`activity`) | no | no | 783 | 59 | 0 / 0 / 0 / 842 | written by the App for each event and write |
| **All** | | | **4,684** | **279** | **0 / 0 / 0 / 4,963** | |

Two parts of a seed are single objects, not lists, so the check does not count them: the `workplace` (one invented
café with its locations, positions, hourly rates and policy) and the account holder's `preferences`. The leak scan
reads their text like everything else.

## Why nothing is real

Pegboard shows one hourly employee's view of a private workplace schedule. A scheduling product shows such records only
to the signed-in members of that workplace, and there is no public, authorized source of them that could be
redistributed. The approved plan collects nothing
(`proposals/environment/pegboard.md`, "Data and image collection": N/A), and the review of 3 December 2026 on
[PR #173](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/173) kept private schedules and employee
requests synthetic where no suitable source exists. No record is presented as an observed fact.

## Public facts the synthetic history follows

They are values and dates inside synthetic records, not records of their own:

| Fact | Where it shows | Source |
| --- | --- | --- |
| At least 10 hours of rest between a closing and an opening shift, unless the employee agrees to less | `workplace.policy.min_rest_hours`, the `short_rest` rule | Seattle's Secure Scheduling Ordinance: [the city's page](https://www.seattle.gov/laborstandards/ordinances/secure-scheduling) and [fact sheet](https://seattle.gov/documents/Departments/LaborStandards/21_0405_Fact%20Sheet_SSO.pdf), read on 3 December 2026 |
| Work schedules posted 14 days in advance | each week of the evaluation dataset is posted on the Monday two weeks before it | the same |
| The calendar from 1 January 2025 to 31 December 2026, and three US holidays on which the café is closed (New Year's Day, Thanksgiving Day, Christmas Day) | the dates of shifts, requests and notifications in the evaluation dataset | the calendar |

The café is invented and claims no compliance with that ordinance. Every other policy value is its own.

## Which dates and fields are synthetic

All of them. `datasets/full-window/README.md` lists them family by family ("Which dates and fields are synthetic"), with
the generator, its seed and the date coverage by month (`datasets/full-window/coverage.md`).

## Sources

- `pegboard-full-window-generator`: `dev/dataset.cjs`, declared in `datasets/full-window/dataset.json`.
- `scripted-history`: `dev/build-fixture.cjs`, declared in `contribution/dataset.json`.

`labels.json` gives each record its label and generator. 109 short IDs (such as `ho-0001` or the first rows of the activity log)
occur in both seeds, which are loaded separately; their entry names both generators.
