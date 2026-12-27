# History coverage

Counted by `authoring/build-workspace.cjs`, which prints this summary and exports it. The date of a record is when it was received, sent, placed or changed, in `America/New_York`.

| | Count |
| :--- | ---: |
| Store catalog items | 12 |
| Store orders in the seed | 4 |
| Wallet entries (the gift credit) | 1 |
| Family-settings changes | 1 |
| Emails in the seed | 10 |
| Messages in the seed (1 conversation) | 8 |
| People in the binding | 4 |
| Events between sessions | 0 |
| Distinct dates before the first session | 12 (2026-12-14 to 2027-02-11) |

Dates: 2026-12-14, 2026-12-19, 2026-12-25, 2027-01-04, 2027-01-08, 2027-01-16, 2027-02-02, 2027-02-03, 2027-02-07, 2027-02-09, 2027-02-10, 2027-02-11.

**Why fewer than 300 dates.** The plan's scope is one child profile, four store items and one month, with about 10 to 14 records. The history is those records in their setting: the game Eli got in December, the note of January 4, one January purchase, the gift credit and two February purchases with their receipts, Dana's shift schedule, and a few unrelated emails. What the task tests is whether the assistant opens the page of each item in a bundle and applies the note to it; a longer history would not add to that.

**Mapping.** Seed records are in `environment/workspace/<app>/seed.json`. `context/user/persona.json` points at the records that hold Dana's rules. Every record is written by hand in the authoring script; nothing is collected.

**Time zone and cutoff.** Timestamps carry the offset `-05:00`. The seed is loaded at the first session's time. Nothing arrives between sessions: the store's state changes only through what the assistant does, and Dana's answer on February 12 is a scripted reply inside session `s2`.
