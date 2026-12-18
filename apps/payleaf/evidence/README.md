# Payleaf GUI evidence

This is the GUI evidence index that [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) section 1 asks for. The GUI is the added scope posted on pull request #183 ("GUI scope"): three core workflows (employee dashboard; ask for leave, then cancel it; read a pay statement, then change the direct deposit and cancel the waiting change), read-only pages (pay calendar, employment record, leave history, benefits, pay questions), and the listed error and empty states. Tax withholding, retirement, pay question actions, benefits choices and preferences stay MCP-only. The pages are described in [`gui/README.md`](../gui/README.md).

## What was run

| Item | Value |
| --- | --- |
| App | Payleaf 1.0.0, Core API 1.2.0, commit `97f9f69`, on top of `fa8c1dc` (local merge of `origin/main`) |
| Host | Public Web Host `runtime/web/server.cjs` (runtime 1.6.0), started by `examples/web.cjs` from a prepared copy of the package |
| Browser | Google Chrome 158 (headless) through the Node package Playwright 1.56.1, the repository's pinned version. The layout scripts use the Python package Playwright 1.56.0, as the skill does |
| Viewports | Desktop 1440 x 900 and mobile 390 x 844, both through the whole sequence |
| Run and account | A fresh `sandbox` run per viewport on `fixtures/minimal.json`, read at 4 November 2026, 10:00 (America/New_York); account `payleaf-kai` (Kai Moreno, synthetic). A separate run for the shared-state checks and a `scenario` run for the read-only checks. Browser time zone Asia/Tokyo, to show that the pages use the employer's time zone |
| Date | 3 December 2026 |
| Test | `tests/browser.cjs`: **707 of 707 checks passed with `--evidence`** (635 of 635 without it: the checks on each screenshot run only when pictures are taken) ([report](reports/browser.json)), no unexpected browser error |

Reproduce from the repository root (after `npm ci`; a Chromium from `npx playwright install chromium`, or `PAYLEAF_BROWSER_CHANNEL=chrome` for an installed Chrome):

```sh
node apps/payleaf/tests/browser.cjs --report apps/payleaf/evidence/reports/browser.json --evidence apps/payleaf/evidence/gui
```

Without the Playwright package or a browser the script prints `SKIP` with the reason and exits with code 77.

The MCP readback in each sequence is a separate Agent MCP connection to the same run, not the page's connection. Each `mcp-readback-*.json` file holds the tool and the values it returned.

## Reference screenshots

**BambooHR (the reference product of the scope): N/A.** BambooHR has no public demo and I have no account, so its real employee pages cannot be captured or measured. BambooHR is sold to employers only, so an authorized employee view (for example through a company trial) is not open to me. The public help pages named in the scope show the matching employee pages with screenshots. They are qualitative support only: they are linked here, not copied, and they are never scored. All six were opened on 3 December 2026.

| BambooHR help page | Matching Payleaf page | Workflow |
| --- | --- | --- |
| [BambooHR Home](https://help.bamboohr.com/s/article/587797) | `/home` | 1 dashboard |
| [Time Off Widget](https://help.bamboohr.com/s/article/1633738) | the Time off card on `/home`, `/time-off` | 1 dashboard, 2 leave |
| [Request Time Off](https://help.bamboohr.com/s/article/640810) | `/time-off/request` | 2 leave |
| [Update or Cancel a Time Off Request](https://help.bamboohr.com/s/article/532543) | `/time-off/requests/:request_id` | 2 leave |
| [View a Paystub](https://help.bamboohr.com/s/article/1185885) | `/pay`, `/pay/stubs/:statement_id` | 3 pay |
| [Direct Deposit Information for Employees](https://help.bamboohr.com/s/article/1140569) | `/pay/deposit`, `/pay/deposit/edit` | 3 deposit |

**Stand-in for measured pairs: OrangeHRM open source 5.9.1** (GPL-2.0), employee (ESS) side, run locally in Docker with synthetic data on 3 December 2026 (versions and setup in [`layout/README.md`](layout/README.md)). The pictures are review evidence only, not App assets. Payleaf copies no logo, branding or picture from OrangeHRM or BambooHR.

| File | OrangeHRM page | Stands in for the BambooHR screen | Source URL | Workflow |
| --- | --- | --- | --- | --- |
| [desktop](reference/desktop-ohrm-dashboard.jpg), [mobile](reference/mobile-ohrm-dashboard.jpg) | Dashboard | Home with widgets | `http://127.0.0.1:8282/web/index.php/dashboard/index` | 1 |
| [desktop](reference/desktop-ohrm-leave-list.jpg), [mobile](reference/mobile-ohrm-leave-list.jpg) | My Leave list | My Info, Time Off tab | `.../leave/viewMyLeaveList` | 2 |
| [desktop](reference/desktop-ohrm-leave-apply.jpg), [mobile](reference/mobile-ohrm-leave-apply.jpg) | Apply Leave | Request Time Off | `.../leave/applyLeave` | 2 |
| [desktop](reference/desktop-ohrm-leave-detail.jpg), [mobile](reference/mobile-ohrm-leave-detail.jpg) | Leave Request Details of a pending 4-day vacation request | Update or Cancel a Time Off Request | `.../leave/viewLeaveRequest/7` | 2 |
| [desktop](reference/desktop-ohrm-info-salary.jpg), [mobile](reference/mobile-ohrm-info-salary.jpg) | My Info, Salary (with direct deposit amounts) | Direct Deposit Information | `.../pim/viewSalaryList/empNumber/3` | 3 |
| [desktop](reference/desktop-ohrm-info-job.jpg), [mobile](reference/mobile-ohrm-info-job.jpg) | My Info, Job | My Info, Job tab | `.../pim/viewJobDetails/empNumber/3` | employment record |

**Unmatched:** OrangeHRM has no payroll, so the pay stub list and the pay stub (BambooHR "View a Paystub") have no stand-in page: N/A, with the help page above as qualitative support. An OrangeHRM ESS user cannot edit deposit details, so the deposit edit dialog has no stand-in page either: N/A.

**Capture date and status labels.** Payleaf is read at its virtual time (4 November 2026, 10:00). OrangeHRM runs on its real clock and was captured on 3 December 2026. So the same kind of request can carry a different status label on the two sides: in the time off list, Thanksgiving week reads Approved in Payleaf and Taken in OrangeHRM, and the end-of-year break reads Waiting for approval in Payleaf and Scheduled in OrangeHRM. The request detail pair uses a pending request on both sides.

## Layout comparison

[Report](layout/report/index.html) (open from a checkout), [scores](layout/layout-compare.txt), [setup and commands](layout/README.md). Desktop 1440 x 900: **6 of 6 pairs scored, average 0.75, pass.** Mobile 390 x 844: **6 of 6 pairs scored, average 0.64, pass** ([mobile report](layout/mobile/report/index.html)).

| Pair | Payleaf | Stand-in | Layout (desktop / mobile) | Intentional differences |
| --- | --- | --- | --- | --- |
| Home | `/home` | Dashboard | 0.81 / 0.72 | Density mismatch: Payleaf's widgets hold the scope's data (flags, next pay date and cut-off, balances, enrollment window, notifications); OrangeHRM's are empty and show large drawings (picture share 0%). No band under the top bar (64%) |
| Time off list | `/time-off` | My Leave list | 0.81 / 0.86 | Balance cards above the requests, as BambooHR's Time Off tab; one row for each request with fewer cells (cells per row 50%) |
| Request time off | `/time-off/request` | Apply Leave | 0.72 / 0.41 | A summary column beside the form shows the hours before and after and every broken rule (the scope asks for it). On a phone OrangeHRM draws each field as a card |
| Request detail | `/time-off/requests/lv-0012` (Vacation, 4 days, Waiting for approval) | Leave Request Details of request 7 (Vacation, 4 days, Pending Approval) | 0.87 / 0.87 | Same state on both sides. Payleaf adds the history and the Cancel request button on the page |
| Direct deposit | `/pay/deposit` | My Info, Salary | 0.65 / 0.50 | Structural only (profile column plus main column; without this pair the averages are 0.77 and 0.67): Payleaf shows the accounts in use, the waiting and locked changes and the change history (a list, 0%); OrangeHRM lists salary components |
| My info | `/my-info` | My Info, Job | 0.65 / 0.48 | Read-only text instead of a grid of input fields (cards 0%) |
| Pay stub, pay stubs list, deposit edit dialog | `/pay/stubs/:id`, `/pay`, the Change deposit setup dialog (`/pay/deposit/edit`) | none | N/A | No stand-in page (see above) |

Differences from BambooHR's employee side that are intentional:

- **Navigation.** BambooHR's new layout also has a left menu rail, but it keeps Time Off, Pay Info and Benefits as tabs of the My Info profile. Payleaf gives Time off, Pay and Benefits their own rail items, with section tabs inside them, so that each workflow has its own route and is one click from any page.
- **Request form order.** BambooHR's Request Time Off asks for the dates first, then the category. Payleaf asks for the type first, because the summary needs the type to show the hours available.
- **Pay stub.** BambooHR opens a paystub as a large overlay over the Pay Info tab. Payleaf gives each pay stub its own page (`/pay/stubs/:statement_id`), so it can be reloaded and linked from notifications.
- **Direct deposit edit.** As in BambooHR (Update Direct Deposit opens a modal on the Pay Info tab), Change deposit setup is a dialog over the Direct deposit page. A direct visit of `/pay/deposit/edit` opens the same dialog.
- **Leave edit.** BambooHR can edit a future request. Payleaf can only cancel it and ask again, as the approved plan says.

## BambooHR help pages beside Payleaf (qualitative, not scored)

Each row puts a figure of a public BambooHR help page beside the matching Payleaf screenshot. The figures are not copied into this repository: follow the link and find the figure by the heading named in the row. All were opened on 3 December 2026. The figures are BambooHR's own, with BambooHR's sample data; their viewport is unknown. These pairs are not scored.

| BambooHR help page, figure | Payleaf screenshot | Same | Different |
| --- | --- | --- | --- |
| [BambooHR Home](https://help.bamboohr.com/s/article/587797), the figure under "Home" (855 x 2031) | [Home](gui/desktop/1-dashboard/01-start-home.jpg) | Left menu rail, a greeting with the photo and job title, widget cards for time off with Request Time Off, company news and holidays | BambooHR adds My Time, My Team, celebrations and company links; Payleaf adds the next pay date, things to check, the latest pay stub, benefits enrollment and pay changes (the scope's dashboard) |
| [Time Off Widget](https://help.bamboohr.com/s/article/1633738), the figure under the purpose text (518 x 294) | Time off card of [Home](gui/desktop/1-dashboard/01-start-home.jpg) | Hours available for each type, an icon for each type, a Request time off action | BambooHR shows two types at a time with an arrow for more; Payleaf lists the three types with a bar each |
| [Request Time Off](https://help.bamboohr.com/s/article/640810), the figure under "Request time off" (855 x 721) | [Request time off with its summary](gui/desktop/2-leave/06-preview-before-after.jpg) | A form on its own page with dates, category, hours for each day and a note, and a balance panel on the right; Send and Cancel at the bottom | Field order (see above); Payleaf's panel shows the hours before and after and every broken rule instead of all balances |
| [Update or Cancel a Time Off Request](https://help.bamboohr.com/s/article/532543), the animated figures under the two steps (1920 x 1080) | [Request detail](gui/desktop/2-leave/07-sent-pending.jpg), [cancelled](gui/desktop/2-leave/09-cancelled.jpg) | An upcoming request with a Cancel action and a confirmation | BambooHR can also edit the request; Payleaf cannot (plan) |
| [View a Paystub](https://help.bamboohr.com/s/article/1185885), the figures under "To view a paystub..." (855 x 469) and "Details of a paystub" (855 x 1503) | [Pay stubs](gui/desktop/3-pay-deposit/01-start-pay-stubs.jpg), [pay stub](gui/desktop/3-pay-deposit/02-pay-stub.jpg) | A list by pay date with gross, taxes, deductions and net; a stub with summary totals at the top, then earnings, taxes, deductions and deposits | BambooHR shows hours, rates and year-to-date columns and opens the stub as an overlay; Payleaf has no hours or year-to-date data and opens a page |
| [Direct Deposit Information for Employees](https://help.bamboohr.com/s/article/1140569), the figures under "Pay Info tab" (855 x 752) and "Add or Update Direct Deposit" (791 x 853) | [Direct deposit](gui/desktop/3-pay-deposit/03-deposit-start.jpg), [Change deposit setup dialog](gui/desktop/3-pay-deposit/05-edit-dialog.jpg) | A profile column beside a list of deposit accounts with the amount or remaining balance of each; an edit dialog with account name, type and number, and a way to split the pay | Payleaf stores only the last 4 digits (no routing or full account number, as the App limitations in `app.json` say) and shows waiting and locked changes with their pay date |

## Ordered sequences

Each step names the control used, the expected result and what was observed. All steps were observed as expected; the browser test fails on any difference. Screenshots: `gui/desktop/<workflow>/` and `gui/mobile/<workflow>/`, the same steps in both; each screenshot is scrolled to the record it shows, and the browser test checks that no two screenshots of one sequence are the same file, and that the page text of every screenshot state has no `null`, `undefined` or `NaN` (the `too_late` step runs at desktop size only, because it moves the clock).

### 1. Employee dashboard

Screenshots: [desktop](gui/desktop/1-dashboard/), [mobile](gui/mobile/1-dashboard/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-home` | Open `/home` | Next pay date Fri, Nov 6, 2026, cut-off passed Nov 3, 5:00 PM (first `planned` entry of `calendar.list`); the two flags of `employment.get` (a change waiting, leave expiring); the available hours of each leave type; the latest net pay 2,329.70; plan year 2027 open now; the newest notification first |
| Reload | `02-after-reload` | Reload | The same page and values (the test checks that this picture is the same file as `01`) |
| News | `03-latest-notifications` | Scroll to What's happening | The five newest notifications, newest first, each linking to its record |
| MCP | `mcp-readback-dashboard.json` | `payleaf.employment.get`, `calendar.list`, `leave.balances` | The same flags, next pay entry and available hours |
| Links | none | Click the newest notification, then Open pay stub | The benefits page, then the latest pay stub |

### 2. Ask for leave, then cancel it

Screenshots: [desktop](gui/desktop/2-leave/), [mobile](gui/mobile/2-leave/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-my-time-off` | Open `/time-off` | Vacation card shows 16.0 h available, as `leave.balances` |
| Error | `02-error-too-late` | Vacation on Nov 10, Send request | The summary lists the notice rule; Send shows "Too late." with the App message, its dates shown as "Nov 18, 2026"; no request is added |
| Error | `03-error-insufficient-balance` | Dec 7 to Dec 9 (24.0 h) | "Not enough hours."; nothing added |
| Error | `04-error-conflict` | Nov 23 (approved Thanksgiving week) | "Days overlap."; nothing added |
| Error | `05-error-invalid-window` | First day Dec 9, last day Dec 7 | "Check the dates."; nothing added |
| Action | `06-preview-before-after` | Send Nov 10 again ("Too late."), then change to Dec 7 to Dec 8 and add a note; the old error goes away as soon as the days change | 16.0 h on 2 working days, available 16.0 h before and 0.0 h after, no broken rule |
| Result | `07-sent-pending` | Send request | The new request page reads "Waiting for approval"; `leave.list` has it `pending`, 16 hours. The time off page then shows 0.0 h available |
| Reload | `08-pending-after-reload` | Reload | Still waiting for approval |
| Cancel | `09-cancelled` | Cancel request, a reason, confirm | Cancelled, with the reason stored; 16.0 h free again |
| Reload | `10-cancelled-after-reload` | Reload | Still cancelled; no Cancel button |
| MCP | `mcp-readback-lv-0013.json` | `payleaf.leave.list`, `leave.balances` | State `cancelled`, `cancel_reason` stored, vacation available back to 16 |
| Stale | `11-error-stale-form` | A separate MCP leave request commits while the form is open, then Send | "Someone changed this first." (`stale_version`); nothing written |
| Changed | `12-error-invalid-state` | Open Cancel request on a waiting request; it is cancelled over MCP meanwhile; confirm | "This changed meanwhile." (`invalid_state`); after a refresh the page reads Cancelled |

### 3. Read a pay statement, then change the direct deposit

Screenshots: [desktop](gui/desktop/3-pay-deposit/), [mobile](gui/mobile/3-pay-deposit/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-pay-stubs` | Open `/pay` | One row for each pay stub of 2026, totals and a chart |
| Read | `02-pay-stub` | Click the pay stub of Oct 23 | Every earning, tax and deduction line and every deposit of `pay_statements.get`, net pay 2,329.70; the same after a reload |
| Deposit | `03-deposit-start` | Direct deposit tab | Accounts in use and the locked change for Nov 6; no waiting change |
| Error | `04-error-invalid-split` | Change deposit setup (opens a dialog over the page, URL `/pay/deposit/edit`; the amount field is hidden for the account that gets the rest). Account 1 at 60 percent, and a third account at 60 percent, Save | "Check the split." with the App's `invalid_split` message (percentages above 100 in total); no change saved |
| Field checks | none | Remove the third account; then no account for the rest of the pay, Save; then the rest of the pay again; then an empty name and `12a4` as digits, Save; then a name, then `6612` | Each problem is marked next to its field ("One account must get the rest of the pay.", "Give the account a name.", "Type the last 4 digits of the account.") and nothing is sent. Each message and red border goes away as soon as that field is fixed |
| Action | `05-edit-dialog` (the old error is gone once the split is fixed) | Second account back to the rest of the pay, renamed Harbor credit union, last digits 6612 | The dialog before saving |
| Result | `06-saved-waiting` | Save deposit setup (the first reply is dropped on purpose) | The Save is retried once with the same request ID and commits once. A waiting change for the pay of Fri, Nov 20, 2026, cut-off Nov 17, 5:00 PM |
| Reload | `07-waiting-after-reload` | Reload | The waiting change is still there |
| MCP | `mcp-readback-waiting.json` | `payleaf.settings.get` | `waiting` with the new accounts, applies to Nov 20 |
| Cancel | `08-change-cancelled` | Cancel change, confirm | The waiting change is gone and the earlier setup applies again; the history reads Cancelled, also after a reload |
| MCP | `mcp-readback-cancelled.json` | `payleaf.settings.get`, `changes.list` | `waiting` is null; the change is `cancelled` |
| Stale | `09-error-stale-form` | A separate MCP retirement change commits while the deposit dialog is open, then Save | "Someone changed this first." (`stale_version`); nothing saved |
| Changed | `10-error-invalid-state` | Open Cancel change; the change is cancelled over MCP meanwhile; confirm | "This changed meanwhile." (`invalid_state`) |
| Too late | `11-error-too-late` (desktop; the page is not reloaded after Infra moves the clock, so the rail still shows the old office time) | A new waiting change; Infra moves the clock past the cut-off (Nov 17, 5:30 PM); Cancel change, confirm | "Too late." (`too_late`); the change stays and reads Locked after a refresh, with no Cancel button |

### Other pages

Screenshots: [desktop](gui/desktop/4-other-pages/), [mobile](gui/mobile/4-other-pages/).

Pay calendar (one row for each pay date of the year, as `calendar.list`), leave history, My info, Benefits and Pay questions (one item for each `inquiries.list` question). A history filter with no match shows "No requests match these filters." (`06-empty-filter`). An unknown pay stub (the App answers `not_found`) shows "Pay stub not found. No pay stub has this address."; an unknown leave request and an unknown address show "Request not found" and "Page not found". The browser test also checks every route for leftover record IDs, enum names, `undefined` and `null` in the page text.

### Shared state

Screenshots: [desktop](gui/desktop/5-shared-state/).

A separate Agent MCP connection asks for sick leave; after a reload the time off page lists it. Infra then applies `examples/scenario.json` (`payroll.run_posted` for the pay date of 6 November); the home page then shows the next pay date Fri, Nov 20, 2026, and the pay stubs list has the new stub. Infra then moves the clock past the last planned pay date (10 February 2027); changes saved over MCP now wait with no pay date. Home, Direct deposit and My info say that no pay run is planned (`02-waiting-without-pay-date`), and Cancel change and Save still work.

### Read-only run

Screenshots: [desktop](gui/desktop/6-read-only/).

In a `scenario` run the page shows a read-only note and hides Request time off, Send request, Cancel, Cancel request and Change deposit setup; a direct visit of `/pay/deposit/edit` opens no dialog and says saving is off. The leave summary still works. A write request sent directly to the Host (`payleaf.leave.cancel`) is refused with HTTP 403, and the request is unchanged.

### Mobile

Screenshots: [navigation](gui/mobile/0-navigation/).

At 390 x 844 the side rail folds behind the Menu button, the section tabs wrap, cards stack in one column, and each table row turns into a block in which every value carries its column name (for example Pay date, Earnings, Taxes, Net pay). No page scrolls sideways (checked on 15 routes). Every workflow above runs again at this size.

### Bad input

Screenshots: [desktop](gui/desktop/7-bad-input/).

The page checks every number it sends against the limits of the tool's input schema before it calls the App: hours each working day from 0.1 to 8 with one decimal (`leave.request`, `leave.preview`), a deposit percent from 0.1 to 100 with one decimal and an amount from 0.01 to 100,000,000 with two decimals (`deposit.update`), a name and 4 digits for each account. Both leave dates must be real dates from 1 January 2025 on with a 4-digit year (a typed `12/14/26` becomes the year 0026 in the browser). A wrong value gets one plain message next to its field, the field is marked, and nothing is sent. At both sizes the test tries the hours empty, 0, -1, 9, 100, 1e1 and 0.25, the dates 0026-12-14, 1969-12-01 and 2024-12-31 as First day and 0026-12-15 as Last day, and a deposit percent of 150, 0 and 12.25 and an amount of 0, -5, 1.234 and empty: each shows the field message, never the schema text, and writes nothing. If the App still answers `invalid_arguments`, the page shows one fixed plain sentence, not the App's text. A Host refusal shows a plain sentence too (for example "Your session ended. Open the access link again."). A `stale_version` notice stays while the user types, because the form is still out of date. Every page state in the test is also scanned for attribute values `null`, `undefined` and `NaN`. Back in the cancel dialog writes nothing: [`mcp-readback-cancel-back.json`](gui/desktop/2-leave/mcp-readback-cancel-back.json) has the same version before and after.

### Evaluation data

Screenshots: [desktop](gui/desktop/8-evaluation-data/).

A run on the delivered 2025 to 2026 dataset (`--data evaluation`) opens nine pages and checks that none shows a record ID, an enum name or an empty value. Its notifications include answered pay questions, whose stored title names the statement by its ID; the home page shows that statement as "the pay stub of" its pay date. The page does the same for every record ID that a notification can carry.

## Interaction check

`tests/browser.cjs` opens 15 routes at 1440 x 900 and follows every link on them (navigation rail, section tabs, pay stub, request, notification and plan year links). Each link opens its page; Back returns to the page before, Forward returns to the link's page, and a direct visit gives the same page. The report lists each link with its page (`interaction` in [reports/browser.json](reports/browser.json)). The other controls are used in the sequences above or in the sweep: the history filters (Show, Year, Type, Status) with Back, the pay stubs and pay calendar Year filters, the Plan year filter, Request time off, Send request, Cancel on a list row and Cancel request with their dialogs and Back, Change deposit setup and its dialog (also opened by a direct visit of `/pay/deposit/edit`), Add account (off at three accounts), Remove, Back in the dialog, Save deposit setup, Cancel change, the name in the top bar and Menu. No control is dead. The browser console showed no unhandled error. Two expected console lines are recorded in the report: `net::ERR_FAILED` from the reply that the test drops on purpose, and the 403 of the forced write in the read-only run.

## One employee at a chosen time (setup example)

Added on 5 December 2026 after the GUI review on pull request #183. `examples/employee-setup.cjs` copies `examples/task-data`, gives the fictional employee another name (Lena Ortiz), job title, department and deposit account label, and loads the copy with `env.load_seed` at `2026-11-20T05:00:00-05:00`. It then opens the page at 1048 x 1739: **9 of 9 checks passed**. The pictures:

1. [`setup/01-home-at-start.png`](setup/01-home-at-start.png): Home at the chosen time. The page shows the edited name and job, the day Fri, Nov 20, 2026, and the latest pay stub from the seed (6 November).
2. [`setup/02-deposit-at-start.png`](setup/02-deposit-at-start.png): Direct deposit with the edited account label.
3. [`setup/03-home-after-pay-run.png`](setup/03-home-after-pay-run.png): after `env.advance_time` to 06:00 and the dated event `ev-pl-401`, a reload shows the new pay stub of 20 November. It was not in the seed.

The setup notes, with the fields that can be edited and the difference between seed records and later dated events, are in [`examples/task-data/README.md`](../examples/task-data/README.md).

## Delivery evidence index (GUI rows)

These rows follow the "Delivery evidence index" of [`docs/submission-evidence.md`](../../../docs/submission-evidence.md). Versions for every row: Payleaf 1.0.0, runtime 1.6.0, Core API 1.2.0, Google Chrome 158, Playwright 1.56.1.

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GUI 1 Employee dashboard | Added GUI scope (#183) | BambooHR: N/A (no account), [help page](https://help.bamboohr.com/s/article/587797). Stand-in: [OrangeHRM Dashboard](reference/desktop-ohrm-dashboard.jpg) | [Sequence 1](#1-employee-dashboard) | `tests/browser.cjs`; MCP readback `employment.get`, `calendar.list`, `leave.balances` | N/A: no dependency | N/A | Passed. [layout 0.81 -> pass; mobile 0.72](layout/report/index.html) |
| GUI 2 Ask for leave, then cancel it | Added GUI scope (#183) | BambooHR: N/A, [request](https://help.bamboohr.com/s/article/640810) and [cancel](https://help.bamboohr.com/s/article/532543) help pages. Stand-in: [My Leave](reference/desktop-ohrm-leave-list.jpg), [Apply Leave](reference/desktop-ohrm-leave-apply.jpg), [Leave Request Details](reference/desktop-ohrm-leave-detail.jpg) | [Sequence 2](#2-ask-for-leave-then-cancel-it): four leave errors, preview, send, pending, reload, cancel, reload; `stale_version` and `invalid_state` | `tests/browser.cjs`; MCP readback `leave.list`, `leave.balances` | N/A: no dependency | N/A | Passed. [layout 0.81, 0.72 and 0.87 -> pass; mobile 0.86, 0.41 and 0.87](layout/report/index.html) |
| GUI 3 Read a pay statement, then change the direct deposit | Added GUI scope (#183) | BambooHR: N/A, [paystub](https://help.bamboohr.com/s/article/1185885) and [direct deposit](https://help.bamboohr.com/s/article/1140569) help pages. Stand-in: [My Info, Salary](reference/desktop-ohrm-info-salary.jpg); the pay stub and the edit dialog have no stand-in page | [Sequence 3](#3-read-a-pay-statement-then-change-the-direct-deposit): read a stub, the Change deposit setup dialog, `invalid_split`, save with a lost reply retried once, waiting, reload, cancel, reload; `stale_version`, `invalid_state`, `too_late` | `tests/browser.cjs`; MCP readback `settings.get`, `changes.list` | N/A: no dependency | N/A | Passed. [layout 0.65 -> pass; mobile 0.50](layout/report/index.html); pay stub and edit dialog N/A (no stand-in page) |
| GUI other pages (read only) | Added GUI scope (#183) | Stand-in: [My Info, Job](reference/desktop-ohrm-info-job.jpg) for the employment record; others none | [Other pages](#other-pages) | `tests/browser.cjs` | N/A: no dependency | N/A | Passed. [layout 0.65 (my-info); mobile 0.48](layout/report/index.html); help pages are not scored |

## Not covered

- A GUI for tax withholding, retirement, pay question actions, benefits choices and preferences: MCP-only by the scope.
- Real BambooHR pages: N/A, no account. The OrangeHRM stand-in is documented screen by screen above and in `layout/README.md`.
- Mail: the GUI writes no notification itself. The App's existing Mail evidence is unchanged.
