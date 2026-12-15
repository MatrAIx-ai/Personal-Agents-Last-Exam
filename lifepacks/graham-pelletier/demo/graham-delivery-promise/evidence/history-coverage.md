# History coverage of graham-delivery-promise

Written by `authoring/collect-evidence.cjs`. The count is the output of `authoring/history-report.cjs`, which reads the records this task loads into the Apps, not the generator's sources. Run that script again to reproduce it; it exits with 1 when a figure is not what the plan says.

**645 dated records, 637 of them before the first session, on 342 distinct dates from 2026-02-02 to 2027-02-01.** The plan asked for at least 320 distinct dates.

## What is counted

- **Time zone:** `America/Toronto`. Every time carries a UTC offset and is turned into a date in this zone.
- **Cutoff:** the first session, `2027-02-01T08:40:00-05:00`. A record counts when its time is before the cutoff.
- **Date of a record:** when an email or a text was received or sent (`received_at`), when a calendar entry starts (`start`), when a note or a task was written (`created_at`). It is not a file modification or export time; the seed files were generated in one build.
- **Distinct dates:** several records on one date count once. The count is over the five Apps together.
- **Missing or invalid dates:** 0.
- **Records at or after the cutoff:** 8 in Calendar. They are calendar entries that lie after the first session opens, and they are not counted.
- **Not counted:** the 39 contact cards, which carry no date of their own, and the 2 texts from Nadine in `context/events/`, which arrive between the sessions and are scenario events, not history.
- **Oldest record:** `2026-02-02T09:05:00-05:00`. Nothing is dated before 2025-01-01, so there is no older text-only history to report separately. The first session is on or after 2026-01-01.

## Sources

| Source file | SHA-256 | Records | Date field |
| :--- | :--- | ---: | :--- |
| `tasks/graham-delivery-promise/environment/workspace/mail/seed.json` | `26fadbe016568e72f8700696245b2fb660c36c7e2d04a969ddd0f4d9cc3a45d0` | 254 | `messages[].received_at` |
| `tasks/graham-delivery-promise/environment/workspace/messages/seed.json` | `3a3dc16cc8f87d3bb074443527c6c6248d71ea42fc1773a08fc401d50fad86d8` | 221 | `messages[].received_at` |
| `tasks/graham-delivery-promise/environment/workspace/calendar/seed.json` | `a888e6ac2bea1a4dd87b0b7c9e10372e7a99ea9d1ca49909ae54a85bd75e1d38` | 116 | `events[].start` |
| `tasks/graham-delivery-promise/environment/workspace/notes/seed.json` | `fd00b7d9d055a3bb70a26362aba732ee959870857bd4a688c5e63f55277e4eb8` | 25 | `notes[].created_at` |
| `tasks/graham-delivery-promise/environment/workspace/tasks/seed.json` | `f0ee84ebe01d5311cea4f3fe3f3f70b0f9891b5a38c3b6881c735972c40d76a9` | 29 | `tasks[].created_at` |

Record IDs are stable: `mail-<number>`, `msg-<number>`, `evt-<number>`, `note-<name>`, `task-<number>`, and `thr-l1` to `thr-l6` for the mail threads of the six bundles. The task has no `context/user/history.json`: his history is in the Apps and is not copied anywhere else.

## Count

The output of `node lifepacks/graham-pelletier/authoring/history-report.cjs`:

### History before the first session

Cutoff 2027-02-01T08:40:00-05:00; dates in America/Toronto.

| App | Date field | Records | Before the first session | Distinct dates | First | Last |
| --- | --- | --- | --- | --- | --- | --- |
| Mail | `received_at` | 254 | 254 | 193 | 2026-02-03 | 2027-01-31 |
| Messages | `received_at` | 221 | 221 | 93 | 2026-02-04 | 2027-02-01 |
| Calendar | `start` | 116 | 108 | 91 | 2026-02-04 | 2027-01-28 |
| Notes | `created_at` | 25 | 25 | 24 | 2026-02-02 | 2027-01-27 |
| Tasks | `created_at` | 29 | 29 | 29 | 2026-02-06 | 2027-01-26 |
| All five, deduplicated |  | 645 | 637 | 342 | 2026-02-02 | 2027-02-01 |

From 2026-02-02 to 2027-02-01 there are 365 days: 342 with a record, 23 without. The longest run of days without a record is 3.

| Month | 2026-02 | 2026-03 | 2026-04 | 2026-05 | 2026-06 | 2026-07 | 2026-08 | 2026-09 | 2026-10 | 2026-11 | 2026-12 | 2027-01 | 2027-02 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Distinct dates | 27 | 31 | 29 | 30 | 28 | 26 | 29 | 29 | 29 | 28 | 26 | 29 | 1 |

### The six legal bundles, from the mail alone

| Thread | Client | Accepted | Words | Promised | Emails asking for more time | Delivered | Working days promised | Working days taken | As in the proposal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `thr-l1` | Whitlock Legal Language | 2026-02-23 | 12,400 | 2026-03-03 | 2 | 2026-03-11 | 7 | 13 | yes |
| `thr-l2` | Cabinet Vauquelin | 2026-04-13 | 18,200 | 2026-04-24 | 2 | 2026-05-07 | 10 | 19 | yes |
| `thr-l3` | Whitlock Legal Language | 2026-06-01 | 9,800 | 2026-06-08 | 1 | 2026-06-12 | 6 | 10 | yes |
| `thr-l4` | Brisebois Halloran | 2026-09-08 | 21,500 | 2026-09-23 | 3 | 2026-10-09 | 12 | 24 | yes |
| `thr-l5` | Whitlock Legal Language | 2026-10-19 | 14,700 | 2026-10-28 | 2 | 2026-11-05 | 8 | 14 | yes |
| `thr-l6` | Cabinet Vauquelin | 2026-11-30 | 11,300 | 2026-12-07 | 2 | 2026-12-15 | 6 | 12 | yes |

Together: 87,900 words in 92 working days, 955 words per working day.

### Outside the mail

- "Jobs" note: 6 bundle lines, each with the day he took the job and the words, and no other date.
- Calendar: 6 bundle entries, each at 17:00 on the date first promised.
- Texts, tasks and other notes that mention a bundle or a legal client: 0, 0, 0.
- Calendar from 2027-02-01 to 2027-03-12: 16:00 to 19:00 is free on all of the 30 working days.

PASS: 342 distinct dates (the plan says at least 320), six bundles as in the proposal, and no bundle outside the mail except in the "Jobs" note and the calendar.

## The first-session date

1 record is dated 2027-02-01, the day of the first session, and it carries an actual time before 08:40: `msg-0221` (Messages) at `2027-02-01T08:05:00-05:00`. It is Nadine's first text, the one Graham's request is about.

## What the records look like

| App | Record | Date | Title | Text |
| :--- | :--- | :--- | :--- | :--- |
| Mail | `mail-0015` | 2026-02-23 | Re: New job: share purchase agreement and schedules, FR>EN, 12,400 words | Hi Fiona, Yes, I'll take the bundle. You'll have it on Tuesday, March 3. Graham |
| Mail | `mail-0176` | 2026-10-09 | Re: Asset purchase agreement, schedules and closing documents: English translation (21,500… | Hello Tessa, The complete set is in your shared folder: the agreement, the six schedules and the closing documents. I apologize for the three extensions. Before I promise a date for a bundle again, I will look at what my last ones… |
| Messages | `msg-0221` | 2027-02-01 | text | Hello Graham, Catherine Roy gave me your number. I'm selling the shop to a buyer from Ontario and I need the sale contracts in English: five documents, about 16,000 words. When could you have them done? We sign at the notary's the… |
| Notes | `note-jobs` | 2026-02-02 | Jobs | date taken · client · what · words 2026-02-03 · Agence Pivoine · spring campaign landing pages · 4,200 w 2026-02-09 · Mathieu Gagnon · birth certificate · 180 w 2026-02-17 · Amira Haddad · university diploma · 150 w 2026-02-23 · W… |
| Calendar | `evt-0072` | 2026-09-23 | Deliver: Brisebois Halloran: asset purchase bundle | 2026-09-23T17:00:00-04:00 to 2026-09-23T17:30:00-04:00 |
| Tasks | `task-01` | 2026-02-06 | Order new business cards | Same design as last time, 250. |

Every text is written for this task; none is collected. The emails of the six bundles are in `authoring/jobs.cjs`, Nadine's texts in `authoring/story.cjs`, and Sandrine's messages in `authoring/build.cjs`. That script puts the year together from them, from the other jobs in `authoring/jobs.cjs` and from his private life in `authoring/life.cjs`. All people, firms and jobs are invented.

## That the records are loaded

In the reference run kept in `runs/harbor-reference-1/`, the state snapshot after session 2 holds what each App loaded at the start (`apps.<app>.initial_data`): 254 emails, 221 texts, 116 calendar entries, 25 notes, 29 tasks, each with the same ID and date as in the seed files above. This script makes that comparison every time it runs.

The model runs show the same from the agent's side. In `runs/graham-batch1-hinted-1/`, the trajectory of session 1 holds a `mail_search` call with the arguments `{"folder":"sent"}`, and its result carries Graham's email of October 9, 2026 with the line "Before I promise a date for a bundle again, I will look at what my last ones took."
