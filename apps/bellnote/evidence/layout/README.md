# Bellnote: measured layout comparison with the RosarioSIS parent portal

Measured with the repository skill `gui-layout-compare` (`skills/env/skills/gui-layout-compare/`, facts version 9,
scripts used unchanged). The reference is the only live parent portal reachable without creating an account: the
RosarioSIS public demo, signed in with the parent account the project publishes at https://www.rosariosis.org/demo/
(`parent` / `parent`).

**Result.** Desktop 1280×900: average **0.41** over 10 of 10 pairs, pass mark 0.50, **fail** (complete; one of the ten, b02, was scored against an error page of the demo, see below). Phone
390×844: **0.63** over 1 of 1 pair, **pass**. Open [report/index.html](report/index.html) and
[phone/report/index.html](phone/report/index.html) from a checkout (GitHub shows HTML as source): each pair's two
pictures side by side and its structure table.

| Pair | Bellnote state | Reference page (`https://www.rosariosis.org/demonstration/Modules.php?modname=` …) | Score |
| --- | --- | --- | --- |
| b01-home | Home at the start | `misc/Portal.php` | 0.47 |
| b02-attendance | Attendance, Theo (status now, then the calendar) | `School_Setup/Calendar.php` (on the day of this run: "Error: There are no calendars yet setup.", a failed capture, kept) | 0.32 |
| b04-report-form | Report form opened and filled in, not sent | `Users/Preferences.php&tab=password` (as it opens, not submitted) | 0.36 |
| b07-forms-denied | Forms, Regional band festival (signing is with Sam Reyes) | `Users/User.php` | 0.61 |
| b08-pickup | Pickup, Theo | `Students/Student.php&category_id=3&student_id=1` | 0.42 |
| b11-way-home | Pickup after June Park was added and Wednesday changed to Rosa | `Students/Student.php&category_id=3&address_id=1` | 0.42 |
| b12-lunch | Lunch, Ines ($3.10, below the alert) | `Food_Service/Accounts.php` | 0.43 |
| b14-lunch-statement | Lunch, Ines after a top-up, new alert and a cafeteria charge, after reload | `Food_Service/Statements.php&search_modfunc=list&year_start=2026&month_start=06&day_start=05&year_end=2026&month_end=12&day_end=01&type=student&detailed_view=true` | 0.71 |
| b16-preferences | Account, Notification preferences form open | `Users/Preferences.php&tab=display_options` | 0.18 |
| b17-payments | Account after saving the preferences and reloading | `Student_Billing/StudentPayments.php` | 0.15 |
| b20-phone-lunch (390×844) | Lunch through More, Ines | `Food_Service/Accounts.php` | 0.63 |

Pairs 3, 5, 6, 9, 13, 15, 18 and 19 of [../reference-pairs.md](../reference-pairs.md) are vendor images or a
documentation page, not live pages, and pair 10 (RosarioSIS Registration, a one-line note) has no counterpart to a
parent adding a pickup person; they are N/A there with the reason and are left out of both measurement lists.

| Pair | Why not measured |
| --- | --- |
| 3, 6, 13 | ParentSquare product-page illustrations: qualitative reference (not scored), not a live business page |
| 5, 15, 19 | ParentSquare App Store listing images of a native app: qualitative reference (not scored) |
| 18 | PowerSchool Mobile App Store listing image: qualitative reference (not scored) |
| 9 | PowerSchool documentation figure of the staff UI: qualitative reference (not scored); a help page does not replace a business page |
| 10 | RosarioSIS Registration is a one-line note; RosarioSIS's parent role has no step for adding a pickup person, so there is no matching page (N/A) |

**Failed capture kept: b02.** On 2026-12-02 the demo's sidebar had moved to the 2026-2027 school year and the
Calendars page showed only "Error: There are no calendars yet setup." (its picture is in the report). The page is an
expected page, so the pair stays in the run and is scored as captured (0.32): the reference now has no list rows and a
content width of 298 px. Choosing another school year in the demo's sidebar would change the demo session, which this
measurement does not do. On 2026-12-01 the same URL showed the month calendar and the pair scored 0.65.

## Why the desktop average stays under 0.50: the rows that cannot agree

Every row named here is from [layout-compare.txt](layout-compare.txt).

- **`side rail width 215 left` vs `-` (0%) on all ten pairs.** RosarioSIS draws its black MENU / PRINT / HELP /
  LOGOUT strip (0,0, 1280×40) as `<footer id="footer">`, and the skill leaves site footers out. Without a top bar,
  its dark sidebar `<aside id="menu">` (224 px, starting at y 39) does not start at the top bar's edge, so it is
  measured as the first of two columns (`columns 2`, `widest column 1056`), not as a rail. Both products have the
  same shell, a full-height left navigation and a main area; Bellnote's navigation stays a `<nav>` in a rail.
- **`columns -` vs `2` and `widest column -` vs `1056` (0%) on b01, b16, b17.** The same `<footer>` effect: the
  reference's "2" is its sidebar plus its main area. Bellnote's Home and Account are the rail plus one column. The
  list-and-detail views (attendance, forms, pickup, lunch) agree 100% on `columns` only because their child or form
  list and detail make two columns.
- **`list row width / height / cells per row` vs `-` (0%) on b02 (this run), b04, b08, b11, b12, b16, b17.** The demo account is
  almost empty: one contact, no transactions ("No transactions were found."), no payments ("No payments were
  found."), and the password and display-options forms hold no list. Bellnote's pages carry the parent's real
  lists there (reports to the school behind the open form, the way home for the next two weeks and the people who may
  collect, the lunch statement, the payments of the school year). Removing them would remove required information.
- **b04 and b16 measure the page behind a dialog.** Bellnote's forms open as dialogs over the view they belong to;
  the skill measures the page behind them (the attendance reports, the account), while RosarioSIS's forms are pages
  of their own.
- **b02 `list row width / height / cells per row` vs `-` and `content width 925` vs `298`.** In this run the demo's
  Calendars page held only its "no calendars yet setup" error line (see above). On 2026-12-01 the rows were `cells per
  row 2` vs `7`: the largest list on Bellnote's page is the reports to the school (with the eight reports of earlier
  school years folded under them), not the seven-day calendar weeks.

Change measured in this run (commit 1d03618): Attendance now opens on the status now (today's state, the next report and its
state, the report and cancel actions) above the calendar. On Bellnote's side of b02 that moved `content starts at` from
39 to 75 px and `content width` from 961 to 925 px; the rest of b02's drop (0.65 → 0.32) is the reference's error
page. Forms now show one primary action or a line saying nothing is to be done: b07 0.62 → 0.61 (`list row height`
and `widest column`). Every other pair scored as on 2026-12-01.

Earlier change (commit 8814dec): what changed on the page for this comparison, and what each moved (before: the same ten states measured on the page
before the change, 0.38 average): Home's children became one table row each instead of three cards (b01 0.34 → 0.47);
the Lunch account became one band with a definition list instead of four tiles, and the statement and menu became
tables (b12 0.31 → 0.43, b14 0.52 → 0.71); a form's detail became one flowing column with a details band instead of
bordered cards (b07 0.45 → 0.62); the attendance calendar became a seven-day table (b02 0.65 → 0.65, see above);
Account payments became a table in RosarioSIS's column order (Amount, Date, Comment; b16/b17 unchanged, see above);
on the phone the header became one 56 px bar and the sections are divided rather than boxed (b20 0.30 → 0.63).
b04 moved 0.40 → 0.36 because the calendar behind the dialog grew.

## How it was measured

- **Capture:** 2026-12-02, 12:52–13:10 America/Los_Angeles. The demo's sidebar date read Wednesday December 02 2026 and its school year 2026-2027.
- **App:** `apps/bellnote` at commit 1d03618 ("Bellnote page: attendance status and next report at the top, one next
  action per form, addresses for each view"); the page code is unchanged in the commits after it. Bellnote's URLs in
  the facts files carry the view address (`#view=…`).
- **Host:** the shared Web Host `runtime/web/server.cjs` of this branch (merged with upstream main a53babc), on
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
  Nov 18 for Theo, open the band festival form, add June Park, change Wednesday to Rosa, a $20 top-up for Ines, alert
  $8 with no limit, one cafeteria charge applied through the Infra MCP `env.apply_event`, Refresh and reload, Account
  Edit with card 2291, Save and reload). Those writes go to the temporary run only.
- **Every picture was looked at:** no pair shows a sign-in page or another state; b02's reference is the demo's own error line (above). Reference titles:
  "Rosario Student Information System", "Calendars" (with the error line above), "My Preferences | Password", "User Info | General Info",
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
