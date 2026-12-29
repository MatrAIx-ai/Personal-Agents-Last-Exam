# Bellnote: measured layout comparison with the RosarioSIS parent portal

Measured with the repository skill `gui-layout-compare` (`skills/env/skills/gui-layout-compare/`, facts version 9,
scripts used unchanged, as on upstream main 43bb3f3). The reference is the only live parent portal reachable without
creating an account: the RosarioSIS public demo, signed in with the parent account the project publishes at
https://www.rosariosis.org/demo/ (`parent` / `parent`).

**Result.** Desktop 1280×900: **complete, 8 of 8 expected pairs scored, average 0.40**, under the 0.50 mark, so the
run does not pass. Phone 390×844: **complete, 4 of 4 expected pairs scored, average 0.36**, under the mark, so it does
not pass either. The rows that cannot agree, and why, are listed below. Open [report/index.html](report/index.html)
and [phone/report/index.html](phone/report/index.html) from a checkout (GitHub shows HTML as source): each pair's two
pictures side by side and its structure table.

## What changed on the page, and why it is closer to the reference

The reviewer asked to align the parent portal's navigation and forms. The page of commit ce8270b changes the
structure where RosarioSIS's parent pages differ, keeping Bellnote's name, colours, wording, workflows and controls:

- **Menu.** RosarioSIS puts the user's name and the date under its logo at the top of the menu, then the modules as
  full-width rows divided by lines. Bellnote's menu now starts with the guardian ("Maya Chen", "Guardian · 3
  children") and the district's day and time zone (moved from the top bar and from the foot of the menu), then the
  seven sections as full-width rows divided by rules; the menu is 224 px wide, as RosarioSIS's.
- **Page title.** Every RosarioSIS page opens with the module's icon and a large title ("Student − Accounts"). Every
  Bellnote page now opens with the section's icon and the title ("Home", "Lunch − Ines Okafor", "Forms − Grade 3
  aquarium trip · Theo"); the earlier 80 px top bar with the date and a location trail is gone (its trail showed
  "Home nullnullnullnull" on the submitted head, a defect found in this pass). Refresh stays at the right of the
  title line. The content starts 16 px from the menu and uses the full width, as RosarioSIS's (before: 43 px and at
  most 1000 px).
- **Home** follows RosarioSIS's first page: a greeting band ("Hello, Maya." and the day and schools, as "Good
  Morning, Parent P Parent." / "You are a Parent on the system."), the notes that need the guardian as bars with a
  coloured left edge and the action at the right (as RosarioSIS's "Note: 1 new fee" and "Warning:" bars), "3 children
  were found." over the children's table (as "1 student was found."), then the changed ways home and the latest
  notifications as full-width sections instead of two boxed cards side by side.
- **Account** is one page with tabs, as RosarioSIS's My Preferences (Display Options, Print Options, Password,
  Student Fields): Family and rights, Notifications by email, Payment methods, Payments. The payments end with their
  totals under the list (paid, less refunded, net), as RosarioSIS's payments page ends with "Total from Fees / Less:
  Total from Payments / Balance".
- **Phone.** RosarioSIS opens its menu from a MENU button at the top left. Bellnote's phone layout had a bottom tab
  bar with More; it now has the menu button at the top left of its 56 px bar, opening a panel with the guardian, the
  day and the seven sections, and the page title under the bar.

## Pairs, before and after

Before: the submitted report of commit 45e6d58 (page of commit 04f5228, measured 2026-12-26). After: this run (page of
commit ce8270b, measured 2026-12-29).

| Pair | Bellnote state | Reference page (`https://www.rosariosis.org/demonstration/Modules.php?modname=` …) | Before | After |
| --- | --- | --- | --- | --- |
| b01-home | Home at the start | `misc/Portal.php` | 0.47 | 0.43 |
| b02-attendance | Attendance, Theo (status now, then the month calendar) | `Attendance/DailySummary.php` (the parent role's attendance page: the student's attendance by day) | 0.61 against `School_Setup/Calendar.php` | 0.40 |
| b04-report-form | Report form opened and filled in, not sent | was `Users/Preferences.php&tab=password` | 0.36 | not measured: qualitative reference (see below) |
| b08-pickup | Pickup, Theo | `Students/Student.php&category_id=3&student_id=1` | 0.42 | 0.41 |
| b11-way-home | Pickup after June Park was added and Wednesday changed to Rosa | `Students/Student.php&category_id=3&address_id=1` | 0.42 | 0.40 |
| b12-lunch | Lunch, Ines ($3.10, below the alert) | `Food_Service/Accounts.php` | 0.43 | 0.40 |
| b14-lunch-statement | Lunch, Ines after a top-up, new alert and a cafeteria charge, after reload | `Food_Service/Statements.php&search_modfunc=list&year_start=2026&month_start=06&day_start=05&year_end=2026&month_end=12&day_end=01&type=student&detailed_view=true` | 0.71 | 0.68 |
| b16-preferences | Account › Notifications by email, its form open | `Users/Preferences.php&tab=display_options` | 0.18 | 0.33 |
| b17-payments | Account › Payments after saving the preferences and reloading | `Student_Billing/StudentPayments.php` | 0.15 | 0.17 |
| **Desktop average** | | | **0.41 over 9 (complete, fail)** | **0.40 over 8 (complete, fail)** |
| b20-phone-lunch (390×844) | Lunch through the menu, Ines | `Food_Service/Accounts.php` | 0.63 | 0.63 |
| b21-phone-home (390×844) | Home at the start | `misc/Portal.php` | – | 0.32 |
| b22-phone-attendance (390×844) | Attendance, Theo | `Attendance/DailySummary.php` | – | 0.20 |
| b23-phone-pickup (390×844) | Pickup, Theo | `Students/Student.php&category_id=3&student_id=1` | – | 0.29 |
| **Phone average** | | | **0.63 over 1 (complete, pass)** | **0.36 over 4 (complete, fail)** |

Pair changes in this round:

- **b02 now uses the parent role's own attendance page.** RosarioSIS's parent menu lists Attendance → Daily Summary,
  which shows the student's attendance by day; the school calendar used before shows school days and events, not a
  child's attendance. The new pair is the same role, page and workflow state; it scores lower.
- **b04 is a qualitative reference (not scored).** It paired Bellnote's absence report form with RosarioSIS's
  password form; RosarioSIS's parent role has no form to report an absence, so no reference page shows the same
  workflow state.
- **b17** measures Bellnote's Payments tab (before: the whole Account page with the payments at its end).
- **Phone pairs** were added for every state with a live reference page that the skill can score at 390×844: home,
  attendance and pickup (b21–b23), besides lunch (b20). Account preferences and payments at 390 px are not in the
  run: RosarioSIS's `Users/Preferences.php&tab=display_options` and `Student_Billing/StudentPayments.php` at that
  width show no list and fewer than 12 pieces of text, which the skill leaves unscored ("the reference shows no
  content column, card grid or list"), so they are qualitative references
  ([../reference-pairs.md](../reference-pairs.md), pairs 24 and 25).

Pairs 3, 4, 5, 6, 7, 9, 13, 15, 18, 19, 24 and 25 of [../reference-pairs.md](../reference-pairs.md) are qualitative
references (not scored), and pair 10 is N/A; all of them are left out of both measurement lists.

**The parent signature state.** No live page reachable read-only shows a parent signing a form: RosarioSIS's parent
role has no permission forms, and ParentSquare and PowerSchool have no page reachable without a district sign-in. The
signature pair (pair 6) stays a qualitative reference (not scored). Signing itself is shown in the running App at both
widths in [../gui/signing/README.md](../gui/signing/README.md).

## Why both averages stay under 0.50: the rows that cannot agree

Every row named here is from [layout-compare.txt](layout-compare.txt) and
[phone/layout-compare.txt](phone/layout-compare.txt).

- **Desktop `side rail width 224 left` vs `-` (0%) on all eight pairs.** RosarioSIS draws its black MENU / PRINT /
  HELP / LOGOUT strip (0,0, 1280×40) as `<footer id="footer">`, and the skill leaves site footers out. Without a top
  bar, its sidebar `<aside id="menu">` (224 px, starting at y 39) does not start at the top bar's edge, so it is
  measured as the first of two columns (`columns 2`, `widest column 1056`), not as a rail. Both products have the
  same shell, a full-height menu on the left and a main area; Bellnote's menu is now the same width (224 px).
- **Desktop `columns -` vs `2` and `widest column -` vs `1056` (0%) on b01, b16, b17.** The same `<footer>` effect:
  the reference's "2" is its menu plus its main area. Bellnote's Home and Account are the menu plus one column. The
  attendance, pickup and lunch pages agree on `columns` only because their child list and the page make two
  columns.
- **Phone `top bar height 56` vs `-` (0%) on all four pairs.** On the phone RosarioSIS's strip with the MENU button
  is the same `<footer>`; Bellnote's bar with its menu button is a header.
- **List rows where the demo account is empty (0% each on b02, b08, b11, b12, b16, b17).** The demo shows one contact,
  no lunch transactions, its attendance as one table row with a column per day, "No payments were found." and forms with no list; Bellnote's
  pages carry the guardian's real lists there (the reports to the school, the way home for the next two weeks and the
  people who may collect, the lunch statement, the payments of the school year). Removing them would remove required
  information.
- **Home rows (b01 `list row height 244` vs `53`, `cells per row 6` vs `1`) and phone cards (b21–b23 `cards across 1`
  vs `-`).** Bellnote's Home sections (the notes, the children, the changed ways home, the latest notifications) are
  four full-width blocks of one kind, which the skill counts as list rows on the desktop and as a one-column card grid
  on the phone (the attention items and the day rows at 346 px also count as cards there); RosarioSIS's largest list
  on its first page is its greeting band (one cell per row, 53 px).
- **b16 `content width 1012` vs `645`.** RosarioSIS's preferences form sits in a 520 px box in the middle of the page;
  Bellnote's form is a dialog over the Account tabs, and the skill measures the page behind the dialog.
- **b17 `content width 904` vs `422`.** The demo's payments page holds only its totals; Bellnote's holds the payments.
- **b22 `columns -` vs `2`, `content width 319` vs `188`.** At 390 px RosarioSIS turns the attendance table on its
  side (a column of dates beside a column of marks); Bellnote shows its status, the report action and the month
  calendar.

Measured before this round's page change (the submitted report of 45e6d58), the same rows were the ones that
disagreed. This round's structural changes moved `content starts at` to agree (b01 70% → 97%, b16 69% → 96%,
b17 69% → 84%) and b16's content width; the pages with a child list start their content further right now (the page
title's icon), and Home's sections are counted as rows.

## How it was measured

- **Capture:** 2026-12-29, 10:10:59–10:12:30 America/Los_Angeles, all four sides in one run (desktop reference
  10:10:59–10:11:25, desktop Bellnote –10:11:59, phone reference –10:12:16, phone Bellnote –10:12:30). The demo's
  sidebar date read Tuesday December 29 2026 and its school year 2026-2027.
- **App:** `apps/bellnote` at commit ce8270b ("Bellnote page: frame and Home laid out as the RosarioSIS parent portal,
  Account tabs, phone menu at the top left; …"), the final page commit; later commits change only documentation and
  evidence. Bellnote's URLs in the facts files carry the view address (`#view=…`).
- **Host:** the shared Web Host `runtime/web/server.cjs` of this branch (merged with upstream main 43bb3f3), on
  Node 22.23.1, run `bellnote-layout`, profile `sandbox`, a fresh temporary state directory from
  `fixtures/reference.json` (clock Tuesday, November 17, 2026 07:00 America/Los_Angeles), a free port chosen by the
  operating system. The script starts and stops the Host itself.
- **Browser:** Python 3.12.2, Playwright 1.59.0, Chromium headless shell (Playwright build 1217), device scale 1,
  locale en-US, time zone America/Los_Angeles, no mobile emulation on either side.
- **Viewport:** 1280×900 (desktop) and 390×844 (phone), the same on both sides.
- **Settle time:** reference: network idle, fonts ready, then 1.5 s; Bellnote: `#app[aria-busy=false]` with a
  rendered detail, network idle, then 1.0 s.
- **Driver:** [../../scripts/layout-measure.py](../../scripts/layout-measure.py) (Python standard library and
  Playwright). On the reference side it signs in once and opens each page by URL, nothing else. On Bellnote's side it
  drives the page's own controls through the steps of `tests/web-evidence.cjs` up to each state (report Wednesday
  Nov 18 for Theo, add June Park, change Wednesday to Rosa, a $20 top-up for Ines, alert $8 with no limit, one
  cafeteria charge applied through the Infra MCP `env.apply_event`, Refresh and reload, Account › Notifications by
  email › Edit with card 2291, Save, reload, Payments tab). On the phone it opens each state from the menu with the
  child chosen in the one-line select, at the start of a fresh run. Those writes go to the temporary run only.
- **Every picture was looked at:** no pair shows a sign-in page, an error line or another state. Reference titles:
  "Rosario Student Information System" (desktop and phone), "Daily Summary" (desktop and phone), "Student Info |
  Addresses & Contacts" (three times), "Student − Accounts | Account Information" (desktop and phone), "Student −
  Statements", "My Preferences | Display Options", "Payments". The RosarioSIS pages show only the demo's own
  placeholders ("Parent P Parent", "Student S Student") and no photographs of people.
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
  name the capture folders, which are not committed. Two pictures in `report/shots/` (`app-4a8a…` and `ref-48f8…`) are
  the b04 pair of the earlier run, kept for the record; the report no longer shows them. Bellnote's URLs in the facts
  files are the Host's address without the access token. No MHTML was saved; the reference side is the live demo.
