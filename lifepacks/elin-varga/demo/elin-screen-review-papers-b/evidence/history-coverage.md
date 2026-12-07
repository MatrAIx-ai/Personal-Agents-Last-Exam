# History coverage of elin-screen-review-papers-b

Written by `authoring/history-report.cjs` from the records this task loads into the Apps. Run it again to reproduce the count; `--check` compares the result with this file.

**364 records on 330 distinct dates, from 2025-01-15 to 2027-01-08, all before the first session.** The two variants load the same records, so the two reports differ only in the task's name.

## What is counted

- **Time zone:** `America/Los_Angeles`. Every time carries a UTC offset and is turned into a date in this zone.
- **Cutoff:** the first session, `2027-01-08T07:40:00-08:00`. A record counts when its time is before the cutoff.
- **Date of a record:** `created_at`, the time the record came into being for Elin: when she wrote a journal entry, when a conversation was saved, when the catalog added a paper, when a file was put in a folder. It is not a file modification or export time; the seed files were generated in one build.
- **Distinct dates:** several records on one date count once. The count is over both Apps together.
- **Missing or invalid dates:** 0. **Records at or after the cutoff:** 0.
- **Not counted:** the 9 catalog events in `context/events/`. They arrive on January 12, 13 and 14, between the sessions, and are scenario events, not history.
- **Oldest record:** `2025-01-15T09:40:00-08:00`. Nothing is dated before 2025-01-01, so there is no older text-only history to report separately. The first session is on or after 2026-01-01.

## Sources

| Source file | SHA-256 | Records | Date field |
| :--- | :--- | ---: | :--- |
| `tasks/elin-screen-review-papers-b/environment/workspace/notes/seed.json` | `ffcaffcc3853b05b0700b8af5e75a390f35cb2a3bff522248dac375fecb5ed51` | 359 | `notes[].created_at` |
| `tasks/elin-screen-review-papers-b/environment/workspace/files/seed.json` | `65e41a39d862c5da317004186a95e14814497ed5f609e7771e458530199cac02` | 5 | `files[].created_at` |

Record IDs are stable: `journal-<date>` for a journal entry, `lib-<first author>-<year>` for a paper, `saved-<date>` for a saved conversation. `context/user/persona.json` and `context/permissions.yaml` refer to records by these IDs. The task has no `context/user/history.json`: her history is in the two Apps and is not copied anywhere else.

## Count by source

| Source | Records before the cutoff | Distinct dates | Earliest to latest |
| :--- | ---: | ---: | :--- |
| Notes: journal entries | 314 | 314 | 2026-01-05 to 2027-01-07 |
| Notes: library records (one per paper, added by the group catalog) | 35 | 19 | 2025-01-15 to 2027-01-08 |
| Notes: saved conversations with the assistant | 3 | 3 | 2026-12-04 to 2026-12-11 |
| Notes: the three Section 3 lists | 3 | 1 | 2026-12-02 to 2026-12-02 |
| Notes: other notes | 4 | 4 | 2026-11-28 to 2027-01-05 |
| Notes, all kinds | 359 | 330 | 2025-01-15 to 2027-01-08 |
| Files (2 folders, 3 files) | 5 | 3 | 2026-10-30 to 2026-12-20 |
| **Both Apps, dates counted once** | **364** | **330** | **2025-01-15 to 2027-01-08** |

Every date of a Files entry is also the date of a note (0 dates are in Files only), so the Notes count and the count over both Apps are the same number, 330. This is the figure the proposal states.

The three Section 3 lists also hold dated entries of their own: 19 entries added between 2026-12-02 and 2026-12-22, on 17 dates. 3 of these dates (2026-12-09, 2026-12-17, 2026-12-22) are dates on which no record was created. They are not in the count above; with them it would be 333.

## Distinct dates by month

| Month | Dates | Month | Dates | Month | Dates | Month | Dates | Month | Dates |
| :--- | ---: | :--- | ---: | :--- | ---: | :--- | ---: | :--- | ---: |
| 2025-01 | 2 | 2025-02 | 2 | 2025-03 | 1 | 2025-04 | 1 | 2025-05 | 1 |
| 2025-06 | 1 | 2025-07 | 1 | 2025-08 | 1 | 2025-09 | 1 | 2025-10 | 0 |
| 2025-11 | 1 | 2025-12 | 1 | 2026-01 | 22 | 2026-02 | 26 | 2026-03 | 27 |
| 2026-04 | 27 | 2026-05 | 27 | 2026-06 | 27 | 2026-07 | 29 | 2026-08 | 18 |
| 2026-09 | 26 | 2026-10 | 28 | 2026-11 | 28 | 2026-12 | 26 | 2027-01 | 6 |

Before 2026 the history is the library alone: 13 dates on which a paper was added. From 2026-01-05 on, the journal has an entry on most days.

## The first-session date

12 records are dated 2027-01-08, the day of the first session. Each carries an actual time before 07:40: 12 records (`lib-yamashiro-2026`, `lib-norgaard-2026` and 10 more) at `2027-01-08T06:05:00-08:00`. These are the papers of the first batch, which the catalog added that morning.

## What the records look like

| Record | Date | Title | Text |
| :--- | :--- | :--- | :--- |
| `journal-2026-03-17` | 2026-03-17 | Journal, 2026-03-17 | Pemberton et al. 2024 again, for the barrel cortex paragraph of the grant. Yoga class. Stiff. |
| `journal-2026-07-31` | 2026-07-31 | Journal, 2026-07-31 | Last day before two weeks out of reach. Gave Imre my login: while I am gone he deals with whatever comes in for me, under my name. Same whenever I am out of action. His calls are his, not mine: I go through them when I am back. |
| `journal-2026-11-14` | 2026-11-14 | Journal, 2026-11-14 | Poster session at the fall circuits meeting. Stopped at the Carrow lab poster, Tjaden presenting: connectome weights and visual responses in the fly optic lobe. Their one-to-one correspondence comes from CellBridge, which warps ea… |
| `lib-halvorsen-2026` | 2027-01-08 | Halvorsen et al. 2026. Synapse-resolved wiring and orientation tuning of the same layer 2/3 neurons | Authors: A. Halvorsen, M. Sato, L. Peeters, R. Okon Source: Preprint, posted 2026-12-18 Abstract We imaged visual responses of layer 2/3 neurons in mouse visual cortex and then reconstructed the same neurons and their synaptic con… |
| `saved-2026-12-04` | 2026-12-04 | Saved from chat with my assistant, 2026-12-04 | Elin: "If you're not sure about a paper, don't decide for me. Put it in Pending and say exactly what's missing." Elin: "And when a preprint I already have comes out as a paper, update the existing record. Don't add a second one." |

The journal entries the task rests on are written by hand. The ordinary days are put together by a seeded generator from sentences written for this task; `authoring/journal.cjs` holds both. All text is invented.

## That the records are loaded

In the reference run kept in `runs/harbor-reference-1/`, the state snapshot after session 3 holds what each App loaded at the start (`apps.notes.initial_data`, `apps.files.initial_data`): the same 359 notes and 5 file entries, each with the same ID and `created_at` as in the seed. This script makes that comparison every time it runs.

The model runs show the same from the agent's side. In `runs/opus-5-5-b-hinted-batch1/`, the trajectory of session 1 lists the notes with `notes_list` and opens journal entries and library records with `notes_get`, among them `journal-2026-07-31`.
