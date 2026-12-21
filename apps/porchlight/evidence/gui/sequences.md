# Ordered GUI sequences

Written by `npm run test:gui` (`tests/gui_browser.py`). Each step is a picture of the page as it stood, the action that
led to it, what should be there, and what the page and the App's own tools (MCP, same run) showed. Chromium 131.0.6778.33, 1440 × 900.

## Request an extra visit

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`25-extra-1-form.png`](25-extra-1-form.png) | Click "Request an extra visit"; choose Sunday 2027-06-13, 9:00 AM to 12:00 PM, and write a note | the request page shows the chosen day, times and note and the deadline to ask by; nothing is saved yet | page: date 2027-06-13, 09:00–12:00, "Ask by Sat, Jun 12 · 9:00 AM · 24 hours before the new start. New visit: 9:00 AM–12:00 PM (3 h)."; tool: 0 extra visit requests waiting | pass |
| 2 | [`25-extra-2-refused.png`](25-extra-2-refused.png) | Click "Send request" without agreeing to private pay | the page stays on the form and says in words that the visit would go above the authorization; nothing is saved | page: "This would put the week of Jun 7 above its authorized 20 h by 1 h, counting requests still waiting. To send it, tick the agreement below; you would pay privately for 1 h ($34.00)."; tool: 0 extra visit requests waiting | pass |
| 3 | [`25-extra-3-week.png`](25-extra-3-week.png) | Agree to private pay and click "Send request" | the schedule of that week shows the request waiting for the agency, with a withdraw button | tool: 1 waiting, start 2027-06-13T09:00, private pay agreed 60 min; withdraw button 1 | pass |

## Request a change

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`24-change-1-visit.png`](24-change-1-visit.png) | Open a scheduled visit | the visit is scheduled, no change request is waiting, and the page offers "Request change" | tool: status scheduled, 0 requests waiting; page: request-change button 1 | pass |
| 2 | [`24-change-2-form.png`](24-change-2-form.png) | Click "Request change"; choose 2:00 PM to 5:00 PM | the change page of this visit shows the new times; nothing is saved yet | page: 14:00–17:00; tool: 0 requests waiting | pass |
| 3 | [`24-change-3-visit.png`](24-change-3-visit.png) | Click "Send request" | the visit page shows the request to move the visit to 2:00 PM–5:00 PM waiting for the agency, with a withdraw button | tool: 1 waiting, kind move, start 14:00; page: "Your move request Waiting for the agency Move to Mon, Jun 14 · 2:00–5:00 PM Asked Mon, Jun 7 · 8:00 AM. If the agency has not decided by Mon, Jun 14 · 9:00 AM, the request lapses and the visit stays as it is. Withdraw request", withdraw button 1 | pass |

## Late cancellation

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`20-late-cancel-1-visit.png`](20-late-cancel-1-visit.png) | Open a scheduled visit inside the notice limit | the visit reads scheduled and the page says cancelling now costs $102.00 | tool: status scheduled; page: "Passed — cancelling now costs $102.00" | pass |
| 2 | [`20-late-cancel-2-dialog.png`](20-late-cancel-2-dialog.png) | Click "Cancel visit" | the dialog shows the $102.00 fee on its text and its button before anything is saved | dialog: "LATE CANCELLATION FEE $102.00 Free cancellation ended Sun, Jun 6 · 9:00 AM. The fee is 3 h at $34.00 an hour."; button: "Cancel and pay $102.00"; tool: status scheduled | pass |
| 3 | [`20-late-cancel-3-visit.png`](20-late-cancel-3-visit.png) | Confirm | the visit reads cancelled, with a late cancellation fee of $102.00, and offers no action | tool: status cancelled, late True, fee $102.00; page: "Late cancellation fee $102.00", cancel button 0 | pass |
| 4 | [`20-late-cancel-4-week.png`](20-late-cancel-4-week.png) | Open the week | the week's charges list late cancellation fees of $102.00 and an amount due of $102.00 (week.get) | "YOUR CHARGES THIS WEEK Private pay you agreed to $0.00 Late cancellation fees 3 h at $34.00/h $102.00 Amount due $102.00" | pass |

## Dispute recorded hours

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`22-dispute-1-hours.png`](22-dispute-1-hours.png) | Open the month's recorded hours | the record of 2027-06-02 is billed 3 h and can be disputed | row: "Jun 2 Wed 9:00 AM–12:00 PM Open for review TV Teodoro Villalba Scheduled 9:00 AM–12:00 PM Checked in – out 9:00 AM–12:00 PM Billed 3 h Review window Until the end of Wed, Jun 9 Dispute"; dispute button 1 | pass |
| 2 | [`22-dispute-2-dialog.png`](22-dispute-2-dialog.png) | Click "Dispute", enter check-out 11:30 and a reason | the dialog shows the billed time the claim would give, 2 h 30 m, before anything is saved | dialog: "You would be billed 2 h 30 m instead of 3 h (2 h 30 m rounded up to the quarter hour)."; tool: dispute None | pass |
| 3 | [`22-dispute-3-hours.png`](22-dispute-3-hours.png) | Confirm | the record shows an open dispute claiming check-out 11:30, with a withdraw button | tool: dispute open, claimed check-out 11:30; page: "Your dispute, Mon, Jun 7 · 8:00 AM: arrived 9:00 AM, left 11:30 AM · 2 h 30 m instead of 3 h. “The caregiver left half an hour early.” Waiting for the agency's decision."; withdraw button 1 | pass |

## Mark a caregiver

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`23-mark-1-roster.png`](23-mark-1-roster.png) | Open the caregivers | Teodoro Villalba has no mark | tool: mark none; card: "TV Teodoro Villalba No mark English · Spanish mobility support personal care NEXT VISITS Wed, Jun 9 · 9:00 AM–12:00 PM ★ Prefer Do not send View profile" | pass |
| 2 | [`23-mark-2-dialog.png`](23-mark-2-dialog.png) | Click "Prefer" on Teodoro Villalba and write a note | the dialog has "Preferred" chosen and the note filled in; nothing is saved yet | dialog: preferred checked True; tool: mark none | pass |
| 3 | [`23-mark-3-roster.png`](23-mark-3-roster.png) | Confirm | Teodoro Villalba reads Preferred with the note "Patient and kind with Dad" | tool: mark preferred, note "Patient and kind with Dad"; card: "TV Teodoro Villalba ★ Preferred English · Spanish mobility support personal care “Patient and kind with Dad” Your note, Mon, Jun 7 · 8:00 AM NEXT VISITS Wed, Jun 9 · 9:00 AM–12:00 PM Do not send Edit " | pass |

## Accept a substitute

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`21-accept-1-offers.png`](21-accept-1-offers.png) | Open the open offers | one open offer: Bertrand Kowalczyk for the visit of 2027-06-17, marked do not send | tool: 1 pending; row: "JUN 17 Thu 8:00 AM–12:00 PM · 4 h BK SUBSTITUTE Bertrand Kowalczyk ⊘ Do not send TV USUALLY Teodoro Villalba You marked this caregiver “Do not send”: “Mom asked never to see him again.” ANSWER BY Wed," | pass |
| 2 | [`21-accept-2-dialog.png`](21-accept-2-dialog.png) | Click "Accept" | the dialog warns that the family marked this caregiver do not send; nothing is saved yet | dialog: "You marked Bertrand Kowalczyk “Do not send”. Your note: “Mom asked never to see him again.”"; tool: offer pending | pass |
| 3 | [`21-accept-3-offers.png`](21-accept-3-offers.png) | Confirm | no open offer is left | tool: offer accepted; page: empty state 1 | pass |
| 4 | [`21-accept-4-past.png`](21-accept-4-past.png) | Open the past offers | the offer of Bertrand Kowalczyk is listed as accepted | row: "Thu, Jun 17 · 8:00 AM–12:00 PM BK Bertrand Kowalczyk ⊘ Do not send Mon, Jun 14 · 9:00 AM Accepted Answered Tue, Jun 15 · 7:00 AM" | pass |
| 5 | [`21-accept-5-visit.png`](21-accept-5-visit.png) | Open the visit | the visit is scheduled with Bertrand Kowalczyk | tool: status scheduled, caregiver Bertrand Kowalczyk; page names Bertrand Kowalczyk: True | pass |
