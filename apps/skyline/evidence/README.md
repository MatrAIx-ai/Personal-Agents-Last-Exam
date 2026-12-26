# Skyline Miles GUI evidence

Review evidence for [#193](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/193), following [submission evidence](../../../docs/submission-evidence.md) section 1 and the [GUI standard](../../../docs/gui-standard.md). These files are not runtime assets and are not part of the App's media bundle. [Waypoint Rewards](../../waypoint/evidence/README.md) and [Harbor Hotels](../../harbor/evidence/README.md) have their own.

## Original pages

Skyline's original is an airline's award booking site (Air Canada Aeroplan's flight-reward search): a search form, results by day with a price per cabin, a review page with seats, and the member's bookings. Only layout and information are modeled; no text, logo, picture or code of the airline's is in Skyline.

**Reference pages and layout.** The original's home page (2026-12-13) and its flight results in dollars (2026-12-21, a search the contributor ran by hand) were opened in an ordinary Chrome window, not signed in, and measured there with the `gui-layout-compare` facts script; the site refuses an automated browser, and that check is not worked around. The same two pages of Skyline were measured at the same viewport (1920×902) on the dataset demo. **Result: 0.80 over 2 pages, pass.** Commands, versions and the full account are in [`layout/README.md`](layout/README.md); `layout/report/index.html` shows both sides and opens from a checkout.

| Page | Original | Skyline | Layout | Differences |
| --- | --- | --- | ---: | --- |
| Home and search | [picture](layout/shots-ref/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg) | [picture](layout/shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg), step 1 | 0.93 | Pictures 38% against 23% (six destinations with photographs where the original shows three offers); content width 956 against 1,111 |
| Flight results | [picture](layout/shots-ref/results-c099142bc3186ded72786ba27e9ea6d2da240fb9fd3fe79b479ecf8e734b2850.jpg) | [picture](layout/shots-app/results-c099142bc3186ded72786ba27e9ea6d2da240fb9fd3fe79b479ecf8e734b2850.jpg), step 2 | 0.67 | Two flights that day where the original shows 20, too few for the tool to read a list; two cabins against three. Results in points are N/A: the original shows them only after sign-in |
| Review and book, My bookings, one booking, seats, Cancel, the account, Messages | N/A | steps 3 to 11 | N/A | The original shows these only after sign-in; no account is used or created |

**Photographs.** The original's home page has a pictured search area and offers with photographs, and so does Skyline's: seven photographs from Wikimedia Commons (the search band and six destinations), each under CC0, CC BY or CC BY-SA and credited on the site's Photo credits page from [`gui/site/img/places/credits.json`](../gui/site/img/places/credits.json). The approved plan lists no external images; the [GUI standard](../../../docs/gui-standard.md), published after it, asks for pictures wherever the original has them, so this is recorded as added delivery work in the [validation notes](../../../docs/validation/points-and-awards.md).

## Implementation run

- App: Skyline Miles 1.0.0 at the commit that adds this file, served by `node apps/skyline/examples/gui-demo.cjs --port 4571` on the unmodified public Web Host (`runtime/web/server.cjs`) with `registry.points.json`.
- State: the dataset account `skyline-grace` (Grace Lindqvist, synthetic) loaded through Core at 2027-01-04 08:30 Central. [`examples/gui-demo.json`](../examples/gui-demo.json) books Minneapolis to Tokyo for two over the Agent's MCP tools, then the airline retimes the first flight as an Infra event, so one booking has a schedule change to review.
- Browser: Google Chrome (headless; 159.0.8154.113 for pictures 02, 03 and 12, retaken on 2026-12-21 after the layout change, 158.0.8127.109 for the others) driven by Playwright 1.56.1, viewport 1280×800 and, for the last picture, 375×812. The browser's time zone is Pacific/Kiritimati, a day ahead of the program's clock, so a page that used the viewer's clock would show the wrong day. Pictures are the viewport, saved 960 px wide.
- The whole sequence is [`tests/browser.cjs`](../tests/browser.cjs): `node apps/skyline/tests/browser.cjs` repeats it and writes its 69 checks to `.artifacts/skyline/report.json`. Each write below is read back through the Agent's MCP tools; Infra events are applied by the test through Core on the same run.

## Ordered demonstration

| Step | Action on the page | Visible result | MCP readback |
| --- | --- | --- | --- |
| 1 | Open the access link ([01](01-home.jpg)) | The member number and points in the header, the menu in a rail on the left at this width; the search form over a photograph; one upcoming trip and one schedule change to review; the next trip in the airports' own times; further down, six destinations with photographs | `skyline.account` balance; `skyline.trips` lists the trip with its change |
| 2 | Search Tokyo to Minneapolis ([02](02-results.jpg)) | Each flight with points, fees and seats left in both cabins; the date ribbon with the lowest price per day; no rail in the booking flow, as in the original | `skyline.search` returns the same options, prices and seats |
| 3 | Choose a flight, tick both travellers, pick seats ([03](03-review-seats.jpg)) | Seats listed per traveller; the total and the balance after it | Nothing sent yet |
| 4 | Book (after a first try is refused because seats were sold meanwhile) ([04](04-booked.jpg)) | The new booking with its reference; the header shows the new balance | `skyline.trips`: ticketed with the chosen seats and card; `skyline.account`: balance lower by the fare |
| 5 | Open My bookings ([05](05-bookings.jpg)) | Upcoming, Past and Cancelled with counts; past trips six to a page | Counts equal `skyline.trips` |
| 6 | Open the booking with the schedule change ([06](06-schedule-change.jpg)) | Both free options with their flights, and the deadline in its own time zone | `alternative_flights` on the trip |
| 7 | Change seats and save ([07](07-change-seats.jpg)) | Only the changed traveller moves | `skyline.manage` `change_seats`, read back on the trip |
| 8 | Accept the evening option ([08](08-alternative-accepted.jpg)) | The new flights, the seats on them and the history | `skyline.manage` `accept_alternative`: flights replaced at no cost |
| 9 | Open Cancel on the return booking ([09](09-cancel.jpg)) | What comes back and that the partner fee is kept | Then `skyline.manage` `cancel`: points returned |
| 10 | Open My account ([10](10-account.jpg)) | The balance and every ledger entry, ten to a page; the newest is the points returned | `skyline.account` ledger |
| 11 | Open Messages ([11](11-messages.jpg)) | Every notice, newest first; an opened message gives airports, dates and the deadline as the pages do | `skyline.notices.list` |
| 12 | Results at 375 px ([12](12-phone-results.jpg)) | One column, no sideways scroll | — |
| 13 | Book one more flight while its answer is lost, then open other flights ([13](13-unanswered.jpg)) | The page says the booking may or may not have been made and offers only to finish it or to check | Finish returns the one booking already made; the points are taken once |

The test goes on to cover what the pictures do not: the form's refusals, sorting and the non-stop filter, another day from the ribbon, seats sold to someone else appearing without a reload, a reload keeping travellers, seats and card, the filters on activity and fees, a flight reward listed with the minus sign the ledger gives it, a destination card filling the search form, the Photo credits page (every photograph with its author and licence), every address opened directly, Back and Forward, a booking request that never arrived (nothing is booked, and the flights are reviewed again), a booking that went through although the account could not be read right after it, and the read-only profile, which shows no Book, Change seats or Cancel.
