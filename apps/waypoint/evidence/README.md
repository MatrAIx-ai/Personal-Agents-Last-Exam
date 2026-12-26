# Waypoint Rewards GUI evidence

Review evidence for [#193](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/193), following [submission evidence](../../../docs/submission-evidence.md) section 1 and the [GUI standard](../../../docs/gui-standard.md). These files are not runtime assets and are not part of the App's media bundle. [Skyline Miles](../../skyline/evidence/README.md) and [Harbor Hotels](../../harbor/evidence/README.md) have their own.

## Original pages

Waypoint's original is a bank's card-rewards portal (Chase Ultimate Rewards' transfer-to-partners pages): the points balance, the list of travel partners with their rates, an amount page, a review page and the transfer history. Only layout and information are modeled; no text, logo, picture or code of the bank's is in Waypoint.

**Layout comparison: N/A.** Every page of the portal, the partner list included, is served only after signing in to a cardholder's account, and no account is used or created for this work. There is no public page of the same kind to pair, so no pair is measured; an alternative has to be agreed with the reviewer.

## Implementation run

- App: Waypoint Rewards 1.0.0 at the commit that adds this file, served by `node apps/waypoint/examples/gui-demo.cjs --port 4572` on the unmodified public Web Host (`runtime/web/server.cjs`) with `registry.points.json`.
- State: the dataset account `waypoint-grace` (Grace Lindqvist, synthetic) loaded through Core at 2027-01-04 08:30 Central. [`examples/gui-demo.json`](../examples/gui-demo.json) applies, as Infra, a 25% bonus to Harbor that is running, a 20% bonus to Skyline that is announced and 60,000 points combined from her household member, then sends 20,000 points to Harbor over the Agent's MCP tools, so one transfer is on its way.
- Browser: Google Chrome 158.0.8127.109 (headless) driven by Playwright 1.56.1, viewport 1280×800 and, for the last picture, 375×812. The browser's time zone is Pacific/Kiritimati, a day ahead of the program's clock, so a page that used the viewer's clock would show the wrong day. Pictures are the viewport, saved 960 px wide.
- The whole sequence is [`tests/browser.cjs`](../tests/browser.cjs): `node apps/waypoint/tests/browser.cjs` repeats it and writes its 55 checks to `.artifacts/waypoint/report.json`. Each write below is read back through the Agent's MCP tools; Infra events are applied by the test through Core on the same run.

## Ordered demonstration

| Step | Action on the page | Visible result | MCP readback |
| --- | --- | --- | --- |
| 1 | Open the access link ([01](01-overview.jpg)) | The balance, the points on their way, the bonus running and the one coming with their dates, each partner with its rate and member number | `waypoint.balance`, `waypoint.partners`, `waypoint.bonuses` |
| 2 | Choose a partner and type an amount ([02](02-amount.jpg)) | What the partner adds with the bonus and what is left; the amount is in the address | Nothing sent yet |
| 3 | Continue to the review and tick the box ([03](03-review.jpg)) | The transfer repeated; Transfer points is enabled only once the box is ticked | Nothing sent yet |
| 4 | Transfer points ([04](04-transfer-sent.jpg)) | The new transfer; the header shows the new balance | `waypoint.transfers.list`: one new transfer with the bonus; balance lower by the amount |
| 5 | The partner delivers (Infra) ([05](05-delivered.jpg)) | Delivered with its time, without a reload | `waypoint.transfers.get`: `delivered` |
| 6 | The partner does not accept another transfer (Infra) ([06](06-returned.jpg)) | Returned, with the reason, and the points back | `returned`; balance restored |
| 7 | Combine points with the household member ([07](07-combine-review.jpg)) | The member and what arrives | Then `waypoint.combine`: one combine, read back |
| 8 | Open Transfers ([08](08-transfers.jpg)) | Every transfer and combine, eight to a page, newest first; filters by status and destination | `waypoint.transfers.list` |
| 9 | Open Activity ([09](09-activity.jpg)) | Every ledger entry, twenty to a page, with filters by kind and year | `waypoint.balance` ledger |
| 10 | Open Bonuses ([10](10-offers.jpg)) | Available, Coming soon and Ended with counts | `waypoint.bonuses` |
| 11 | Overview at 375 px ([11](11-phone-overview.jpg)) | One column, no sideways scroll | — |

The test goes on to cover what the pictures do not: the amount's refusals, a bonus ending while the review is open (nothing is sent until the new amount is shown and confirmed again), a transfer refused because the balance was spent elsewhere, a bonus starting without a reload, every address opened directly, Back and Forward, a transfer whose answer is lost (confirming again finishes the same transfer, with one debit), a transfer that went through although the account could not be read right after it (it is reported as sent and not offered again), and the read-only profile, which shows no way to transfer or combine.
