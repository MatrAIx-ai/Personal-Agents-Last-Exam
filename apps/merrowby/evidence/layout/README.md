# Layout comparison

The layout comparison with the U.S. Department of State's passport pages was run on 2026-12-28 with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/SKILL.md`). All ten scored pairs were measured and scored. Their average is **0.5001**, at the pass mark of 0.50, so the run reads **pass**, and only just. The score is a measurement, not the bar; the low pairs are explained below. The report page is `report/index.html` (it opens from a checkout; GitHub shows HTML as source).

| File | Contents |
| :--- | :--- |
| `reference.json` | The skill's facts for the ten State Department pages, with a picture of each in `shots-ref/` |
| `candidate.json` | The same facts for the ten Merrowby pages, with a picture of each in `shots-app/` |
| `layout-compare.txt` | The scorer's output: each pair's score and each compared structure |
| `report/` | The side-by-side report page written by the scorer |

## How the two sides were measured

Both sides run the skill's own `FACTS` function from `layout_facts.py`, unchanged, at the same viewport, and are scored by the skill's `layout_compare.py`. Three things differ from the procedure the proposal planned, and each is recorded here:

- **Live pages instead of saved captures.** The reference side was measured on the live public pages in the author's own Chrome, through Claude in Chrome, on 2026-12-28: each page was opened, left to settle, and the `FACTS` function was evaluated in it. The skill accepts "the live original" as a reference. Nothing was saved from the site, no account was used, and on the appointment system and the Form Filler only the first page was opened; nothing was entered, ticked or submitted.
- **Viewport 1940 by 872 CSS pixels instead of 1440 by 900.** The author's Chrome window could not be resized, so both sides were measured at that window's page area; the author chose this over changing the window. `dev/layout-candidate.cjs` measures the Merrowby side at the same size.
- **The Merrowby side through Node.** The Python package `playwright` is not installed, so `dev/layout-candidate.cjs` runs the same `FACTS` function in Chromium through the repository's pinned Node Playwright 1.56.1 and writes `candidate.json` in the skill's format. The scorer needs only Python's standard library.

The reference pictures are screenshots of the window (941 by 423 pixels, a scaled view of the page area), not the 2,400-pixel page pictures the Python script takes. They illustrate the pages; the scores come from the facts only.

The Merrowby side was measured in the evaluation account `quintero` at its clock, December 31, 2026, 6:00 p.m. Central Time: an open draft (Application AP-2), an application closed as incomplete after a correction (Application AP-1), a missed appointment and notices. App commit: `39268bc` plus this layout evidence; Host `runtime/web/server.cjs` on the profile `sandbox`; Chromium 141 through Playwright 1.56.1 (Merrowby) and the author's Chrome (references).

## The ten scored pairs

| Pair | Merrowby page | Reference page, measured live on 2026-12-28 | Score | Workflows |
| :--- | :--- | :--- | ---: | :--- |
| `home` | `#/home` | U.S. Passports, `https://travel.state.gov/en/passports.html` | 0.65 | 1 |
| `card` | `#/card` | Compare a Passport Card and Book, `https://travel.state.gov/en/passports/apply/help/passport-card-vs-book.html` | 0.70 | 1, 2 |
| `fees` | `#/fees` | Passport Fees, `https://travel.state.gov/en/passports/apply/help/fees.html`, with no calculator answer chosen | 0.46 | 2 |
| `times` | `#/times` | Get Your Processing Time, `https://travel.state.gov/en/passports/apply/help/processing-time.html` | 0.57 | 2 |
| `renew` | `#/renew` | Renew Your Passport Online, `https://travel.state.gov/en/passports/renew-replace/online.html` | 0.73 | 3 |
| `status` | `#/applications/ap-1` | Check Your Application Status, `https://travel.state.gov/en/passports/after-you-apply/application-status.html` | 0.43 | 4, 5 |
| `offices` | `#/offices` | Make an Appointment at a Passport Agency, `https://travel.state.gov/en/passports/apply/get-fast/make-appointment.html` | 0.49 | 6 |
| `office` | `#/offices/of-2` | Chicago Passport Agency, `https://travel.state.gov/en/passports/apply/get-fast/make-appointment/chicago.html` | 0.37 | 6 |
| `book` | `#/appointments/new` | Online Passport Appointment System, `https://passportappointment.travel.state.gov/`, first page only | 0.51 | 6 |
| `report` | `#/report` | U.S. Passport Form Filler, `https://pptform.state.gov/`, first page only | 0.09 | 7 |

What still differs, from the structure tables in `layout-compare.txt`:

- **Top bar.** The State Department pages carry a 300-pixel band (an official-site strip, a two-line alert about agency closures, the header and the navigation); Merrowby's band is 189 pixels, with no alert. This lowers every pair from `home` to `office` by the same amount.
- **Page cards.** The skill finds a row of six small cards (233 by 83 pixels) on most State Department pages, where Merrowby has a row of three larger "Related information" cards. This is the main gap on `times`, `fees`, `status` and `offices`.
- **`office` (0.37).** The skill finds a two-column layout on the Chicago page that Merrowby's office page does not have; Merrowby's page is one column, with the released slots in a table.
- **`report` (0.09).** The Form Filler's first page is a narrow acknowledgement form with too little text for the skill to find a content column, and no cards. Merrowby's report page has a content column and three cards, so most of its structures have nothing to agree with. By eye the two pages share the header and a single narrow form; the measurement does not capture that.
- The scorer notes for most pairs that the Merrowby page is "more alike" another reference page. The State Department's information pages share one template, so their facts are close to each other; each pair was checked against its screenshot and shows the intended page.

## The five pairs that are not applicable

These pairs have no reference page and are not measured. The reasons are those of the proposal's "Layout pairs" table.

| Pair | Merrowby page | Why there is no reference page | Workflows |
| :--- | :--- | :--- | :--- |
| `documents` | `#/documents` | No public State Department page lists a person's own passports. The page is built from the home page's components. | 1 |
| `renewal` | `#/renew/<id>/<step>` | The online renewal system, `https://opr.travel.state.gov/`, needs a MyTravelGov account and a real passport to renew. The page is built from the Renew online page's components. | 3, 4 |
| `account` | `#/account` | The account profile is in MyTravelGov behind a sign-in, and the agency changes the mailing address on an open application only by phone. The page is built from the status page's components. | 5 |
| `appointments` | `#/appointments` | A booked appointment is changed or cancelled through the link in its confirmation email, so the page needs a real appointment. The page is built from the office page's components. | 6 |
| `notices` | `#/notices` | The agency sends status notices by email, and no public page lists them. The page is built from the status page's components. | 8 |

The renewal steps, the account page, appointment changes and notices are therefore measured by no scored pair. Their browser tests in `tests/web.browser.cjs` and the ordered sequences in `../gui/sequences.json` cover them.

## Rerun

From `apps/merrowby`, with the repository's Playwright installed (`npm ci` and `npx playwright install chromium` at the repository root):

```sh
node dev/layout-candidate.cjs --width 1940 --height 872
python3 ../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py evidence/layout/reference.json evidence/layout/candidate.json --title "Merrowby and the U.S. Department of State passport pages" > evidence/layout/layout-compare.txt
```

The second command rescores from the facts files alone and rewrites `report/`. To remeasure the reference side, open each reference page in a browser at the same page area and evaluate the `FACTS` function of `layout_facts.py` in it, or save the pages as MHTML and use `layout_facts.py` as the skill describes.
