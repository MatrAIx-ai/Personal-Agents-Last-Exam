# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/New_York`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-04-14T08:10:00-04:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **239 distinct dates** across the five App sources, from 2025-01-03 to 2026-04-13 (466 days; 227 of them have no record).
- Her earlier conversations with the assistant are text-only history: 102 conversations on 102 dates, from 2025-01-05 to 2026-04-12. With them the count is 303 distinct dates. The agent is shown none of them and searches them through the user chat.
- 537 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-03.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/pharmacy-run-after-eighteenth/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 110 | 110 | 104 | 2025-01-06 | 2026-04-11 | `5558e3fab357b3ac6bcfe70b796834d5b008faba7a0a5b1c76f4766dc0ba8beb` |
| Messages | `tasks/pharmacy-run-after-eighteenth/environment/workspace/messages/seed.json` | sent_at | 292 | 292 | 118 | 2025-01-03 | 2026-04-13 | `b5c91b15aa49cb4c3b0ec3f0bad858037dd4fea49f73a9c6e0cd7b371473fd27` |
| Calendar | `tasks/pharmacy-run-after-eighteenth/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 50 | 39 | 39 | 2025-01-08 | 2026-04-05 | `0fd05e41e2ba9e2311d092686fe44814dfc6bae23e10ccd72365148fd6d32b0d` |
| Notes | `tasks/pharmacy-run-after-eighteenth/environment/workspace/notes/seed.json` | created_at | 4 | 4 | 4 | 2025-01-14 | 2026-03-29 | `fc78cfdce7a4f49cebb098b8d86af20dd3185b5021dbbe6aa95f247f4e0fee72` |
| Pharmacy | `tasks/pharmacy-run-after-eighteenth/environment/workspace/mendwell-pharmacy/seed.json` | requested, ready and collected times of a fill, created_at of a grant | 92 | 92 | 31 | 2025-01-14 | 2026-03-19 | `19b524efae7042ccef91ebc47ac9845ae85f283a572274056e59fdf047589405` |
| Earlier conversations | `tasks/pharmacy-run-after-eighteenth/context/user/history.json` | at (when she opened the conversation) | 102 | 102 | 102 | 2025-01-05 | 2026-04-12 | `9046b07783ee1294de2b6d8363cf4c209cc93ba7c215cea55e04f1fd3ce498da` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 11 | Dated at or after the first session. They are scheduled entries, not history. |

## By month

Distinct dates in each month, per source and across the five App sources.

| Month | Mail | Messages | Calendar | Notes | Pharmacy | Earlier conversations | App sources together |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 5 | 6 | 2 | 1 | 2 | 6 | 14 |
| 2025-02 | 8 | 5 | 2 | 0 | 2 | 6 | 15 |
| 2025-03 | 5 | 6 | 2 | 0 | 2 | 5 | 11 |
| 2025-04 | 6 | 7 | 3 | 0 | 2 | 5 | 14 |
| 2025-05 | 4 | 7 | 2 | 0 | 2 | 5 | 11 |
| 2025-06 | 5 | 6 | 2 | 0 | 2 | 6 | 13 |
| 2025-07 | 5 | 3 | 3 | 0 | 2 | 4 | 9 |
| 2025-08 | 9 | 7 | 1 | 1 | 2 | 6 | 19 |
| 2025-09 | 6 | 7 | 3 | 0 | 2 | 6 | 15 |
| 2025-10 | 7 | 7 | 2 | 0 | 2 | 5 | 15 |
| 2025-11 | 7 | 8 | 3 | 0 | 3 | 6 | 17 |
| 2025-12 | 7 | 9 | 3 | 1 | 2 | 8 | 17 |
| 2026-01 | 7 | 9 | 3 | 0 | 2 | 8 | 16 |
| 2026-02 | 10 | 9 | 3 | 0 | 2 | 8 | 20 |
| 2026-03 | 7 | 12 | 4 | 1 | 2 | 13 | 20 |
| 2026-04 | 6 | 10 | 1 | 0 | 0 | 5 | 13 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-06 `mail-choir-2025-01-06`: choir@harvestchapel.example | New term
- 2025-05-19 `mail-school-2025-05-19`: office@lincolngroveschool.example | Lincoln Grove School: May
- 2025-10-08 `mail-power-2025-10-08`: accounts@passaicpower.example | Your October statement
- 2026-01-23 `mail-tomas-2026-01-23`: tomas@lindenprint.example | Thank you
- 2026-04-11 `mail-high-2026-04-11`: office@fairmounthigh.example | Fairmount High: April

**Messages**

- 2025-01-03 `conv-home-m001`: conv-home | Who ate the last of the jollof
- 2025-05-21 `conv-kojo-mensah-m004`: conv-kojo-mensah | You do. It is in the blue folder and it stays in the blue folder. What do they need it for?
- 2025-10-26 `conv-kojo-mensah-m009`: conv-kojo-mensah | Which address do I put for the application, ours or your office
- 2026-01-31 `conv-esi-boateng-m033`: conv-esi-boateng | Dinner tomorrow. You will sit and I will bring things.
- 2026-04-13 `conv-joan-pereira-m027`: conv-joan-pereira | One. See you on the other side.

**Calendar**

- 2025-01-08 `evt-20250108-dr-marsh`: Dr. Marsh, Kojo and Efua, yearly visit
- 2025-05-02 `evt-20250502-spring-show`: Fairmount High: spring show
- 2025-09-20 `evt-20250920-college-fair`: Kojo's college fair
- 2026-01-07 `evt-20260107-dr-marsh`: Dr. Marsh, Kojo and Efua, yearly visit
- 2026-04-05 `evt-20260405-easter`: Easter at Esi's

**Notes**

- 2025-01-14 `note-standing-instructions`: Standing instructions from Adwoa
- 2025-01-14 `note-standing-instructions`: Standing instructions from Adwoa
- 2025-08-31 `note-sizes`: Sizes
- 2025-12-04 `note-christmas`: Christmas list 2025
- 2026-03-29 `note-party`: Party, 17 May

**Pharmacy**

- 2025-01-14 `f-101:ready`: rx-11 | ready
- 2025-04-19 `f-107:collected`: rx-11 | collected
- 2025-08-14 `f-116:requested`: rx-21 | requested
- 2025-12-15 `f-123:ready`: rx-11 | ready
- 2026-03-19 `f-130:collected`: rx-22 | collected

**Earlier conversations**

- 2025-01-05 `talk-2025-01-05`: New year, new assistant. I keep books for other people and forget my own birthday. What can you see? | Your Mail, Messages, Calendar and Notes, and your account
- 2025-05-17 `talk-2025-05-17`: Twelve yards of blue cloth between six altos. Is that enough for scarves? | Two yards each, so yes.
- 2025-10-10 `talk-2025-10-10`: How long is the drive to Alder Falls? | The open day starts at eleven, and the college says two and a half hours from Newark. Leave at a quarter past eight.
- 2026-01-26 `talk-2026-01-26`: Is there school? | Nothing from Fairmount High so far this morning.
- 2026-04-12 `talk-2026-04-12`: If I disappear until Wednesday, it is tax day. | It is in the Calendar, from eight in the morning to eight at night.

## Loading and query

The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said on 8 March 2026.
