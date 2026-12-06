# 2025-26 history

Two years of writing history for the two full-fixture students, Priya Nair and Marcus Bell, from the first school term of 2025 (Mon 2025-01-13) to the end of 2026. It is the Environment evaluation data for the window 2025-01-01 to 2026-12-31 in [`docs/submission-evidence.md`](../../../../docs/submission-evidence.md#3-environment-dataset-coverage). The 2027 fixtures in [`fixtures/students/`](../../fixtures/students/README.md), the reference scenarios and the trials are unchanged; this history comes before them. Past feedback, versions and submissions are queried with the same Agent tools as in 2027 (`assignments.list`, `drafts.list`, `drafts.get`, `drafts.diff`, `comments.list`, `messages.list`, `policies.get`), on a bundle loaded at the time a Task starts, so nothing later is visible.

## What happened

| | Priya (a first-year in spring 2027) | Marcus (a second-year in spring 2027) |
| --- | --- | --- |
| Spring 2025 | English 11 at Lakeview High School with Ms. Chen: two literature essays | English 12 at Riverside High School with Mr. Hayes: an argument essay, a research essay, a reflection |
| Summer 2025 | her college personal statement with the counselor, three versions | the college writing placement essay |
| Fall 2025 | English 12 with Ms. Chen: a rhetorical analysis and an argument essay | English 101 with Dr. Grant and Sociology 101 with Prof. Alvarez |
| Spring 2026 | English 12 continued: a research paper and a reflection; Ms. Chen narrows her AI policy in January | English 110 with Dr. Weiss, who narrows her AI policy on 2026-03-01 to the one she still uses in 2027 |
| Summer 2026 | a summer bridge course with Prof. Rivera | Philosophy 100 online with Dr. Lindqvist |
| Fall 2026 | English 101 with Dr. Grant: two essays and a portfolio reflection | Biology 110 with Prof. Mbeki: two lab reports |

The problems their 2027 instructors flag are already there. Priya's openings announce a topic instead of making a claim, and she joins sentences with commas. Her first drafts still open on a topic in 2026, but by the end of that year her final versions lead with the claim; the comma splices continue. Marcus states claims without support, and every grader asks for an example, a source or a citation. Drafts are revised after peer, writing-centre or counselor comments; instructors comment after submission and then grade. The courses carry dated AI policies, and two of them change during a term. Each student keeps their 2027 assistant rules. Every sentence in every saved version is the student's.

## Files

| File | Made | Contents |
| --- | --- | --- |
| `profiles/<id>.json` | by hand | courses with dated AI policies, assignments with prompts, rubric criteria, saved versions as paragraphs, anchored comments with replies and status changes, submissions and grades, and course messages, all in New York local time |
| `students/<id>/` | generated | one load bundle for the whole window: `seed.json`, `binding.json`, `dataset.json` (sources and expected counts) and an empty asset `catalog.json`; load at `2026-12-31T23:59:00-05:00` |
| `coverage.json`, `coverage.md` | generated | activity by month and source, distinct dates, gaps and provenance |
| `readback.json` | generated | the public-runtime load, read and reset results below |

Do not edit generated files: change a profile and run `node scripts/build-history.cjs` in `apps/second-draft` (`--check` reports drift). Every quote must occur exactly once in its paragraph, and paragraphs avoid abbreviations so that each sentence splits cleanly under `second-draft-edit-kind/1`.

## Loading the history as it stood at a given time

A Task picks the time of its first session and loads the history as it stood then:

```sh
node apps/second-draft/scripts/build-history.cjs --at priya 2026-03-15T12:00:00-04:00 out/priya-2026-03-15
```

From code, `require('./apps/second-draft/scripts/build-history.cjs').historyAt('priya', '2026-03-15T12:00:00-04:00')` returns the same files. The bundle keeps only what existed at that time:
- courses from their first policy entry;
- assignments from the day they were posted;
- policy entries, saved versions, comments, replies, messages, submissions and grades from their own times;
- comments stay `open` until their status changed.

It passes the seed schema and `validateSeed` at that time. Load it with Infra's `env.load_seed` at `virtual_now` equal to that time, passing `bundle: {dataset, catalog, blobs: {}}`, as for the 2027 fixtures. Any time from `2025-01-13T08:00:00-05:00` to the end of 2026 works; other times are refused.

Because the bundle is built from record times alone, later records cannot show. `tests/history.cjs` adds six later changes and checks that the bundle and every Agent read at the cutoff are unchanged:
- one more saved version;
- a later comment;
- a later status change;
- a later message;
- a later policy change;
- a different later grade.

`readback.json` repeats the check over MCP in two separate runs.

## Adding it to the 2027 fixture

`node apps/second-draft/scripts/build-history.cjs --with-2027 priya out/priya-with-history` writes Priya's 2027 full fixture with the whole history before it, loadable at `2027-03-08T09:00:00-05:00`. Nothing the Agent reads about 2027 changes; these are the same as without the history (checked in `tests/history.cjs` and over MCP in `readback.json`):
- each 2027 assignment's drafts, comments and checklist;
- each 2027 course's policy, messages and assignments;
- the assistant rules.

`assignments.list` without a course also lists the earlier assignments. In code: `withHistory(bundle, id)`.

## Coverage

Counted in America/New_York: versions saved, comments posted, comment status changes, replies, course messages, submissions, grades and AI-policy changes. Due dates and assignment postings are schedules and are not counted. Marcus has activity on 76 dates and Priya on 76; 141 dates have activity by either student, 11 by both. Each student has activity in all 24 months; the longest pauses fall in May and June, between school years. [`coverage.md`](coverage.md) gives the counts by month and source, and `coverage.json` the same in JSON.

## Provenance

- **Records: synthetic and written by hand.** Every essay, comment, grade and message is invented, and is dated when it happens in the story, not when it was written. The AI-policy categories follow the common pattern of public school and university syllabus statements, in our own words.
- **No real data.** The students, teachers, instructors, courses and schools are fictional; student writing is private, so there is no real November 2026 data to anchor to. The essays mention published works and real places as a student would, without quoting their text.
- Each bundle's `dataset.json` declares the source with the generator and parameters.

## Load, read and reset through the public runtime

`readback.json` comes from `node apps/second-draft/scripts/history-readback.cjs` (public runtime 1.6.0, Core API 1.2.0). For each student it loads the bundles at 2025-03-31, 2025-10-01, 2026-06-30 and the end of 2026, and the 2027 fixture with the history added, each with `env.load_seed` and strict dataset checks. In every case:
- the load is `ready` with no failed check and the declared record count;
- every Agent read returns the same result as the App's own view of that seed: the course-wide reads, and each assignment's drafts, comments and checklist;
- `env.reset` returns to the loaded data and time.

## How to check

From the repository root:

```sh
node apps/second-draft/scripts/build-history.cjs --check     # bundles, coverage.json and coverage.md match the profiles
node --test apps/second-draft/tests/history.cjs              # month ends, record timing, cutoffs, recurring problems, 2027 unchanged, counts
node apps/second-draft/scripts/history-readback.cjs --check  # a fresh public-runtime run equals readback.json
```
