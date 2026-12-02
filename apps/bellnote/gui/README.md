# Bellnote Web App

The guardian's school portal: `index.html` and `src/app.js` own the pages, labels, forms and record presentation. The repository's shared Web Host (`runtime/web/server.cjs`) serves them and forwards only the Agent-visible Bellnote tools of one run; `runtime/web/client.js` supplies session handling, discovery, schema forms, versioned writes and text-only DOM helpers. `src/view.js` is the compatible reviewer renderer named by the legacy part of `contribution/gui.json`.

## Start

From the repository root (Node 18+, no install):

```sh
node runtime/web/server.cjs --app bellnote --registry apps/bellnote/web.registry.json --run bellnote-web --profile sandbox
```

or `npm run web` inside `apps/bellnote`. Open the access link the Host prints. `apps/bellnote/web.registry.json` registers this package alone with the package clock (`fixtures/clock.json`), so the Host needs no change to the repository-wide `apps.registry.json` or to `runtime/`. A new run starts from `fixtures/reference.json`; starting the Host against an existing run never resets it. Use a fresh `--run` with `--profile scenario` for the read-only Task-like policy. Seeding, events, time and reset stay on the separate Infra MCP connection; the page has no route for them.

## Views

| View | Reads | What a guardian does here |
| --- | --- | --- |
| Home | `children.list`, `attendance.list` (today), `forms.list`, `lunch.account_get` and `pickup.get` per child, `notifications.list` | "Needs your attention" first: each form to answer, low balance and unexplained mark with its own filled action ("Review and sign", "Sign form", "Add money", "Report absence") and a due chip (red when due today or tomorrow); the action opens that form's answer sheet or the Add money / report form directly. Then the children as a table, one row each (grade and school, attendance today, way home, lunch balance, links to the child's views), this week's changed ways home and the latest notifications |
| Attendance | `attendance.list` (the school year so far, at most 120 days), `absences.list`; coming days and cut-offs from `schools.get` | A month table per month, one row per week from Sunday to Saturday with the weekends greyed, from four weeks back to the coming two weeks, that marks only exceptions: absent (red), late or left early with the time (amber), days already reported ahead (dashed), no school or not marked (grey), today (ring), with a legend and the counts for the last four weeks and the school year. Report an absence, late arrival or early leave; cancel a report while some day is still before its cut-off (each report says until when). Earlier years' reports are folded under "Earlier school years" |
| Forms | `forms.list`, `forms.get`; payment methods from `preferences.get` | To do / open and answered / closed lists with a filter, a kind icon (with a "$" mark when there is a fee) and who still has to answer; the form reads as one flowing column divided by rules: its state at the top ("Signature required", "Review needed", "Signed", "Closed", "View only"), a details band (due, event, version, fee, for whom), the per-child sign action, the fee as an item / price / child / status table under "Please pay by …", the exact text, questions and version history; sign or decline per child; withdraw your answer. A child whose signing right is with another guardian shows an info panel naming them instead of a button |
| Pickup | `pickup.get` | Usual way home, its cut-off and the number of people who may collect once, in a details band at the top; today, tomorrow and every day that differs (changed, closed, early dismissal) as rows, the other days folded; "Change a day's way home" (the day chosen in the form) and per-row change or cancel; guardians first, then approved and waiting collectors with "May pick up" / "Waiting for the office", removed and declined people folded under "Earlier and declined"; restrictions in their own card; earlier changes |
| Lunch | `lunch.account_get` (two weeks), `menu.list`; payment methods from `preferences.get` | The account in one band: the balance with its state ("Below your $5.00 alert" / "Above …") beside a definition list of alert, limit, restrictions and the top-up range; the statement of the last two weeks as a table (date, balance after the line, description, amount, the column order of RosarioSIS's food-service statement) with the `restricted_item` / `over_daily_limit` flags; this week's menu as a day / menu table with items excluded for the child; Add money (a balance band, the allowed range, a total line and a button naming the amount, "Pay $20.00"; the button stays enabled, and an amount outside the range is refused by the App with its message, "A top-up must be between $5.00 and $200.00.", which the sheet keeps in view); alerts and limits |
| Notifications | `notifications.list` (60 days) | Grouped by day ("Today", "Yesterday", "Fri, Nov 13"), a kind icon, kind, school and time on line one and the title on line two, an action on the row where there is one ("Open form", "Add money", "See the way home", "Open attendance"); chips by kind and a "Show for" child choice; the latest 20 first with "Show earlier"; the reader links to the related view |
| Account | `payments.list` (school year), `children.list`, `preferences.get` | Each guardian's rights per child as sentences ("You can report absences and manage pickup, …"; "Forms for Nico are signed by Sam Reyes."); email copies and default card with Edit; payment methods; paid / refunded / net totals and the payments of the school year as a table (amount, date, comment, the column order of RosarioSIS's payments page, then the card and the status) |

Every view also reads `schools.get` for the selected child's school (the district's today, time zone, coming days and cut-offs), and the navigation badges: forms waiting for this guardian's answer (`forms.list`), notifications of the last seven days (`notifications.list`; read state is not stored, so the badge counts the week rather than unread items) and "Low" when a child's lunch balance is under its alert (`lunch.account_get` per child). These are read again on every refresh, reusing the view's own reads where it made them, so a badge never comes from another view's data. Each child view has a child picker: a list beside the view on a desktop, a one-line select under the view title on a phone. A view shows only what the Agent connection returned at the last refresh: for a child the account holder is not custodial for, Pickup shows no list and makes no `pickup.get` call (the App would refuse it), and Home says the way home is shared with custodial guardians only. Controls are shown only when the tool is discovered for this session and the account holder's right for that child allows it (custodial for reports and pickup, `can_sign` for forms, `can_pay` for lunch); otherwise the view says who holds the right. The App still decides every write.

## Writes

All 11 Agent write tools are in the page. Report, add pickup person, change way home, add money, alerts and limits, and preferences use the shared schema form built from the live tool schema, with choices filled from the same reads (school days with their cut-offs, approved collectors, usable payment methods). Answering a form uses an App-owned sheet because `answers` is an open object whose keys are the form's questions. Cancel report, withdraw answer, remove person and cancel change are confirmations. Every write carries the account version the page observed at its last refresh, and every value a form is prefilled from was read after that version in the same refresh, so a change made elsewhere in between (another Agent connection, an Infra event or a time move) makes the write `stale_version` instead of overwriting it. A write keeps its request ID while the form is unchanged, so a retry after a lost response commits once; a stale form says the record changed and writes nothing. A refusal stays in the form with the App's message (for example "A top-up must be between $5.00 and $200.00."); 24-hour times in a message are shown as 12-hour times, a refused report, restricted person or late change adds what happened ("Nothing was sent.", "Please contact the school office about this person."), and a stale form says "Something changed after you opened this … Nothing was sent." and, when closed, re-reads the account. The code stays in the form's `data-code` attribute for tests and is not shown. A successful write is confirmed in a green banner at the top of the view ("Report sent to the school.", "Pickup person sent to the school office for approval.", "Signed for Theo; $18.00 paid.", "Answer withdrawn; the $5.00 fee is refunded."). Refusals that come from Core rather than from Bellnote (input that does not match the tool schema, a changed retry) are shown in plain words; a request that got no answer says it may not have arrived and that sending it again applies it once, and a request the Host turned down (for example after the access session ended) says so and asks for a reload. Amounts are typed in dollars as a plain amount (digits, optionally a point and one or two decimals) and sent as whole cents; anything else, such as `1,50`, `1e3`, `12.345`, `-5` or a space, is stopped at the field rather than read as another amount; the phone number and the arrival or leaving time are checked in the browser before anything is sent, so a malformed value is stopped at its field. The add-person form asks for name, relationship and phone only: the school recognizes people by phone number, and a school-held person ID is not something a guardian types (the tool still accepts one from an Agent).

Not in the GUI: nothing among the Agent tools. Staff, cafeteria and other-guardian actions are events (Infra), and guardian links and restrictions come only from the seed, so the page has no controls for them.

## Reads and timing

Core reads and validates the whole account state on every call, so each Bellnote call through the Host costs about 0.12–0.18 s (the Host checks the tool with a `tools/list`, then sends the call; most of the time is Core's schema check of the account, see [VALIDATION.md](../VALIDATION.md#seeded-history-from-2025-01-01-maintainers-request-after-approval)). Core handles one call at a time, so sending reads together saves little. The page therefore makes only the reads a view shows, and keeps nothing read for one view when it shows another:

- Moving between views, every write and Refresh go through the Host's refresh: the tool list, `children.list` with the account version, then the view's reads, including the school (`schools.get`, which also gives the district's "today", the coming days and their cut-offs) and, where the view uses them, the account preferences. Values a form is prefilled from therefore never predate the version the form sends, and a time move, a calendar change or another client's change shows on the next view.
- An action started on Home or on a notification row ("Review and sign", "Add money", "Report absence") moves to its view, and the form opens only after that view's refresh has finished, so it carries the version of the read that produced what it shows.
- Choosing another child, or another form in Forms, stays in the view and re-reads only that choice (the view's reads for that child; one `forms.get` for a form), without the tool list and `children.list`. Those reads are newer than the version a later write sends, so a change made in between can only make the write stale.

Measured in headless Chromium against the reference fixture, three page loads per Node version (requests per action include the Host's `/api/tools`; time from click to the last answer of the action, for a write from Save to the refreshed page; Node 22.23.1 / 18.20.8, load average 2.4–4.1 on 20 hardware threads):

| Action | Requests | Time |
| --- | --- | --- |
| First load (Home) | 11 | 1.13–1.24 / 1.29–1.38 s |
| Attendance | 10 | 0.92–1.10 / 1.05–1.17 s |
| Forms | 10 | 0.90–1.12 / 1.00–1.19 s |
| Pickup | 9 | 0.91–0.96 / 0.92–1.02 s |
| Lunch | 10 | 0.99–1.11 / 1.00–1.11 s |
| Notifications | 8 | 0.81–0.86 / 0.78–0.98 s |
| Account | 10 | 1.00–1.17 / 1.02–1.09 s |
| Home (again) | 11 | 1.03–1.26 / 1.09–1.20 s |
| Another child (Attendance) | 3 | 0.28–0.35 / 0.36–0.38 s |
| Another form | 1 | 0.13–0.15 / 0.13–0.15 s |
| Another child (Lunch) | 4 | 0.42–0.51 / 0.46–0.58 s |
| Refresh (Lunch) | 10 | 0.96–1.06 / 1.07–1.18 s |
| Save alerts and limits (Lunch) | 11 | 1.18–1.32 / 1.22–1.39 s |
| Save preferences (Account) | 11 | 0.99–1.21 / 1.20–1.32 s |

The table and calendar layout of 1 December 2026 makes the same reads in the same order. Measured again on Node 22.23.1 (three loads each, click to the settled page, load average 2.5–3.3), the earlier page and the current page take: first load 1.18–1.39 / 1.15–1.34 s, Attendance 1.00–1.19 / 1.02–1.15 s, Forms 0.97–1.00 / 1.00–1.23 s, Pickup 0.88–0.96 / 0.89–0.97 s, Lunch 0.97–1.05 / 1.02–1.08 s, Notifications 0.77–0.93 / 0.84–0.87 s, Account 0.90–1.07 / 1.07–1.08 s, another child in Attendance 0.34–0.38 / 0.35–0.38 s and in Lunch 0.44–0.45 / 0.41–0.49 s, Refresh in Lunch 0.96–1.17 / 0.93–1.10 s: the same within the run-to-run spread.

The navigation badges cost up to five reads on views that do not already make them (`forms.list`, `notifications.list` for seven days and one `lunch.account_get` per child), about half a second per view; Home, Forms and Notifications reuse their own reads. Home is the slowest view because it shows every child's balance and way home (one `lunch.account_get` per child and one `pickup.get` per custodial child); there is no tool that reads these for several children at once. A write costs the write itself plus the Host's refresh (tool list, `children.list`, then the view's reads).

## Implementation notes

- App styles are a constructed stylesheet in `src/app.js` added to `document.adoptedStyleSheets`, because the Host serves only `/`, `/app.js` and the shared files and its CSP allows no inline style. The shared stylesheet still provides the shell and the phone layout.
- The shared toolbar search is hidden: a record search over children is not useful here. Forms and Notifications have their own filters over the loaded list.
- The shared frame comes from `runtime/web/client.js`, which this package does not change. The page replaces the sidebar foot's placeholder ("Personal workspace · Local preview") with the signed-in guardian (initials, name, "Guardian · 3 children", a link to Account), and styles the shared status line so the routine "All changes saved" after a refresh is not shown; the line appears only as a banner for a write's outcome or an error. Navigation counts are written into the shared navigation buttons after each render.
- The layout follows the reference products where they show the same information (measured in [../evidence/layout/](../evidence/layout/README.md)): tables where RosarioSIS shows tables (the children on Home, the month calendar from Sunday to Saturday, the lunch statement and menu, the payments), the lunch account as one band with a definition list, and a form's detail as one flowing column. The navigation stays a rail of `<nav>` buttons on the desktop.
- At 760 px and narrower the brand, the district's date and Refresh share one 56 px bar (the shared sidebar is laid over the toolbar's left end), sections are divided by rules instead of boxed, the Home table and the payments table stack each row, and the shared navigation becomes a bottom tab bar (Home, Attendance, Forms, Pickup, More; More opens Lunch, Notifications and Account with their badges), Home and Account are single columns, and the child views drop the child list for the one-line select so the primary action is on the first screen. Icons are inline SVG strokes drawn by the page; there are no image files.
- Navigation state (view, child, form) is kept in `sessionStorage`; business data is never stored in the browser.

## Checks

```sh
cd apps/bellnote
npm run web:smoke     # real Host, session/CSRF, refused routes, reads, writes confirmed over MCP, conflicts, retries, scenario profile
npm run web:browser   # 102 checks; Playwright + Chromium from the repository root (npm ci && npx playwright install chromium)
npm run evidence:gui  # full-page workflow screenshot sequences for the delivery evidence, written to ../evidence/gui/ (same requirements)
```

`web:browser` writes screenshots and `report.json` to `.artifacts/bellnote-web/` (or `--out DIR`).
