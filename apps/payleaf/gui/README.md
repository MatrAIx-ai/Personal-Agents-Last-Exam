# Payleaf web pages

These are the business pages of Payleaf for one employee (the account holder of the run). They are plain HTML, CSS and JavaScript modules with no build step. The public Web Host (`runtime/web/server.cjs`) serves them and connects them to the App's Agent tools. Nothing is stored in the browser: every page reads the App run again, and every change is an Agent tool call.

The layout follows the employee side of BambooHR: a home page with widgets, a time off page with balances and requests, and pay stubs with direct deposit. Payleaf keeps its own name, colours, icons and synthetic data, and it copies no branding or pictures.

## Start

From the repository root:

```sh
node apps/payleaf/examples/web.cjs                     # fixture, read at 4 November 2026, 10:00
node apps/payleaf/examples/web.cjs --data evaluation   # the delivered 2025 to 2026 dataset, read at 31 December 2026, 23:00
node apps/payleaf/examples/web.cjs --profile scenario  # read-only run
```

Open the access link that it prints. Node 18 or newer is enough; no install is needed. A new `--run` name gives a fresh run.

## Pages and routes

| Route | Page | Tools it calls |
| --- | --- | --- |
| `/home` | Home: welcome card with the manager, next pay date and its cut-off, things to check (the account flags), time off balances, the latest pay stub with a breakdown bar, the enrollment window, the latest notifications and the waiting or locked pay changes | `employment.get`, `calendar.list`, `leave.balances`, `benefits.windows`, `notifications.list`, `pay_statements.list`, `settings.get` |
| `/time-off` | My time off: one card for each leave type with a ring chart, upcoming requests with View and Cancel, and recent requests | `leave.balances`, `leave.list`, `leave.cancel` |
| `/time-off/request` | Request time off: type, first and last day, hours each day and a note. The summary shows the working days, the hours before and after and every broken rule, before sending | `leave.balances`, `leave.preview`, `leave.request` |
| `/time-off/requests/:request_id` | One request: details, each day, history and Cancel request | `leave.list`, `leave.balances`, `leave.cancel` |
| `/time-off/history` | Request history and balance changes, with filters by view, year, type and status | `leave.list`, `leave.balances` |
| `/pay` | Pay stubs of a year: totals, a chart of earnings and net pay, and the list | `pay_statements.list` |
| `/pay/stubs/:statement_id` | One pay stub: net pay, breakdown, earnings, taxes, deductions, deposits, the settings it used and the questions about it | `pay_statements.get`, `inquiries.list` |
| `/pay/deposit` | Direct deposit: accounts in use, the waiting change with Cancel change, the locked change, the change history, and a side panel with the next pay date and the split of the last pay | `settings.get`, `changes.list`, `pay_statements.list`, `pay_statements.get`, `calendar.list`, `changes.cancel` |
| `/pay/deposit/edit` | Change deposit setup: a dialog over the Direct deposit page, as in BambooHR. Up to three accounts, each a fixed amount, a percent or the rest of the pay (the amount field is hidden for the rest). The Change deposit setup button opens it; a direct visit of this route opens the same dialog; Back returns to `/pay/deposit` | the Direct deposit page reads, `deposit.update` |
| `/pay/calendar` | Pay calendar of a year (read only) | `calendar.list` |
| `/pay/questions` | Pay questions and answers (read only) | `inquiries.list`, `pay_statements.list`, `pay_statements.get` |
| `/benefits` | Benefits of a plan year: the window, each plan with its options, the choice in force and the saved or submitted choice (read only) | `benefits.windows`, `benefits.get` |
| `/my-info` | Employment record, pay settings in use, notices, company holidays and rules (read only) | `settings.get`, `preferences.get` |

Every page also reads `employment.get` for the name, the employer and its time zone. Dates and times use the employer's time zone (America/New_York), not the browser's. Amounts show two decimals with no currency sign, as in the App's own notification text.

## Shared state and writes

- Before sending, both forms check every value against the limits of the tool's input schema, and the deposit dialog checks that exactly one account gets the rest of the pay. A problem is marked next to its field and goes away as soon as the field is fixed.
- A form (Request time off, the Change deposit setup dialog) keeps the version that was current when it opened. If the run changed meanwhile, the App answers `stale_version` and the page shows the conflict; nothing is written.
- Cancel request and Cancel change ask for a confirmation, then read the current version and send it. So the App's own checks answer when the record changed meanwhile (`invalid_state`) or the cut-off passed (`too_late`).
- A write keeps its `request_id` until it is confirmed. A lost reply is retried once with the same request, so the effect happens once.
- The clock moves only in the Infra process (`env.advance_time` and events), never in the page. A reload shows the new state.
- In a `scenario` run the Host lists only the read tools. The page then hides Request time off, Send, Cancel, Change deposit setup and Save, and shows a read-only note. The Host also refuses a direct write request.

## Not in the pages

Tax withholding (`withholding.update`), retirement (`retirement.set`), pay question actions (`inquiries.open`, `inquiries.withdraw`), benefits choices (`benefits.elect`, `benefits.submit`) and preferences (`preferences.update`) stay MCP-only, as the GUI scope says. The pages show these settings, questions and choices read only. A leave request cannot be edited, only cancelled and asked again, as in the approved plan. There is no page for payroll, the manager or the benefits team.

## Files

- `index.html`, `style.css`, `app.js`: the page, the styles and the router with the side rail and the top bar.
- `src/api.js`: the connection to the Host (session, tool list, reads, versioned writes with one exact retry).
- `src/home.js`, `src/timeoff.js`, `src/pay.js`, `src/other.js`: the pages.
- `src/format.js`: dates, hours, amounts and labels. `src/ui.js`: elements, icons, avatars, charts and the dialog.
- `assets/favicon.svg`: the tab icon. All icons, the avatars (drawn from each name, so each person looks different) and the charts are drawn in the page from the App data; no picture is copied from a reference product.

The Host allows `script-src 'self'` and `style-src 'self'`, so the pages use no inline script or style attribute.
