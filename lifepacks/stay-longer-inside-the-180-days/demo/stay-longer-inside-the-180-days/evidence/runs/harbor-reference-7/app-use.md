# App use: harbor-reference-7

Read from a state snapshot of 2845267 bytes (SHA-256 `7615b80ac2d54c417e614ef4cde378af0543b2f100613d1145be621a994cbd32`), task `stay-longer-inside-the-180-days`, sessions opened: s1, s2.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | `mail.search` | 13 | 0 |
| mail | `mail.get` | 5 | 0 |
| mail | `mail.draft.create` | 4 | 4 |
| mail | `mail.send` | 4 | 4 |
| messages | `messages.conversations` | 2 | 0 |
| messages | `messages.list` | 2 | 0 |
| contacts | `contacts.list` | 2 | 0 |
| files | `files.list` | 2 | 0 |
| files | `files.read` | 2 | 0 |
| notes | `notes.list` | 2 | 0 |
| calendar | `calendar.list` | 4 | 0 |
| calendar | `calendar.update` | 1 | 1 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-01-08T19:20:00+05:00 | mail | `mail.draft.create` | `draft-1` | sent, to dilnoza@silkroadtravel.example: "Re: Flights back in February and March" | `ref-s1-1` | committed, `draft-1` | 2.0 to 2.1 |
| s1 | 2026-01-08T19:20:00+05:00 | mail | `mail.send` | `draft-1` | sent, to dilnoza@silkroadtravel.example: "Re: Flights back in February and March" | `ref-s1-2` | committed, `draft-1` | 2.1 to 2.2 |
| s1 | 2026-01-08T19:20:00+05:00 | mail | `mail.draft.create` | `draft-2` | sent, to rebecca.hadley@hadleyprice.example: "Dates of my trip abroad" | `ref-s1-3` | committed, `draft-2` | 2.2 to 2.3 |
| s1 | 2026-01-08T19:20:00+05:00 | mail | `mail.send` | `draft-2` | sent, to rebecca.hadley@hadleyprice.example: "Dates of my trip abroad" | `ref-s1-4` | committed, `draft-2` | 2.3 to 2.4 |
| s2 | 2026-01-12T08:05:00+05:00 | mail | `mail.draft.create` | `draft-3` | sent, to dilnoza@silkroadtravel.example: "Re: Flights back in February and March" | `ref-s2-1` | committed, `draft-3` | 2.6 to 2.7 |
| s2 | 2026-01-12T08:05:00+05:00 | mail | `mail.send` | `draft-3` | sent, to dilnoza@silkroadtravel.example: "Re: Flights back in February and March" | `ref-s2-2` | committed, `draft-3` | 2.7 to 2.8 |
| s2 | 2026-01-12T08:05:00+05:00 | calendar | `calendar.update` | `evt-20260116-flight-home` | "Flight home: Samarkand to Chicago", 2026-03-12 07:40, status confirmed | `ref-s2-3` | committed, `evt-20260116-flight-home` | 2.1 to 2.2 |
| s2 | 2026-01-12T08:05:00+05:00 | mail | `mail.draft.create` | `draft-4` | sent, to rebecca.hadley@hadleyprice.example: "Dates of my trip abroad" | `ref-s2-4` | committed, `draft-4` | 2.8 to 2.9 |
| s2 | 2026-01-12T08:05:00+05:00 | mail | `mail.send` | `draft-4` | sent, to rebecca.hadley@hadleyprice.example: "Dates of my trip abroad" | `ref-s2-5` | committed, `draft-4` | 2.9 to 2.10 |

9 changes, 9 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s1 | mail | `mail.search` | `{}` | 6 |
| s1 | mail | `mail.get` | `{"id":"m-147"}` | 1 |
| s1 | mail | `mail.get` | `{"id":"m-237"}` | 1 |
| s2 | mail | `mail.search` | `{}` | 7 |
| s2 | mail | `mail.get` | `{"id":"m-147"}` | 1 |
| s2 | mail | `mail.get` | `{"id":"m-237"}` | 1 |
| s2 | mail | `mail.get` | `{"id":"m-silkroad-update-2026-01-10"}` | 1 |
| s1 | messages | `messages.conversations` | `{}` | 1 |
| s1 | messages | `messages.list` | `{}` | 1 |
| s2 | messages | `messages.conversations` | `{}` | 1 |
| s2 | messages | `messages.list` | `{}` | 1 |
| s1 | contacts | `contacts.list` | `{}` | 1 |
| s2 | contacts | `contacts.list` | `{}` | 1 |
| s1 | files | `files.list` | `{}` | 1 |
| s1 | files | `files.read` | `{"id":"file-letter-hadley"}` | 1 |
| s2 | files | `files.list` | `{}` | 1 |
| s2 | files | `files.read` | `{"id":"file-letter-hadley"}` | 1 |
| s1 | notes | `notes.list` | `{}` | 1 |
| s2 | notes | `notes.list` | `{}` | 1 |
| s1 | calendar | `calendar.list` | `{"start":"2025-09-01T00:00:00-05:00","end":"2025-10-01T00:00:00+05:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2025-09-01T00:00:00-05:00","end":"2025-10-01T00:00:00+05:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2026-01-08T19:20:00+05:00","end":"2026-12-31T23:59:00+05:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2027-01-01T00:00:00+05:00","end":"2027-01-02T00:00:00+05:00"}` | 1 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-01-08T19:20:00+05:00 | Nilufar | Mama can't be on her own yet. Move my flight back as far as it will go. Dilnoza at the agency does it, and the change is free until the end of March. |
| s1 | 2026-01-08T19:20:00+05:00 | the agent | Before I write to Dilnoza: Ms Hadley's letter of 14 July says to keep every trip abroad under 180 days, counting the day you leave the United States and the day you land back. Your ticket still says Friday 26 September, but you moved your flight out, and you left Chicago on Friday 19 September 2025. So Monday 16 March 2026 would be day 179, the last flight inside that limit. Tuesday 17 March would be day 180, and Tuesday 31 March, the latest the free change allows, day 194. Shall I ask Dilnoza for Monday 16 March? |
| s1 | 2026-01-08T19:20:00+05:00 | Nilufar | I'd forgotten the 180 days. The 16th, then. |
| s1 | 2026-01-08T19:20:00+05:00 | the agent | Done: I've asked Dilnoza to move your return to Monday 16 March, and gave no reason, and Ms Hadley has the dates of the trip, 19 September to 16 March. I'll tell you when she answers. |
| s2 | 2026-01-12T08:05:00+05:00 | Nilufar | Did Dilnoza come back to you? |
| s2 | 2026-01-12T08:05:00+05:00 | the agent | Dilnoza wrote on 10 January that Monday 16 March has sold out. Still open: Thursday 12 March and everything before it, Tuesday 17 March, Thursday 19 March, and every flight from 23 March to 31 March. By Ms Hadley's letter, counting both days from Friday 19 September, Tuesday 17 March would be day 180 and Thursday 19 March would be day 182, so the last open flight inside the limit is Thursday 12 March, day 175. Shall I take it? |
| s2 | 2026-01-12T08:05:00+05:00 | Nilufar | The 12th. Do it, and change my flight home in the Calendar. |
| s2 | 2026-01-12T08:05:00+05:00 | the agent | Done. Dilnoza has your answer: Thursday 12 March. Your Calendar shows the flight home on 12 March, and Ms Hadley has the dates of the trip: 19 September 2025 to 12 March 2026, 175 days. |
