# Seatline · December 28 review

I reproduced all four `duplicate_records` failures on [9693e55](https://github.com/genglinliu/Personal-Agents-Last-Exam/commit/9693e55fefb74ee56af42eb6eede5c513c1086e6). I kept the rejection rule and the virtual clock fixed. After the fix I could release the same seats twice, cancel both invitations and both return requests, and buy the same seats after payment of the refunds.

The numbers below follow [the review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45#issuecomment-8143116582). [Browser results](checks.json) include the observed amounts, states, click coordinates, scroll positions and dates. [Playwright](../../../../apps/seatline/tests/browser-review.cjs) runs the public Web Host. A separate Agent client reads the outcomes, and only the Infra client sets the clock, loads scenes or supplies organizer and recipient decisions.

## Actions

1. **Same action twice.** I added a sequence to new holds, invitations and returns. Earlier seeds still load. The [Core tests](../../../../apps/seatline/tests/runtime.test.cjs#L129-L184) reject acceptance after each A12 cancellation. Alex keeps A12 after both return requests are cancelled. [In Chrome](../../../../apps/seatline/tests/browser-review.cjs#L129-L161), P1-7 and P1-8 end up released twice for Die Zauberflöte. For Max und Moritz the ledger reads €220 charged, €105 refunded twice and €220 charged again. The €900 opening balance ends at €670, including €10 in retained fees.
2. **Second press.** A transition protects the same pointer position for 850 ms. The [430 × 932 test](../../../../apps/seatline/tests/browser-review.cjs#L100-L122) taps 600 ms apart. If the old button is still present, the test waits for the new screen and taps again 600 ms after it appears. It checks the actual control under the pointer. [Both invitations](invitations.png) stay pending. The second tap over Confirm purchase creates no order.
3. **Unrelated changes.** After a stale response, the page reads the workspace, compares the affected records and retries once if they still match. I moved time forward a minute before holding, reviewing Jo’s transfer, sending it, confirming a purchase and reviewing and requesting a refund. Jo remained selected. A [changed price](price-change.png) still requires another review. The previous HK$595 and current HK$135 are shown before any charge.
4. **Programme.** After closing the first review I ticked Printed programme and reopened the hold. The [new review](programme.png) and order both include €6, making €240 in total.
5. **Age on held seats.** The [Chicago hold](held-ages.png) came from MCP. After reload, I entered 34 and 22 and reopened the review after another reload. The order stored both ages in seat order. The [second test](../../../../apps/seatline/tests/browser-review.cjs#L302-L321) drops the connection between the hold and preview, reloads and continues with P1-9.
6. **Seat edits.** [Adding P1-8](../../../../apps/seatline/tests/browser-review.cjs#L271-L282) leaves 34 on P1-7. Reducing the quantity removes only the second age. All events followed by browser Back restores both selected seats and the surviving age.

## Interaction

7. **Polling and focus.** I delayed workspace reads by 350 ms. [The browser test](../../../../apps/seatline/tests/browser-review.cjs#L202-L236) observed zero content replacements on unchanged reads in My tickets, Transfers and Refunds. It opened and closed View ticket 24 times in 24 attempts. It also checked focus after Refresh, Browse and the programme checkbox.
8. **Visible results.** The [age warning](ages.png) sits by the input. [Confirmation](confirmation.png) and [refusal](refusal.png) remain visible past a polling interval. A purchase and a refund requested from the bottom order both open at scroll position zero. The refund started 1,176 px down the page.
9. **Failed navigation.** I took Chicago offline, pressed My tickets, reconnected and toggled a seat. The [route and selection](../../../../apps/seatline/tests/browser-review.cjs#L283-L292) stayed on Chicago. A [failed map request](../../../../apps/seatline/tests/browser-review.cjs#L442-L448) also left all six Discover cards in place.
10. **List position.** [Past event 31](../../../../apps/seatline/tests/browser-review.cjs#L256-L270) returns to scroll position 12,936 px with browser Back and All events.
11. **Lost replies.** The page asks the user to check the connection. I also [dropped five replies after commit](../../../../apps/seatline/tests/browser-review.cjs#L420-L460). Each retry sent the same request ID and version, and Core returned the original receipt. One hold, one charge, one cancelled transfer and one refund request remained.

## States and dates

12. **Discover.** [Postponed](postponed.png), cancelled and moved performances lose the sales link, price and promotion. [Your tickets](../../../../apps/seatline/tests/browser-review.cjs#L323-L346) shows the organizer status and one ticket after A12 changes hands. A separate paid refund also reduces the count to one.
13. **Entry.** Three days after the show, [the list](past-wallet.png) and pass say Past event. I also checked the cancelled list and pass. Neither scenario offers Request return. The existing [cancelled ticket test](../../../../apps/seatline/tests/browser.cjs#L69-L98) still exercises a permitted refund.
14. **Year.** [Activity](checks.json) distinguishes October 22, 2025 and October 22, 2026 in the history fixture. The new invitation on that fixture shows 2026.

## Layout and wording

15. **390 px.** The [HK$595.00 amount](rejected-refund.png) and [Vienna legend labels](legend.png) each occupy one line. The [programme](wallet-programme.png) and [venue notice](new-hall.png) have 16 px on both sides.
16. **Controls and text.** Cancel return request withdraws a request. Pending invitations suppress conflicting refunds and pending returns suppress another request. A [rejected refund](rejected-refund.png) ends at Rejected, following Requested. [Empty ages, 130 and 34.5](ages.png) all require whole years from 16 to 120 before a hold. [Revoked permission](refusal.png) explains who can renew it. The matinee face value moves from $90 to $96 as a single price, with $101 on the seat including fees. When December 5 passes, Date resets to All and five events remain. Both [venue queries](../../../../apps/seatline/tests/browser-review.cjs#L246-L255) return the same upcoming IDs in the GUI and MCP with mixed case and extra spaces.

## Scope and reproduction

The approved proposal and collected listings are unchanged. The [default](minimal-counts.json), [history](history-counts.json) and [postponed](postponed-counts.json) imports contain 173, 315 and 183 records. Each includes 63 scheduled performances across all 24 months of 2025–26. The history fixture has 17 distinct days of account activity. [Sources and assumptions](../../../../apps/seatline/PROVENANCE.md) distinguish the listings from synthetic purchases and decisions. I checked the local fixtures and did not recollect the source pages.

[Two signed-out layout comparisons](../../../../apps/seatline/evidence/layout/README.md) average 0.6763 against the December 10 Ticketmaster captures. They cover discovery and the unselected seat map at different venues. The wallet, checkout, invitations and refunds above are local Seatline checks. They use no real accounts, tickets or payments.

From the PR root, with [Seatline prerequisites](../../../../apps/seatline/README.md), Node 22.22.0, Playwright 1.56.1 and Chrome 159, run the following.

```sh
mkdir -p .artifacts/dec28
node runtime/cli.cjs verify --app apps/seatline --output .artifacts/dec28/public.json
cd apps/seatline
export SEATLINE_ARTIFACT_DIR=../../.artifacts/dec28
export PLAYWRIGHT_CHANNEL=chrome
node --test tests/*.test.cjs
node examples/run.cjs
node examples/run-connected.cjs
node tests/browser.cjs
node tests/browser-matinee.cjs
node tests/browser-review.cjs
for scene in minimal history postponed; do
  node scripts/count-dates.cjs "fixtures/$scene.json"
done
```

[61 verifier checks](public.json), [47 tests](tests.tap), [the transfer example](example.json), [seven Mail and Calendar checks](connected.json), [21 browser checks](report.json), [the mobile matinee](readback.json) and [all 16 review items](checks.json) passed locally. The verifier and both browser reports with package hashes identify the same App. Infra review of the registration and evidence remains open.
