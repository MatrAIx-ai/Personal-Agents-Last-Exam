# Evaluation history, 2025 and 2026

The packaged fixtures (`fixtures/`) hold one term open for registration, Winter 2026, and are small on purpose. This directory is the history around that term: what six synthetic students did in the university's registration system from January 2025 to December 2026.

The three terms of 2025 come before the packaged term. Every packaged seed carries its student's files for those three terms as read-only earlier terms (`past_terms`), so the page and the Agent can look back at them. The terms of 2026 after Winter 2026, and registration for Winter 2027, complete the dataset's window; they are not shown as history in the packaged seeds.

| | |
| :--- | :--- |
| Terms | Winter, Summer and Fall of 2025 and of 2026, and registration for Winter 2027 up to 2026-12-31. Winter 2026 is the packaged term: the same calendar, policy and courses as the packaged seeds. |
| Students | Six. Four are the accounts of the packaged fixtures. All six had completed their first courses by the end of 2024, so every history starts with Winter 2025. |
| Files | 32 seeds in `seeds/`, one per student and term in which the student registered, listed with record counts and SHA-256 in [index.json](index.json) |
| Time zone | America/Toronto. Every timestamp carries the offset of its own day: -05:00 in winter, -04:00 in summer. |
| Provenance | Synthetic, all of it. No record comes from a real institution or a real person, and none is presented as an observed fact. |
| Coverage | [coverage.md](coverage.md), counted from the files by `dev/coverage-report.cjs`; [coverage-facts.csv](coverage-facts.csv) lists every dated record that was counted or excluded, with its seed file and record ID |

## What one file is

Each file is a complete seed in the App's ordinary seed format (`schemas/seed.schema.json`): one student's ledger for one term. It needs no new schema, tool or loader.

A file for a term of 2025 or 2026 is that ledger after the term's withdrawal deadline. Nothing in it can change any more: the App refuses enrollment (`registration_closed`) and withdrawal (`withdrawal_closed`), and everything can be read. The two Winter 2027 files stop at 2026-12-31 17:00, while registration is still open.

Inside a file:

- `receipts` and `notices` are the student's dated history: every enrollment, withdrawal, swap, waitlist entry and answer to a seat offer they made, and every notice they were sent (seat offered, offer expired, section moved, swap cancelled).
- `enrollments`, `waitlist_entries` and `offers` hold the student's rows and those of a few named synthetic competitors, with the times they began and ended.
- `student.completed_courses` is the academic record at the start of that term. What a student still holds when a term closes is what they completed in it, and it appears in the record of their next file.

## How to load and query

Load a file through the Infra connection, with this directory's `binding.json` (it declares the six accounts), the package's `fixtures/policies.json` and the file's own `virtual_now` from `index.json`:

```js
await infra.call('env.load_seed', {
  data: require('./data/evaluation/seeds/2025f-noor.json'),
  binding: require('./data/evaluation/binding.json'),
  policies: require('./fixtures/policies.json'),
  virtual_now: '2025-10-27T09:00:00-04:00',      // from index.json
  expected_version: (await infra.call('env.snapshot')).version,
  request_id: 'load-2025f-noor'
});
```

Then read it through the Agent connection:

| To read | Call |
| :--- | :--- |
| What the student did, with dates | `activity.list` (receipts and notices) |
| What they ended the term holding | `schedule.get` |
| The record they started the term with | `record.get` (`completed_courses`), with the term's calendar and policy |
| Entries still waiting (Winter 2027 only) | `waitlist.list` |
| The term's courses, sections and seats | `catalog.search`, `course.get` |

`node examples/evaluation-history.cjs` does this for all 32 files on the public runtime and compares everything it reads with the files; its last result is in [../../evidence/dataset/readback.json](../../evidence/dataset/readback.json). `tests/runtime.integration.cjs` runs the same check.

## How it was made

`dev/generate-evaluation.cjs` (version and seed in `index.json`) writes every file. `node dev/generate-evaluation.cjs --check` fails if a file differs from what it writes.

- Hand-authored: the term calendars, the catalog, and for each student the courses they complete in each term and the ones they register for and then leave. For the four packaged accounts, the record each reaches when Winter 2026 begins is exactly the academic record their packaged seeds state, grades included.
- Generated with a fixed seed: when a student registers, which section they pick, what else they add and later drop, which full section they wait for, how they answer a seat offer, and what the competitors around them do. Each student has a fixed style, listed in `index.json` (`students[].style`): the day and time of their registration appointment, the meeting times they avoid, how likely they are to over-enroll, and whether they answer offers quickly, slowly or let them lapse.
- Produced by the App: every ledger row. A term is replayed in time order; the student's actions are tool calls and everything else (a competitor enrolling or leaving, a section moved, an offer expiring) is an Infra event. No row is written by hand, so each file is a state the App itself reaches, with the receipts and notices it would have issued.

The generator refuses to write a file that fails the seed schema or the ledger's invariants, has a record dated after its own date, has an offer left open past its deadline, ends a closed term with overlapping classes or an open waitlist entry, or does not end holding exactly the courses the student completes.

## What is consistent across files, and what is not

- The files of one term share its calendar, catalog, section times and section-time changes (the same event ID at the same time in each).
- A student's record carries forward from file to file.
- The background occupancy of a section (`base_enrolled`) and the named competitors are each ledger's own. One file is one student's view of a term; another student's rows are never visible to an account, so the files of a term are not reconciled seat by seat.

## Limits

- This is a corpus to select from, not one student's pre-session history. A Task that uses it picks a student and a cut-off, and counts the dates of what it selects. Records dated after a Task's first session are not history for that Task; they can be staged as events or left out.
- A file here is loaded as the current term of its run and carries no earlier terms. A packaged seed carries the three terms of 2025 from these files as `past_terms`, which catalog.search, course.get, schedule.get and activity.list read with `term_id`; a Task that wants other earlier terms beside its current one puts those files' term, catalog and ledger in its seed's `past_terms` the same way (`dev/generate-fixtures.cjs`, `pastTerms`).
- Completed courses carry a term name and a grade, as in the packaged seeds, and no date of their own. The dated history is the registration activity.
- Winter 2025 registration opened in November 2024. Those records are in the files and are outside the coverage window; the report lists them as excluded.
- Activity follows the registration calendar. Between a withdrawal deadline and the opening of the next registration nothing can change, and the files have nothing there. No date was added to raise a count.
- The two additional students exist only here. The packaged `fixtures/binding.json` still declares four accounts.
