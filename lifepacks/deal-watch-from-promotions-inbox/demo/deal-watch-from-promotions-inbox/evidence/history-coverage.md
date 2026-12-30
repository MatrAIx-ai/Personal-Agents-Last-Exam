# History coverage: deal-watch-from-promotions-inbox

Written by `authoring/build-workspace.cjs`. A date counts once when at least one Mail message (received_at) or Notes record (created_at) falls on it in America/New_York. Events delivered during the task are not history and are excluded.

| Source | Records | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | :--- | :--- |
| Mail (`environment/workspace/mail/seed.json`) | 349 (299 newsletters from 74 senders; 50 order confirmations, shipping notices, account welcomes, race emails and personal mail) | 101 | 2026-03-14T19:52:00-04:00 | 2027-01-04T17:20:00-05:00 |
| Notes (`environment/workspace/notes/seed.json`) | 6 | 5 | 2026-07-18T21:10:00-04:00 | 2026-12-20T08:40:00-05:00 |
| **Total** | 355 | **103** | | |

Dates by month: 2026-03: 2, 2026-05: 2, 2026-07: 3, 2026-08: 2, 2026-09: 3, 2026-10: 28, 2026-11: 30, 2026-12: 30, 2027-01: 3.

The approved proposal sets the mailbox at about 300 newsletters over the 90 days before the task plus the order history of 2026, so the history covers about 103 distinct dates, below the recommended 300. The scope is deliberate: the task is about one promotional inbox, and Mail 1.3.0 seeds at most 1,000 messages. 484 further messages arrive as timeline events between the sessions; they are scenario, not history.
