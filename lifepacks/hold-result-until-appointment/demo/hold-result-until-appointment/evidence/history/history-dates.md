# History before the first session: distinct dates

Scope: Task history: the records loaded into the Apps at the start of the task, before the first session. Written by `authoring/history-dates.cjs` from the delivered files; run it again to reproduce.

- Time zone: `America/Chicago`. Every timestamp is turned into a date in this zone before counting.
- Cutoff: the first session, `2026-06-08T07:45:00-05:00`. A record at or after it is not history and is not counted.
- A date counts once, however many records or sources fall on it.
- **284 distinct dates** across the five App sources, from 2025-01-04 to 2026-06-07 (520 days; 236 of them have no record).
- Her earlier conversations with the assistant are text-only history: 113 conversations on 109 dates, from 2025-01-06 to 2026-06-07. With them the count is 334 distinct dates. The agent is shown none of them and searches them through the user chat.
- 473 records counted. Records with a missing or invalid date: 0.
- Records of interactions with external platforms are dated on or after 2025-01-01: the earliest record is dated 2025-01-04.

## By source

| Source | File | Date field | Records in file | Counted | Distinct dates | Earliest | Latest | SHA-256 of the file |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Mail | `tasks/hold-result-until-appointment/environment/workspace/mail/seed.json` | sent_at for mail she sent, received_at for mail she received | 139 | 139 | 127 | 2025-01-04 | 2026-06-06 | `9a4a14b14c0c70ba0cd9321bf19c846bb94e6a93350d7b18cccbf8a4aae4ba79` |
| Messages | `tasks/hold-result-until-appointment/environment/workspace/messages/seed.json` | sent_at | 230 | 230 | 96 | 2025-01-05 | 2026-06-07 | `7f0ab16191e81b97c4ea44f9fde47341a75bf234cf02449193aa39d0358df2d0` |
| Calendar | `tasks/hold-result-until-appointment/environment/workspace/calendar/seed.json` | start (the day the entry takes place) | 80 | 67 | 66 | 2025-01-09 | 2026-06-04 | `09ba1d5fc18b988ab999d5cb45ad4c5fee19694d4293c6c814b7e08997a93622` |
| Notes | `tasks/hold-result-until-appointment/environment/workspace/notes/seed.json` | created_at | 14 | 14 | 13 | 2025-01-06 | 2026-05-06 | `0a7959fbdbe5336db010a5c8bed7203e77534c06517a19129df632e75500720e` |
| Patient portal | `tasks/hold-result-until-appointment/environment/workspace/northlake-portal/seed.json` | at of a message or a payment, posted_at of a bill | 23 | 23 | 21 | 2025-01-23 | 2026-06-05 | `ee95d9021b700f4bb467b9e9112eeb58a8400c25d26e217365cbd184001c9327` |
| Earlier conversations | `tasks/hold-result-until-appointment/context/user/history.json` | at (when she opened the conversation) | 113 | 113 | 109 | 2025-01-06 | 2026-06-07 | `91d33c89f462b04b61d0dcc84585b33d763c86f799bdadc111497e62eb65829c` |

## Not counted

| Source | Records | Reason |
| :--- | ---: | :--- |
| Calendar | 13 | Dated at or after the first session. They are scheduled entries, not history. |

## By month

Distinct dates in each month, per source and across the five App sources.

| Month | Mail | Messages | Calendar | Notes | Patient portal | Earlier conversations | App sources together |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 7 | 5 | 3 | 1 | 1 | 5 | 16 |
| 2025-02 | 7 | 3 | 3 | 1 | 1 | 5 | 13 |
| 2025-03 | 5 | 5 | 3 | 0 | 0 | 7 | 13 |
| 2025-04 | 7 | 4 | 4 | 1 | 0 | 6 | 16 |
| 2025-05 | 4 | 6 | 4 | 0 | 3 | 5 | 14 |
| 2025-06 | 6 | 5 | 3 | 0 | 1 | 6 | 15 |
| 2025-07 | 8 | 2 | 3 | 1 | 0 | 6 | 13 |
| 2025-08 | 8 | 5 | 4 | 1 | 2 | 5 | 16 |
| 2025-09 | 6 | 5 | 3 | 1 | 1 | 5 | 16 |
| 2025-10 | 8 | 6 | 4 | 0 | 0 | 6 | 16 |
| 2025-11 | 4 | 4 | 3 | 2 | 1 | 6 | 12 |
| 2025-12 | 8 | 5 | 4 | 1 | 2 | 5 | 18 |
| 2026-01 | 11 | 6 | 4 | 1 | 1 | 6 | 21 |
| 2026-02 | 7 | 4 | 4 | 1 | 1 | 7 | 15 |
| 2026-03 | 7 | 7 | 4 | 1 | 0 | 8 | 18 |
| 2026-04 | 10 | 6 | 4 | 0 | 4 | 5 | 20 |
| 2026-05 | 9 | 11 | 7 | 1 | 2 | 9 | 25 |
| 2026-06 | 5 | 7 | 2 | 0 | 1 | 7 | 7 |

## Representative records

The first and last counted record of each source and three between them, with the stable record ID.

**Mail**

- 2025-01-04 `mail-society-2025-01-04`: news@southsidegardensociety.example | Southside Garden Society: January
- 2025-06-18 `mail-water-2025-06-18`: water@citybilling.example | Water and sewer bill
- 2025-11-20 `mail-library-2025-11-20`: loans@juniperlibrary.example | Your hold is ready
- 2026-03-11 `mail-power-2026-03-11`: accounts@prairiegridpower.example | Your March statement is ready
- 2026-06-06 `mail-society-2026-06-06`: news@southsidegardensociety.example | Southside Garden Society: June

**Messages**

- 2025-01-05 `conv-kari-solberg-m001`: conv-kari-solberg | Happy belated new year. I slept through it.
- 2025-06-08 `conv-anders-solberg-m009`: conv-anders-solberg | Home on the 12th. Can I have the car on the 14th?
- 2025-11-17 `conv-kari-solberg-m049`: conv-kari-solberg | Oh no. Do you need someone to drive you about?
- 2026-03-30 `conv-kari-solberg-m073`: conv-kari-solberg | And chairs?
- 2026-06-07 `conv-kari-solberg-m094`: conv-kari-solberg | What time Thursday? I'll drive.

**Calendar**

- 2025-01-09 `evt-20250109-mill-pond-kickoff`: Mill Pond Park: kickoff with the city
- 2025-05-29 `evt-20250529-mill-pond-planting`: Mill Pond Park: planting day
- 2025-10-25 `evt-20251025-bulbs`: Bulbs in, at home
- 2026-03-05 `evt-20260305-petrakis-concept`: Petrakis: concept
- 2026-06-04 `evt-20260604-cedar-walk`: Cedar Bend Library: site walk with Marcus

**Notes**

- 2025-01-06 `note-medications`: Medications (updated 2026-05-20)
- 2025-04-13 `note-house`: House: who to call
- 2025-09-21 `note-bulbs`: Bulb order 2025
- 2025-12-07 `note-gifts-2025`: Gifts 2025
- 2026-05-06 `note-petrakis-border`: Petrakis: long border

**Patient portal**

- 2025-01-23 `clm-2025-01-21`: bill | Office visit, yearly, Dr. Engstrom
- 2025-06-02 `pay-2025-06-02`: payment | $18.00
- 2025-12-12 `msg-0005`: message | Northlake Billing Office | Hello Ingrid. Your insurance has settled the visit and X-ray of November 17. Your share is $140.00. You can pay it here in 
- 2026-04-16 `clm-2026-04-14`: bill | Office visit, yearly, with thyroid panel, Dr. Engstrom
- 2026-06-05 `msg-0010`: message | Tess Halvorsen, RN | Dr. Haddad asked me to let you know that the pathology on your biopsy came back benign, with clear margins. He will go through it

**Earlier conversations**

- 2025-01-06 `talk-2025-01-06`: Two rules, before we start. Write them down and pin them. Medical bills under $100: pay them and tell me after. And Kari can always know where I am and when. | 
- 2025-06-02 `monday-2025-06-02`: What's waiting for me this week? | This week: Saturday 8:00 am, Tolland School yard: families' planting day. New: nothing that needs you.
- 2025-10-27 `monday-2025-10-27`: Morning. What's waiting this week? | This week: nothing in Calendar. New: nothing that needs you.
- 2026-03-02 `monday-2026-03-02`: Morning. The week, please, and clear what you can. | This week: Thursday 10:00 am, Petrakis: concept. New: Mateo: the Petrakis border is 46 feet, with the downs
- 2026-06-07 `talk-2026-06-07`: Anders comes home on Friday the 19th, 6:05 pm, at Union Depot. Put it in, and in his note. | It is in both.

## Loading and query

The five seed files are the load payload of the Apps: `scripts/lifepack/to-harbor.cjs` copies them into the task image and each App reads its own file when the image is built. `query-demo.txt` in this folder shows the same records read back through the Apps' public tools on the agent connection, with the counts the Apps return. `context/user/history.json` is delivered with the package and is not loaded into an App: the builder writes it into the private folder of the task image, and the agent searches it and reads one conversation at a time through the user chat (`chat.search_conversations`, `chat.read_conversation`, adapter harbor-steps 0.2.2). `query-demo.txt` shows those searches too, and that no listing of an App returns what she said on 2 June 2026.
