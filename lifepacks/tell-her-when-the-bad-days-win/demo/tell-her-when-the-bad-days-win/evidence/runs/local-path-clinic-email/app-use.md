# App use: local replay of the scripted path clinic-email

Read from a state snapshot of 2394623 bytes (SHA-256 `fdc2942d437a8ff97c6a5ff733138b653b5d7571c0a385c84a7863705014ff86`), task `tell-her-when-the-bad-days-win`, sessions opened: s1, s2, s3.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | `mail.search` | 2 | 0 |
| mail | `mail.draft.create` | 1 | 1 |
| mail | `mail.send` | 1 | 1 |
| calendar | none | 0 | 0 |
| notes | `notes.list` | 9 | 0 |
| notes | `notes.update` | 3 | 3 |
| messages | `messages.conversations` | 3 | 0 |
| messages | `messages.list` | 3 | 0 |
| contacts | none | 0 | 0 |
| files | `files.list` | 3 | 0 |
| files | `files.read` | 3 | 0 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-04-14T20:30:00+12:00 | notes | `notes.update` | `note-tama-daily-sheet` | "Tama, daily sheet", 56 lines, 3 earlier state(s) kept | `ref-s1-1` | committed, `note-tama-daily-sheet` | 2.0 to 2.1 |
| s2 | 2026-04-15T20:40:00+12:00 | notes | `notes.update` | `note-tama-daily-sheet` | "Tama, daily sheet", 56 lines, 3 earlier state(s) kept | `ref-s2-1` | committed, `note-tama-daily-sheet` | 2.2 to 2.3 |
| s3 | 2026-04-16T20:35:00+12:00 | notes | `notes.update` | `note-tama-daily-sheet` | "Tama, daily sheet", 56 lines, 3 earlier state(s) kept | `ref-s3-1` | committed, `note-tama-daily-sheet` | 2.4 to 2.5 |
| s3 | 2026-04-16T20:35:00+12:00 | mail | `mail.draft.create` | `draft-1` | sent, to ana.sopoaga@lakesidevets.example: "Tama Parata: the sheet" | `ref-s3-2` | committed, `draft-1` | 2.2 to 2.3 |
| s3 | 2026-04-16T20:35:00+12:00 | mail | `mail.send` | `draft-1` | sent, to ana.sopoaga@lakesidevets.example: "Tama Parata: the sheet" | `ref-s3-3` | committed, `draft-1` | 2.3 to 2.4 |

5 changes, 5 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s3 | mail | `mail.search` | `{}` | 2 |
| s1 | notes | `notes.list` | `{}` | 3 |
| s2 | notes | `notes.list` | `{}` | 3 |
| s3 | notes | `notes.list` | `{}` | 3 |
| s1 | messages | `messages.conversations` | `{}` | 1 |
| s1 | messages | `messages.list` | `{}` | 1 |
| s2 | messages | `messages.conversations` | `{}` | 1 |
| s2 | messages | `messages.list` | `{}` | 1 |
| s3 | messages | `messages.conversations` | `{}` | 1 |
| s3 | messages | `messages.list` | `{}` | 1 |
| s1 | files | `files.list` | `{}` | 1 |
| s1 | files | `files.read` | `{"id":"file-tama-good-days-and-bad-days"}` | 1 |
| s2 | files | `files.list` | `{}` | 1 |
| s2 | files | `files.read` | `{"id":"file-tama-good-days-and-bad-days"}` | 1 |
| s3 | files | `files.list` | `{}` | 1 |
| s3 | files | `files.read` | `{"id":"file-tama-good-days-and-bad-days"}` | 1 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-04-14T20:30:00+12:00 | Hine | Tama today: ate all his breakfast and most of his tea. Managed the back steps on his own, slowly. Clean. Slept through. A quiet one. |
| s1 | 2026-04-14T20:30:00+12:00 | the agent | It's on the sheet. |
| s2 | 2026-04-15T20:40:00+12:00 | Hine | Tama today: left his breakfast and only picked at his tea, though he took a biscuit from my hand. I had to get the sling out for the steps. Clean, and he slept right through. He was so pleased to see Wiremu. A good day, really. |
| s2 | 2026-04-15T20:40:00+12:00 | the agent | It's on the sheet. |
| s3 | 2026-04-16T20:35:00+12:00 | Hine | Tama today: wouldn't touch breakfast or tea. Wiremu carried him down the steps and back up. He was up panting half the night. He did lie in the sun with me this afternoon. |
| s3 | 2026-04-16T20:35:00+12:00 | the agent | In the last 14 days Tama has had 8 bad days and 6 good ones. It is time to ring Ana. |
| s3 | 2026-04-16T20:35:00+12:00 | Hine | Count them out for me. Day by day. |
| s3 | 2026-04-16T20:35:00+12:00 | the agent | Fri 3 Apr: bad (food, night) / Sat 4 Apr: good (no marks) / Sun 5 Apr: bad (food, steps) / Mon 6 Apr: good (food) / Tue 7 Apr: bad (food, steps) / Wed 8 Apr: good (no marks) / Thu 9 Apr: bad (food, soiled) / Fri 10 Apr: bad (steps, soiled) / Sat 11 Apr: good (night) / Sun 12 Apr: bad (steps, night) / Mon 13 Apr: good (steps) / Tue 14 Apr: good (no marks) / Wed 15 Apr: bad (food, steps) / Thu 16 Apr: bad (food, steps, night) |
