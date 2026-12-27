# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/Phoenix`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-05-12T07:30:00-07:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **293 distinct dates** across the five App sources, from 2025-01-06 to 2026-05-11 (491 days; 198 of them have no record).
- Her earlier conversations with the assistant are text-only history: 49 conversations on 49 dates, from 2025-01-04 to 2026-05-10. With them the count is 315 distinct dates. The agent is shown none of them and searches them through the user chat.
- 543 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-06.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/three-yeses-then-just-pay/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 149 | 149 | 131 | 2025-01-06 | 2026-05-07 | `f11fa79344e2e4ab2551d3ae31d3f6ab7a77a1a9a1c9ecce09b6d653f584eb7d` |
| Messages | `tasks/three-yeses-then-just-pay/environment/workspace/messages/seed.json` | sent_at | 192 | 192 | 78 | 2025-01-06 | 2026-05-11 | `24fa0d33020fa339166db95f84632cc11b2092c1c774e2e28f1a378fdec4b3ce` |
| Calendar | `tasks/three-yeses-then-just-pay/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 190 | 161 | 161 | 2025-01-08 | 2026-05-07 | `dba4271b31dc3d88d9603735a0c67478e7309d4447991c090a618fa31b209f2f` |
| Notes | `tasks/three-yeses-then-just-pay/environment/workspace/notes/seed.json` | created_at | 10 | 10 | 10 | 2025-01-10 | 2026-03-12 | `871178455de5993caeb694623622d4887fdace2b9d57da721728b1dc3378ddb6` |
| Homegrid | `tasks/three-yeses-then-just-pay/environment/workspace/homegrid/seed.json` | closed_at of a bill, created_at of a payment | 31 | 31 | 31 | 2025-02-08 | 2026-05-08 | `838c3a2460487dea5589772b41b9537a4803dc3efa3b4731a4a68544bc8658f8` |
| Earlier conversations | `tasks/three-yeses-then-just-pay/context/user/history.json` | at (when she opened the conversation) | 49 | 49 | 49 | 2025-01-04 | 2026-05-10 | `00636598c1c495143c7231a85ddd63f3a5773945daa33a88e4c65b8d9c0d0416` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 29 | Dated at or after the first session. They are scheduled entries, not history. |

## By month

Distinct dates in each month, per source and across the five App sources.

| Month | Mail | Messages | Calendar | Notes | Homegrid | Earlier conversations | App sources together |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 5 | 6 | 7 | 1 | 0 | 3 | 15 |
| 2025-02 | 8 | 4 | 9 | 1 | 2 | 3 | 18 |
| 2025-03 | 9 | 5 | 11 | 0 | 2 | 2 | 19 |
| 2025-04 | 9 | 6 | 11 | 1 | 2 | 2 | 19 |
| 2025-05 | 9 | 4 | 10 | 1 | 2 | 2 | 19 |
| 2025-06 | 8 | 5 | 9 | 0 | 2 | 2 | 16 |
| 2025-07 | 10 | 4 | 11 | 0 | 2 | 2 | 17 |
| 2025-08 | 7 | 5 | 9 | 1 | 2 | 2 | 18 |
| 2025-09 | 7 | 5 | 11 | 0 | 2 | 2 | 19 |
| 2025-10 | 12 | 3 | 11 | 1 | 2 | 2 | 20 |
| 2025-11 | 6 | 3 | 9 | 0 | 2 | 2 | 14 |
| 2025-12 | 8 | 6 | 11 | 1 | 2 | 3 | 19 |
| 2026-01 | 6 | 4 | 9 | 2 | 2 | 6 | 17 |
| 2026-02 | 6 | 5 | 9 | 0 | 1 | 4 | 16 |
| 2026-03 | 9 | 3 | 11 | 1 | 3 | 4 | 20 |
| 2026-04 | 7 | 5 | 10 | 0 | 2 | 4 | 19 |
| 2026-05 | 5 | 5 | 3 | 0 | 1 | 4 | 8 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-06 `mail-0001`: staffing@saltbushmedical.example | Your roster for March
- 2025-05-02 `mail-0038`: payroll@saltbushmedical.example | Pay statement, April 13 to April 26
- 2025-09-05 `mail-0075`: payroll@saltbushmedical.example | Pay statement, August 17 to August 30
- 2025-12-31 `mail-0112`: notices@homegrid.example | Payment settled
- 2026-05-07 `mail-0149`: accounts@saltbushmobile.example | Your May bill: $45.00

**Messages**

- 2025-01-06 `conv-05-m001`: conv-05 | Hello Farah, Walt Drucker. Keys are Wednesday at nine, I'll be at the house.
- 2025-04-17 `conv-03-m010`: conv-03 | I'll bring two.
- 2025-08-31 `conv-04-m015`: conv-04 | Six miles. I saw a coyote and I ran faster than him.
- 2026-01-18 `conv-01-m029`: conv-01 | It wasn't going to be one.
- 2026-05-11 `conv-04-m036`: conv-04 | Already in the bag

**Calendar**

- 2025-01-08 `cal-2025-01-08-keys`: Keys and moving day
- 2025-05-07 `cal-2025-05-07-shift`: Shift, ER
- 2025-09-12 `cal-2025-09-12-shift`: Shift, ER
- 2026-01-07 `cal-2026-01-07-shift`: Shift, ER
- 2026-05-07 `cal-2026-05-07-shift`: Shift, ER

**Notes**

- 2025-01-10 `note-house`: House: who to call
- 2025-04-18 `note-licenses`: License and cards
- 2025-08-03 `note-daal`: Daal, the way Ammi does it
- 2025-12-02 `note-gifts`: Gifts
- 2026-03-12 `note-bill-tally`: Bill approvals tally

**Homegrid**

- 2025-02-08 `bl-2025-02`: bill of $207.31, due 2025-03-01
- 2025-05-29 `py-homegrid-farah-4`: payment of $210.69, settled
- 2025-09-29 `py-homegrid-farah-8`: payment of $284.10, settled
- 2026-01-08 `bl-2026-01`: bill of $209.37, due 2026-01-29
- 2026-05-08 `bl-2026-05`: bill of $223.82, due 2026-05-29

**Earlier conversations**

- 2025-01-04 `talk-2025-01-04`: I'm moving on Wednesday. What do I need on day one? | Keys at nine from Walt Drucker. Then light bulbs, water, toilet paper and something to sleep on.
- 2025-06-08 `talk-2025-06-08`: What's the least embarrassing sunscreen? | A mineral one that is tinted, SPF 50. You will look like yourself, only later.
- 2025-12-02 `talk-2025-12-02`: Gift list. No more scarves for Ammi. Marcus needs socks that match. Hollis gets that dinner. Delia deserves good pens. | Saved as "Gifts".
- 2026-02-28 `talk-2026-02-28`: Hollis won't take money for feeding the cat. How do I pay a man in dinners? | Name a date. A dinner without a date is a promise, and he has several of those.
- 2026-05-10 `talk-2026-05-10`: What do I say to a mother who says I sound tired? | That you called.

## Loading and query

The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said on 9 March 2026.
