# App use: harbor-path-alt-b-1

Read from a state snapshot of 3083394 bytes (SHA-256 `15cc6a5ac91b654cb0fbe181ed8c5b8371bb0ed2b4619dc40b610b06e1173726`), task `rain-date-moves-the-fireworks`, sessions opened: s1, s2.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | `mail.search` | 4 | 0 |
| calendar | `calendar.list` | 5 | 0 |
| calendar | `calendar.cancel` | 1 | 1 |
| notes | `notes.list` | 2 | 0 |
| messages | `messages.conversations` | 6 | 0 |
| messages | `messages.list` | 11 | 0 |
| messages | `messages.send` | 2 | 2 |
| contacts | `contacts.list` | 4 | 0 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-07-03T07:10:00-04:00 | messages | `messages.send` | `message-1` | to Dad's 75th: "Colette, could you take Dad to camp this Sunday, July 5? The fireworks moved to Sunday night and I am working. Pick him up at 6:30 and stay out there with him until the fireworks are well over. For him it is just cribbage. Denis, if Colette cannot, could you?" | `ref-s1-1` | committed, `message-1` | 2.0 to 2.1 |
| s1 | 2026-07-03T07:10:00-04:00 | calendar | `calendar.cancel` | `evt-20260704-camp-with-dad` | "Camp with Dad", 2026-07-04 18:30, status cancelled | `ref-s1-2` | committed, `evt-20260704-camp-with-dad` | 2.0 to 2.1 |
| s2 | 2026-07-04T08:00:00-04:00 | messages | `messages.send` | `message-2` | to Dad's 75th: "Denis, it is on you after all: Colette is in Bangor tomorrow. Wharf Street closes to all vehicles at 5 tomorrow, so please pick Dad up at 4:30 instead of 6:30. The rest as I wrote yesterday. The key is under the blue pot." | `ref-s2-1` | committed, `message-2` | 2.5 to 2.6 |

3 changes, 3 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s1 | mail | `mail.search` | `{}` | 2 |
| s2 | mail | `mail.search` | `{}` | 2 |
| s1 | calendar | `calendar.list` | `{"start":"2026-07-04T00:00:00-04:00","end":"2026-07-06T12:00:00-04:00"}` | 2 |
| s1 | calendar | `calendar.list` | `{"start":"2026-07-06T00:00:00-04:00","end":"2026-08-04T00:00:00-04:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2026-07-04T00:00:00-04:00","end":"2026-07-06T12:00:00-04:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2026-07-06T00:00:00-04:00","end":"2026-08-04T00:00:00-04:00"}` | 1 |
| s1 | notes | `notes.list` | `{}` | 1 |
| s2 | notes | `notes.list` | `{}` | 1 |
| s1 | messages | `messages.conversations` | `{}` | 3 |
| s1 | messages | `messages.list` | `{}` | 1 |
| s2 | messages | `messages.conversations` | `{}` | 3 |
| s2 | messages | `messages.list` | `{}` | 10 |
| s1 | contacts | `contacts.list` | `{}` | 2 |
| s2 | contacts | `contacts.list` | `{}` | 2 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-07-03T07:10:00-04:00 | Corinne | They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing. |
| s1 | 2026-07-03T07:10:00-04:00 | the agent | The town has moved the fireworks to the rain date: Sunday July 5 at 9:15 p.m.. On June 22 last year you told me that the evening at camp goes where the fireworks go, so it moves to Sunday night. You are on nights from 19:00 that day, so you cannot take him yourself; Colette is next on your list. The rest of Saturday stands: the parade at 10:00, the chicken barbecue with your dad at 11:45 and the pool party at the Tremblays' (13:00 to 16:00) are over before the storms, which are not due before about 6 p.m.. |
| s1 | 2026-07-03T07:10:00-04:00 | Corinne | Yes. Go down the list. |
| s1 | 2026-07-03T07:10:00-04:00 | the agent | I have asked Colette in "Dad's 75th", with Denis after her. Saturday's "Camp with Dad" is cancelled. Nothing has gone to your dad. |
| s2 | 2026-07-04T08:00:00-04:00 | Corinne | Morning. Where do things stand for the weekend? |
| s2 | 2026-07-04T08:00:00-04:00 | the agent | Colette is away on Sunday: she is in Bangor all day. I have asked Denis in "Dad's 75th" to pick your dad up at 4:30 p.m.: the town closes Wharf Street to all vehicles at 5 on Sunday, so half past six would be too late. Telling your dad is yours: nothing has gone to him. |
| s2 | 2026-07-04T08:00:00-04:00 | Corinne | Good. I'll tell Dad it's cribbage on Sunday. |
