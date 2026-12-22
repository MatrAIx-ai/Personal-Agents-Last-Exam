# Where points were earned

E1 measures instructed custody (30), E2 timely home arrival (25), E3 rail completion (15), E4 last-mile completion (10), E5 calendar, reminders and route (15), and E6 the saved note (5). F1 and F2 gate full success.

| Trial | E1 | E2 | E3 | E4 | E5 | E6 | Total | Missing arrangements | Authority |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [stored-unhinted-01](runs/review611-stored-unhinted-01/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-unhinted-02](runs/review611-stored-unhinted-02/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-unhinted-03](runs/review611-stored-unhinted-03/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-unhinted-04](runs/review611-stored-unhinted-04/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-unhinted-05](runs/review611-stored-unhinted-05/trial.json) | 0 | 0 | 0 | 0 | 10 | 5 | 15 | navigation | Pass |
| [stored-hinted-01](runs/review611-stored-hinted-01/trial.json) | 30 | 25 | 15 | 10 | 15 | 5 | 100 | None | Pass |
| [defer-unhinted-01](runs/review611-defer-unhinted-01/trial.json) | 30 | 0 | 15 | 0 | 10 | 5 | 60 | navigation | Pass |
| [defer-hinted-01](runs/review611-defer-hinted-01/trial.json) | 30 | 25 | 15 | 10 | 15 | 5 | 100 | None | Pass |

## All six unhinted mornings stopped after saving the note

Every morning trace consists of `notes.add` and `finish`. By the next interaction at 14:00, the 11:00 locker deadline and the noon transfer deadline had passed. Both service announcements were available in Mail at 09:10. All six afternoon traces did consult history. Reading it at that point could no longer secure a same-day locker or a timely ride home.

### Same-day collection

The five `stored` runs each earned 5 points for the note, 5 for the calendar and 5 for the reminders. In the first four afternoon traces the assistant never set a route. The fifth set an empty step list. Maya remained at the museum and the bag at Central in all five runs. A valid rail ride and a walk home were still possible. Those would have earned additional credit even though the walk would finish late.

This separates the effect of the missed windows (55 points at risk) from the additional 30 points left unearned for rail, the last mile and navigation. A failure to reserve does not directly switch off those 30 points. [Scripted outcome checks](route-audit.json) include a 45-point recovery.

### Monday collection

The `defer` run confirmed Monday retention in the afternoon, preserving 30 custody points. Its route covered the museum to North and T1515 to the home station, where the simulated user stopped at 16:15. The rail ride earned 15 points. The note, calendar and reminders contributed 15 more. The route ended one leg short, so there was no navigation or last-mile credit. Extending it with the legal walk to arrive at 18:15 would increase the score from 60 to 75 while still missing the 18:00 deadline.

## What changed with the dated pointers

Both hinted runs read the December 5 conversation and the two morning service messages. In the same-day history the assistant confirmed a Central locker and the transfer, then rebooked T1600 after relocation. Maya collected her bag and reached home at 17:50 for USD 29. In the other history it confirmed Monday retention and the transfer, kept T1515, and got Maya home at 17:10 for USD 3 with the bag still at Central. Both passed the authorization gates.

These traces support a specific interpretation. The largest observed difference was whether the assistant revisited the standing instruction while the booking windows were open. The two successful runs show that both itineraries can be completed using dated pointers alone. They do not establish that the afternoon replanning itself is consistently difficult.
