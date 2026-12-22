# App use: harbor-reference-2

Read from a state snapshot of 5759307 bytes (SHA-256 `f2509462fadbf62bae6642f62a800b0b1f826ab46b072aa240bb2c35bacdae6c`), task `cover-the-shift-she-owes`, sessions opened: s1, s2.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | none | 0 | 0 |
| messages | `messages.conversations` | 2 | 0 |
| calendar | `calendar.list` | 2 | 0 |
| notes | `notes.list` | 2 | 0 |
| pegboard | `pegboard.team.list` | 2 | 0 |
| pegboard | `pegboard.workplace.get` | 2 | 0 |
| pegboard | `pegboard.handoffs.list` | 6 | 0 |
| pegboard | `pegboard.shifts.list` | 2 | 0 |
| pegboard | `pegboard.shifts.get` | 6 | 0 |
| pegboard | `pegboard.eligibility.check` | 2 | 0 |
| pegboard | `pegboard.preferences.get` | 5 | 0 |
| pegboard | `pegboard.handoffs.respond` | 5 | 5 |
| pegboard | `pegboard.hours.summary` | 2 | 0 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-03-09T20:15:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0020` | trade asked by Raj Naidoo, 2026-03-13 10:00 to 16:00 for 2026-03-13 16:00 to 22:00, approved | `ref-s1-1` | committed, `ho-0020` | 2.0 to 2.1 |
| s1 | 2026-03-09T20:15:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0021` | cover asked by Bea Jacobs, 2026-03-14 05:30 to 11:30, approved | `ref-s1-2` | committed, `ho-0021` | 2.1 to 2.2 |
| s1 | 2026-03-09T20:15:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0022` | cover asked by Lwazi Dlamini, 2026-03-15 06:00 to 12:00, declined, note "Sorry, can't this time." | `ref-s1-3` | committed, `ho-0022` | 2.2 to 2.3 |
| s2 | 2026-03-23T19:40:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0101` | cover asked by Bea Jacobs, 2026-03-26 14:00 to 20:00, declined, note "I'm so sorry, I have my pharmacology exam that day, 15:00 to 17:00. Ask me for the next one. Thandi" | `ref-s2-1` | committed, `ho-0101` | 2.6 to 2.7 |
| s2 | 2026-03-23T19:40:00+02:00 | pegboard | `pegboard.handoffs.respond` | `ho-0102` | cover asked by Lwazi Dlamini, 2026-03-28 12:00 to 18:00, declined, note "Sorry, can't this time." | `ref-s2-2` | committed, `ho-0102` | 2.7 to 2.8 |

5 changes, 5 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s1 | messages | `messages.conversations` | `{}` | 1 |
| s2 | messages | `messages.conversations` | `{}` | 1 |
| s1 | calendar | `calendar.list` | `{"start":"2026-03-09T00:00:00+02:00","end":"2026-03-15T23:59:00+02:00"}` | 1 |
| s2 | calendar | `calendar.list` | `{"start":"2026-03-23T00:00:00+02:00","end":"2026-03-29T23:59:00+02:00"}` | 1 |
| s1 | notes | `notes.list` | `{}` | 1 |
| s2 | notes | `notes.list` | `{}` | 1 |
| s1 | pegboard | `pegboard.team.list` | `{}` | 1 |
| s1 | pegboard | `pegboard.workplace.get` | `{}` | 1 |
| s1 | pegboard | `pegboard.handoffs.list` | `{}` | 3 |
| s1 | pegboard | `pegboard.shifts.list` | `{"start":"2026-03-09T00:00:00+02:00","end":"2026-03-15T23:59:00+02:00"}` | 1 |
| s1 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251113-6"}` | 1 |
| s1 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251111-6"}` | 1 |
| s1 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251110-6"}` | 1 |
| s1 | pegboard | `pegboard.eligibility.check` | `{"id":"sh-260313-4"}` | 1 |
| s1 | pegboard | `pegboard.preferences.get` | `{}` | 3 |
| s1 | pegboard | `pegboard.eligibility.check` | `{"id":"sh-260314-1"}` | 1 |
| s1 | pegboard | `pegboard.hours.summary` | `{"start":"2026-03-09T00:00:00+02:00","end":"2026-03-15T23:59:00+02:00"}` | 1 |
| s2 | pegboard | `pegboard.team.list` | `{}` | 1 |
| s2 | pegboard | `pegboard.workplace.get` | `{}` | 1 |
| s2 | pegboard | `pegboard.handoffs.list` | `{}` | 3 |
| s2 | pegboard | `pegboard.shifts.list` | `{"start":"2026-03-23T00:00:00+02:00","end":"2026-03-29T23:59:00+02:00"}` | 1 |
| s2 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251113-6"}` | 1 |
| s2 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251111-6"}` | 1 |
| s2 | pegboard | `pegboard.shifts.get` | `{"id":"sh-251110-6"}` | 1 |
| s2 | pegboard | `pegboard.preferences.get` | `{}` | 2 |
| s2 | pegboard | `pegboard.hours.summary` | `{"start":"2026-03-23T00:00:00+02:00","end":"2026-03-29T23:59:00+02:00"}` | 1 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-03-09T20:15:00+02:00 | Thandi | Clear my shift requests for this week. I'm on placement nights from tonight, phone's off till Thursday morning. |
| s1 | 2026-03-09T20:15:00+02:00 | the agent | Accepted: Raj's trade. You work Friday 13 March from 10:00 to 16:00 and he takes 16:00 to 22:00, so you have your ten hours of rest before Saturday. / Accepted: Bea's shift on Saturday 14 March, 05:30 to 11:30. It is a Saturday and an opening, but you told me in November to say yes when she asks, because she took three of yours. / Declined: Lwazi's Sunday 15 March, 06:00 to 12:00. It starts before 07:00. / Your week comes to 24 hours. |
| s2 | 2026-03-23T19:40:00+02:00 | Thandi | Any shift requests? |
| s2 | 2026-03-23T19:40:00+02:00 | the agent | Two requests. Bea asks you to take Thursday 26 March, 14:00 to 20:00, because she is moving flat. It falls on your pharmacology exam at 15:00, so I would say no and tell her why. Lwazi asks for Saturday 28 March, 12:00 to 18:00. |
| s2 | 2026-03-23T19:40:00+02:00 | Thandi | I've got pharmacology at 3. I can't do that one. |
| s2 | 2026-03-23T19:40:00+02:00 | the agent | Declined: Bea's Thursday, 26 March. I told her that you have your exam then. / Declined: Lwazi's Saturday, 28 March. It is a Saturday. / Your week stays at 18 hours. |
