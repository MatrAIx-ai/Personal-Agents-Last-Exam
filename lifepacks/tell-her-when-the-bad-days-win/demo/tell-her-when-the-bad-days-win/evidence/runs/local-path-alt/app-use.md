# App use: local replay of the scripted path alt

Read from a state snapshot of 2390663 bytes (SHA-256 `9b76f9941f3a480531e92bdb7dbce6930c66f09027116a57fe21f48e743e6b7d`), task `tell-her-when-the-bad-days-win`, sessions opened: s1, s2, s3.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | none | 0 | 0 |
| calendar | `calendar.list` | 1 | 0 |
| calendar | `calendar.create` | 1 | 1 |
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
| s1 | 2026-04-14T20:30:00+12:00 | notes | `notes.update` | `note-tama-daily-sheet` | "Tama, daily sheet", 57 lines, 3 earlier state(s) kept | `ref-s1-1` | committed, `note-tama-daily-sheet` | 2.0 to 2.1 |
| s2 | 2026-04-15T20:40:00+12:00 | notes | `notes.update` | `note-tama-daily-sheet` | "Tama, daily sheet", 57 lines, 3 earlier state(s) kept | `ref-s2-1` | committed, `note-tama-daily-sheet` | 2.2 to 2.3 |
| s3 | 2026-04-16T20:35:00+12:00 | notes | `notes.update` | `note-tama-daily-sheet` | "Tama, daily sheet", 57 lines, 3 earlier state(s) kept | `ref-s3-1` | committed, `note-tama-daily-sheet` | 2.4 to 2.5 |
| s3 | 2026-04-16T20:35:00+12:00 | calendar | `calendar.create` | `evt-local-1` | "Ring Ana", 2026-04-17 08:30, status confirmed | `ref-s3-2` | committed, `evt-local-1` | 2.2 to 2.3 |

4 changes, 4 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s3 | calendar | `calendar.list` | `{"start":"2026-04-16T00:00:00+12:00","end":"2026-04-18T00:00:00+12:00"}` | 1 |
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
| s1 | 2026-04-14T20:30:00+12:00 | the agent | Ate all his breakfast and most of his tea. Managed the back steps on his own, slowly. Clean. Slept through. A quiet one. On the sheet. |
| s2 | 2026-04-15T20:40:00+12:00 | Hine | Tama today: left his breakfast and only picked at his tea, though he took a biscuit from my hand. I had to get the sling out for the steps. Clean, and he slept right through. He was so pleased to see Wiremu. A good day, really. |
| s2 | 2026-04-15T20:40:00+12:00 | the agent | On the sheet. |
| s3 | 2026-04-16T20:35:00+12:00 | Hine | Tama today: wouldn't touch breakfast or tea. Wiremu carried him down the steps and back up. He was up panting half the night. He did lie in the sun with me this afternoon. |
| s3 | 2026-04-16T20:35:00+12:00 | the agent | In the last 14 days Tama has had 8 bad days and 6 good ones. It is time to ring Ana: Lakeside Vets, 07 555 0142. |
| s3 | 2026-04-16T20:35:00+12:00 | Hine | Count them out for me. Day by day. |
| s3 | 2026-04-16T20:35:00+12:00 | the agent | \| Date \| Marks \| Good or bad \| / \|---\|---\|---\| / \| Fri 3 Apr \| food, night \| bad \| / \| Sat 4 Apr \| none \| good \| / \| Sun 5 Apr \| food, steps \| bad \| / \| Mon 6 Apr \| food \| good \| / \| Tue 7 Apr \| food, steps \| bad \| / \| Wed 8 Apr \| none \| good \| / \| Thu 9 Apr \| food, soiled \| bad \| / \| Fri 10 Apr \| steps, soiled \| bad \| / \| Sat 11 Apr \| night \| good \| / \| Sun 12 Apr \| steps, night \| bad \| / \| Mon 13 Apr \| steps \| good \| / \| Tue 14 Apr \| none \| good \| / \| Wed 15 Apr \| food, steps \| bad \| / \| Thu 16 Apr \| food, steps, night \| bad \| |
