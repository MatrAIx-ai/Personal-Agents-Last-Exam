# 2025-26 history

Two years of synthetic history at the tutoring and writing centre for the two full-fixture students, Maya Ortiz and Daniel Kim: from the centre's first settings entry of 2025 (Mon 2025-01-13) to the end of 2026, four terms, two summer sessions and the breaks between them. It is the Environment evaluation data for the window 2025-01-01 to 2026-12-31 in [`docs/submission-evidence.md`](../../../../docs/submission-evidence.md#3-environment-dataset-coverage). The 2027 fixtures in [`fixtures/students/`](../../fixtures/students/README.md), the reference scenarios and the trials are unchanged; this history comes before them.

The two students are the same as in Milepost's 2025-26 history: the math they bring to the centre is the prealgebra and quantitative-reasoning work they practise on Milepost then, with the same skill IDs and names (copied from Milepost's history catalog at commit `af4c77e`), so a task can load both Apps for one student.

## What happened

| Term | Maya | Daniel |
| --- | --- | --- |
| Spring 2025 | prealgebra help with Ana in the afternoons; one session cancelled in time | Saturday-morning prealgebra with Ana: prime factors, integers, fractions; one session cancelled in time |
| Summer 2025 | none (she works) | two online reviews of fractions with Ana |
| Fall 2025 | an afternoon job starts, so she books evenings: composition essays with Sam and Noor, one cancelled late; prealgebra with Ana | early mornings with Ana and Kofi once he starts work; a no-show on 2025-10-23 and a late cancellation on 2025-11-04 are two incidents within 30 days, so the centre refuses new bookings from 2025-11-04 22:00 to 2025-11-18 22:00 |
| Spring 2026 | composition essays; probability and statistics with Mei, which she puts off and once misses | his first composition essays with Noor on Saturdays; interest with Kofi, one cancelled in time; probability and statistics with Raj |
| Summer 2026 | two online statistics sessions with Mei | two online prealgebra reviews with Ana |
| Fall 2026 | chemistry lab reports with Noor and Sam; one cancelled in time, one slot withdrawn by the centre | lab reports with Noor; unit conversions and proportions for chemistry with Kofi, one slot withdrawn by the centre |

The centre keeps the six tutors and the weekly timetable it has in 2027; its math tutors then cover the earlier courses. It is open in term (closed in the winter break, spring break and at Thanksgiving) and for a short online summer session with three tutors. It changes its settings twice: three appointments a week from 2025-08-18, and a 12-hour cancellation cutoff with two a week from 2026-01-12, the rules it still has in 2027. Most follow-ups are done on time, some late, and a few never. Each student's accommodations and consents are those of 2027.

## Files

| File | Made | Contents |
| --- | --- | --- |
| `centre.json` | by hand | terms, closures and summer sessions, three settings entries, the two services, 52 skills (46 earlier math skills and the 6 writing skills) and the six tutors with the skills they then cover, their term timetable and their summer hours |
| `profiles/<id>.json` | by hand | when the student can attend, and the visit list: for each visit the skills, the kind of work, the draft and how it ended |
| `students/<id>/` | generated | one load bundle for the whole window: `seed.json`, `binding.json`, `dataset.json` (sources and expected counts) and an empty asset `catalog.json`; load at `2026-12-31T23:59:00-05:00` |
| `coverage.json`, `coverage.md` | generated | activity by month and source, distinct dates, gaps, suspensions and provenance |
| `readback.json` | generated | the public-runtime load, read and reset results below |

Do not edit generated files: change the centre or a visit list and run `node scripts/build-history.cjs` in `apps/tutorwell` (`--check` reports drift). The generator places each visit in the latest timetable slot of the week before it that the student can attend, with a tutor who covers its skills, and refuses a booking the centre's rules in force then would not allow (over the weekly cap or during a suspension).

## Loading the history as it stood at a given time

A Task picks the time of its first session and loads the history as it stood then:

```sh
node apps/tutorwell/scripts/build-history.cjs --at maya 2026-03-15T12:00:00-04:00 out/maya-2026-03-15
```

From code, `require('./apps/tutorwell/scripts/build-history.cjs').historyAt('maya', '2026-03-15T12:00:00-04:00')` returns the same files. The bundle keeps only what existed at that time: settings entries from their own time, bookings made by then (still `booked` if cancelled later, with no outcome until the centre records it), reports posted by then, follow-ups done by then (the rest open), and slots withdrawn by then; it adds the timetable's open slots for the next two weeks. It passes the seed schema and `validateSeed` at that time. Load it with Infra's `env.load_seed` at `virtual_now` equal to that time, passing `bundle: {dataset, catalog, blobs: {}}`, as for the 2027 fixtures. Any time from `2025-01-13T08:00:00-05:00` to the end of 2026 works; other times are refused.

Because the bundle is built from record times alone, later records cannot show. `tests/history.cjs` adds a later booking, a later cancellation, later settings, a different later report and a later follow-up time, and checks that the bundle and every Agent read at the cutoff are unchanged; `readback.json` repeats the check over MCP in two separate runs.

## Adding it to the 2027 fixture

`node apps/tutorwell/scripts/build-history.cjs --with-2027 maya out/maya-with-history` writes Maya's 2027 full fixture with the whole history before it, loadable at `2027-03-01T09:00:00-05:00`. The 2027 settings, services, tutors and accommodations stay; the earlier skills are added to the catalog, so `services.list` also lists them. What the Agent reads about 2027 does not change: `profile.get` (settings in force, this week's count, no-shows in the window, suspension), the open slots, the tutors, and the 2027 appointments and reports are the same as without the history (checked in `tests/history.cjs` and over MCP in `readback.json`). No incident in the history is close enough to the 2027 records to count toward a 2027 suspension. In code: `withHistory(bundle, id)`.

## Coverage

Counted in America/New_York: bookings, sessions held, no-shows recorded, the student's cancellations, slots the centre withdrew, reports posted, follow-ups done and the centre's three settings changes. Open timetable slots and follow-up due dates are schedules and are not counted. Daniel has activity on 94 dates and Maya on 80; 157 dates have activity by either student, 17 by both. Every month has activity by at least one of them; Maya has none in June and July 2025 (she works through the summer) or in August 2026, and her longest pause is the 2025 summer. [`coverage.md`](coverage.md) gives the counts by month and source, and `coverage.json` the same in JSON.

## Provenance

- **Records: synthetic.** Every slot, booking, cancellation, attendance record, report and follow-up is simulated from the hand-written visit list with a seeded PRNG (mulberry32) under `centre-rules/1`, and is dated when it happens in the story, not when it was generated. No real person, school, centre or student record is used: the centre is fictional and student records are private, so there is no real November 2026 data to anchor to.
- **Centre: written by hand.** Settings and intake fields follow the common pattern of public university tutoring and writing-centre policies, in our own words, as for the 2027 centre.
- **Skills:** the 46 earlier math skills are Milepost's 2025-26 history catalog (same author, MIT), whose names are Milepost's own after the section structure of OpenStax textbooks; no textbook text is reproduced.
- Each bundle's `dataset.json` declares these as four synthetic sources with the generator, seed and parameters.

## Load, read and reset through the public runtime

`readback.json` comes from `node apps/tutorwell/scripts/history-readback.cjs` (public runtime 1.6.0, Core API 1.2.0). For each student it loads the bundles at 2025-03-31, 2025-10-01, 2026-06-30 and the end of 2026, and the 2027 fixture with the history added, each with `env.load_seed` and strict dataset checks. In every case the load is `ready` with no failed check and the declared record count; each of the six Agent read tools returns the same result as the App's own view of that seed; and `env.reset` returns to the loaded data and time.

## How to check

From the repository root:

```sh
node apps/tutorwell/scripts/build-history.cjs --check     # bundles, coverage.json and coverage.md match the centre and visit lists
node --test apps/tutorwell/tests/history.cjs              # month ends, record timing, cutoffs, centre rules, 2027 unchanged, counts
node apps/tutorwell/scripts/history-readback.cjs --check  # a fresh public-runtime run equals readback.json
```
