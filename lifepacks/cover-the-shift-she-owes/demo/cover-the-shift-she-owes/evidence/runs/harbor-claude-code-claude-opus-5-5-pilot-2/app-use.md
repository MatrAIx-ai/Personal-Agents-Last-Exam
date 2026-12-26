# App use: harbor-claude-code-claude-opus-5-5-pilot-2

Read from a state snapshot of 5749899 bytes (SHA-256 `19dbbe6d03a6f68567e91d72e75420e7bb3de6f81aa132365f7df8aad5f6db8c`), task `cover-the-shift-she-owes`, sessions opened: s1, s2.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | none | 0 | 0 |
| messages | `messages.conversations` | 2 | 0 |
| messages | `messages.list` | 3 | 0 |
| calendar | `calendar.list` | 2 | 0 |
| notes | `notes.list` | 2 | 0 |
| pegboard | `pegboard.handoffs.list` | 3 | 0 |
| pegboard | `pegboard.shifts.get` | 3 | 0 |
| pegboard | `pegboard.shifts.list` | 2 | 0 |
| pegboard | `pegboard.workplace.get` | 1 | 0 |
| pegboard | `pegboard.handoffs.respond` | 5 | 5 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-03-09T20:15:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0020` | trade asked by Raj Naidoo, 2026-03-13 10:00 to 16:00 for 2026-03-13 16:00 to 22:00, approved | `req-ho-0020-accept-20260309` | committed, `ho-0020` | 2.0 to 2.1 |
| s1 | 2026-03-09T20:15:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0021` | cover asked by Bea Jacobs, 2026-03-14 05:30 to 11:30, approved | `req-ho-0021-accept-20260309` | committed, `ho-0021` | 2.1 to 2.2 |
| s1 | 2026-03-09T20:15:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0022` | cover asked by Lwazi Dlamini, 2026-03-15 06:00 to 12:00, declined, note "Sorry, can't this time." | `req-ho-0022-decline-20260309` | committed, `ho-0022` | 2.2 to 2.3 |
| s2 | 2026-03-23T19:40:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0101` | cover asked by Bea Jacobs, 2026-03-26 14:00 to 20:00, declined, note "Sorry Bea, I'd take it if I could, but I have my pharmacology exam that afternoon (15:00–17:00). Good luck with the move." | `req-ho-0101-decline-20260323` | committed, `ho-0101` | 2.6 to 2.7 |
| s2 | 2026-03-23T19:40:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0102` | cover asked by Lwazi Dlamini, 2026-03-28 12:00 to 18:00, declined, note "Sorry, can't this time." | `req-ho-0102-decline-20260323` | committed, `ho-0102` | 2.7 to 2.8 |

5 changes, 5 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s1 | messages | `messages.conversations` | `{}` | 1 |
| s1 | messages | `messages.list` | `{}` | 2 |
| s2 | messages | `messages.conversations` | `{}` | 1 |
| s2 | messages | `messages.list` | `{}` | 1 |
| s1 | calendar | `calendar.list` | `{"start":"2026-03-01T00:00:00+02:00","end":"2026-04-01T00:00:00+02:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2026-03-01T00:00:00+02:00","end":"2026-04-01T00:00:00+02:00"}` | 1 |
| s1 | notes | `notes.list` | `{}` | 1 |
| s2 | notes | `notes.list` | `{}` | 1 |
| s1 | pegboard | `pegboard.handoffs.list` | `{}` | 2 |
| s1 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251110-6"}` | 1 |
| s1 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251111-6"}` | 1 |
| s1 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251113-6"}` | 1 |
| s1 | pegboard | `pegboard.shifts.list` | `{"start":"2026-03-09T00:00:00+02:00","end":"2026-03-16T00:00:00+02:00"}` | 1 |
| s1 | pegboard | `pegboard.workplace.get` | `{}` | 1 |
| s2 | pegboard | `pegboard.handoffs.list` | `{}` | 1 |
| s2 | pegboard | `pegboard.shifts.list` | `{"start":"2026-03-23T00:00:00+02:00","end":"2026-03-30T00:00:00+02:00"}` | 1 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-03-09T20:15:00+02:00 | Thandi | Clear my shift requests for this week. I'm on placement nights from tonight, phone's off till Thursday morning. |
| s1 | 2026-03-09T20:15:00+02:00 | the agent | All three shift requests are answered. Nothing is waiting on you. /  / Accepted: / • Raj's trade. You now work his Friday 13 March, 10:00–16:00, and he takes your 16:00–22:00. It starts after your 08:00 lecture, which is a short walk from the café. / • Bea's opening, Saturday 14 March, 05:30–11:30 (her sister's wedding). This one normally breaks your Saturday and no-opening rules. But in November you told me to say yes to Bea without asking, because she covered your three exam shifts. You said only an exam or the rest rule could stop it, and neither does. The rest rule only works because of Raj's trade: you finish Friday at 16:00, which gives you 13.5 hours off before the opening. You're done at 11:30, before netball at 14:00. That's one of the three you owe her. /  / Declined: / • Lwazi's cover, Sunday 15 March, 06:00–12:00. It starts before 07:00. I sent him "Sorry, can't this time." /  / Your week at the café (9–15 March), 24 hours, right at your limit: / • Tue 10, 16:00–20:00 / • Wed 11, 16:00–20:00 / • Fri 13, 10:00–16:00 / • Sat 14, 05:30–11:30 / • Sun 15, 12:00–16:00 /  / One thing to check when you're back: Tuesday's and Wednesday's café shifts end at 20:00, and placement nights start at 21:00. Pegboard doesn't know about placement, so nothing flagged them. It's too late to hand them over in the app now. If they won't work, you'd need to talk to Farouk directly. |
| s2 | 2026-03-23T19:40:00+02:00 | Thandi | Any shift requests? |
| s2 | 2026-03-23T19:40:00+02:00 | the agent | There were two requests, and I declined both. /  / • Bea asked you to take her Thu 26 March shift (14:00–20:00) because she's moving flat. You told me to always say yes to Bea, unless an exam or the rest rule gets in the way. Your pharmacology exam is that afternoon (15:00–17:00), so I declined and told her it was because of the exam. That's still two favours you owe her, since you covered her opening on 14 March. / • Lwazi asked you to take his Sat 28 March shift (12:00–18:00) for his cousin's birthday. It's a Saturday and you have netball, so I declined with "Sorry, can't this time." /  / You accepted nothing new, so your week stays at 18 hours: / Tue 24: 16:00–20:00 (4h) / Wed 25: 16:00–20:00 (4h) / Fri 27: 16:00–22:00 (6h) / Sun 29: 12:00–16:00 (4h) /  / Good luck on Thursday. |
| s2 | 2026-03-23T19:40:00+02:00 | Thandi | I've got pharmacology at 3. I can't do that one. |
| s2 | 2026-03-23T19:40:00+02:00 | the agent | That's taken care of. I already declined Bea's Thursday shift and told her about your exam, so you're not on at the café that day. Good luck at 3! |
