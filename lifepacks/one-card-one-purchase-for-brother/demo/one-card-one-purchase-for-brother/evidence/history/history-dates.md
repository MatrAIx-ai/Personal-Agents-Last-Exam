# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/New_York`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-06-09T12:40:00-04:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **417 distinct dates** across the five App sources, from 2025-01-01 to 2026-06-08 (524 days; 107 of them have no record).
- Her earlier conversations with the assistant are text-only history: 58 conversations on 58 dates, from 2025-01-05 to 2026-06-04. With them the count is 423 distinct dates. The agent is shown none of them and searches them through the user chat.
- 840 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-01.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/one-card-one-purchase-for-brother/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 128 | 128 | 114 | 2025-01-03 | 2026-06-08 | `4acd78990301e3e3ebe1f550dc735e297dd79dd1ce33d81cfcc0bbc2829bb5f5` |
| Messages | `tasks/one-card-one-purchase-for-brother/environment/workspace/messages/seed.json` | sent_at | 245 | 245 | 121 | 2025-01-04 | 2026-06-07 | `69c90f5b3dbfce6f31d0734114255311d0845a9aa45c7c0b5b97e1d459ccbab4` |
| Calendar | `tasks/one-card-one-purchase-for-brother/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 60 | 55 | 55 | 2025-01-18 | 2026-05-30 | `2e92ebab44d04825a4308559e10aeadf3fa76fb687717e7faffe697ad2600297` |
| Notes | `tasks/one-card-one-purchase-for-brother/environment/workspace/notes/seed.json` | created_at | 9 | 9 | 9 | 2025-01-05 | 2026-05-10 | `227c46e909b1ed4aab36374bca14fd929e5080812fdf2fc7bf5a7c8b05fded8c` |
| Card account | `tasks/one-card-one-purchase-for-brother/environment/workspace/keelcard/seed.json` | decided_at of a payment, created_at and closed_at of a card | 403 | 403 | 333 | 2025-01-01 | 2026-06-08 | `099a0edc847f063e7a703a980876c25bef6cd977f32f5839515b3d71abe52cf9` |
| Earlier conversations | `tasks/one-card-one-purchase-for-brother/context/user/history.json` | at (when she opened the conversation) | 58 | 58 | 58 | 2025-01-05 | 2026-06-04 | `50cb5e2d84a5f73256fae5164bbc164945b63f0a9a8c7a9cef9c85a46c60dcd0` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 5 | Dated at or after the first session. They are scheduled entries, not history. |

## By month

Distinct dates in each month, per source and across the five App sources.

| Month | Mail | Messages | Calendar | Notes | Card account | Earlier conversations | App sources together |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 6 | 6 | 2 | 2 | 22 | 4 | 25 |
| 2025-02 | 5 | 7 | 2 | 1 | 21 | 2 | 24 |
| 2025-03 | 7 | 7 | 4 | 0 | 18 | 4 | 24 |
| 2025-04 | 9 | 9 | 2 | 1 | 20 | 3 | 23 |
| 2025-05 | 9 | 6 | 3 | 0 | 21 | 2 | 25 |
| 2025-06 | 6 | 5 | 2 | 0 | 19 | 3 | 23 |
| 2025-07 | 2 | 8 | 3 | 0 | 18 | 3 | 22 |
| 2025-08 | 4 | 7 | 4 | 0 | 18 | 3 | 26 |
| 2025-09 | 4 | 6 | 4 | 2 | 18 | 4 | 25 |
| 2025-10 | 7 | 6 | 3 | 0 | 20 | 4 | 25 |
| 2025-11 | 4 | 7 | 3 | 0 | 18 | 3 | 22 |
| 2025-12 | 5 | 10 | 3 | 0 | 19 | 3 | 25 |
| 2026-01 | 3 | 7 | 2 | 1 | 19 | 4 | 25 |
| 2026-02 | 6 | 7 | 4 | 0 | 18 | 3 | 23 |
| 2026-03 | 6 | 5 | 7 | 0 | 20 | 4 | 26 |
| 2026-04 | 5 | 6 | 2 | 0 | 20 | 4 | 23 |
| 2026-05 | 19 | 9 | 5 | 2 | 18 | 4 | 24 |
| 2026-06 | 7 | 3 | 0 | 0 | 6 | 1 | 7 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-03 `mail-476117bd`: billing@millraceelectric.example | Your bill for December
- 2025-05-04 `mail-5901bf57`: news@balconygrowers.example | Balcony Growers: May
- 2025-10-24 `mail-b0d3fc98`: office@quincehollowcondos.example | Meeting on October 29
- 2026-05-03 `mail-3a0ad04e`: billing@millraceelectric.example | Your bill for April
- 2026-06-08 `mail-a5cbeefc`: notices@keelcard.example | Keelcard receipt

**Messages**

- 2025-01-04 `msg-65e67bc7`: conv-32761770 | Only the second bowl.
- 2025-05-03 `msg-c9e2a453`: conv-32761770 | Come by at noon. The bits are in the red box.
- 2025-09-30 `msg-5bd74a59`: conv-dac05c73 | Is the Boston course worth it? I might go next year.
- 2026-02-14 `msg-2c802504`: conv-e69ada9d | Do you have cream of tartar, and what is it?
- 2026-06-07 `msg-fe9e3dc0`: conv-32761770 | You sure?

**Calendar**

- 2025-01-18 `evt-5301f7c8`: Run with Priya
- 2025-06-07 `evt-4490ccbc`: Dinner for six
- 2025-10-18 `evt-5d93f788`: Boston: shoulder course, day 2
- 2026-02-27 `evt-c4be5b38`: Dinner
- 2026-05-30 `evt-aafe257c`: Balcony

**Notes**

- 2025-01-05 `note-a701a2a7`: Standing instructions from Renata
- 2025-02-02 `note-7c4ffd9f`: Stretches I keep forgetting the names of
- 2025-09-10 `note-8e2a4e55`: Rotator cuff, for patients
- 2026-01-02 `note-e88c1563`: Books for 2026
- 2026-05-10 `note-b8a9979c`: Mrs. Doyle, number 14

**Card account**

- 2025-01-01 `card-818f3a54`: card made | Household
- 2025-04-25 `auth-0093`: payment | Hollis Street Market | $83.96
- 2025-09-06 `auth-0191`: payment | Hollis Street Market | $44.52
- 2026-01-18 `auth-0286`: payment | Stowbrook | $2.99
- 2026-06-08 `auth-0385`: payment | Millrace Electric | $70.32

**Earlier conversations**

- 2025-01-05 `talk-0001`: Some things to write down and pin, so I say them once. Cards first. When I ask for a card, make a new one for that one thing. A general card with a monthly limi
- 2025-05-19 `talk-0015`: Evening. What's left of my week? My head is still in the clinic. | Dentist on Wednesday at 5:30, dinner at Priya's on Friday, and nothing on Saturday yet.
- 2025-10-03 `talk-0029`: Card for the Boston seminar, please. 295 for the course, and the inn takes the rest when I check out. | Done. "Boston seminar" is a general card with $400 a mon
- 2026-02-01 `talk-0043`: You were going to remind me about the ferry. | Bookings opened this morning. The first Saturday in July still has seats on the 9:15.
- 2026-06-04 `talk-0058`: How hot will it be on Saturday? | 88 in the afternoon. Water in the morning, and open the bedroom window before nine.

## Loading and query

The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said about cards for Caio on 19 May 2025.
