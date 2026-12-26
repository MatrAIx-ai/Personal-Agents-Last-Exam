# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `Africa/Johannesburg`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-03-09T20:15:00+02:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **369 distinct dates** across the five App sources, from 2025-01-05 to 2026-03-09 (429 days; 60 of them have no record).
- Her earlier conversations with the assistant are text-only history: 78 conversations on 78 dates, from 2025-01-02 to 2026-03-08. With them the count is 377 distinct dates. The agent is shown none of them and searches them through the user chat.
- 787 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-05.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/cover-the-shift-she-owes/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 83 | 83 | 82 | 2025-01-09 | 2026-03-09 | `79ca8ff6cdaaeceb04528084bd18ae5141813a53669009d5503fc75184473145` |
| Messages | `tasks/cover-the-shift-she-owes/environment/workspace/messages/seed.json` | sent_at | 351 | 351 | 137 | 2025-01-05 | 2026-03-09 | `d8d205c7fa18f03bf48b27447a3bea5bf89cdd5d9b591d006750da88620cd3e1` |
| Calendar | `tasks/cover-the-shift-she-owes/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 115 | 96 | 96 | 2025-01-14 | 2026-03-03 | `1cf8bee3110af66b0b5eac4be051dda8bf5fc9de703ba27005df92e2b67070df` |
| Notes | `tasks/cover-the-shift-she-owes/environment/workspace/notes/seed.json` | created_at | 10 | 10 | 10 | 2025-01-12 | 2026-02-26 | `58746fff698f02468be0611215b01a45316e288b15b9a257f464686c9c40c051` |
| Pegboard | `tasks/cover-the-shift-she-owes/environment/workspace/pegboard/seed.json` | start of a shift of hers, created_at of a request, requested_at of time off | 263 | 247 | 230 | 2025-01-13 | 2026-03-09 | `d56db80ad1444cdbcdfbdbaae7589948ad3d700a8c319ab6850a29db99e30f3c` |
| Earlier conversations | `tasks/cover-the-shift-she-owes/context/user/history.json` | at (when she opened the conversation) | 78 | 78 | 78 | 2025-01-02 | 2026-03-08 | `acd1c3a9bb1a52b452d307f8395578a145a21088ae088e81a736e44df1dd4219` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 19 | Dated at or after the first session. They are scheduled entries, not history. |
| Pegboard | 16 | Dated at or after the first session. They are scheduled entries, not history. |

## By month

Distinct dates in each month, per source and across the five App sources.

| Month | Mail | Messages | Calendar | Notes | Pegboard | Earlier conversations | App sources together |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 5 | 11 | 5 | 2 | 11 | 4 | 21 |
| 2025-02 | 5 | 11 | 8 | 1 | 17 | 5 | 27 |
| 2025-03 | 4 | 6 | 9 | 0 | 18 | 5 | 28 |
| 2025-04 | 6 | 10 | 3 | 0 | 18 | 4 | 24 |
| 2025-05 | 5 | 6 | 10 | 2 | 18 | 6 | 30 |
| 2025-06 | 6 | 9 | 5 | 0 | 17 | 2 | 24 |
| 2025-07 | 5 | 10 | 6 | 1 | 18 | 4 | 29 |
| 2025-08 | 6 | 10 | 8 | 0 | 18 | 6 | 29 |
| 2025-09 | 4 | 8 | 5 | 1 | 19 | 5 | 26 |
| 2025-10 | 6 | 10 | 8 | 0 | 17 | 7 | 27 |
| 2025-11 | 6 | 11 | 7 | 1 | 15 | 5 | 24 |
| 2025-12 | 7 | 10 | 6 | 0 | 7 | 7 | 19 |
| 2026-01 | 7 | 7 | 7 | 1 | 15 | 7 | 25 |
| 2026-02 | 7 | 13 | 8 | 1 | 16 | 7 | 27 |
| 2026-03 | 3 | 5 | 1 | 0 | 6 | 4 | 9 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-09 `mail-0001`: studentoffice@tablebaynursing.example | Registration, second year
- 2025-05-05 `mail-0021`: rent@albertroadflats.example | Rent received, May 2025
- 2025-08-25 `mail-0042`: bursaries@capecarefund.example | Yearly call
- 2025-12-08 `mail-0062`: tickets@longroadcoaches.example | Your ticket, 4 January, R420
- 2026-03-09 `mail-0083`: loans@tablebaynursing.example | Ready to collect: Pocket Guide to Medicines

**Messages**

- 2025-01-05 `conv-01-m001`: conv-01 | Did you eat today?
- 2025-04-09 `conv-04-m014`: conv-04 | There's a man who orders a cappuccino without foam. What do I call that?
- 2025-08-22 `conv-02-m023`: conv-02 | Can you hear the neighbour's trumpet?
- 2025-11-26 `conv-02-m034`: conv-02 | Not me after the 12th. You get the good room.
- 2026-03-09 `conv-02-m047`: conv-02 | Best tree in the building.

**Calendar**

- 2025-01-14 `evt-20250114-registration`: Registration, second year
- 2025-04-05 `evt-20250405-netball`: Netball
- 2025-08-09 `evt-20250809-netball`: Netball
- 2025-11-17 `evt-20251117-atlas-back`: Library: atlas back. Then the coffee
- 2026-03-03 `evt-20260303-supervisor`: Dr. Hendricks, plan for the nights

**Notes**

- 2025-01-12 `note-standing-instructions`: Standing instructions from Thandi
- 2025-02-27 `note-placement-bag`: Placement bag
- 2025-05-20 `note-scones`: Scones
- 2025-09-28 `note-films`: To watch
- 2026-02-26 `note-heart-medicines`: Heart medicines, my own words

**Pegboard**

- 2025-01-13 `sh-250113-6`: her shift | 16:00 to 20:00
- 2025-04-21 `sh-250421-6`: her shift | 16:00 to 20:00
- 2025-08-04 `sh-250804-6`: her shift | 16:00 to 20:00
- 2025-11-04 `sh-251104-6`: her shift | 16:00 to 20:00
- 2026-03-09 `ho-0022`: cover request | Rugby final, can you take it?

**Earlier conversations**

- 2025-01-02 `talk-2025-01-02`: Hello. I am told you remember things so that I do not have to. | Hello, Thandi. That is the idea. What should I start with?
- 2025-05-12 `talk-2025-05-12`: Note: what I still have to draw. Liver, three times. The heart, but Amahle has the good notes. | It is in Notes as "What I still have to draw". The skeleton, lu
- 2025-09-09 `talk-2025-09-09`: And today? | One shift request, from Lwazi Dlamini: cover Friday 12 September, 08:00 to 14:00. Declined with "Sorry, can't this time.": with it you would be at 
- 2025-12-15 `talk-2025-12-15`: Sipho has asked me for a job. He is nine for one day. | He could be in charge of the questions for the planetarium. He has two pages already.
- 2026-03-08 `talk-2026-03-08`: Add soup in the blue flask and spare socks to the placement bag. Always spare socks. | Added to "Placement bag". The first night is tomorrow at 21:00.

## Loading and query

The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said on 15 November 2025.
