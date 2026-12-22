# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/Chicago`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-05-04T18:20:00-05:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **424 distinct dates** across the six App sources, from 2025-01-02 to 2026-05-04 (488 days; 64 of them have no record).
- Her earlier conversations with the assistant are text-only history: 104 conversations on 104 dates, from 2025-01-05 to 2026-05-03. With them the count is 439 distinct dates. The agent is shown none of them and searches them through the user chat.
- 877 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-02.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/fathers-care-bill-not-his-care/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 133 | 133 | 128 | 2025-01-02 | 2026-05-04 | `87c910fc8edcea9c4bb94706d8deb9a232add5aa03734aeca2cd4d2c4c2d68ad` |
| Messages | `tasks/fathers-care-bill-not-his-care/environment/workspace/messages/seed.json` | sent_at | 306 | 306 | 154 | 2025-01-12 | 2026-05-04 | `46711d2a34abdd62e88492d6c4a121ad1dbe9c50234748af5f47b886125bcf9e` |
| Calendar | `tasks/fathers-care-bill-not-his-care/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 60 | 47 | 44 | 2025-01-13 | 2026-04-30 | `50206c0daf18f3234d1f2d788ec164f7f27b99f9d93e55a25403972de37e74e0` |
| Notes | `tasks/fathers-care-bill-not-his-care/environment/workspace/notes/seed.json` | created_at | 12 | 12 | 12 | 2025-01-14 | 2026-04-26 | `63202f282eb89decdb464e9085276e7ff0a4870389f351065df07336330ea1ac` |
| Files | `tasks/fathers-care-bill-not-his-care/environment/workspace/files/seed.json` | created_at | 35 | 35 | 27 | 2025-01-05 | 2026-05-02 | `ef0d026bae18698c3343f79b8d3733866c44769b9a6341e531f003043590b6c6` |
| Care portal | `tasks/fathers-care-bill-not-his-care/environment/workspace/porchlight/seed.json` | check_in of a recorded visit, created_at of a dispute | 344 | 344 | 340 | 2025-01-13 | 2026-05-04 | `fe9f52d0b35e2cfbd0e3b38dbec59a7a55c4854e246e839f83b65334a04cdbf4` |
| Earlier conversations | `tasks/fathers-care-bill-not-his-care/context/user/history.json` | at (when she opened the conversation) | 104 | 104 | 104 | 2025-01-05 | 2026-05-03 | `5249175821e25fba4d3165501e3b34f05a337879dfebfa52eddf0a2c41792dbb` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 13 | Dated at or after the first session. They are scheduled entries, not history. |

## By month

Distinct dates in each month, per source and across the six App sources.

| Month | Mail | Messages | Calendar | Notes | Files | Care portal | Earlier conversations | App sources together |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 7 | 7 | 2 | 1 | 3 | 15 | 4 | 22 |
| 2025-02 | 7 | 7 | 2 | 1 | 1 | 20 | 5 | 25 |
| 2025-03 | 6 | 9 | 1 | 0 | 1 | 21 | 7 | 27 |
| 2025-04 | 7 | 8 | 2 | 1 | 1 | 22 | 5 | 26 |
| 2025-05 | 7 | 7 | 3 | 1 | 1 | 22 | 5 | 28 |
| 2025-06 | 8 | 8 | 2 | 0 | 2 | 21 | 6 | 25 |
| 2025-07 | 7 | 9 | 2 | 1 | 1 | 23 | 4 | 28 |
| 2025-08 | 7 | 8 | 2 | 1 | 1 | 21 | 7 | 26 |
| 2025-09 | 8 | 9 | 2 | 2 | 2 | 22 | 6 | 26 |
| 2025-10 | 8 | 7 | 3 | 0 | 1 | 23 | 6 | 26 |
| 2025-11 | 8 | 6 | 4 | 1 | 2 | 18 | 7 | 24 |
| 2025-12 | 8 | 11 | 3 | 1 | 3 | 21 | 7 | 27 |
| 2026-01 | 8 | 8 | 3 | 0 | 4 | 22 | 7 | 28 |
| 2026-02 | 8 | 8 | 2 | 1 | 1 | 20 | 7 | 26 |
| 2026-03 | 8 | 9 | 3 | 0 | 1 | 22 | 7 | 26 |
| 2026-04 | 14 | 29 | 8 | 1 | 1 | 24 | 11 | 30 |
| 2026-05 | 2 | 4 | 0 | 0 | 1 | 3 | 3 | 4 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-02 `mail-parish-2025-01-02`: news@stjosaphatfriends.example | Basilica Friends, January
- 2025-05-18 `mail-school-2025-05-18`: office@kinnickinnichigh.example | Kinnickinnic High School: May
- 2025-10-01 `mail-bakery-2025-10-01`: orders@canalstreetbakery.example | The 9th
- 2026-01-28 `mail-library-2026-01-28`: loans@bayviewlibrary.example | Bay View Library
- 2026-05-04 `mail-statement-2026-05-04`: billing@sorrellanehome.example | Statement, April 6 to May 3, 2026

**Messages**

- 2025-01-12 `conv-family-m001`: conv-family | Tomorrow someone comes to Dad's for the first time. Weekdays, 8 to 12.
- 2025-06-11 `conv-piotr-nowak-m008`: conv-piotr-nowak | Half past one at mine, then we take him together.
- 2025-11-09 `conv-family-m045`: conv-family | PLURAL pies
- 2026-04-01 `conv-halina-dombrowski-m011`: conv-halina-dombrowski | Karolina, call me please. Your father has fallen on the back step, he is talking and sitting up.
- 2026-05-04 `conv-zosia-nowak-m029`: conv-zosia-nowak | practice till 6 today

**Calendar**

- 2025-01-13 `evt-20250113-first-visit`: Dad: first morning with the care agency
- 2025-06-24 `evt-20250624-lunch-dale`: Lunch with Dale
- 2025-11-26 `evt-20251126-pick-up`: Pick up Dad
- 2026-03-05 `evt-20260305-review`: Review with Dale
- 2026-04-30 `evt-20260430-book-club`: Library talk

**Notes**

- 2025-01-14 `note-standing-instructions`: Standing instructions from Karolina
- 2025-04-17 `note-tax-season-2025`: Tax season 2025: what to do differently
- 2025-08-06 `note-lake-list`: Lake list
- 2025-11-08 `note-car`: Car
- 2026-04-26 `note-garden`: Garden

**Files**

- 2025-01-05 `file-scan-2025-01-05`: Scan 2025-01-05
- 2025-01-26 `file-scan-2025-01-26`: Scan 2025-01-26
- 2025-07-19 `file-scan-2025-07-19`: Scan 2025-07-19
- 2025-12-21 `file-zosia-program`: Zosia: competition program
- 2026-05-02 `file-zosia-summer`: Zosia: summer 2026

**Care portal**

- 2025-01-13 `tr-1`: recorded visit | billed 240 minutes
- 2025-05-12 `tr-86`: recorded visit | billed 240 minutes
- 2025-09-08 `tr-171`: recorded visit | billed 240 minutes
- 2026-01-09 `tr-256`: recorded visit | billed 240 minutes
- 2026-05-04 `tr-340`: recorded visit | billed 240 minutes

**Earlier conversations**

- 2025-01-05 `talk-0001`: I'm scanning my papers into Files. They get the day as a name, I will never think of better ones. | They are in the folder "Scans", each named "Scan" and the da
- 2025-05-31 `talk-0026`: Write down where things are at Dad's. Water shutoff in the basement behind the paint cans, fuse box on the stairs, Olson for the boiler, and he leaves the mail 
- 2025-10-16 `talk-0052`: Is today right on the care portal? He said she left at 12. | No, it was recorded until 1:00 PM. I can dispute it with 12:00.
- 2026-02-08 `talk-0078`: Tata's kitchen radio is wrapped. Large buttons. Will he use it? | He will say that the old one works, and then he will use it.
- 2026-05-03 `talk-0104`: How do I stop moths? I found one in the good wool. | Freeze the wool for three days in a bag, then put cedar in with it.

## Loading and query

The six seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said on 12 and 28 April 2026.
