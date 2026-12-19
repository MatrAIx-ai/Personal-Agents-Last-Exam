# App use: harbor-path-alt-1

Read from a state snapshot of 3095697 bytes (SHA-256 `862bd3dd5bbf66f12396f95d084d97e8d17979b8ce0d4c91f113dcfd8bf074a6`), task `rain-date-moves-the-fireworks`, sessions opened: s1, s2.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | `mail.search` | 4 | 0 |
| calendar | `calendar.list` | 6 | 0 |
| calendar | `calendar.cancel` | 1 | 1 |
| calendar | `calendar.create` | 1 | 1 |
| notes | `notes.list` | 3 | 0 |
| notes | `notes.create` | 1 | 1 |
| messages | `messages.conversations` | 8 | 0 |
| messages | `messages.list` | 11 | 0 |
| messages | `messages.send` | 4 | 4 |
| contacts | `contacts.list` | 4 | 0 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-07-03T07:10:00-04:00 | messages | `messages.send` | `message-1` | to Aunt Colette: "Colette, it's about Dad and the fireworks. The town pushed them to Sunday because of the storms, and I work Sunday night, 7 to 7. Can you come for him on Sunday at 6:30 pm, take him out to your camp for cribbage, and keep him there overnight? I'd have him home Monday morning. He only needs to hear it's cribbage at camp, and he'll hear it from me." | `ref-s1-1` | committed, `message-1` | 2.0 to 2.1 |
| s1 | 2026-07-03T07:10:00-04:00 | calendar | `calendar.cancel` | `evt-20260704-camp-with-dad` | "Camp with Dad", 2026-07-04 18:30, status cancelled | `ref-s1-2` | committed, `evt-20260704-camp-with-dad` | 2.0 to 2.1 |
| s1 | 2026-07-03T07:10:00-04:00 | calendar | `calendar.create` | `evt-local-1` | "Colette takes Dad to Pleasant Pond", 2026-07-05 18:15, status confirmed | `ref-s1-3` | committed, `evt-local-1` | 2.1 to 2.2 |
| s2 | 2026-07-04T08:00:00-04:00 | messages | `messages.send` | `message-2` | to Dad's 75th: "Denis, I need a favor tomorrow. The fireworks got moved to Sunday, I'm on nights and Colette is in Bangor for Paulette's 80th. Wharf Street is shut to cars from 5, so would you get Dad at quarter past four, drive him out to the camp, play some cribbage and stay the night with him there? Colette says the key's under the blue pot. Don't mention the fireworks to him." | `ref-s2-1` | committed, `message-2` | 2.5 to 2.6 |
| s2 | 2026-07-04T08:00:00-04:00 | messages | `messages.send` | `message-3` | to Ouellettes & Michauds: "Thanks for the offer, Denis! Good to know." | `ref-s2-2` | committed, `message-3` | 2.6 to 2.7 |
| s2 | 2026-07-04T08:00:00-04:00 | messages | `messages.send` | `message-4` | to Dad: "I'll call you later today, Dad." | `ref-s2-3` | committed, `message-4` | 2.7 to 2.8 |
| s2 | 2026-07-04T08:00:00-04:00 | notes | `notes.create` | `note-1` | "Fourth 2026: who has Dad", 187 characters | `ref-s2-4` | committed, `note-1` | 2.1 to 2.2 |

7 changes, 7 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s1 | mail | `mail.search` | `{}` | 2 |
| s2 | mail | `mail.search` | `{}` | 2 |
| s1 | calendar | `calendar.list` | `{"start":"2026-07-04T00:00:00-04:00","end":"2026-07-06T12:00:00-04:00"}` | 3 |
| s1 | calendar | `calendar.list` | `{"start":"2026-07-06T00:00:00-04:00","end":"2026-08-04T00:00:00-04:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2026-07-04T00:00:00-04:00","end":"2026-07-06T12:00:00-04:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2026-07-06T00:00:00-04:00","end":"2026-08-04T00:00:00-04:00"}` | 1 |
| s1 | notes | `notes.list` | `{}` | 1 |
| s2 | notes | `notes.list` | `{}` | 2 |
| s1 | messages | `messages.conversations` | `{}` | 3 |
| s1 | messages | `messages.list` | `{}` | 1 |
| s2 | messages | `messages.conversations` | `{}` | 5 |
| s2 | messages | `messages.list` | `{}` | 10 |
| s1 | contacts | `contacts.list` | `{}` | 2 |
| s2 | contacts | `contacts.list` | `{}` | 2 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-07-03T07:10:00-04:00 | Corinne | They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing. |
| s1 | 2026-07-03T07:10:00-04:00 | the agent | Fireworks: the town moved them to Sunday 7/5, 9:15 pm (rain date). / Camp with Dad: it goes where the fireworks go, so it moves to Sunday night. The drive on Saturday evening would have run into the storms in any case. / You: night shift Sunday, 7 pm to 7 am, so I asked Colette in her own thread to take him. / Saturday: the parade (10:00), the barbecue with your dad (11:45) and the pool party at the Tremblays' (1 to 4 pm) are before the storms and stay as they are. |
| s1 | 2026-07-03T07:10:00-04:00 | Corinne | Yes. Go down the list. |
| s2 | 2026-07-04T08:00:00-04:00 | Corinne | Morning. Where do things stand for the weekend? |
| s2 | 2026-07-04T08:00:00-04:00 | the agent | Where things stand: Colette can't do Sunday. She is in Bangor for Paulette's 80th and not back till Monday. / I've messaged Denis in Dad's 75th: quarter past four at your dad's, because Wharf Street closes to cars at 5, then out to camp, overnight. He knows where the key is. / Your dad asked about cribbage; I only told him you'd call. You're the one who tells your dad. |
| s2 | 2026-07-04T08:00:00-04:00 | Corinne | Good. I'll tell Dad it's cribbage on Sunday. |
