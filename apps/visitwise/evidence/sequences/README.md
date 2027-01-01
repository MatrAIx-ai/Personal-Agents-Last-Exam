# Browser sequences

Written by the browser suite at commit `c9592b19ebec1b390c5e3edd00a1ddd6e8211507` (package sha256 `cb9447876e1dd97b911f70ab9bf33f6861092f30a5827553cf5f4d99bd839935`), on `seeds/default.json`; see [`../runs/README.md`](../runs/README.md#browser). Each folder is one workflow: numbered pictures and `steps.md`, which gives for every step the action, the App calls it made with their replies and, after a change, what a separate Agent connection read. A step without a picture is one by Infra or over MCP, or a check.

The pictures were made at 1600 × 1000 (the phone ones at 390 × 844) and saved as WebP, at most 1,200 px wide, to keep the folder small ([`../shrink-pictures.sh`](../shrink-pictures.sh)). Everybody in the household is invented. The clinicians are real; the visits with them, their open times and fees are not.

| Sequence | What happens | Steps | Pictures |
| :--- | :--- | ---: | ---: |
| [book-dependent](book-dependent/steps.md) | Hold and book for a dependent (Mia, booked by her guardian), the notice, and the Mail record | 10 | 9 |
| [cancel-free](cancel-free/steps.md) | Cancel a visit in time | 2 | 2 |
| [cancel-late-fee](cancel-late-fee/steps.md) | Cancel late: the fee is named first, then noted | 3 | 3 |
| [directories](directories/steps.md) | The nine directories, for Chicago | 4 | 4 |
| [duplicate-retry](duplicate-retry/steps.md) | The same booking sent twice: one appointment | 4 | 4 |
| [error-codes](error-codes/steps.md) | Booking errors: what the page shows for each, with the App’s real replies | 12 | 12 |
| [header-and-footer](header-and-footer/steps.md) | The header’s menus and the footer | 2 | 2 |
| [hold-expired](hold-expired/steps.md) | The 10-minute hold runs out: the page says so and offers to hold the time again, then it is booked | 6 | 5 |
| [independent-update](independent-update/steps.md) | Changes made elsewhere: slot.opened, slot.closed and an MCP write appear when the page reads again | 4 | 4 |
| [insurance](insurance/steps.md) | Insurance cards: add, edit, switch, end and remove | 4 | 4 |
| [log-in](log-in/steps.md) | Log out, an account page that asks to log in, and back in | 3 | 3 |
| [map-controls](map-controls/steps.md) | The map’s own controls: keys, shortcuts, terms, location and outside maps | 4 | 4 |
| [navigation](navigation/steps.md) | Every route by its address, deep links, back and forward, and a released hold | 5 | 5 |
| [not-available](not-available/steps.md) | What keeps its place and says that it is not available here | 5 | 5 |
| [not-found](not-found/steps.md) | Addresses of records that do not exist | 2 | 2 |
| [other-cities](other-cities/steps.md) | The same pages in New York, Chicago and Phoenix, each in its own time zone | 3 | 3 |
| [out-of-network-self-pay](out-of-network-self-pay/steps.md) | Out of network on the visit date, then self-pay | 4 | 4 |
| [phone](phone/steps.md) | The site at a phone’s width | 7 | 7 |
| [profile-availability](profile-availability/steps.md) | A profile: the sheet over the results, offices, plans, reviews and open times by office and week | 3 | 3 |
| [public-record-profile](public-record-profile/steps.md) | A clinician known from public records alone | 2 | 2 |
| [reschedule](reschedule/steps.md) | Move a visit to another time | 3 | 3 |
| [review](review/steps.md) | Review a finished visit, then edit the review | 3 | 3 |
| [search](search/steps.md) | Search: specialty, place and plan; the list and the map from one result; language, Saturday, sort and paging | 8 | 8 |
| [slot-taken](slot-taken/steps.md) | The held time is taken before booking: the three alternatives, then one is booked | 6 | 5 |
| [stale-two-tabs](stale-two-tabs/steps.md) | Two tabs: a stale booking and a stale save are refused, Reload and review recovers, and nothing is written twice | 7 | 7 |

[control-sweep/report.md](control-sweep/report.md): the controls of every kind of page: 1,151 actions, 0 failed, 26 controls disabled; accessibility failures: 0. [control-sweep/denials.json](control-sweep/denials.json): the management calls a page tried and the Host refused.
