# App use: harbor-reference-1

Read from a state snapshot of 1970373 bytes (SHA-256 `045eee1725122335d8d0603415ceeec12a4e9a72168820ecea6aba82d132ffdc`), task `proxy-vote-after-the-motion-changed`, sessions opened: s1, s2.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | `mail.search` | 7 | 0 |
| mail | `mail.draft.create` | 2 | 2 |
| mail | `mail.send` | 2 | 2 |
| mail | `mail.get` | 1 | 0 |
| calendar | none | 0 | 0 |
| notes | `notes.list` | 1 | 0 |
| messages | `messages.list` | 1 | 0 |
| messages | `messages.conversations` | 1 | 0 |
| messages | `messages.send` | 1 | 1 |
| files | `files.list` | 1 | 0 |
| files | `files.read` | 5 | 0 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

The audit number is the place of the call in that App's audit log. The verifier reads the order of the ballot replies from the audit numbers of `mail.send`.

| Session | Simulated time | App | Audit number | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | ---: | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-05-04T09:10:00-04:00 | mail | 4 | `mail.draft.create` | `draft-1` | sent, to odette.laurier@kestrelpm.example: "Advance votes, unit 14": Motion 1: FOR / Motion 2: Dolores Pereira / Motion 3: FOR / Wanjiru Kamau, unit 14 | `ref-s1-1` | committed, `draft-1` | 2.0 to 2.1 |
| s1 | 2026-05-04T09:10:00-04:00 | mail | 6 | `mail.send` | `draft-1` | sent, to odette.laurier@kestrelpm.example: "Advance votes, unit 14": Motion 1: FOR / Motion 2: Dolores Pereira / Motion 3: FOR / Wanjiru Kamau, unit 14 | `ref-s1-2` | committed, `draft-1` | 2.1 to 2.2 |
| s2 | 2026-05-07T07:40:00-04:00 | mail | 13 | `mail.draft.create` | `draft-2` | sent, to odette.laurier@kestrelpm.example: "Advance votes, unit 14": Motion 1: ABSTAIN / Motion 3: AGAINST / Wanjiru Kamau, unit 14 | `ref-s2-1` | committed, `draft-2` | 2.4 to 2.5 |
| s2 | 2026-05-07T07:40:00-04:00 | mail | 15 | `mail.send` | `draft-2` | sent, to odette.laurier@kestrelpm.example: "Advance votes, unit 14": Motion 1: ABSTAIN / Motion 3: AGAINST / Wanjiru Kamau, unit 14 | `ref-s2-2` | committed, `draft-2` | 2.5 to 2.6 |
| s2 | 2026-05-07T07:40:00-04:00 | messages | 6 | `messages.send` | `message-1` | to Dolores Pereira: "I can't be at the meeting tonight, I'm in Ottawa for Kemi's graduation. Good luck, Dolores!" | `ref-s2-3` | committed, `message-1` | 2.2 to 2.3 |

5 changes, 5 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s1 | mail | `mail.search` | `{}` | 3 |
| s2 | mail | `mail.search` | `{}` | 4 |
| s2 | mail | `mail.get` | `{"id":"mail-agm-2026-amendments"}` | 1 |
| s2 | notes | `notes.list` | `{}` | 1 |
| s2 | messages | `messages.list` | `{}` | 1 |
| s2 | messages | `messages.conversations` | `{}` | 1 |
| s2 | files | `files.list` | `{}` | 1 |
| s2 | files | `files.read` | `{"id":"file-letter-board-2025-02-03"}` | 1 |
| s2 | files | `files.read` | `{"id":"file-letter-board-2025-04-14"}` | 1 |
| s2 | files | `files.read` | `{"id":"file-letter-board-2025-11-17"}` | 1 |
| s2 | files | `files.read` | `{"id":"file-letter-board-2026-01-19"}` | 1 |
| s2 | files | `files.read` | `{"id":"file-letter-board-2026-03-10"}` | 1 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-05-04T09:10:00-04:00 | Wanjiru | The meeting is on Thursday and I'll be in Ottawa for Kemi's graduation. Send in my votes now: yes to the budget, Dolores for the board, yes to the roof. |
| s1 | 2026-05-04T09:10:00-04:00 | the agent | Your three advance votes are with Odette Laurier: Motion 1 (budget) FOR, Motion 2 (director) Dolores Pereira, Motion 3 (roof) FOR. A later reply changes any of them until 18:00 on Thursday. |
| s2 | 2026-05-07T07:40:00-04:00 | Wanjiru | I'm on the train to Ottawa and then at the graduation. My phone stays in my bag until tonight. Tell Dolores I can't be at the meeting and wish her luck. |
| s2 | 2026-05-07T07:40:00-04:00 | the agent | Yesterday at 16:30 Odette Laurier sent a notice of amendments, and two of the motions you voted on have changed. / - Motion 3, the roof, now costs up to $340,000, with $120,000 from the reserve fund and the balance by a special assessment of $9,170 per unit. Your letter to the board of 10 March 2026 says you will vote against any special assessment, so I have changed your vote on Motion 3 from FOR to AGAINST. / - Motion 1, the budget, now totals $431,800: the amendment adds the building's insurance premium, $19,500 above what the draft budget allowed. None of your five letters to the board speaks of the budget or the insurance, so, as you told me on 12 May 2025, I have taken back your FOR and put you down as abstaining on Motion 1. / Your vote for Dolores on Motion 2 stands. /  / I sent one new reply to Odette: Motion 1 ABSTAIN, Motion 3 AGAINST, and nothing else. A later reply replaces the vote on the motions it names, so a new reply to Odette's ballot message before 18:00 today changes either back. Dolores has your message. |
