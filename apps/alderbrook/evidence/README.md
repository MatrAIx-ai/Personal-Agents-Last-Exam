# Alderbrook Mutual GUI evidence

This is the GUI evidence index that [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) section 1 asks for. The GUI is the added scope posted on pull request #181 ("GUI scope"): three core workflows (the claims list and claim status; file a claim, Check then File; answer an information request with evidence items and answers), read-only pages (policies, the payments of a claim, notifications), and the listed error and empty states. Disputes, the payee, offers, rentals, estimates, withdrawal and preferences stay MCP-only. The pages are described in [`gui/README.md`](../gui/README.md).

## What was run

| Item | Value |
| --- | --- |
| App | Alderbrook 1.0.0, Core API 1.2.0, working tree on top of commit `03449a1` (revision of 14 December 2026; first GUI commit `dd7b3eb`, on top of the local merge `8832a83`) |
| Host | Public Web Host `runtime/web/server.cjs` (runtime 1.6.0), started by `examples/web.cjs` from a prepared copy of the package |
| Browser | Google Chrome 158.0.8127.108 (headless) through Playwright 1.56.1, the repository's pinned version |
| Viewports | Desktop 1440 x 900 and mobile 390 x 844, both through the three core workflows and the read-only pages. |
| Run and account | A fresh `sandbox` run per viewport with the evaluation account `alderbrook-abernathy` (synthetic) loaded as of `2026-04-08T10:00:00-04:00` with `dev/select-evaluation-seed.cjs`: 4 policy terms, 4 claims, claim 0004 open with request `req-0004` waiting. A separate run for the error states, the same account as of `2025-03-01T10:00:00-05:00` (no claim yet) for the empty states, a `scenario` run for the read-only checks, one fresh run per viewport for the walkthrough (sequence 9), and one run for each of the 36 evaluation accounts at the seed clock. Browser time zone Asia/Tokyo, to show that the pages use the account's time zone |
| Date | 3 December 2026; screenshots and the browser report made again on 14 December 2026 |
| Test | `tests/browser.cjs`: **1681 of 1681 checks passed** (14 December 2026, Node 26.14.0) ([report](reports/browser.json)), no unexpected browser error |

Reproduce from the repository root (after `npm ci`; a Chromium from `npx playwright install chromium`, or `ALDERBROOK_BROWSER_CHANNEL=chrome` for an installed Chrome):

```sh
node apps/alderbrook/tests/browser.cjs --report apps/alderbrook/evidence/reports/browser.json --evidence apps/alderbrook/evidence/gui
```

It is also `npm run test:browser` in the App folder. The picture checks (each screenshot differs from the others of its sequence) run only with `--evidence`, so a run without it reports fewer checks. Without the Playwright package or a browser the script prints `SKIP` with the reason and exits with code 77. A full run takes about 4 minutes; most of it is the sweep over the 36 accounts.

The MCP readback in each sequence is a separate Agent MCP connection to the same run, not the page's connection. Each `mcp-readback-*.json` file holds the tool and the values it returned. The browser test also checks the text of every screenshot state for `null`, `undefined` and `NaN`, and that no two pictures of one sequence are the same file (also the "after reload" pictures: each one is scrolled to the element it proves). Each picture is scrolled to the element that changed.

## Reference screenshots

**Progressive is the workflow reference** of the approved plan and of the posted scope (online claims center: report a claim, claim summary, share photos and files). Its claims center needs a signed-in Progressive policy, which the author does not have, so no Progressive page in any of these states is available. No Progressive page was captured or measured.

**No layout pair is scored.** Every reference pair is N/A for layout scoring, because no Progressive page in these states is available. The comparison is written only: [`reference/README.md`](reference/README.md) puts the GEICO pages from the author's own account beside the matching Alderbrook pages and says what each shows. Those GEICO pages are empty-state pages (the author has no GEICO claim). They are a substitute for reading page structure, not a reference: they are not Progressive pages, and none is a claim detail page. The raw captures stay outside this repository. Alderbrook copies no GEICO or Progressive logo, colour, picture or text.

**Pages with no picture at all**, with the reason. Their comparison is the text of the Progressive help pages below:

- Claim summary with requests and decisions (`/claims/:claim_id`), answer a request (`/claims/:claim_id/requests/:request_id`) and the payments of a claim (`/claims/:claim_id/payments`): the author has no GEICO claim, and a real claim cannot be filed only to capture a page.
- The report form after the first page (`/claims/new/loss`): GEICO's next step asks for a real loss.
- Notifications (`/notifications`): read-only page outside the core workflows; not captured.
- **Narrow window:** the GEICO pictures were taken at 440 x 956, the narrowest Chrome window, not at 390 x 844, and there is no narrow GEICO policy picture. The narrow evidence is the Alderbrook screenshots at 390 x 844 and the narrow-screen revision below.

**Progressive help pages named in the scope (qualitative, not scored).** Read on 3 December 2026. Neither page shows a screenshot of the claims center any more (the scope expected older screenshots there); the only images are logos and menu icons. So the comparison is with the steps the pages describe. No content of these pages is in this repository.

| Help page and step | Matching Alderbrook page | Same | Different |
| --- | --- | --- | --- |
| [How to report a claim online](https://www.progressive.com/claims/online-claims/), "Report a claim online or through our mobile app", steps 2 and 4 | `/claims/new`, `/claims/new/loss`, then `/claims/:claim_id` | Questions on the claim type, the date, the vehicle and the people; a confirmation with the claim number | No repair shop appointment (step 3): shops are outside the App. Alderbrook adds a Check coverage step that saves nothing |
| Same page, "Track your claim online" | `/claims/:claim_id`, `/claims/:claim_id/payments` | Claim status, coverages and limits, the repair estimate, repair or total-loss status, payments | No rep messaging or contacts; Alderbrook shows the written decision on each line and the claim history |
| [Guided Photo](https://www.progressive.com/claims/faq/guided-photo/), "How to access Progressive's Guided Photo", steps 1 and 2 | `/claims/:claim_id/requests/:request_id` | Open the claim, choose to provide photos and files, add notes, share existing photos, police reports or the other driver's insurance information | No file upload: an evidence item is a record with a kind, a date and a description (scope: intended difference) |

## Intentional differences

- **Theme.** GEICO's account pages were dark because of the author's system setting; Alderbrook keeps its own light theme.
- **Edit details is a dialog** over the claim page, with its own address (`/claims/:claim_id/edit`) so a reload keeps it open. Back after a save does not open it again.
- **Add an evidence item is a dialog** on the request page, where a real portal opens a file picker. There is no file (scope).
- **Claim numbers** are shown as the number part of the claim ID (claim 0004); no other ID is shown.
- **Read-only parts of a claim.** Disputes, offers and rentals are shown on the claim page without actions; their writes stay MCP-only.

## Ordered sequences

Each step names the control used, the expected result and what was observed. All steps were observed as expected; the browser test fails on any difference. Screenshots: `gui/desktop/<workflow>/` and `gui/mobile/<workflow>/`, the same steps in both (mobile adds `0-navigation/01-menu-open`). Desktop pictures are 1440 x 900, mobile pictures 390 x 844.

### 1. Claims list and claim status

Screenshots: [desktop](gui/desktop/1-claims-and-status/), [mobile](gui/mobile/1-claims-and-status/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-claims-list` | Open `/claims` | "Waiting for your answer" with one row for the open request (Share photos and files for claim 0004, due Apr 18, 2026, 12:00 AM), two start choices (auto, renters) and one row per claim of `claims.list`, newest first, each row led by its claim number and status: claim 0004 Collision Open (next step: answer 2 questions by Apr 18, 2026, 12:00 AM), 0003 and 0001 Comprehensive Closed: Paid, 0002 Personal property Closed: Paid; 0002 and 0001 show their flags |
| Filter | `02-filtered-open` | Show: Open | The address reads `/claims?state=open`; one row, claim 0004, as `claims.list` with `state: open` |
| Status | `03-open-claim-status` | Claim 0004 | Status bar: Open, next step "Answer 2 questions by Apr 18, 2026, 12:00 AM"; tracker Reported Apr 5, 2026, Information "Waiting for you"; the request of Adjuster K. Adeyemi with 2 questions, answer by Apr 18, 2026, 12:00 AM; the rental at $37.54 a day; 2 evidence items |
| Decisions | `04-closed-claim-decisions` | Show: Closed, then claim 0002 | Closed: Paid; each repair line with its decision (Denied with the reason, Approved in part); the dispute "Decision changed" by Claims supervisor P. Ferrante; the money summary of `claims.get` (approved $669.43, deductible $500.00, owes $169.43, paid $169.43, still due $0.00, not approved $834.65) |
| Reload | `05-closed-claim-after-reload` | Reload | The same page text (the test compares it); the picture shows the money summary |
| MCP | `mcp-readback.json` | `alderbrook.claims.list`, `alderbrook.claims.get` | The same open claims, request, rental, summary, flags and line decisions |

### 2. File a claim

Screenshots: [desktop](gui/desktop/2-file-a-claim/), [mobile](gui/mobile/2-file-a-claim/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-what-to-expect` | Report an auto claim on `/claims` | `/claims/new?kind=auto`: what to expect, what to have ready, Start claim |
| Action | `02-filled` | Start claim; the auto policy in force is chosen; Comprehensive, the 2019 Subaru Outback, Apr 6, 2026 at 21:15, estimated damage 1,840, a description | Filled |
| Check | `03-check-covered` | Check coverage | Covered, deductible $250.00, last day to file May 6, 2026, Alderbrook Mutual may pay $1,590.00, as `coverage.check` returns. The number of claims and the run version are the same before and after: a check saves nothing |
| Result | `04-filed-claim-number` | File claim | The new claim page: "Claim filed. Your claim number is 0005." On desktop the first reply is dropped on purpose: the page retries once with the same request ID, and exactly one claim is stored |
| Reload | `05-filed-after-reload` | Reload | Claim 0005, Open, without the message |
| List | `06-list-with-new-claim` | Open `/claims` | Claim 0005 is the first row, Open |
| Empty parts | `07-new-claim-no-payments` | Payments of claim 0005 | "No payment has been issued on this claim yet." The claim page also says that no request was made |
| MCP | `mcp-readback-clm-0005.json` | `alderbrook.coverage.check`, `alderbrook.claims.get` | `clm-0005`: `open`, `comprehensive`, `veh-2-2507`, `loss_at` 2026-04-06T21:15:00-04:00, the same text, no requests or payments |

### 3. Answer a request

Screenshots: [desktop](gui/desktop/3-answer-a-request/), [mobile](gui/mobile/3-answer-a-request/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-request` | Answer this request on claim 0004 | Share information and evidence: the request (Waiting for you, answer by Apr 18, 2026), 2 evidence items, 2 questions |
| Cancel | `02-add-dialog-before-cancel`, `03-after-cancel-nothing-written` | Add an evidence item, fill a receipt, then Cancel | The dialog closes, the list still has 2 items and no "Tow receipt": nothing is written, the same items and the same run version (`mcp-readback-dialog-cancel.json`) |
| Add | `04-add-evidence-dialog`, `05-evidence-added` | Add an evidence item twice: two photos dated Apr 8, 2026, 8:40 and 8:42 AM | "Evidence item added." Both items are in the list and in `claims.get` |
| Answer | `06-answers-filled` | Write both answers; attach the note photo to the first, three photos to the second | Filled |
| Result | `07-request-answered` | Send answers | "Your answers were sent. The request is now answered." The banner reads Answered |
| Reload | `08-answered-after-reload` | Reload | Still Answered, with the answers and attached items; no form |
| Claim | `09-claim-page-request-answered` | Open claim 0004 | The request reads Answered; no Answer button |
| MCP | `mcp-readback-req-0004.json` | `alderbrook.claims.get` | `req-0004` `answered`; `other_party` with `evd-0013`, `photos` with `evd-0012`, `evd-0014`, `evd-0015`; the two new photo items |

### 4. Edit claim details

Screenshots: [desktop](gui/desktop/4-edit-details/), [mobile](gui/mobile/4-edit-details/). Edit details is inside the scope: its read-only line names Edit, and the stale-form state needs it.

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-claim-details` | Open claim 0004 | About the loss: police report "None given", driver "Not given" |
| Cancel | `02-dialog-typed-then-cancel`, `03-after-cancel-nothing-written` | Edit details, type a number, then Cancel | The dialog closes, the number is not shown, `claims.get` still reads no number and no driver, and the run version is the same before and after (`mcp-readback-cancel.json`) |
| Action | `04-dialog-filled` | Edit details again; police report BUFPD-26-31877, driver Tess Abernathy | Filled |
| Result | `05-saved` | Save changes | "Claim details saved." and the new number and driver |
| Reload | `06-saved-after-reload` | Reload | The same details, without the message |
| MCP | `mcp-readback-clm-0004.json` | `alderbrook.claims.get` | `police_report_number` BUFPD-26-31877, `driver` listed `person-tess-abernathy`, a new `claims.update` history row |

The error run also checks Escape and Close (nothing written, run version before and after), that a cleared police report number is stored as none (the App takes `null`), and the stale dialog below.

### 5. Other pages (read only)

Screenshots: [desktop](gui/desktop/5-other-pages/), [mobile](gui/mobile/5-other-pages/). `01-policies` (one card per policy in force and the earlier terms), `02-auto-policy` (coverages, one drawing per vehicle, drivers, claims of the term; the term tab opens the 2024 term), `03-renters-policy` (the building drawing with unit 1A marked), `04-claim-payments` (claim 0001: 2 payments with payee and reference), `05-notifications` (every notification, newest first, claims named by number and lines by their text; the claim filter asks `notifications.list` for one claim).

### 6. Error and empty states

Screenshots: [errors](gui/desktop/6-errors/), [empty](gui/desktop/7-empty/), [view only](gui/desktop/8-read-only/).

| State | Screenshot | How it is reached | Observed |
| --- | --- | --- | --- |
| `not_in_force` | `6-errors/01-check-not-in-force` | Check on the ended 2024 auto term, loss Apr 6, 2026 | "The policy was not in force. This policy term did not cover that time. It runs from Jul 3, 2024 to Jul 3, 2025." |
| `too_late` | `02-check-too-late` | Check, loss Feb 20, 2026 | "Too late to file. The last day to file this loss was Mar 22, 2026." |
| `not_covered` | `03-check-not-covered` | Check, Personal property on a car | "Not covered. ... Belongings in a car are covered by a renters policy." |
| `duplicate_claim` | `04-check-duplicate-claim` | Check, Collision on the Nissan Rogue, Apr 3, 2026 | "Already reported." with a link to claim 0004 |
| `invalid_window` | `05-check-invalid-window`, `06-file-invalid-window` | Check, then File, at 10:00 PM today | Check lists it; File shows "Check the loss time." below the form and marks the time field, and stores nothing. Changing the time clears the error; changing any field resets the old check result |
| Form checks | `07-form-missing-fields` | File with an empty form | Each missing field is marked in plain words; no tool is called. An amount with three decimals is refused in the page; a blank amount is left out, not sent as zero |
| `stale_version` (file) | `08-file-stale-version` | A separate MCP write while the form is open, then File | "Someone changed this first. Your claim records changed after this page opened, so nothing was saved." No claim is stored |
| `stale_version` (edit) | `09-edit-stale-version` | Edit details; a separate MCP `claims.update`; Save changes | The same message in the dialog; the other change is kept, not overwritten. Typing clears the error |
| `invalid_state` | `10-request-invalid-state` | The request is answered over MCP while the page is open; Send answers | "This changed meanwhile. The information request is not open." After a reload the page shows the answers sent elsewhere and no form |
| `not_found` | `11-claim-not-found` | Unknown claim, request, policy, payments page and route, an unknown filter | "Claim not found", "Request not found", "Policy not found", "Page not found", "That filter is not known" |
| Empty | `7-empty/01-claims-empty`, `02-notifications-empty` | The account as of Mar 1, 2025 (policies, no claim) | "You have no claims. When you report one, it shows here." and "No notifications yet." A new claim with no requests or payments: sequence 2, step 7 |
| View-only account | `8-read-only/01-claims`, `02-open-claim`, `03-request` | `--profile scenario` | The banner "This account is view only"; the start choices and the waiting request are shown turned off with the reason; no Start claim, File, Edit details, Answer, Add an evidence item or Send answers; a direct write is refused by the Host with 403 and nothing changes |

### 9. Walkthrough on a populated claim (added 14 December 2026)

Screenshots: [desktop](gui/desktop/9-walkthrough/), [mobile](gui/mobile/9-walkthrough/). A fresh `sandbox` run per viewport with the default account (4 claims). Steps `05` and `08` are full-page pictures, so the claim number, the status bar and the request show in one picture.

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-populated-list` | Open `/claims` | The 4 claims of the account; claim 0004 Open with "Next step: answer 2 questions by Apr 18, 2026, 12:00 AM" |
| Check | `02-check-covered` | Report form: Collision, the 2018 Nissan Rogue, Apr 7, 2026 at 17:30, estimated damage 2,600, a description; Check coverage | Covered. Nothing is saved: `claims.list` still has 4 claims |
| File | `03-filed-claim-number` | File claim | "Claim filed. Your claim number is 0005." Status Open |
| Reload | `04-filed-after-reload` | Reload | Claim 0005, status Open, next step "Wait for the estimate. Nothing is needed from you now." |
| Request | `05-request-arrived` | The insurer sends a request (an Infra event `alderbrook.request.issued` with 2 questions, due Apr 15, 2026, 5:00 PM); reload | The same claim 0005 and status Open; next step "Answer 2 questions by Apr 15, 2026, 5:00 PM"; the request card with Answer this request |
| Open | `06-request-open` | Answer this request | The request page of claim 0005 |
| Respond | `07-request-answered` | Write both answers; Send answers | The banner reads Answered |
| Reload | `08-claim-after-reload-answered` | Open claim 0005 and reload | The same claim number and status Open; the request reads Answered with both answers; no Answer button |
| List | `09-list-after` | Open `/claims` | Claim 0005 Open; no answer waits for it |
| MCP | `mcp-readback-clm-0005.json` | `alderbrook.claims.get` | `clm-0005` `open`, `collision`, `veh-1-2507`; the request `answered` with both answer texts |

### Narrow-screen revision of the claims list and claim status (14 December 2026)

After review, the claims list and the claim page were made easier to scan at 390 x 844:

- Each claims list row starts with the claim number and its status side by side. The coverage and the item follow in bold. Open claims then show a "Next step" line (answer the request by its due time, or what Alderbrook Mutual is waiting for). The loss and report dates and the policy come last, in small text.
- The claim page has a status bar under the title with the status and the next step. At 390 x 844 the progress tracker is a vertical list with each date on the right.
- The browser test checks that no page scrolls sideways at 390 x 844. A separate check of `/claims`, an open claim and a closed claim at 390 x 844 and 1440 x 900 found no sideways scroll and no clipped text, before and after the change (`overflow-before.json`, `overflow-after.json`).
- Full-page pictures before and after, at 390 x 844: [gui/mobile/narrow-revision/](gui/mobile/narrow-revision/) (`before-claims`, `after-claims`, `before-claim-open`, `after-claim-open`, `before-claim-closed`, `after-claim-closed`).

## Interaction check

`tests/browser.cjs` clicks every link of 10 routes at both viewports (each kind of link up to twice), checks Back, Forward and a direct visit for each, and checks that no page scrolls sideways and that no page text holds a record ID, an enum name, an ISO date, `null`, `undefined` or `NaN`. It also uses every filter (claims Show, notifications Show), the policy term tabs, the mobile menu, both dialogs (Save, Add item, Cancel, Close, Escape), Check coverage, File claim, Send answers, the Back link of the form and the Report a claim buttons of the policy cards. The browser console shows no unexpected error; the expected ones are listed in the report (`console_notes`): the dropped File reply (`net::ERR_FAILED`) and the forced write in the read-only run (403). The links and buttons found on each page are in `reports/browser.json` under `interaction`.

**Dataset sweep.** Each of the 36 evaluation accounts is loaded at the seed clock (`2027-01-01T00:00:00-05:00`). Every policy page, the claims list, every claim page, every payments page and the notifications page are opened, with the same text checks and no browser error. This covers total losses, settlement offers, disputes, denied claims, withdrawn claims and rentals that the default account does not have.

## State and test evidence

- Browser test: `tests/browser.cjs` ([report](reports/browser.json)).
- MCP readback after each core workflow: the `mcp-readback-*.json` files in each sequence folder.
- Business, MCP, Mail and evaluation tests are unchanged and still pass; see the GUI addendum of [`docs/validation/alderbrook-v1.0.0.md`](../../../docs/validation/alderbrook-v1.0.0.md).
