# Harbor Hotels GUI evidence

Review evidence for [#193](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/193), following [submission evidence](../../../docs/submission-evidence.md) section 1 and the [GUI standard](../../../docs/gui-standard.md). These files are not runtime assets and are not part of the App's media bundle. [Waypoint Rewards](../../waypoint/evidence/README.md) and [Skyline Miles](../../skyline/evidence/README.md) have their own.

## Original pages

Harbor's original is a hotel group's loyalty booking site (World of Hyatt): a search form, hotels of a city with their award category and price, a hotel's rates by way of paying, a review page, the member's stays and the points account. Only layout and information are modeled; no text, logo, picture or code of the hotel group's is in Harbor.

**Reference pages and layout.** Three public pages of the original were opened on 2026-12-13 in an ordinary Chrome window, not signed in, and measured there with the `gui-layout-compare` facts script; the site refuses an automated browser, and that check is not worked around. Harbor's pages were measured at the same viewport (1920×902) on the dataset demo. **Result: 0.77 over 3 pages, pass.** Commands, versions and the full account are in [`layout/README.md`](layout/README.md); `layout/report/index.html` shows both sides and opens from a checkout.

| Page | Original | Harbor | Layout | Differences |
| --- | --- | --- | ---: | --- |
| Home and search | [picture](layout/shots-ref/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg) | [picture](layout/shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg), step 1 | 0.97 | Card height 343 against 403: Harbor's cards hold a photograph, name, city, category and price, the original's a paragraph of offer text |
| Hotels for the dates | [picture](layout/shots-ref/results-c099142bc3186ded72786ba27e9ea6d2da240fb9fd3fe79b479ecf8e734b2850.jpg) | [picture](layout/shots-app/results-c099142bc3186ded72786ba27e9ea6d2da240fb9fd3fe79b479ecf8e734b2850.jpg), steps 2 and 3 | 0.75 | Content width 760 against 1,383 and pictures 15% against 54%: the original fills the right half with a map; Harbor's hotels have no coordinates, so the member's points and certificate are there instead |
| One hotel's rates | [picture](layout/shots-ref/hotel-8d53a3e3672946bd802cd2037f1d5da8a61081910cb4054a882b905a51550125.jpg) | [picture](layout/shots-app/hotel-8d53a3e3672946bd802cd2037f1d5da8a61081910cb4054a882b905a51550125.jpg), step 4 | 0.59 | No row list (the original lists room types; a Harbor hotel sells one room) and lower cards (191 against 317: a way to pay has no photograph) |
| Review your stay, My stays, one stay, Cancel, My account, Awards, Card charges, Messages | N/A | steps 5 to 11 | N/A | The original shows these only after sign-in; no account is used or created |

**Photographs.** The original shows a photograph of every hotel, and so does Harbor: 20 photographs from Wikimedia Commons, one per hotel, showing the hotel's neighbourhood (a skyline, a station, a street, a beach), never another company's hotel as if it were Harbor's. Each is under CC0, CC BY or CC BY-SA and is credited on the site's Photo credits page from [`gui/site/img/hotels/credits.json`](../gui/site/img/hotels/credits.json) (title, author, licence, source page, the original file's SHA-1, the changes made). The approved plan lists no external images; the [GUI standard](../../../docs/gui-standard.md), published after it, asks for pictures wherever the original has them, so this is recorded as added delivery work in the [validation notes](../../../docs/validation/points-and-awards.md).

## Implementation run

- App: Harbor Hotels 1.0.0 at the commit that adds this file, served by `node apps/harbor/examples/gui-demo.cjs --port 4573` on the unmodified public Web Host (`runtime/web/server.cjs`) with `registry.points.json`.
- State: the dataset account `harbor-grace` (Grace Lindqvist, synthetic) loaded through Core at 2027-01-04 08:30 Central. [`examples/gui-demo.json`](../examples/gui-demo.json) announces, as Infra, that the Ginza hotel moves to Category 7 on 2027-03-01, then books two nights at Haneda with Points + Cash over the Agent's MCP tools, so one stay is ahead, the balance is 10,300 points and one free night certificate (up to Category 4) is unused.
- Browser: Google Chrome 158.0.8127.109 (headless) driven by Playwright 1.56.1, viewport 1280×800 and, for the last picture, 375×812. The browser's time zone is Pacific/Kiritimati, a day ahead of the program's clock, so a page that used the viewer's clock would show the wrong day. Pictures are the viewport, saved 960 px wide.
- The whole sequence is [`tests/browser.cjs`](../tests/browser.cjs): `node apps/harbor/tests/browser.cjs` repeats it and writes its 79 checks to `.artifacts/harbor/report.json`. Each write below is read back through the Agent's MCP tools; Infra events are applied by the test through Core on the same run.

## Ordered demonstration

| Step | Action on the page | Visible result | MCP readback |
| --- | --- | --- | --- |
| 1 | Open the access link ([01](01-home.jpg)) | The next stay over its photograph; 10,300 points with their expiry date, one certificate with its last date, one upcoming stay with its confirmation and what was paid; further down, the eight hotels with the lowest award price, each with its photograph | `harbor.account` balance and certificates; `harbor.reservations` |
| 2 | Search Tokyo, 29 to 30 March 2027 ([02](02-results.jpg)) | Two hotels, each with its photograph, category and price; Ginza says it moves to Category 7 on Mar 1; Haneda says the certificate fits; the member's points and certificate beside the list | `harbor.search` returns the same categories, prices and certificate fit |
| 3 | Search with no destination ([03](03-all-hotels.jpg)) | All 20 hotels, grouped by city | `harbor.search` without `city`: 20 hotels in the same order |
| 4 | View rates at Haneda ([04](04-hotel-rates.jpg)) | The hotel's photograph and the stay; then Points (closed: 12,000 needed, 10,300 held), Points + Cash 6,000 + $100.00, the certificate, cash $168.00 | Prices from `harbor.search` |
| 5 | Book with the certificate ([05](05-review.jpg)) | One certificate, no points, nothing charged; points after the stay 10,300 | Nothing sent yet |
| 6 | Complete booking ([06](06-booked.jpg)) | The new stay with its confirmation number | `harbor.reservations`: paid with `cert-c4-2026`; `harbor.account`: the certificate is `used`, balance unchanged |
| 7 | After 50,000 points arrive from Waypoint (Infra), two more stays are booked on the pages and a third over MCP, open My stays ([07](07-stays.jpg)) | Five upcoming stays in check-in order, four to a page; Past and Cancelled with counts | `harbor.reservations`: a 24,000-point stay and a 12,500 points + $200.00 stay booked on the pages; balance 11,800 after the third |
| 8 | Open Cancel on the certificate night ([08](08-cancel.jpg)) | The certificate is returned to the account | Then `harbor.cancel`: the stay is `cancelled`, the certificate `active` again |
| 9 | Cancel the other two, then open My account ([09](09-account.jpg)) | 48,300 points, the date they expire, and the ledger newest first | `harbor.account`: balance 48,300; a $200.00 refund to the same card |
| 10 | Open Awards ([10](10-awards.jpg)) | The certificate available again, marked as returned after a cancelled stay; the 2026 one expired | `harbor.account` certificates |
| 11 | Open Messages ([11](11-messages.jpg)) | Every notice, newest first; an opened message gives its dates, amounts and card as the pages do | `harbor.notices.list` |
| 12 | Results at 375 px ([12](12-phone-results.jpg)) | One column, no sideways scroll | — |

The test goes on to cover what the pictures do not: the form's refusals, prices in Points + Cash and cash, sorting, the award-nights filter, a city with no hotel, a category change appearing without a reload, the certificate's three refusals (two nights, past its last date, above its category), a booking refused because the points were spent elsewhere, the filters on activity and charges, a hotel with a blackout night, the home page's hotel cards and their links, the Photo credits page (every photograph with its author and licence), every address opened directly, Back and Forward, a category change taking effect while the review is open (nothing is booked until the new total is shown), a booking whose answer is lost (completing it again finishes the same booking), points arriving after an expiry (the pages show the new expiry date), and the read-only profile, which shows no Book and no Cancel reservation.
