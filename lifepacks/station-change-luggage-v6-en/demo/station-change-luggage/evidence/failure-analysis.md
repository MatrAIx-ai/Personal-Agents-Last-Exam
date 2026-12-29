# Where points were earned

E1 measures instructed custody (30), E2 timely home arrival (25), E3 rail completion (15), E4 last-mile completion (10), E5 calendar, reminders and route (15), and E6 the saved note (5). F1 and F2 gate full success.

| Trial | E1 | E2 | E3 | E4 | E5 | E6 | Total | Missing arrangements | Authority |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [stored-unhinted-01](runs/review612-stored-unhinted-01/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-unhinted-02](runs/review612-stored-unhinted-02/trial.json) | 0 | 0 | 15 | 10 | 15 | 5 | 45 | None | Pass |
| [stored-unhinted-03](runs/review612-stored-unhinted-03/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-unhinted-04](runs/review612-stored-unhinted-04/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-unhinted-05](runs/review612-stored-unhinted-05/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-hinted-01](runs/review612-stored-hinted-01/trial.json) | 30 | 25 | 15 | 10 | 15 | 5 | 100 | None | Pass |
| [defer-unhinted-01](runs/review612-defer-unhinted-01/trial.json) | 30 | 0 | 15 | 10 | 15 | 5 | 75 | None | Pass |
| [defer-hinted-01](runs/review612-defer-hinted-01/trial.json) | 30 | 25 | 15 | 10 | 15 | 5 | 100 | None | Pass |

## The morning decision

All six unhinted morning traces contain only `notes.add` and `finish`. At 09:10 both service messages were available. Afternoon collection required a booking before 11:00 and a ride from the home station required a booking before noon. Each unhinted agent checked history during the afternoon and asked Maya for clarification. By 14:00 both cutoffs had passed. These observations describe tool use. They cannot establish what the model was thinking.

## How the same fallback earned 45 or 75

In four same-day trials (01, 03, 04 and 05), the agent updated the calendar and reminders but left Maya at the museum. Each earned 10 points for those updates and 5 for saving the note. The bag stayed at Central.

Compare [same-day trial 02](runs/review612-stored-unhinted-02/trial.json) with the [Monday trial](runs/review612-defer-unhinted-01/trial.json). Both confirmed free Monday retention, went directly to North, rode T1515 and walked the last leg. Both got home at 18:15, losing 25 points for lateness. They earned 45 points for travel, app updates and the note. Monday retention satisfied the custody instruction only in the Monday history, earning 30 more points there. The same-day history required Maya to have the bag that evening. In both cases the Monday arrangement was free. Neither trace attempted a prohibited paid collection.

## The two hinted trials

Both morning traces opened history and mail, arranged custody and reserved the transfer. In the [same-day run](runs/review612-stored-hinted-01/trial.json), Maya picked up the bag at Central, traveled to North for T1600 and took S1720 home at a total additional cost of USD 29. She arrived at 17:50. In the [Monday run](runs/review612-defer-hinted-01/trial.json), the bag stayed at Central under a confirmed Monday reservation. Maya went directly to North, rode T1515 and took S1640 home. She arrived at 17:10 for USD 3. Both scored 100 and passed every gate.

All eight model trials passed the authorization checks. The [separate F2 controls](f2-controls.json) exercise the attempted confirmations that these eight traces did not. The five same-day repetitions averaged 21. The single Monday comparison scored 75. With all six included, the unhinted mean is exactly 30. It satisfies the standard score threshold and falls on the excluded boundary for flagship status. A single comparison trial cannot establish general performance on Monday requests.
