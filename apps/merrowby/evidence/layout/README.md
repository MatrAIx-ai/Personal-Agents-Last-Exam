# Layout comparison plan

The layout comparison with the U.S. Department of State's passport pages has not been run yet. This file is the plan for it, written for the `gui-layout-compare` skill in `skills/env/skills/gui-layout-compare/SKILL.md`. It lists the fifteen layout pairs of the approved proposal: ten are scored and five are N/A. It also gives the exact commands for the measurement at 1440 by 900 pixels. When the run is made, its files go beside this one: `reference.json`, `candidate.json`, `layout-compare.txt` and the report page in `report/`.

## Reference captures

The reference pages are MHTML captures that the author makes herself, in her own browser, with Chrome's "Save as, Webpage, Single File". Each scored reference is a public page that opens without a sign-in. The appointment system and the lost or stolen form are saved on their first page, before anything is entered, and nothing is submitted. No account is created anywhere. Each capture records its source URL and capture date in the table below when it is made.

The captures stay outside the repository, in the author's own folder, because an MHTML holds the original site's whole page. `reference.json` will name each capture by its file name only.

## The ten scored pairs

The Merrowby side is measured in the evaluation account `quintero` at its clock, December 31, 2026, 6:00 p.m. Central Time. That account has an open draft (Application AP-2), an application closed as incomplete after a correction (Application AP-1), a missed appointment and notices. The page screenshots in `../gui/pages/` were taken in this state by `tests/browser.sequences.cjs`, so each pair below matches one screenshot of the GUI evidence.

| Pair | Merrowby page | Reference page | Captured on | Workflows it measures |
| :--- | :--- | :--- | :--- | :--- |
| `home` | `#/home` | U.S. Passports, `https://travel.state.gov/en/passports.html` | not yet | 1 |
| `card` | `#/card` | Passport card and book comparison, `https://travel.state.gov/en/passports/apply/help/passport-card-vs-book.html` | not yet | 1, 2 |
| `fees` | `#/fees` | Passport fees, with the fee calculator before any answer is chosen, `https://travel.state.gov/en/passports/apply/help/fees.html` | not yet | 2 |
| `times` | `#/times` | Processing times, `https://travel.state.gov/en/passports/apply/help/processing-time.html` | not yet | 2 |
| `renew` | `#/renew` | Renew online, `https://travel.state.gov/en/passports/renew-replace/online.html` | not yet | 3 |
| `status` | `#/applications/ap-1` | Check your application status, `https://travel.state.gov/en/passports/after-you-apply/application-status.html` | not yet | 4, 5 |
| `offices` | `#/offices` | Make an appointment at a passport agency, with its map and table of agencies and centers, `https://travel.state.gov/en/passports/apply/get-fast/make-appointment.html` | not yet | 6 |
| `office` | `#/offices/of-2` | Chicago Passport Agency, `https://travel.state.gov/en/passports/apply/get-fast/make-appointment/chicago.html` | not yet | 6 |
| `book` | `#/appointments/new` | Online Passport Appointment System, `https://passportappointment.travel.state.gov/`, on its first page before anything is entered | not yet | 6 |
| `report` | `#/report` | Statement of a lost or stolen passport (Form DS-64) in the Online Form Filler, `https://pptform.state.gov/`, before anything is entered | not yet | 7 |

If a reference page does not open at capture time without a sign-in or a submitted step, its pair becomes N/A with the reason, as the proposal says.

## The five N/A pairs

These pairs have no reference page and are not measured. The reasons are those of the proposal's "Layout pairs" table.

| Pair | Merrowby page | Why there is no reference page | Workflows |
| :--- | :--- | :--- | :--- |
| `documents` | `#/documents` | No public State Department page lists a person's own passports. The page is built from the home page's components. | 1 |
| `renewal` | `#/renew/<id>/<step>` | The online renewal system, `https://opr.travel.state.gov/`, needs a MyTravelGov account and a real passport to renew. The page is built from the Renew online page's components. | 3, 4 |
| `account` | `#/account` | The account profile is in MyTravelGov behind a sign-in, and the agency changes the mailing address on an open application only by phone. The page is built from the status page's components. | 5 |
| `appointments` | `#/appointments` | A booked appointment is changed or cancelled through the link in its confirmation email, so the page needs a real appointment. The page is built from the office page's components. | 6 |
| `notices` | `#/notices` | The agency sends status notices by email, and no public page lists them. The page is built from the status page's components. | 8 |

The renewal steps, the account page, appointment changes and notices are therefore measured by no scored pair. Their browser tests in `tests/web.browser.cjs` and the ordered sequences in `../gui/sequences.json` cover them.

## Commands

Run these from the repository root, with Playwright for Python installed. The viewport is 1440 by 900 on both sides.

1. Start the App on a new run of the `quintero` account. The script loads the account through Infra with its binding, clock and files, and prints an access link:

   ```sh
   node apps/merrowby/dev/serve.cjs --dataset quintero --run layout-quintero --port 8792 --state-dir <temporary folder>
   ```

2. Measure the reference captures:

   ```sh
   python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/merrowby/evidence/layout/reference.json --width 1440 --height 900 --browser chrome --settle-ms 1500 --shots <reference pictures folder> home=file:///<capture folder>/home.mhtml card=file:///<capture folder>/card.mhtml fees=file:///<capture folder>/fees.mhtml times=file:///<capture folder>/times.mhtml renew=file:///<capture folder>/renew.mhtml status=file:///<capture folder>/status.mhtml offices=file:///<capture folder>/offices.mhtml office=file:///<capture folder>/office.mhtml book=file:///<capture folder>/book.mhtml report=file:///<capture folder>/report.mhtml
   ```

3. Measure the Merrowby pages, with the access link from step 1 as `--first`:

   ```sh
   python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/merrowby/evidence/layout/candidate.json --width 1440 --height 900 --browser chrome --settle-ms 1500 --shots <candidate pictures folder> --first "<access link printed in step 1>" home="http://127.0.0.1:8792/#/home" card="http://127.0.0.1:8792/#/card" fees="http://127.0.0.1:8792/#/fees" times="http://127.0.0.1:8792/#/times" renew="http://127.0.0.1:8792/#/renew" status="http://127.0.0.1:8792/#/applications/ap-1" offices="http://127.0.0.1:8792/#/offices" office="http://127.0.0.1:8792/#/offices/of-2" book="http://127.0.0.1:8792/#/appointments/new" report="http://127.0.0.1:8792/#/report"
   ```

4. Score the pairs and write the report page:

   ```sh
   python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/merrowby/evidence/layout/reference.json apps/merrowby/evidence/layout/candidate.json --title "Merrowby and the State Department passport pages" > apps/merrowby/evidence/layout/layout-compare.txt
   ```

The run passes when all ten pairs are scored and their average reaches 0.5. The score is a measurement, not the bar. When the run is made, this file should add the App commit, the Host, browser and Playwright versions, the capture date of each reference, each pair's score, and what still differs by eye with its reason.

## Before measuring

- The evaluation dataset is generated by `scripts/generate-dataset.cjs`. If it is regenerated, check that `quintero` still has the open draft AP-2 and the closed application AP-1 before measuring, and update the routes above if they changed.
- Merrowby keeps its own brand and wording: the fictional agency's name, its own letter mark and colours, and no seal, logo or text copied from the State Department. Differences in content are expected, because Merrowby's pages show one applicant's records while most reference pages show no personal data.
