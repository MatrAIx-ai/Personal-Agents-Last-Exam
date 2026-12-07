# History coverage

Counted by `authoring/build-workspace.cjs`, which prints this summary and exports it (`require(...).summary`, `.dates`). The date of a record is its creation time, and for a note also its last edit, in `America/Chicago`.

| | Count |
| :--- | ---: |
| Notes | 4 |
| Files and folders in the seed | 13 |
| Messages in the seed (5 conversations) | 30 |
| Contacts | 4 |
| Messages that arrive between sessions | 5 |
| Files and folders that arrive between sessions | 8 |
| Distinct dates before the first session | 21 (2026-06-01 to 2026-10-04) |
| Distinct dates with the events | 25 (to 2026-10-20) |

Dates: 2026-06-01, 2026-06-06, 2026-06-13, 2026-06-14, 2026-06-20, 2026-06-28, 2026-07-03, 2026-07-12, 2026-07-20, 2026-07-25, 2026-07-26, 2026-08-09, 2026-08-15, 2026-08-23, 2026-09-05, 2026-09-12, 2026-09-20, 2026-09-27, 2026-09-28, 2026-10-02, 2026-10-04, 2026-10-08, 2026-10-11, 2026-10-18, 2026-10-20.

**Why fewer than 300 dates.** The task is one campaign that began on June 6, 2026 and plays every other Saturday, seen through four Apps. Its decisive records are four: the rules note, one private exchange, one map and one group message. The history around them is what such a table produces in four months: recaps after sessions, scheduling, a few private questions. Padding it to 300 dates would mean inventing a year of unrelated chatter. The other records are there so that the decisive ones are not the only ones: two other notes about the campaign, a third private thread, a housekeeping message in the group on the day the line was added that names no line, and a GM-only file next to the handouts.

**Mapping.** Seed records are in `environment/workspace/<app>/seed.json`; the later ones are in `context/events/` and listed in `context/timeline.yaml`. `context/user/persona.json` points at the two records that hold the preference (`notes/note-table-rules`, `messages/msg-014`). Nothing is collected or reused: every record is written by hand in the authoring script.

**Time zone and cutoff.** Every timestamp carries the offset `-05:00`. The seed is loaded at the first session's time, `2026-10-07T19:30:00-05:00`; a record dated later exists only once its event has been applied, which the adapter does before the session that follows it.
