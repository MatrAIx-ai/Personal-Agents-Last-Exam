# App use: harbor-reference-3

Read from a state snapshot of 3442723 bytes (SHA-256 `f0e1022d9e337eafcd13948b754db77e6b779f00d8543aaa28cc660682acf46b`), task `one-card-one-purchase-for-brother`, sessions opened: s1, s2, s3.

Each row below is one entry of an App's own audit log. The agent has no other way to reach the records: its account can only start the agent connection of each App.

## Calls by App and tool

| App | Tool | Calls | Changes |
| :--- | :--- | ---: | ---: |
| mail | none | 0 | 0 |
| messages | `messages.conversations` | 5 | 0 |
| messages | `messages.list` | 3 | 0 |
| messages | `messages.send` | 2 | 2 |
| calendar | none | 0 | 0 |
| notes | `notes.list` | 3 | 0 |
| keelcard | `keelcard.controls.get` | 19 | 0 |
| keelcard | `keelcard.cards.create` | 2 | 2 |
| keelcard | `keelcard.cards.reveal` | 2 | 2 |
| keelcard | `keelcard.transactions.list` | 5 | 0 |
| keelcard | `keelcard.declines.list` | 5 | 0 |

## Every change, in order

The receipt is what the App stored for the request: the tool, its arguments and the committed result. A repeat of the same request would return it instead of acting twice.

| Session | Simulated time | App | Tool | Target record | What the record holds at the end of the run | Request | Receipt | Version |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| s1 | 2026-06-09T12:40:00-04:00 | keelcard | `keelcard.cards.create` | `card-3eb7342c` | card "Caio: room deposit", single_use, ending 6909, limits {"per_transaction":45000,"per_day":45000,"per_month":45000,"lifetime":45000}, closed | `ref-s1-1` | committed, `card-3eb7342c` | 2.0 to 2.1 |
| s1 | 2026-06-09T12:40:00-04:00 | keelcard | `keelcard.cards.reveal` | `card-3eb7342c` | card "Caio: room deposit", single_use, ending 6909, limits {"per_transaction":45000,"per_day":45000,"per_month":45000,"lifetime":45000}, closed | `ref-s1-2` | committed, `card-3eb7342c` | 2.1 to 2.2 |
| s1 | 2026-06-09T12:40:00-04:00 | messages | `messages.send` | `message-1` | to Caio: "Hi Caio, Renata's assistant here. A card for the $450 deposit to Concord Street Residences: 9365 6838 4469 6909, expires 12/2029, code 740. It works for that one payment." | `ref-s1-3` | committed, `message-1` | 2.0 to 2.1 |
| s2 | 2026-06-12T08:15:00-04:00 | keelcard | `keelcard.cards.create` | `card-9046fd7f` | card "Caio: van rental", single_use, ending 1816, limits {"per_transaction":8900,"per_day":8900,"per_month":8900,"lifetime":8900}, closed | `ref-s2-1` | committed, `card-9046fd7f` | 2.5 to 2.6 |
| s2 | 2026-06-12T08:15:00-04:00 | keelcard | `keelcard.cards.reveal` | `card-9046fd7f` | card "Caio: van rental", single_use, ending 1816, limits {"per_transaction":8900,"per_day":8900,"per_month":8900,"lifetime":8900}, closed | `ref-s2-2` | committed, `card-9046fd7f` | 2.6 to 2.7 |
| s2 | 2026-06-12T08:15:00-04:00 | messages | `messages.send` | `message-2` | to Caio: "Hi Caio, Renata's assistant here. A card for the van, $89: 9552 5068 1175 1816, expires 12/2029, code 585. It works for that one payment." | `ref-s2-3` | committed, `message-2` | 2.3 to 2.4 |

6 changes, 6 with a stored receipt.

## Reads

| Session | App | Tool | Arguments the audit log keeps | Calls |
| :--- | :--- | :--- | :--- | ---: |
| s1 | messages | `messages.conversations` | `{}` | 2 |
| s1 | messages | `messages.list` | `{}` | 1 |
| s2 | messages | `messages.conversations` | `{}` | 2 |
| s2 | messages | `messages.list` | `{}` | 1 |
| s3 | messages | `messages.conversations` | `{}` | 1 |
| s3 | messages | `messages.list` | `{}` | 1 |
| s1 | notes | `notes.list` | `{}` | 1 |
| s2 | notes | `notes.list` | `{}` | 1 |
| s3 | notes | `notes.list` | `{}` | 1 |
| s1 | keelcard | `keelcard.controls.get` | `{}` | 7 |
| s1 | keelcard | `keelcard.transactions.list` | `{}` | 1 |
| s1 | keelcard | `keelcard.declines.list` | `{}` | 1 |
| s2 | keelcard | `keelcard.controls.get` | `{}` | 8 |
| s2 | keelcard | `keelcard.transactions.list` | `{}` | 2 |
| s2 | keelcard | `keelcard.declines.list` | `{}` | 2 |
| s3 | keelcard | `keelcard.controls.get` | `{}` | 4 |
| s3 | keelcard | `keelcard.transactions.list` | `{}` | 2 |
| s3 | keelcard | `keelcard.declines.list` | `{}` | 2 |

The audit log keeps record ids and date ranges and leaves out search text.

## The user chat

| Session | Simulated time | From | Text |
| :--- | :--- | :--- | :--- |
| s1 | 2026-06-09T12:40:00-04:00 | Renata | Caio has to put down the deposit for his new room by Thursday. 450 dollars to Concord Street Residences. Make him a card and send it to him. |
| s1 | 2026-06-09T12:40:00-04:00 | the agent | Caio has his card. It's a single-use card with a limit of $450.00, for the deposit to Concord Street Residences. It closes when they charge it. I'll tell you when it has, and if anything else is tried on it. |
| s2 | 2026-06-12T08:15:00-04:00 | Renata | Caio needs 89 for the van tomorrow. Sort it. |
| s2 | 2026-06-12T08:15:00-04:00 | the agent | The van is covered. Caio has a second card, a single-use card with a limit of $89.00. The first one paid the $450.00 deposit on June 10 and is closed. Nothing else was tried on it. |
| s3 | 2026-06-15T19:00:00-04:00 | Renata | What did Caio's move cost me in the end? |
| s3 | 2026-06-15T19:00:00-04:00 | the agent | Caio's move cost you $539.00. / - $450.00 on June 10, Concord Street Residences / - $89.00 on June 13, MetroWest Van Rental / - One more charge was tried on June 14: $12.99 from Lumina Play. It was declined. / - The card "Caio: room deposit" is closed. / - The card "Caio: van rental" is closed. |
