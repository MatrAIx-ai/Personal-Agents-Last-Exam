# Bellnote: measured layout comparison with the RosarioSIS parent portal

Measured with the repository skill `gui-layout-compare` (`skills/env/skills/gui-layout-compare/`, facts version 9,
scripts used unchanged, as on upstream main 43bb3f3). The reference is the only live parent portal reachable without
creating an account: the RosarioSIS public demo, signed in with the parent account the project publishes at
https://www.rosariosis.org/demo/ (`parent` / `parent`).

**Result.** Desktop 1280×900: **complete, 9 of 9 expected pairs scored, average 0.41**, under the 0.50 mark, so the
run does not pass. Phone 390×844: **0.63** over 1 of 1 pair, **pass**. Open [report/index.html](report/index.html) and
[phone/report/index.html](phone/report/index.html) from a checkout (GitHub shows HTML as source): each pair's two
pictures side by side and its structure table.

| Pair | Bellnote state | Reference page (`https://www.rosariosis.org/demonstration/Modules.php?modname=` …) | Score (this run) | Earlier run (2 December, page of commit 1d03618) |
| --- | --- | --- | --- | --- |
| b01-home | Home at the start | `misc/Portal.php` | 0.47 | 0.47 |
| b02-attendance | Attendance, Theo (status now, then the calendar) | `School_Setup/Calendar.php` | 0.61 | failed reference capture ("Error: There are no calendars yet setup."), not scored |
| b04-report-form | Report form opened and filled in, not sent | `Users/Preferences.php&tab=password` (as it opens, not submitted) | 0.36 | 0.36 |
| b08-pickup | Pickup, Theo | `Students/Student.php&category_id=3&student_id=1` | 0.42 | 0.42 |
| b11-way-home | Pickup after June Park was added and Wednesday changed to Rosa | `Students/Student.php&category_id=3&address_id=1` | 0.42 | 0.42 |
| b12-lunch | Lunch, Ines ($3.10, below the alert) | `Food_Service/Accounts.php` | 0.43 | 0.43 |
| b14-lunch-statement | Lunch, Ines after a top-up, new alert and a cafeteria charge, after reload | `Food_Service/Statements.php&search_modfunc=list&year_start=2026&month_start=06&day_start=05&year_end=2026&month_end=12&day_end=01&type=student&detailed_view=true` | 0.71 | 0.71 |
| b16-preferences | Account, Notification preferences form open | `Users/Preferences.php&tab=display_options` | 0.18 | 0.18 |
| b17-payments | Account after saving the preferences and reloading | `Student_Billing/StudentPayments.php` | 0.15 | 0.15 |
| b20-phone-lunch (390×844) | Lunch through More, Ines | `Food_Service/Accounts.php` | 0.63 | 0.63 |

The earlier run, for comparison only, was incomplete: 0.42 over 9 scored of 10 expected pairs, with b02 a failed
reference capture and b07 scored (0.61). This run differs in two ways:

- **b02 is scored.** The demo's calendar page served its month calendar again (December 2026, the demo's 2026-2027
  school year), and the pair scored 0.61. On 2026-12-01, against the November calendar and the page before the status
  card moved above it, it had scored 0.65.
- **b07 is no longer measured.** It paired a Bellnote form whose signing right is with another guardian with
  RosarioSIS's User Info page (the account's own record and permissions): the role matched, the workflow state only
  loosely. It is now a qualitative reference (not scored) in [../reference-pairs.md](../reference-pairs.md), pair 7.

The page changes of this round (a location trail in the desktop top bar, and a Status block, a "Next:" line and a
paid band on a form's detail) left every fact of the other eight pairs and of the phone pair unchanged: their scores
are the same as on 2 December.

Pairs 3, 5, 6, 7, 9, 13, 15, 18 and 19 of [../reference-pairs.md](../reference-pairs.md) are qualitative references
(not scored), and pair 10 is N/A; all of them are left out of both measurement lists.

| Pair | Why not measured |
| --- | --- |
| 3, 6, 13 | ParentSquare product-page illustrations: qualitative reference (not scored), not a live business page |
| 5, 15, 19 | ParentSquare App Store listing images of a native app: qualitative reference (not scored) |
| 18 | PowerSchool Mobile App Store listing image: qualitative reference (not scored) |
| 9 | PowerSchool documentation figure of the staff UI: qualitative reference (not scored); a help page does not replace a business page |
| 7 | RosarioSIS User Info (the account's own record and permissions) beside a form whose signing right is with another guardian: same role, loosely matching state, so a qualitative reference (not scored) |
| 10 | RosarioSIS Registration is a one-line note; RosarioSIS's parent role has no step for adding a pickup person, so there is no matching page (N/A) |

**The parent signature state.** No live page reachable read-only shows a parent signing a form: RosarioSIS's parent
role has no permission forms, and ParentSquare and PowerSchool have no page reachable without a district sign-in. The
signature pair (pair 6) therefore stays a qualitative reference (not scored), now matched by state: ParentSquare's form
post with "Signature Required" and its fee, beside Bellnote's form whose signature is required (Ines, $5.00 fee)
before anything is sent ([../gui/forms-signature-required.png](../gui/forms-signature-required.png)).

## Why the desktop average stays under 0.50: the rows that cannot agree

Every row named here is from [layout-compare.txt](layout-compare.txt).

- **`side rail width 215 left` vs `-` (0%) on all nine pairs.** RosarioSIS draws its black MENU / PRINT / HELP /
  LOGOUT strip (0,0, 1280×40) as `<footer id="footer">`, and the skill leaves site footers out. Without a top bar,
  its dark sidebar `<aside id="menu">` (224 px, starting at y 39) does not start at the top bar's edge, so it is
  measured as the first of two columns (`columns 2`, `widest column 1056`), not as a rail. Both products have the
  same shell, a full-height left navigation and a main area; Bellnote's navigation stays a `<nav>` in a rail.
- **`columns -` vs `2` and `widest column -` vs `1056` (0%) on b01, b16, b17.** The same `<footer>` effect: the
  reference's "2" is its sidebar plus its main area. Bellnote's Home and Account are the rail plus one column. The
  list-and-detail views (attendance, pickup, lunch) agree 100% on `columns` only because their child list and detail
  make two columns.
- **`list row width / height / cells per row` vs `-` (0%) on b04, b08, b11, b12, b16, b17.** The demo account is
  almost empty: one contact, no transactions ("No transactions were found."), no payments ("No payments were
  found."), and the password and display-options forms hold no list. Bellnote's pages carry the parent's real
  lists there (reports to the school behind the open form, the way home for the next two weeks and the people who may
  collect, the lunch statement, the payments of the school year). Removing them would remove required information.
- **b04 and b16 measure the page behind a dialog.** Bellnote's forms open as dialogs over the view they belong to;
  the skill measures the page behind them (the attendance reports, the account), while RosarioSIS's forms are pages
  of their own.
- **b02 `cells per row 2` vs `7` and `content starts at 75` vs `12`.** The largest list on Bellnote's page is the
  reports to the school (with the eight reports of earlier school years folded under them), not the seven-day
  calendar weeks; and the status card (today's state, the next report, the report action) sits above the calendar,
  which the parent's next action needs (it is the first thing a parent has to see).

Earlier change (commit 8814dec): what changed on the page for this comparison, and what each moved (before: the
same ten states measured on the page before the change, 0.38 average): Home's children became one table row each
instead of three cards (b01 0.34 → 0.47); the Lunch account became one band with a definition list instead of four
tiles, and the statement and menu became tables (b12 0.31 → 0.43, b14 0.52 → 0.71); a form's detail became one
flowing column with a details band instead of bordered cards (b07 0.45 → 0.62, before b07 became qualitative); the
attendance calendar became a seven-day table (b02 0.65 → 0.65); Account payments became a table in RosarioSIS's
column order (Amount, Date, Comment; b16/b17 unchanged); on the phone the header became one 56 px bar and the
sections are divided rather than boxed (b20 0.30 → 0.63). b04 moved 0.40 → 0.36 because the calendar behind the
dialog grew.

## How it was measured

- **Capture:** 2026-12-26, 23:52–23:54 America/Los_Angeles (all four sides in one run). The demo's sidebar date read
  Sunday December 27 2026 (its own time zone) and its school year 2026-2027.
- **App:** `apps/bellnote` at commit 04f5228 ("Bellnote page: form status with signer, time and version, next action
  line, paid band; location trail in the desktop top bar; …"), the final page commit; later commits change only
  documentation, evidence and the data labels. Bellnote's URLs in the facts files carry the view address (`#view=…`).
- **Host:** the shared Web Host `runtime/web/server.cjs` of this branch (merged with upstream main 43bb3f3), on
  Node 22.23.1, run `bellnote-layout`, profile `sandbox`, a fresh temporary state directory from
  `fixtures/reference.json` (clock Tuesday, November 17, 2026 07:00 America/Los_Angeles), a free port chosen by the
  operating system. The script starts and stops the Host itself.
- **Browser:** Python 3.12.2, Playwright 1.59.0, Chromium headless shell 147.0.7727.15 (Playwright build 1217),
  device scale 1, locale en-US, time zone America/Los_Angeles, no mobile emulation on either side.
- **Viewport:** 1280×900 (desktop) and 390×844 (phone), the same on both sides.
- **Settle time:** reference: network idle, fonts ready, then 1.5 s; Bellnote: `#app[aria-busy=false]` with a
  rendered detail, network idle, then 1.0 s.
- **Driver:** [../../scripts/layout-measure.py](../../scripts/layout-measure.py) (Python standard library and
  Playwright). On the reference side it signs in once and opens each page by URL, nothing else. On Bellnote's side it
  drives the page's own controls through the steps of `tests/web-evidence.cjs` up to each state (report Wednesday
  Nov 18 for Theo, add June Park, change Wednesday to Rosa, a $20 top-up for Ines, alert $8 with no limit, one
  cafeteria charge applied through the Infra MCP `env.apply_event`, Refresh and reload, Account Edit with card 2291,
  Save and reload). Those writes go to the temporary run only.
- **Every picture was looked at:** no pair shows a sign-in page, an error line or another state. Reference titles:
  "Rosario Student Information System", "Calendars" (the December 2026 month calendar), "My Preferences | Password",
  "Student Info | Addresses & Contacts" (twice), "Student − Accounts | Account Information" (twice, desktop and
  phone), "Student − Statements", "My Preferences | Display Options", "Payments". The RosarioSIS pages show only the
  demo's own placeholders ("Parent P Parent", "Student S Student") and no photographs of people.
- **On the demo:** only pages were opened. No form was submitted and nothing was created, changed or deleted.

```sh
# from the repository root; Python 3.9+ with `pip install playwright` and its Chromium, Node 18+ for the Host
D=apps/bellnote/scripts/layout-measure.py K=skills/env/skills/gui-layout-compare/scripts O=/tmp/bellnote-layout
python3 -I $D ref        $O/reference.json       $O/shots-ref       --width 1280 --height 900
python3 -I $D cand       $O/candidate.json       $O/shots-app       --width 1280 --height 900
python3 -I $D ref-phone  $O/reference-phone.json $O/shots-ref-phone --width 390  --height 844
python3 -I $D cand-phone $O/candidate-phone.json $O/shots-app-phone --width 390  --height 844
python3 -I $K/layout_compare.py $O/reference.json $O/candidate.json --title "Bellnote and the RosarioSIS parent portal (desktop 1280x900)" --report $O/report > $O/layout-compare.txt
python3 -I $K/layout_compare.py $O/reference-phone.json $O/candidate-phone.json --title "Bellnote and the RosarioSIS parent portal (phone 390x844)" --report $O/report-phone > $O/layout-compare-phone.txt
```

## Files

- `reference.json`, `candidate.json`, `layout-compare.txt`, `report/` — desktop.
- `phone/reference.json`, `phone/candidate.json`, `phone/layout-compare.txt`, `phone/report/` — phone.
- The pictures are the copies in `report/shots/` and `phone/report/shots/`; the `shot` paths inside the facts files
  name the capture folders, which are not committed. Bellnote's URLs in the facts files are the Host's address
  without the access token. No MHTML was saved; the reference side is the live demo.
