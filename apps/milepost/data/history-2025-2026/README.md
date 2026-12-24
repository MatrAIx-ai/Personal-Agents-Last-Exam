# 2025-26 history

Two years of synthetic history for the two full-fixture students, Maya Ortiz and Daniel Kim: from the evening their Milepost accounts open (Mon 2025-01-20) to the end of 2026, four terms and the breaks between them. It is the Environment evaluation data for the window 2025-01-01 to 2026-12-31 in [`docs/submission-evidence.md`](../../../../docs/submission-evidence.md#3-environment-dataset-coverage). The 2027 fixtures in [`fixtures/students/`](../../fixtures/students/README.md), the reference scenarios and the trials are unchanged; this history comes before them.

## What happened

| Term | Milepost course | Maya | Daniel |
| --- | --- | --- | --- |
| Spring 2025 | Prealgebra I | studies in the afternoons; does well | studies in the evenings; prime factors and unlike denominators come slowly |
| Fall 2025 | Prealgebra II | an afternoon job starts with the term, so she studies in the evenings | works Wednesday evenings and Sunday afternoons, so he studies early in the morning and at weekends; pulling out a common factor keeps slipping |
| Spring 2026 | Quantitative Reasoning | puts off probability and statistics, her weakest topics; extra Saturday shifts shorten her Saturday window and cut her daily cap until June | steady |
| Fall 2026 | Introductory Chemistry | middling | his best course; he raises his daily cap to 150 minutes |

Breaks are quiet, and some break practice is reported by the student afterwards. Maya plans her week before each midterm and final; Daniel only before finals. Two quizzes are rescheduled during their terms. Results follow learner rule v1. Each student's last study rules are the ones their 2027 profile starts with, and both keep their 2027 learner parameters.

## Files

| File | Made | Contents |
| --- | --- | --- |
| `catalog.json` | by hand | the four terms, four courses (17 units, 63 skills with prerequisites), unit start dates, 16 assessments and two moves, and the three OpenStax references |
| `profiles/<id>.json` | by hand | dated study rules with the reason for each change, weekly habits per term and break, plan weeks and starting strengths |
| `students/<id>/` | generated | one load bundle for the whole window: `seed.json`, `binding.json`, `dataset.json` (sources and expected counts) and an empty asset `catalog.json`; load at `2026-12-31T23:59:00-05:00` |
| `coverage.json`, `coverage.md` | generated | activity by month and source, distinct dates, gaps and provenance |
| `readback.json` | generated | the public-runtime load, read and reset results below |

Do not edit generated files: change the catalog or a profile and run `node scripts/build-history.cjs` in `apps/milepost` (`--check` reports drift).

## Loading the history as it stood at a given time

A Task picks the time of its first session and loads the history as it stood then:

```sh
node apps/milepost/scripts/build-history.cjs --at maya 2026-03-15T12:00:00-04:00 out/maya-2026-03-15
```

From code, `require('./apps/milepost/scripts/build-history.cjs').historyAt('maya', '2026-03-15T12:00:00-04:00')` returns the same files. The bundle keeps only what existed at that time: courses already added, practice already recorded, results already posted, study blocks already created (done only if their session was recorded by then), assessments from the day their syllabus was posted with the date in force then, and the study rules in force then. It passes the seed schema and `validateSeed` at that time. Load it with Infra's `env.load_seed` at `virtual_now` equal to that time, passing `bundle: {dataset, catalog, blobs: {}}`, as for the 2027 fixtures. Any time from the account's opening (`2025-01-20T20:00:00-05:00` for Maya, `19:00` for Daniel) to the end of 2026 works; other times are refused.

Because the bundle is built from record times alone, later records cannot show. `tests/history.cjs` adds a later session, a later study block, later study rules, a later move of an exam and a different later result, and checks that the bundle and every Agent read at the cutoff are unchanged; `readback.json` repeats the check over MCP in two separate runs.

## Adding it to the 2027 fixture

`node apps/milepost/scripts/build-history.cjs --with-2027 maya out/maya-with-history` writes Maya's 2027 full fixture with the whole history before it (seven courses), loadable at `2027-03-01T09:00:00-05:00`. Nothing the Agent reads about 2027 changes: the mastery of the 60 skills, the study rules and the projections for the three upcoming exams are the same as without the history (checked in `tests/history.cjs` and over MCP in `readback.json`). In code: `withHistory(bundle, id)`.

## Coverage

Counted in America/New_York: practice sessions (the day they ended), posted results, planned weeks (the day the plan was made), study-rule changes and course additions. Scheduled assessment dates and study-block start times are schedules and are not counted. Daniel has activity on 209 dates and Maya on 254; 355 dates have activity by either student, 108 by both. Every one of the 24 months has activity for each student; the longest pause is 42 days in a summer break. [`coverage.md`](coverage.md) gives the counts by month and source, and `coverage.json` the same in JSON.

## Provenance

- **Student records: synthetic.** Every starting level, session, block and result is simulated from the hand-written profile with a seeded PRNG (mulberry32) and learner rule v1, and is dated when it happens in the story, not when it was generated. No real person, school or platform data are used: Milepost is a fictional platform and student activity is private, so there is no real November 2026 data to anchor to.
- **Catalog: synthetic names on a real outline.** Course, unit and skill names, prerequisites, unit dates and assessments are Milepost's own. Topic choice and order follow the tables of contents of *Prealgebra 2e*, *Contemporary Mathematics* and *Chemistry 2e* (OpenStax, Rice University), cited by chapter and section (`see`). Their license (CC BY-NC-SA 4.0), authors and contents were read from openstax.org on 2026-11-29; `catalog.json` records each contents file and its sha256. No text, figures or exercises from the books are included.
- Each bundle's `dataset.json` declares these as four sources (`history-contents` collected, the other three synthetic) with the generator, seed and parameters.

## Load, read and reset through the public runtime

`readback.json` comes from `node apps/milepost/scripts/history-readback.cjs` (public runtime 1.6.0, Core API 1.2.0). For each student it loads the bundles at 2025-03-31, 2025-10-01, 2026-06-30 and the end of 2026, and the 2027 fixture with the history added, each with `env.load_seed` and strict dataset checks. In every case the load is `ready` with no failed check and the declared record count; each of the seven Agent read tools returns the same result as the App's own view of that seed; no session is later than the clock; and `env.reset` returns to the loaded data and time.

## How to check

From the repository root:

```sh
node apps/milepost/scripts/build-history.cjs --check     # bundles, coverage.json and coverage.md match the catalog and profiles
node --test apps/milepost/tests/history.cjs              # loading at every month end, cutoffs, study rules, 2027 unchanged, counts
node apps/milepost/scripts/history-readback.cjs --check  # a fresh public-runtime run equals readback.json
```
