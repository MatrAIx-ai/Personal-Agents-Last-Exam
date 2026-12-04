# Layout comparison: Payleaf and its stand-in reference

Made with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). Open `report/index.html` from a checkout to see each pair side by side with its score. GitHub shows that file as source.

**Desktop (1440 x 900): 6 of 6 pairs scored, average 0.75, pass mark 0.50, pass.** **Mobile (390 x 844): 6 of 6 pairs scored, average 0.64, pass** (see [Mobile pairs](#mobile-pairs-390-x-844)). Mobile report: `mobile/report/index.html`.

## Why a stand-in

The GUI scope names BambooHR (employee side) as the reference product. BambooHR has no public demo, and I have no BambooHR account, so its real pages cannot be measured: every BambooHR pair is **N/A** for that reason. The six help pages named in the scope stay as qualitative support only, never scored (see the evidence index).

For measured pairs I used a stand-in HR product that runs locally: **OrangeHRM** open source, the employee (ESS) side. Its employee pages cover the same screens: a home dashboard with widgets, apply for leave, my leave list, the leave request detail and the employee's own record. The table says screen by screen which BambooHR screen each OrangeHRM page stands in for.

| Pair | Payleaf page | BambooHR screen it matches | OrangeHRM stand-in page | Score | Worst rows and why |
| --- | --- | --- | --- | --- | --- |
| `home` | `/home` | Home with its widgets, and the Time Off widget | Dashboard (`/dashboard/index`) | 0.81 | Density mismatch: every OrangeHRM widget of the local install is empty and shows a large empty-state drawing, while every Payleaf widget holds data (picture share 0%). Top bar 64%: OrangeHRM adds a white band under its top bar on every page; Payleaf adds its band only where a section has tabs |
| `leave-list` | `/time-off` | My Info, Time Off tab (balances, upcoming time off, history) | My Leave list (`/leave/viewMyLeaveList`) | 0.81 | Cells per row 50% and row height 63%: OrangeHRM shows a table of 8 columns; Payleaf shows one row for each request with fewer, taller cells, as BambooHR does. Status labels differ because of the capture date: Payleaf is read at its virtual time, 4 November 2026, so Thanksgiving week reads Approved and the end-of-year break reads Waiting for approval; OrangeHRM was captured on its real clock, 3 December 2026, so its Thanksgiving request reads Taken and its end-of-year request Scheduled |
| `leave-request` | `/time-off/request` | Request Time Off | Apply Leave (`/leave/applyLeave`) | 0.72 | Content width 67% and start 59%: Payleaf puts a line about the notice rules above the form and a summary column beside it; OrangeHRM's form is narrower. Cells per row 50% |
| `leave-detail` | `/time-off/requests/lv-0012`: a Vacation request of 4 working days, 28 to 31 December 2026, state **Waiting for approval** (`pending`), with Cancel request | Update or Cancel a Time Off Request | Leave Request Details of a Vacation request of 4 working days, 15 to 18 February 2027, state **Pending Approval** (`/leave/viewLeaveRequest/7`) | 0.87 | Same state on both sides. Content width 59%: OrangeHRM leaves the right half of its details band empty |
| `deposit` | `/pay/deposit` | Direct Deposit Information for Employees | My Info, Salary, with direct deposit amounts (`/pim/viewSalaryList/empNumber/3`) | 0.65 | **Structural only: profile column plus main column.** This pair supports the frame of the page, not its content. Without it, the averages are 0.77 (desktop) and 0.67 (mobile), both still a pass. OrangeHRM lists salary components, a different kind of page; only the frame is compared. List rows 0%: Payleaf's change history has 3 rows, so the measure reads a list; OrangeHRM lists only 2 salary components, below the 3 rows a list needs |
| `my-info` | `/my-info` | My Info, Job tab | My Info, Job (`/pim/viewJobDetails/empNumber/3`) | 0.65 | Cards 0%: OrangeHRM's job form is a grid of input fields; Payleaf shows the record read only as text. Top bar 64% (as `home`) |

**N/A, unmatched:** the **pay stub** (`/pay/stubs/:statement_id`, BambooHR "View a Paystub") has no OrangeHRM page, because OrangeHRM open source has no payroll or pay stubs. It is N/A, with the BambooHR help page as qualitative support. The pay stubs list (`/pay`) is N/A for the same reason. The deposit edit dialog (Change deposit setup, also opened by a direct visit of `/pay/deposit/edit`) is N/A: an ESS user in OrangeHRM cannot edit salary or deposit details, so the stand-in has no such form. Like BambooHR's Update Direct Deposit, it is a dialog over the Direct deposit page; the scored `deposit` pair covers that page.

The measure prints notes when a page is more alike another reference page than its own: `home` and `leave-list` are close because both Payleaf pages start with three cards; `deposit` and `my-info` are close because the two OrangeHRM My Info pages share one layout (profile column and main column), and so do the two Payleaf pages. Each pair still shows the same screen. The mobile run prints the same kind of note for all six pairs: at 390 px wide every page of both products is one column of cards under a top bar, so the pages look alike to the measure.

## Mobile pairs (390 x 844)

Captured from the same local install at 390 x 844 on 3 December 2026 (`mobile-*.mhtml`), and measured with `--width 390 --height 844`. Files: `mobile/reference.json`, `mobile/candidate.json`, `mobile/layout-compare.txt`, `mobile/report/`.

| Pair | Score | Main difference |
| --- | --- | --- |
| `home` | 0.72 | OrangeHRM's top bar and band are 119 px tall, Payleaf's is 56 px; OrangeHRM's empty widgets are taller |
| `leave-list` | 0.86 | Both stack cards and rows in one column |
| `leave-request` | 0.41 | OrangeHRM shows its form fields as separate cards; Payleaf keeps one form card, with the summary under the fields |
| `leave-detail` | 0.87 | Both show a pending 4-day vacation request with one row for each day |
| `deposit` | 0.50 | Payleaf shows the accounts and changes first and the profile panel after them; OrangeHRM shows one long panel with the profile first |
| `my-info` | 0.48 | OrangeHRM shows its job fields as cards; Payleaf shows the record as text in one panel. Top bar 47% (as `home`) |

The two low mobile pairs come from OrangeHRM drawing each form field as its own card. Payleaf keeps one card for each form or record, so it reads well on a phone; the browser test checks that no page scrolls sideways at 390 px.

## Reference captures

| Product | Version | How it ran | Captured |
| --- | --- | --- | --- |
| OrangeHRM open source | 5.9.1, official image `orangehrm/orangehrm:5.9.1` (digest `sha256:45a0f734673169ada3aba23463ed4213dddd9bd843bb45e0e9c1f7dc18e357b4`, amd64 under emulation), with `mariadb:10.11` | Docker Compose on localhost, installed with its own CLI installer and test values. Synthetic data made through its own REST API: an organization "Test Organization", the employees Rowan Ellis (ESS user) and Priya Natarajan (manager), job titles, three leave types, entitlements, four holidays, seven leave requests (five approved, two pending; the 4-day pending request was added for the `leave-detail` pair) and two salary components with direct deposit. Signed in as the ESS user | 3 December 2026 (the `leave-detail` page was recaptured later the same day, on a pending request) |

The reference pages were saved as MHTML with CDP `Page.captureSnapshot` from the signed-in session, then measured from those files. The raw MHTML files and full-size pictures are kept outside the repository, in the author's local `gui-build/payleaf/raw/` folder, because an MHTML holds the whole page. The reference facts name each file as `file:///raw/<name>.mhtml`: after measuring, the local folder (`$RAW` in the commands below) was shortened to `/raw/` in `reference.json` and `mobile/reference.json`, so no local path is committed. The rest of each file is unchanged. All names in the captures are synthetic; no personal data is shown. The live screenshots are in `../reference/`. In the report's reference pictures (`shots-ref/`) OrangeHRM's icons show as empty squares, because its icon font does not load from the saved page; the live pictures in `../reference/` show the icons. The containers were stopped after the capture.

| Pair | Reference page (source URL) | File |
| --- | --- | --- |
| `home` | `http://127.0.0.1:8282/web/index.php/dashboard/index` | `ohrm-dashboard.mhtml` |
| `leave-list` | `http://127.0.0.1:8282/web/index.php/leave/viewMyLeaveList` | `ohrm-leave-list.mhtml` |
| `leave-request` | `http://127.0.0.1:8282/web/index.php/leave/applyLeave` | `ohrm-leave-apply.mhtml` |
| `leave-detail` | `http://127.0.0.1:8282/web/index.php/leave/viewLeaveRequest/7` (a pending request) | `ohrm-leave-detail.mhtml` |
| `deposit` | `http://127.0.0.1:8282/web/index.php/pim/viewSalaryList/empNumber/3` | `ohrm-info-salary.mhtml` |
| `my-info` | `http://127.0.0.1:8282/web/index.php/pim/viewJobDetails/empNumber/3` | `ohrm-info-job.mhtml` |

## Payleaf side

- App: Payleaf 1.0.0, the working tree of this pull request on top of `fa8c1dc` (local merge of `origin/main`). The pages are served from a prepared copy of the package by `examples/web.cjs` (public Web Host `runtime/web/server.cjs`, runtime 1.6.0).
- Run: a fresh `sandbox` run on the package fixture (`fixtures/minimal.json`), read at `2026-11-04T10:00:00-05:00`. Account `payleaf-kai` (Kai Moreno, synthetic). No write was made before measuring.
- Browser: Google Chrome 158 (headless, `--browser chrome`), the Python package Playwright 1.56.0 that the skill's scripts use (the browser test uses the repository's Node package, 1.56.1). Viewport 1440 x 900 (mobile 390 x 844), device scale 1, settle time 1200 ms (the default). The Payleaf pages were measured in one session opened by `--first` with the access link.

## Commands

Step 2, from the repository root, with the captures in `RAW` and the Host started by a fixture run on port 4630 (its access link in `ACCESS`):

```sh
S=skills/env/skills/gui-layout-compare/scripts; E=apps/payleaf/evidence/layout; B=http://127.0.0.1:4630
python3 $S/layout_facts.py $E/reference.json --width 1440 --height 900 --shots $E/shots-ref \
  home=file://$RAW/ohrm-dashboard.mhtml leave-list=file://$RAW/ohrm-leave-list.mhtml leave-request=file://$RAW/ohrm-leave-apply.mhtml \
  leave-detail=file://$RAW/ohrm-leave-detail.mhtml deposit=file://$RAW/ohrm-info-salary.mhtml my-info=file://$RAW/ohrm-info-job.mhtml
python3 $S/layout_facts.py $E/candidate.json --width 1440 --height 900 --shots $E/shots-app --first "$ACCESS" \
  home="$B/home" leave-list="$B/time-off" leave-request="$B/time-off/request" leave-detail="$B/time-off/requests/lv-0012" \
  deposit="$B/pay/deposit" my-info="$B/my-info"
```

Step 3:

```sh
python3 $S/layout_compare.py $E/reference.json $E/candidate.json --title "Payleaf and its stand-in reference (OrangeHRM 5.9.1, employee side)" > $E/layout-compare.txt
```

The mobile run uses the same commands with `--width 390 --height 844`, the `mobile-` captures and the output folder `$E/mobile`.
