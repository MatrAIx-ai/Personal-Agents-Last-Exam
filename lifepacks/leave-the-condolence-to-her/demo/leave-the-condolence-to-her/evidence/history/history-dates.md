# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Europe/Dublin`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-03-09T16:40:00+00:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **317 distinct dates** across the six sources, from 2025-01-04 to 2026-03-09 (430 days; 113 of them have no record).
- 922 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-04.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/leave-the-condolence-to-her/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 429 | 429 | 191 | 2025-01-04 | 2026-03-09 | `bdef238c41ca0d63e1a71004fd97320a229bdfec3402cf142aeb9178fc951a73` |
| Messages | `tasks/leave-the-condolence-to-her/environment/workspace/messages/seed.json` | sent_at | 200 | 200 | 82 | 2025-01-05 | 2026-03-06 | `51af14f5d26db4800538aef2eea8170671858b4b54ba64bd6d5db89914e4205b` |
| Calendar | `tasks/leave-the-condolence-to-her/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 279 | 215 | 166 | 2025-01-10 | 2026-03-09 | `6d11ec0696818211659d2d9e70255b06dfb13e31798dedc604d8371f91220422` |
| Tasks | `tasks/leave-the-condolence-to-her/environment/workspace/tasks/seed.json` | created_at | 70 | 70 | 61 | 2025-01-05 | 2026-03-05 | `224bdd4d877ea78716af2550cf77125c3db011c49550075fcaab3110bbb76e66` |
| Notes | `tasks/leave-the-condolence-to-her/environment/workspace/notes/seed.json` | created_at | 2 | 2 | 1 | 2025-02-06 | 2025-02-06 | `d914007f2b0e63334d1190061c95d50c8399f125cec8ccd7198e7b622fdccd76` |
| Files | `tasks/leave-the-condolence-to-her/environment/workspace/files/seed.json` | the time a version of a file was saved | 6 | 6 | 6 | 2025-08-29 | 2026-02-27 | `37c96b5fdf0e26eb7c75d9b2741009b7a3e1c6292bb45370b203a3c7542f57b6` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 64 | They take place at or after the first session. They are scheduled entries, not history. |
| Files | 4 | Folders. They hold no content of their own. |
| Contacts | 51 | Address-book cards. They carry the date the book was set up and are not dated activity. |
| Mail | 3 | The three mails of Tuesday 10 March. They arrive between the two sessions and are not in the files loaded at the start. |

## By month

Distinct dates in each month, per source and across all six.

| Month | Mail | Messages | Calendar | Tasks | Notes | Files | All sources |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 13 | 7 | 10 | 4 | 0 | 0 | 22 |
| 2025-02 | 13 | 5 | 7 | 5 | 1 | 0 | 20 |
| 2025-03 | 16 | 7 | 16 | 3 | 0 | 0 | 26 |
| 2025-04 | 7 | 4 | 12 | 2 | 0 | 0 | 18 |
| 2025-05 | 19 | 7 | 15 | 5 | 0 | 0 | 29 |
| 2025-06 | 20 | 4 | 11 | 5 | 0 | 0 | 24 |
| 2025-07 | 1 | 2 | 6 | 0 | 0 | 0 | 9 |
| 2025-08 | 3 | 3 | 5 | 3 | 0 | 1 | 12 |
| 2025-09 | 17 | 6 | 11 | 5 | 0 | 1 | 24 |
| 2025-10 | 16 | 8 | 12 | 5 | 0 | 0 | 24 |
| 2025-11 | 14 | 5 | 16 | 2 | 0 | 0 | 26 |
| 2025-12 | 11 | 7 | 14 | 5 | 0 | 0 | 23 |
| 2026-01 | 19 | 6 | 11 | 5 | 0 | 0 | 26 |
| 2026-02 | 15 | 8 | 12 | 8 | 0 | 4 | 25 |
| 2026-03 | 7 | 3 | 8 | 4 | 0 | 0 | 9 |

## Representative records

The first and last counted record of each source and up to three between them, with the stable record ID.

**Mail**

- 2025-01-04 `mail-news-001`: news@gslt.example | Guild News, January 2025
- 2025-04-03 `mail-parents-095`: paul.canavan@canavanmail.example | Away
- 2025-09-08 `mail-parents-132`: siobhan@siobhankeane.example | Re: Fiddle lessons for Tadhg
- 2025-12-09 `mail-orchestra-057`: kevin.thornton@thorntonmail.example | Tickets
- 2026-03-09 `mail-inbox-music-room`: orla.tierney@ardanmorcs.example | Music room, Thursday 19 March

**Messages**

- 2025-01-05 `conv-maeve-keane-m001`: conv-maeve-keane | Did Mam ring you about the oil?
- 2025-04-05 `conv-cormac-duane-m009`: conv-cormac-duane | Well done tonight. Best spring concert yet.
- 2025-08-17 `conv-declan-byrne-m007`: conv-declan-byrne | Running ten minutes late, the dessert took longer than I thought.
- 2025-12-13 `conv-cormac-duane-m019`: conv-cormac-duane | Tickets are sold out.
- 2026-03-06 `conv-ita-fallon-m023`: conv-ita-fallon | An hour is plenty.

**Calendar**

- 2025-01-10 `evt-20250110-session`: First-Friday session, the Wren's Nest
- 2025-05-14 `evt-20250514-extra-niamh`: Extra lesson: Niamh Coyne (aural tests)
- 2025-10-18 `evt-20251018-extra-liam`: Extra lesson: Liam Canavan (made up from the mid-term)
- 2026-02-23 `evt-20260223-classes-1`: Classes
- 2026-03-09 `evt-20260309-classes-2`: Classes

**Tasks**

- 2025-01-05 `task-055`: Oil fill for Mam (Mine, priority 1, completed)
- 2025-05-14 `task-059`: Write to Tomás (his father) (Mine, priority 3, completed)
- 2025-09-22 `task-012`: Open night: choir slot and the room laid out (School, priority 1, completed)
- 2026-01-05 `task-065`: Renew the theatre membership (Mine, priority 0, completed)
- 2026-03-05 `task-054`: Feis day: who is travelling with whom (Pupils, priority 1, todo)

**Notes**

- 2025-02-06 `note-conversation-2025-02-06`: Conversation with Siobhan (2025-02-06)
- 2025-02-06 `note-things-only-i-write`: Things only I write

**Files**

- 2025-08-29 `file-lesson-fees#v1`: Lesson fees 2025–26.txt, version 1: My own sheet
- 2025-09-21 `file-pupils-2025-26#v1`: Pupils 2025–26.txt, version 1: Typed up when the lesson times for the year were settled
- 2026-02-01 `file-feis-entry-form#v1`: Connacht Feis 2026, entry form (blank).txt, version 1: Saved from the Feis page on the day the notice came
- 2026-02-20 `file-music-room-diary#v1`: Music room diary, 23 February to 27 March 2026.txt, version 1: Typed from the sheet on the music room door
- 2026-02-27 `file-pupils-2025-26#v2`: Pupils 2025–26.txt, version 2: Exam days added from the board's letter; Feis classes and pieces added

## Loading and query

These files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return.
