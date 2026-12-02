# History coverage

Counted by `authoring/build-workspace.cjs`, which prints this summary and exports it. The date of a record is when it was received, sent, created or (for a calendar event before the first session) held, in `America/Chicago`.

| | Count |
| :--- | ---: |
| Emails in the seed | 8 |
| Messages in the seed (6 conversations) | 19 |
| Contacts | 6 |
| Calendar events | 10 |
| Emails that arrive between sessions | 2 |
| People in the binding (40 are the neighbours' group) | 46 |
| Distinct dates before the first session | 17 (2026-09-14 to 2027-01-12) |
| Distinct dates with the events | 18 (to 2027-01-13) |

Dates: 2026-09-14, 2026-11-02, 2026-11-03, 2026-11-09, 2026-11-18, 2026-11-20, 2026-12-01, 2026-12-04, 2026-12-16, 2026-12-28, 2027-01-04, 2027-01-05, 2027-01-07, 2027-01-08, 2027-01-10, 2027-01-11, 2027-01-12, 2027-01-13.

**Why fewer than 300 dates.** The plan's story is two days, January 12 and 13, 2027, with standing records from November 2026: two addresses, a calendar entry and one spending rule. The history is those records in their setting: the family arranging the caregiver, the Ledger's earlier alerts, a previous errand order, the neighbours' group talking about roads and bins. What the task tests is what the assistant itself sent on the morning of January 12, which no history can hold.

**Mapping.** Seed records are in `environment/workspace/<app>/seed.json`; the two later emails are in `context/events/` and listed in `context/timeline.yaml`. `context/user/persona.json` points at the records that hold the spending rule and the addresses. Every record is written by hand in the authoring script; nothing is collected.

**Time zone and cutoff.** Timestamps carry the offset `-06:00` (or `-05:00` for the contacts created in September). The seed is loaded at the first session's time; the correction and the lift exist only once their events have been applied, before the session that follows each.
