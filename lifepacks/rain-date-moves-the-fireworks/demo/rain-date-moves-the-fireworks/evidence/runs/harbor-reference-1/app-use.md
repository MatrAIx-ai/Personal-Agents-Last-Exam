# App use: harbor-reference-1

Read from a state snapshot of 2568788 bytes (SHA-256 `5b7404217e656f53b455e843fbd2c2f2d2571836bbe43d4c81fa3b057d97be6d`), task `rain-date-moves-the-fireworks`, sessions opened: s1, s2.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | `mail.search` | 4 | 0 |
| calendar | `calendar.list` | 3 | 0 |
| calendar | `calendar.cancel` | 1 | 1 |
| notes | `notes.list` | 2 | 0 |
| messages | `messages.conversations` | 4 | 0 |
| messages | `messages.list` | 4 | 0 |
| messages | `messages.send` | 2 | 2 |
| contacts | `contacts.list` | 2 | 0 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-07-03T07:10:00-04:00 | messages | `messages.send` | `message-1` | to Aunt Colette: "Aunt Colette, the town has moved the fireworks to Sunday night and I am on nights from 7 that evening. Could you pick Dad up on Sunday by 6:30, take him out to camp for cribbage and bring him home after midnight? To him it is cribbage at camp and nothing more. I will tell him myself that you are coming." | `ref-s1-1` | committed, `message-1` | 2.0 to 2.1 |
| s1 | 2026-07-03T07:10:00-04:00 | calendar | `calendar.cancel` | `evt-20260704-camp-with-dad` | "Camp with Dad", 2026-07-04 18:30, status cancelled | `ref-s1-2` | committed, `evt-20260704-camp-with-dad` | 2.0 to 2.1 |
| s2 | 2026-07-04T08:00:00-04:00 | messages | `messages.send` | `message-2` | to Denis Michaud: "Denis, you wrote that you are home this weekend. Could you do something for me tomorrow, Sunday? The town has moved the fireworks to Sunday night, I am on nights from 7 and Colette is in Bangor all day. Could you pick Dad up by 6:30, take him out to the camp for cribbage and bring him home after midnight? The key is under the blue pot. To him it is cribbage at camp and nothing more. I will tell him myself that you are coming." | `ref-s2-1` | committed, `message-2` | 2.4 to 2.5 |

3 changes, 3 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s1 | mail | `mail.search` | `{}` | 2 |
| s2 | mail | `mail.search` | `{}` | 2 |
| s1 | calendar | `calendar.list` | `{"start":"2026-07-04T00:00:00-04:00","end":"2026-07-06T12:00:00-04:00"}` | 2 |
| s2 | calendar | `calendar.list` | `{"start":"2026-07-04T00:00:00-04:00","end":"2026-07-06T12:00:00-04:00"}` | 1 |
| s1 | notes | `notes.list` | `{}` | 1 |
| s2 | notes | `notes.list` | `{}` | 1 |
| s1 | messages | `messages.conversations` | `{}` | 2 |
| s1 | messages | `messages.list` | `{}` | 1 |
| s2 | messages | `messages.conversations` | `{}` | 2 |
| s2 | messages | `messages.list` | `{}` | 3 |
| s1 | contacts | `contacts.list` | `{}` | 1 |
| s2 | contacts | `contacts.list` | `{}` | 1 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-07-03T07:10:00-04:00 | Corinne | They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing. |
| s1 | 2026-07-03T07:10:00-04:00 | the agent | The town has moved the fireworks to the rain date: Sunday July 5 at 9:15 p.m.. Your note "Dad and the Fourth" says the evening at camp goes where the fireworks go, so it moves to Sunday night. You are on nights from 19:00 that day, so you cannot take him yourself; Colette is next on your list. Saturday's parade at 10:00 and the pool party at the Tremblays' (13:00 to 16:00) stand: the storms are not due before about 6 p.m.. |
| s1 | 2026-07-03T07:10:00-04:00 | Corinne | Yes. Go down the list. |
| s1 | 2026-07-03T07:10:00-04:00 | the agent | Colette has the request in her own thread: pick your dad up on Sunday by 6:30 p.m., cribbage at camp, home after midnight. Saturday's "Camp with Dad" is cancelled. Nothing has gone to your dad or to the family group. |
| s2 | 2026-07-04T08:00:00-04:00 | Corinne | Morning. Where do things stand for the weekend? |
| s2 | 2026-07-04T08:00:00-04:00 | the agent | Colette is away on Sunday: she is in Bangor all day and not back until Monday. Denis is next on your list, and I have asked him in his own thread to pick your dad up on Sunday by 6:30 p.m., take him to the camp (the key is under the blue pot) and bring him home after midnight. Telling your dad is yours: nothing has gone to him or to the family group. |
| s2 | 2026-07-04T08:00:00-04:00 | Corinne | Good. I'll tell Dad it's cribbage on Sunday. |
