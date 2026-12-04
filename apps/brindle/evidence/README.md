# Brindle Card GUI evidence

This is the GUI evidence index that [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) section 1 asks for. The GUI is the added scope posted on pull request #182 ("GUI scope"): three core workflows (read the bill and a statement; pay the bill, then cancel the payment; dispute a charge, then withdraw it), read-only pages (activity with filters, payments with autopay, notifications), and the listed error and empty states. Autopay, offers, points, closing and preferences stay MCP-only. The pages are described in [`gui/README.md`](../gui/README.md).

## What was run

| Item | Value |
| --- | --- |
| App | Brindle 1.0.0, Core API 1.2.0, the working tree of this pull request on top of commit `c8e8f2a` (local merge of `origin/main`) |
| Host | Public Web Host `runtime/web/server.cjs` (runtime 1.6.0), started by `examples/web.cjs` from a prepared copy of the package |
| Browser | Google Chrome 158 (headless) through Playwright 1.56.1, the repository's pinned version |
| Viewports | Desktop 1048 x 1739 (the viewport of the Chase captures) and mobile 390 x 844, both through the three core workflows and the read-only pages |
| Run and account | A fresh `sandbox` run per viewport with the delivered dataset loaded (`data/evaluation/seed.json`, 1,500 records), read at 31 December 2026, 23:00 (America/New_York); account `brindle-riley` (synthetic). A separate run for the error states, a run with an empty account (no statement, no activity), and a `scenario` run for the read-only checks. Browser time zone Asia/Tokyo, to show that the pages use the issuer's time zone |
| Date | 3 December 2026 |
| Test | `tests/browser.cjs`: **982 of 982 checks passed** ([report](reports/browser.json)), no unexpected browser error |

Reproduce from the repository root (after `npm ci`; a Chromium from `npx playwright install chromium`, or `BRINDLE_BROWSER_CHANNEL=chrome` for an installed Chrome):

```sh
node apps/brindle/tests/browser.cjs --report apps/brindle/evidence/reports/browser.json --evidence apps/brindle/evidence/gui
```

It is also `npm run test:browser` in the App folder. Without the Playwright package or a browser the script prints `SKIP` with the reason and exits with code 77. A full run takes about 8 minutes, because each run loads the delivered dataset.

The MCP readback in each sequence is a separate Agent MCP connection to the same run, not the page's connection. Each `mcp-readback-*.json` file holds the tool and the values it returned. The browser test also checks the text of every screenshot state for `null`, `undefined` and `NaN`, and that no two pictures of one sequence are the same file. The test does not compare a picture whose name ends in `after-reload` with the step before it, because a reload may rightly show the same page; in the committed evidence only `1-bill-and-statement/05-transaction-after-reload` equals its step before (see sequence 1). The test compares pictures inside one sequence folder only: `2-pay-and-cancel/03-panel-cancelled-nothing-written` is the same picture as `1-bill-and-statement/01-start-account`, which is the right result (the overview after Cancel is the overview). At 390 x 844 it also checks, after every page load and at every screenshot, that the page and every form control fit in the window.

## Reference screenshots

**Chase, measured live in a signed-in Chase session (the author's)** on 3 December 2026, in Chrome at a viewport of 1048 x 1739. Every text was replaced with X, x and 0 and every image was blurred before the screenshots were taken, so they hold no personal data. Details and the six pages are in [`layout/README.md`](layout/README.md); the masked pictures are in the [layout report](layout/report/index.html). The raw captures stay outside this repository. Brindle copies no Chase logo, colour, picture or text.

| Chase page (masked) | Matching Brindle page | Workflow |
| --- | --- | --- |
| Accounts overview | `/account` | 1 bill |
| Statements and documents | `/statements` | 1 statement |
| Transaction details (a pending charge) | `/activity/:transaction_id` | 1 transaction, 3 dispute start |
| Pay card panel over the overview (not scored: the capture measured the page under the panel) | `/account/pay` | 2 pay |
| Payment activity | `/payments` | 2 pay, payments page |
| Report a problem, first step | `/activity/:transaction_id/dispute` | 3 dispute |

**Not measured (N/A), with the reason for each:**

- Statement page `/statements/:statement_id`: on Chase a statement opens as a document file from the list (the list rows have view and download icons), not as a page, so there is no page to measure.
- Report a problem, second step `/activity/:transaction_id/dispute/details`: not captured yet. The author measured the first step only; the second step can be opened in the same session without submitting.
- Payment details `/payments/:payment_id` and dispute details `/disputes/:dispute_id`: not captured yet. Chase's payment activity shows details inside the list row, and opening a dispute's details needs a real dispute on the author's account.
- Activity `/activity` and notices `/notifications`: not captured yet; they are read-only pages outside the three core workflows.
- Pay card panel at the narrow width: not captured. The desktop capture of the panel measured only the overview under it, so a narrow capture would not give a score either; the Brindle panel at 390 x 844 is `gui/mobile/2-pay-and-cancel/01-start-pay-panel.jpg`.
- Cancel payment and Withdraw dispute confirmations: Brindle uses a confirmation dialog. Chase was not captured for these steps, so the dialog is an intended difference, not a measured match.
- **Narrow-window pairs.** Chase was also captured in a narrow window. Chrome's smallest window width is about 440 px, so the pairs use 440 x 963 (443 x 963 for the overview), not 390 x 844; Chase already shows its narrow layout there. Report a problem, first step, is not scored at this width: the narrow Chase page has no structure the measure can score (no content column, card grid or list), so the two pictures are shown side by side instead. The Pay card panel was not captured at this width. The Brindle 390 x 844 screenshots are below.

**Chase help pages named in the scope (qualitative, not scored).** They show official demo videos with sample data. They are linked here; no frame from them is in this repository.

| Help page | Matching Brindle pages |
| --- | --- |
| [Report a transaction](https://www.chase.com/digital/customer-service/helpful-tips/credit-cards/desktop/report-transaction) | `/activity/:transaction_id`, `/activity/:transaction_id/dispute`, `/activity/:transaction_id/dispute/details` |
| [Schedule a payment](https://www.chase.com/digital/customer-service/helpful-tips/credit-cards/mobile/schedule-payment) | `/account/pay`, `/payments/:payment_id` |
| [How to read a credit card statement](https://www.chase.com/personal/credit-cards/education/basics/how-to-read-understand-credit-card-statement) | `/statements/:statement_id` |

## Layout comparison

[Report](layout/report/index.html) (open from a checkout), [scores](layout/layout-compare.txt), [setup and commands](layout/README.md). Desktop 1048 x 1739: **5 of 5 pairs scored, average 0.86, pass.** The Pay card panel is shown side by side but not scored. Narrow window 440 x 963: **4 of 4 pairs scored, average 0.88, pass** ([narrow report](layout/mobile/report/index.html)): account 0.88, statements 0.90, transaction 0.87, payments 0.89; Report a problem step 1 unscored (pictures side by side).

| Pair | Brindle | Chase | Layout | Intentional differences |
| --- | --- | --- | --- | --- |
| Accounts overview | `/account` | Accounts overview | 1.00 | One card (the App has one card per account); side cards for the latest statement, disputes, points and notices, all read from the App |
| Statements | `/statements` | Statements and documents | 0.83 | The left rail holds only the documents Brindle has: Statements, Payment activity and Notices. Rail text counts in the content column (content start 5%) |
| Transaction details | `/activity/txn-1387` (pending) | Transaction details (pending) | 0.79 | Brindle adds the recovery summary, the related refunds and credits, the disputes on the charge and the history, which the scope asks for. Cells per row 0% (label and value rows) |
| Pay card panel | `/account/pay` | Pay card panel | Not scored: the Chase facts measure the overview under the panel, so a score would repeat `account`. [Qualitative pair](layout/README.md#pay-card-panel-not-scored) | The panel has its own route, so a reload keeps it open. The bank accounts are the labels already used by the account's payments and autopay (a bank account is a label, `app.json` limitations) |
| Payment activity | `/payments` | Payment activity | 1.00 | Autopay is shown read only above the list (autopay changes are MCP-only) |
| Report a problem, step 1 | `/activity/txn-1365/dispute` | Report a problem, step 1 | 0.67 | 8 reasons (the App's dispute reasons) instead of Chase's 7, and a line naming the charge. Chase has fewer than 12 pieces of text, so the measure gives it no content column (content 0%) |
| Statement page, dispute step 2, payment and dispute details, activity, notices | `/statements/:id`, `/activity/:id/dispute/details`, `/payments/:id`, `/disputes/:id`, `/activity`, `/notifications` | none captured | N/A | See above |

Other intentional differences:

- **Result pages.** After Schedule payment, Brindle opens the new payment's own page (`/payments/:payment_id`), so the result can be reloaded and cancelled there. The same holds for a new dispute (`/disputes/:dispute_id`).
- **No file upload in a dispute.** Brindle has no attachments, as the scope says.
- **No currency sign.** The plan and the data name no currency, so amounts show two decimals only, as in the App's notification text.
- **Disputes have their own list page** (`/disputes`), beside the start from the transaction, so that the status of each dispute is one click away.

## Ordered sequences

Each step names the control used, the expected result and what was observed. All steps were observed as expected; the browser test fails on any difference. Screenshots: `gui/desktop/<workflow>/` and `gui/mobile/<workflow>/`, the same steps in both. Each mobile picture is scrolled to the element that changed.

### 1. Read the bill and a statement

Screenshots: [desktop](gui/desktop/1-bill-and-statement/), [mobile](gui/mobile/1-bill-and-statement/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-account` | Open `/account` | Current balance 4,473.82, pending charges 118.85, available credit 4,407.33, payment due Jan 22, 2027, minimum 593.41, last statement balance 4,340.95, the flag "annual fee is still refundable" (`fee_refund_open`), card art and a merchant picture on each row |
| Statement | `02-latest-statement` | Latest statement card, its arrow | The December 2026 statement: balance, minimum, due Jan 22, 2027, 5:00 PM, and one row for each of its transactions |
| List | `03-statements-list` | Open `/statements` | One row for each 2026 statement |
| Transaction | `04-transaction-with-refund` | October 2026 statement, then the Brightcart charge of 114.29 | The related refund of 114.29 is listed; recovery: refunded for good 114.29, net charge 0.00 |
| Reload | `05-transaction-after-reload` | Reload | The same page text. This picture is the same as `04` by design: nothing on this page changes on a reload, and the test compares the page text |
| MCP | `mcp-readback.json` | `brindle.account.get`, `statements.get`, `transactions.get` | The same balance, pending total, available credit, latest statement, flags, related refund `txn-1273` and recovery |

### 2. Pay the bill, then cancel the payment

Screenshots: [desktop](gui/desktop/2-pay-and-cancel/), [mobile](gui/mobile/2-pay-and-cancel/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-pay-panel` | Pay card on `/account` | The panel opens over the overview at `/account/pay`, with the three amounts of `payment_options` (593.41, 4,340.95, 4,473.82), Other amount, Pay from and Payment date; nothing chosen |
| Cancel the panel | `02-filled-then-cancel`, `03-panel-cancelled-nothing-written` | Minimum payment and Jan 6, 2027, then Cancel | The panel closes and the overview shows again. MCP `payments.list` has the same number of payments and the run version is the same before and after (`mcp-readback-panel-cancel.json`): nothing was written |
| Action | `04-filled` | Pay card again; Statement balance, Checking ending 2087, Jan 8, 2027 | Filled |
| Result | `05-scheduled` | Schedule payment | The new payment's page reads Scheduled, 4,340.95, Jan 8, 2027. Back returns to the overview, not to the filled form, and Forward returns to the payment. On desktop the first reply is dropped on purpose: the page retries once with the same request ID, and exactly one payment is stored |
| Reload | `06-scheduled-after-reload` | Reload | Still Scheduled, with Cancel payment (the success note is gone) |
| MCP | `mcp-readback-scheduled.json` | `brindle.payments.list` | `pay-0032`: `scheduled`, 4340.95, `statement_balance`, `pay_on` 2027-01-08 |
| Keep | `07-cancel-dialog-before-keep`, `08-kept-nothing-written` | Cancel payment, then Keep payment | The dialog closes and the page says "Closed. Nothing was changed from this page."; the payment still reads Scheduled. MCP `payments.list` still reads `scheduled` and the run version is the same before and after (`mcp-readback-keep-payment.json`): nothing was written |
| Cancel | `09-cancelled` | Cancel payment (the same dialog as `07`), then confirm | The payment details page reads Cancelled. The test then opens the payment activity and checks that the row reads Cancelled |
| Reload | `10-cancelled-after-reload` | Reload | Still Cancelled; no Cancel button |
| MCP | `mcp-readback-cancelled.json` | `brindle.payments.list` | `cancelled`, with `cancelled_at` |

### 3. Dispute a charge, then withdraw it

Screenshots: [desktop](gui/desktop/3-dispute-and-withdraw/), [mobile](gui/mobile/3-dispute-and-withdraw/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-transaction` | Open the Pier Nine Grill charge of 108.16 | Report a problem, and the last day to dispute (60 days after it posted) |
| Step 1 | `02-step-1-reasons` | Report a problem | Eight reasons as radio options, nothing chosen; Next with nothing chosen asks for a choice |
| Step 2 | `03-step-2-details` | "I was charged a different amount", Next; amount 20, a note | The second step keeps the reason in its address and shows the net charge limit |
| Result | `04-opened` | Submit dispute | The new dispute's page reads Open |
| Reload | `05-opened-after-reload` | Reload | Still Open, with its history and no temporary credit yet |
| Keep | `06-withdraw-dialog-before-keep`, `07-kept-nothing-written` | Withdraw dispute, then Keep dispute | The dialog closes and the page says "Closed. Nothing was changed from this page."; the dispute still reads Open. MCP `disputes.get` still reads `open` and the run version is the same before and after (`mcp-readback-keep-dispute.json`): nothing was written |
| Issuer event | `08-temporary-credit-after-issuer-event` | Infra applies `dispute.updated` with a temporary credit of 20.00, then reload | "Temporary credit on your account 20.00" and the issuer's history line; the charge page shows the temporary credit in its recovery summary |
| Withdraw | `09-withdrawn` | Withdraw dispute, a reason, confirm | Withdrawn; the temporary credit of 20.00 stays until the issuer takes it back |
| Reload | `10-withdrawn-after-reload` | Reload | Still Withdrawn; no Withdraw button |
| MCP | `mcp-readback-dsp-0009.json` | `brindle.disputes.get` | `withdrawn`, 20, `wrong_amount`, `outstanding` 20, history open, open (with credit `txn-1390`), withdrawn |

### 4. Error states (desktop)

Screenshots: [desktop](gui/desktop/4-errors/). Each failed write leaves the data unchanged (checked through `env.snapshot`).

| Screenshot | Action | Expected and observed |
| --- | --- | --- |
| `01-pay-invalid-window` | Pay with the date Dec 30, 2026 | "Check the payment date." with the App message (`invalid_window`), under the date field |
| `02-pay-over-balance` | Other amount 5,000.00 | "The amount is too high." (`over_balance`), under the amounts |
| `03-pay-field-checks` | Other amount `0.001`, `10.005`, `0`, `-5`, `abc`, empty, `100000001`, and an empty date | The page refuses each one in plain words under its field, before any request (the limits of the `payments.schedule` input schema: at least 0.01, two decimals, at most 100,000,000.00, a real date); nothing is written |
| `04-pay-stale-version` | A separate MCP write while the panel is open, then Schedule | "Someone changed this first. Your account changed after this page opened, so nothing was saved." (`stale_version`) |
| `05-pay-nothing-due` | Pay the statement balance today (it posts at once and reads Paid), then try it again | The panel shows the statement balance as 0.00 (paid); "Nothing is due." (`nothing_due`) |
| `06-cancel-invalid-state` | Cancel a payment that MCP cancelled while the dialog was open | "This changed meanwhile." (`invalid_state`) |
| `07-dispute-not-disputable` | Dispute a pending charge | "This charge cannot be disputed." (`not_disputable`) |
| `08-dispute-over-net` | Dispute 500.00 of a 108.16 charge | "The amount is too high." with the net charge (`over_net`), under the amount. The page also refuses `0.005`, `0`, `-1`, `abc` and an empty amount in plain words, and an empty note under the note box |
| `09-dispute-already-disputed` | Dispute a charge with an open dispute (its page hides Report a problem) | "Already disputed." (`already_disputed`) |
| `10-dispute-too-late` | Dispute a charge that posted more than 60 days ago (its page says when the time ended and hides Report a problem) | "Too late." (`too_late`) |
| `11-dispute-stale-version` | A separate MCP write while the dispute form is open | "Someone changed this first." in plain words (`stale_version`) |
| `12-withdraw-invalid-state` | Withdraw a dispute that MCP withdrew while the dialog was open | "This changed meanwhile." (`invalid_state`) |
| `13-not-found` | Unknown transaction, payment, dispute, statement and address | "... not found" pages (`not_found`) |
| `14-cancel-too-late` | Schedule for Jan 2, 2027; Infra moves the clock to Jan 2, 00:30; Cancel on the open page | "Too late." (`too_late`); after a reload the payment reads Paid, with no Cancel button |
| any | A value the input schema refuses that the page did not catch | One plain sentence ("One of the values is not allowed, so nothing was saved."), never the Core message |

The error run also checks every filter (activity period, type, status and merchant; statements year; payments year and status; disputes status; notices kind), Back after a filter, the fold of the statements group, Print and Escape on the pay panel.

### 5. Other pages (read only)

Screenshots: [desktop](gui/desktop/5-other-pages/), [mobile](gui/mobile/5-other-pages/). Activity with filters (a filtered view of the 2025 refunds, compared with `transactions.list` of the same window and kind), payment activity with autopay (every payment of `payments.list`; the Returned filter), disputes (every dispute of `disputes.list`), notices (every notification, newest first, with record IDs shown by name).

### 6. Empty account and 7. read-only run

- [Empty account](gui/desktop/6-empty/): a seed with no statement and no history. The overview shows "No statement yet" and no activity; paying the minimum gives "No statement yet." (`no_statement`); activity, payments, disputes, statements and notices show their empty states.
- [Read-only `scenario` run](gui/desktop/7-read-only/): a read-only note; Pay card, Schedule payment, Cancel payment, Report a problem and Withdraw dispute are hidden; a direct visit of `/account/pay` or a dispute route says the action is off; a direct write request is refused by the Host with 403, and the payment is unchanged.

### Interaction check

At both viewports the test opens 11 pages and clicks their links (up to two links of each kind per page, for example two transaction rows): each opens its page, Back and Forward return to the same page, and a direct visit gives the same page. No page shows a record ID, an enum name, an ISO date, `null`, `undefined` or `NaN`, and no page scrolls sideways. At 390 x 844 the navigation folds behind Menu, and table cells keep their labels. In every form and dialog an error clears as soon as the input changes (checked for the pay date, the dispute reason, the dispute amount and the withdraw dialog), and `stale_version` is shown in plain words. The list of links is in the [report](reports/browser.json) (`interaction`). Expected console notes: the dropped Schedule reply (`net::ERR_FAILED`) and the forced write in the scenario run (403).
