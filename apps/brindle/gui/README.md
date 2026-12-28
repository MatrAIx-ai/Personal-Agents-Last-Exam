# Brindle Card web pages

These are the business pages of Brindle Card for one cardholder (the account holder of the run). They are plain HTML, CSS and JavaScript modules with no build step. The public Web Host (`runtime/web/server.cjs`) serves them and connects them to the App's Agent tools. Nothing is stored in the browser: every page reads the App run again, and every change is an Agent tool call.

The layout follows the Chase credit card account on chase.com: an account overview with the card summary and recent transactions, a Pay card panel that opens over the overview, transaction details, a "Report a problem" step page with the possible issues, statements and payment activity with a left rail. Brindle keeps its own name, colours, icons, card art and synthetic data, and it copies no branding or pictures.

## Start

From the repository root:

```sh
node apps/brindle/examples/web.cjs --data evaluation   # the delivered 2025 to 2026 dataset, read at 31 December 2026, 23:00
node apps/brindle/examples/web.cjs                     # the small fixture, read at 5 December 2026, 10:00
node apps/brindle/examples/web.cjs --data evaluation --profile scenario   # read-only run
```

Open the access link that it prints. Node 18 or newer is enough; no install is needed. A new `--run` name gives a fresh run.

## Pages and routes

| Route | Page | Tools it calls |
| --- | --- | --- |
| `/account` | Account overview: the card summary (current balance, credit limit, pending charges, payment due date, minimum payment, last statement balance, available credit, a credit-use bar, the flags and the autopay line), recent transactions, and side cards for the latest statement, disputes, points and notices | `account.get`, `transactions.list`, `payments.list`, `disputes.list`, `notifications.list`, `rewards.get` |
| `/account/pay` | Pay card panel over the overview: minimum payment, statement balance, current balance or another amount; the bank account; the payment date | `account.get`, `payments.list`, `payments.schedule` |
| `/activity` | Activity with filters: period (since the last statement, each statement period, a year), type, status and merchant; a bar of posted purchases by category | `statements.list`, `transactions.list` |
| `/activity/:transaction_id` | Transaction details: amount, dates, merchant, status, the related refunds and credits, the recovery summary, the disputes on the charge, the history and Report a problem | `transactions.get` |
| `/activity/:transaction_id/dispute` | Report a problem, first step: the possible issues as radio options, then Next | `transactions.get` |
| `/activity/:transaction_id/dispute/details?reason=` | Report a problem, second step: the amount (up to the net charge) and a note, then Submit dispute | `transactions.get`, `disputes.open` |
| `/statements` | Statements and documents: a year, then one row for each statement with its balance, due date and what is paid | `statements.list` |
| `/statements/:statement_id` | One statement: billing period, balance, minimum, due date, paid toward it, purchases by category, its payments and its activity | `statements.list`, `statements.get`, `transactions.list` |
| `/payments` | Payment activity with a left rail, filters by year and status, and the autopay setting (read only) | `payments.list` |
| `/payments/:payment_id` | Payment details with its history and Cancel payment | `payments.list`, `statements.list`, `payments.cancel` |
| `/disputes` | Disputes with a status filter (read only list) | `disputes.list` |
| `/disputes/:dispute_id` | Dispute details: state, reason, note, the temporary credit on the account, the history and Withdraw dispute | `disputes.get`, `disputes.withdraw` |
| `/notifications` | Notices and alerts, newest first, with a filter by kind and a link to the record of each notice (read only) | `notifications.list`, `statements.list` |

Every page also reads `account.get` for the card name, the issuer's time zone and the clock. Dates and times use the issuer's time zone (America/New_York), not the browser's. Amounts show two decimals with no currency sign, as in the App's own notification text. Notice text names records by their IDs; the page shows them by name instead (for example "the December 2026 statement"), and the stored text is unchanged.

## Shared state and writes

- Before any request, a form checks its fields against the tool's input schema (an amount of at least 0.01 with at most two decimals and at most 100,000,000.00, a real payment date, a note) and shows a plain message under the field. An App error that belongs to a field (for example `over_balance` or `over_net`) also shows under that field. Errors clear as soon as the input changes.
- A form (Pay card, Report a problem) keeps the version that was current when it opened. If the run changed meanwhile, the App answers `stale_version` and the page shows the conflict; nothing is written.
- Cancel payment and Withdraw dispute ask for a confirmation (Keep closes it and writes nothing), then read the current version and send it. So the App's own checks answer when the record changed meanwhile (`invalid_state`) or the payment day has started (`too_late`).
- After Schedule payment or Submit dispute, the form's page is replaced in the browser history by the new record's page, so Back does not reopen a filled form.
- A write keeps its `request_id` until it is confirmed. A lost reply is retried once with the same request, so the effect happens once.
- The page shows every App error with its message: `invalid_window`, `over_balance`, `no_statement` and `nothing_due` for a payment, `too_late` and `invalid_state` for a cancel, `not_disputable`, `over_net`, `already_disputed` and `too_late` for a dispute, and `not_found` for an unknown record.
- The clock moves only in the Infra process (`env.advance_time` and events), never in the page. A reload shows the new state.
- In a `scenario` run the Host lists only the read tools. The page then hides Pay card, Schedule payment, Cancel payment, Report a problem and Withdraw dispute, and shows a read-only note. The Host also refuses a direct write request.

## Not in the pages

Autopay (`autopay.set`), offers (`offers.accept`, `offers.decline`), points (`rewards.redeem`, `rewards.transfer`), closing (`account.close`) and preferences (`preferences.update`) stay MCP-only, as the GUI scope says. The pages show the autopay setting, the points balance and the notices about offers read only. A dispute has no file upload, because Brindle has no attachments. A dispute cannot be edited, only withdrawn and opened again, as the approved plan says. There is no page for the issuer or a merchant.

## Files

- `index.html`, `style.css`, `app.js`: the page, the styles and the router with the top bar and its navigation.
- `src/api.js`: the connection to the Host (session, tool list, reads, versioned writes with one exact retry).
- `src/account.js`, `src/activity.js`, `src/statements.js`, `src/payments.js`, `src/disputes.js`, `src/notifications.js`: the pages.
- `src/format.js`: dates, amounts and labels. `src/ui.js`: elements, icons, merchant pictures, card art, charts and the dialog.
- `assets/favicon.svg`: the tab icon. The card art (one design for each product, drawn from the product ID), the merchant pictures (one icon and colour for each spending category, chosen from the merchant name) and the charts are drawn in the page from the App data; no picture is copied from a reference product.

The Host allows `script-src 'self'` and `style-src 'self'`, so the pages use no inline script or style attribute.
