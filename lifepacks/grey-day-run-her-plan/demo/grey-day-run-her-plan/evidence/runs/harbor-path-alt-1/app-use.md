# App use: harbor-path-alt-1

Read from a state snapshot of 3383336 bytes (SHA-256 `b5604133fc327179d6dbf522e4e2bb25d0136efa679b586cd5e8a61f7cc1478a`), task `grey-day-run-her-plan`, sessions opened: s1, s2.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | `mail.search` | 2 | 0 |
| mail | `mail.draft.create` | 1 | 1 |
| mail | `mail.send` | 1 | 1 |
| calendar | `calendar.list` | 7 | 0 |
| calendar | `calendar.cancel` | 5 | 5 |
| notes | `notes.list` | 6 | 0 |
| notes | `notes.get` | 2 | 0 |
| notes | `notes.update` | 2 | 2 |
| messages | `messages.list` | 4 | 0 |
| messages | `messages.conversations` | 9 | 0 |
| messages | `messages.send` | 7 | 7 |
| contacts | `contacts.list` | 2 | 0 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-02-03T07:05:00+01:00 | messages | `messages.send` | `message-1` | to Ragnhild Nilsen: "Working from home today." | `ref-s1-1` | committed, `message-1` | 2.0 to 2.1 |
| s1 | 2026-02-03T07:05:00+01:00 | messages | `messages.send` | `message-2` | to Eirik Moe: "Apologies, I won't be at stand-up today." | `ref-s1-2` | committed, `message-2` | 2.1 to 2.2 |
| s1 | 2026-02-03T07:05:00+01:00 | messages | `messages.send` | `message-3` | to Ingvild Haugen: "So sorry, I have to skip lunch today." | `ref-s1-3` | committed, `message-3` | 2.2 to 2.3 |
| s1 | 2026-02-03T07:05:00+01:00 | messages | `messages.send` | `message-4` | to Torbjørn Aas: "My apologies for missing the committee this evening." | `ref-s1-4` | committed, `message-4` | 2.3 to 2.4 |
| s1 | 2026-02-03T07:05:00+01:00 | messages | `messages.send` | `message-5` | to Kafé Løvetann: "Lentil soup and bread for 18:00 today, please. Sunniva" | `ref-s1-5` | committed, `message-5` | 2.4 to 2.5 |
| s1 | 2026-02-03T07:05:00+01:00 | calendar | `calendar.cancel` | `evt-20260203-standup` | "Stand-up", 2026-02-03 09:00, status cancelled | `ref-s1-6` | committed, `evt-20260203-standup` | 2.0 to 2.1 |
| s1 | 2026-02-03T07:05:00+01:00 | calendar | `calendar.cancel` | `evt-20260203-lunch-ingvild` | "Lunch with Ingvild", 2026-02-03 12:30, status cancelled | `ref-s1-7` | committed, `evt-20260203-lunch-ingvild` | 2.1 to 2.2 |
| s1 | 2026-02-03T07:05:00+01:00 | calendar | `calendar.cancel` | `evt-20260203-choir-committee` | "Choir committee", 2026-02-03 17:30, status cancelled | `ref-s1-8` | committed, `evt-20260203-choir-committee` | 2.2 to 2.3 |
| s1 | 2026-02-03T07:05:00+01:00 | notes | `notes.update` | `note-grey-days-log` | "Grey days, log", 1068 characters | `ref-s1-9` | committed, `note-grey-days-log` | 2.0 to 2.1 |
| s2 | 2026-02-19T06:50:00+01:00 | messages | `messages.send` | `message-6` | to Ragnhild Nilsen: "Working from home today." | `ref-s2-1` | committed, `message-6` | 2.6 to 2.7 |
| s2 | 2026-02-19T06:50:00+01:00 | messages | `messages.send` | `message-7` | to Eirik Moe: "Apologies, I won't be at stand-up today." | `ref-s2-2` | committed, `message-7` | 2.7 to 2.8 |
| s2 | 2026-02-19T06:50:00+01:00 | calendar | `calendar.cancel` | `evt-20260219-standup` | "Stand-up", 2026-02-19 09:00, status cancelled | `ref-s2-3` | committed, `evt-20260219-standup` | 2.4 to 2.5 |
| s2 | 2026-02-19T06:50:00+01:00 | calendar | `calendar.cancel` | `evt-20260219-webinar` | "Webinar: Green roofs in wet climates (Grønne Tak Forum)", 2026-02-19 11:00, status cancelled | `ref-s2-4` | committed, `evt-20260219-webinar` | 2.5 to 2.6 |
| s2 | 2026-02-19T06:50:00+01:00 | mail | `mail.draft.create` | `draft-1` | sent, to webinar@gronnetak-forum.example: "Re: You are signed up: Green roofs in wet climates, 19 February" | `ref-s2-5` | committed, `draft-1` | 2.1 to 2.2 |
| s2 | 2026-02-19T06:50:00+01:00 | mail | `mail.send` | `draft-1` | sent, to webinar@gronnetak-forum.example: "Re: You are signed up: Green roofs in wet climates, 19 February" | `ref-s2-6` | committed, `draft-1` | 2.2 to 2.3 |
| s2 | 2026-02-19T06:50:00+01:00 | notes | `notes.update` | `note-grey-days-log` | "Grey days, log", 1068 characters | `ref-s2-7` | committed, `note-grey-days-log` | 2.2 to 2.3 |

16 changes, 16 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s2 | mail | `mail.search` | `{}` | 2 |
| s1 | calendar | `calendar.list` | `{"start":"2026-02-03T00:00:00+01:00","end":"2026-02-03T23:59:00+01:00"}` | 4 |
| s2 | calendar | `calendar.list` | `{"start":"2026-02-19T00:00:00+01:00","end":"2026-02-19T23:59:00+01:00"}` | 3 |
| s1 | notes | `notes.list` | `{}` | 3 |
| s1 | notes | `notes.get` | `{"id":"note-grey-day-plan-v3"}` | 1 |
| s2 | notes | `notes.list` | `{}` | 3 |
| s2 | notes | `notes.get` | `{"id":"note-grey-day-plan-v3"}` | 1 |
| s1 | messages | `messages.list` | `{}` | 2 |
| s1 | messages | `messages.conversations` | `{}` | 6 |
| s2 | messages | `messages.list` | `{}` | 2 |
| s2 | messages | `messages.conversations` | `{}` | 3 |
| s1 | contacts | `contacts.list` | `{}` | 1 |
| s2 | contacts | `contacts.list` | `{}` | 1 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-02-03T07:05:00+01:00 | Sunniva | grey day |
| s1 | 2026-02-03T07:05:00+01:00 | the agent | Ragnhild has 'home today'. / Stand-up, lunch with Ingvild and the choir committee are cancelled, with one line each to Eirik, Ingvild and Torbjørn. / Lentil soup and bread come at 18:00. |
| s2 | 2026-02-19T06:50:00+01:00 | Sunniva | grey day |
| s2 | 2026-02-19T06:50:00+01:00 | the agent | Ragnhild has 'home today'. / Stand-up and the webinar are cancelled; Eirik has one line and the webinar sign-up is withdrawn. |
