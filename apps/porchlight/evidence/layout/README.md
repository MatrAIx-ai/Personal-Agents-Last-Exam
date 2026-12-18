# Layout evidence (`pale-env:gui-layout-compare`)

Porchlight's pages compared with the ShiftCare Family Portal, the family side of the ShiftCare home-care product, with the repository's `gui-layout-compare` skill.

## Result: average 0.85 over 11 pairs, pass

`layout_compare.py` scored all 11 pairs, one for each ShiftCare family-portal page that has a Porchlight counterpart; the average is 0.85 against the pass mark 0.50, and no pair is unscored or left out ([`layout-compare.txt`](layout-compare.txt)). Two pairs, `change` and `timeline`, are stand-ins: the layout is that of the ShiftCare page, but the function differs (see their rows). Without `timeline` the average is 0.84, and without both it is also 0.84. The side-by-side report is [`report/index.html`](report/index.html); open it from a checkout, since GitHub shows an HTML file as source.

| Pair (NAME) | Porchlight page and state | ShiftCare page and state | Score | Lowest rows (Porchlight / ShiftCare) and why |
| --- | --- | --- | --- | --- |
| `schedule` | `/schedule`: December 2026 month calendar, week of Dec 28 selected | `01-schedule`: `/<agency>/schedule`, December 2026 month calendar | 0.99 | card height 124 / 86 px: each day cell lists the visit's time and caregiver, and its status when it is not plain scheduled |
| `details` | `/visits/v-584`: Wed, Dec 30, Tamsin, scheduled | `02-service-details`: `/<agency>/shift/<id>`, Wed, Dec 30, Tamsin O, Booked | 0.93 | list row height 85 / 50 px: several fields carry a second line (the week the visit counts toward, whether cancelling now is free) |
| `change` | `/visits/v-585/change`: the change form of Thu, Dec 31 | `03-request-change`: `/<agency>/shift/<id>/edit`, the change form of Wed, Dec 30 | 0.85 | **Stand-in for the function.** ShiftCare's Request Change has one input, a free-text Service Description; the date and times are shown as text and cannot be edited. Porchlight's change page sets a new start and end (move or extend); ShiftCare has no structured move or extend. Lowest rows: cells per row 2 / 1 and row height 75 / 50 px: date, start and end share one row, and the form says until when a request can be sent. Dec 31 is used because Dec 30 already has a request waiting for the agency, and Porchlight takes one request per visit |
| `cancel` | `/visits/v-585` with the cancel dialog open | `04-cancel-dialog`: `/<agency>/shift/<id>`, Thu, Dec 31, Casimir L, "Cancel Service?" dialog | 0.93 | list row height 85 / 50 px, as `details` |
| `after_cancel` | `/visits/v-585` after the cancellation, reason "Family visiting" | `05-after-cancel`: the same ShiftCare page, Cancelled | 0.96 | list row height, as `details` |
| `request_new` | `/schedule/new`: the extra-visit form | `06-request-new`: `/<agency>/service_request/new`, "Request New Service" | 0.87 | cells per row 2 / 1, row height 82 / 62 px, as `change` |
| `staff` | `/caregivers`: the roster | `08-staff`: `/<agency>/staff` | 0.78 | content starts at 75 / 18 px, cells per row 7 / 4, row height 108 / 184 px: each Porchlight row puts the skills, the family's note, the next visits and the mark buttons side by side to the right of the initials; ShiftCare stacks a few facts under the avatar |
| `timeline` | `/hours`: "Hours & disputes", month calendar of recorded visits and the recorded visits | `10-timeline`: `/<agency>/timeline`, calendar and "Activity Timeline" | 0.93 | **Stand-in for the function.** ShiftCare's Timeline lists coming shifts ("happens in 14d"); its family portal shows no recorded hours and no disputes, and Porchlight puts its hours page in the Timeline's place in the menu. Lowest rows: list row height 231 / 167 px: each recorded visit shows the checked-in times, the billed time and the review window for a dispute |
| `staff_profile` | `/caregivers/cg-10`: Tamsin's profile | `09-staff-profile`: `/<agency>/staff_profile/<id>`, Tamsin O's profile | 0.40 | Both are one card with a centred portrait over two columns of fields. Porchlight's card has six fields, three to a column (name, languages, skills; upcoming visits, the family's mark and note), which the skill reads as a list of rows 550 px wide (list row width, height and cells: on Porchlight's page only, 0%); ShiftCare's has four fields and no list. ShiftCare shows a portrait picture (1% of the page, 0%), Porchlight initials. Content width 1097 / 888 px |
| `profile` | `/recipient`: "Care recipient" | `11-profile`: `/<agency>/care_recipient`, "Care Recipient Profile" | 0.72 | picture share 0 / 2%: Porchlight shows initials on a coloured disc, ShiftCare an avatar image; Porchlight has no images of people |
| `notifications` | `/visits/v-583` with the bell's panel open (a substitute offer) | `12-notifications`: `/<agency>/service_request/<id>`, a service page with the bell's panel open ("New service request approved") | 0.94 | list row height, as `details` |

**Pages the measurement cannot tell apart.** For `details`, `change`, `cancel`, `after_cancel` and `notifications`, `layout_compare.py` notes that the Porchlight page is slightly more alike ShiftCare's `request_new` page. That is a property of the reference: ShiftCare builds all six of these pages on one "Shift Details" card with two field columns, and scoring any one of the six ShiftCare pages against another with the same scorer gives 0.98 to 1.00. Porchlight's caregiver profile is built on the same two-column field card as its visit pages, so it measures as that ShiftCare card (0.99 against `request_new`) and not as ShiftCare's staff profile (0.40), whose few fields carry no such list; and `profile` is a little more alike ShiftCare's staff profile (0.73) than its care-recipient profile (0.72). The pictures in the report show the state of each pair; apart from the two stand-ins, each pair is the same page in the same state.

**Not paired.**

| ShiftCare page | Porchlight page | Reason |
| --- | --- | --- |
| `07-shift-requests`: the "Shift Requests" item of the menu | `/offers` (Substitute offers) | Choosing that item leaves the portal on the Timeline: the page saved after it has the Timeline's address (`/<agency>/timeline`) and the same content as `10-timeline`, and in the page source the item's icon is still a placeholder. There is no separate ShiftCare page to pair |
| none | `/policies` (Care policies) | ShiftCare's family-portal menu (Timeline, Care Recipient Profile, Schedule, Staff, Shift Requests) has no policies page |

**Intentional differences.** The reference is a comparison of the workflow, not an order to copy branding. Porchlight keeps its own colours, fonts and names, and adds what its approved scope needs and ShiftCare's family portal does not show: the late-cancellation fee in the cancel dialog, the agency's substitute offers with accept and decline, the family's own caregiver marks, the hours and charges of the selected week under the calendar, recorded hours with disputes in the place of ShiftCare's Timeline, and a care-policies page. ShiftCare's Messaging window and the Tasks card of a shift have no counterpart: Porchlight has no messaging (Messages is not delivered in v1, see the [evidence index](../README.md#scope-and-versions)) and its visits have no task lists.

In the `cancel` picture of Porchlight, the shade behind the dialog covers only the top 900 px: the full-page picture runs below the window, and the shade is fixed to the window. The measurement is not affected.

## Reference pages (ShiftCare)

- **Source.** The ShiftCare Family Portal at `https://family.us.shiftcare.com/<agency>/…`, the paths in the table above. The agency number and record numbers are left out here; they identify the trial account.
- **Account.** A ShiftCare free-trial agency set up by the author for this comparison, named "Porchlight benchmark test", with made-up people taken from the `okafor` seed: the client Ezekiel Okafor, the caregivers Tamsin O (languages and About filled in as in the seed), Casimir L and Noor H, visits on December 2026 dates of the seed (Wed, Dec 30 with Tamsin; Thu, Dec 31 with Casimir), and the family contact Adaeze Okafor-Lindgren, whose family-portal sign-in was used. No real client data was entered. The trial is not a copy of the seed: ShiftCare's Dec 31 visit runs 9:00 AM to 12:30 PM (the seed's runs to 12:00 PM), the portal's today is the capture day, Dec 16 or 17, where the Porchlight run's is Dec 28, and ShiftCare shows staff by first name and initial.
- **Capture.** Each page was saved by hand from that signed-in session with the browser's "Save as, Webpage, Single File" (the files say "Saved by Blink"), on 2026-12-17 between 07:01 and 07:16 UTC; `09-staff-profile` again at 08:30 UTC, after Tamsin's languages and About were filled in (empty, the page had too little text to be scored). The states were made in the portal itself: the cancel dialog opened, the Dec 31 visit cancelled, the bell's panel opened.
- **Where the MHTML files are.** Outside the repository, on the author's machine; as the skill says, they are not committed. `reference.json` is enough to rerun the scoring.
- **Masking.** When the client was entered, ShiftCare's address search turned the made-up address into one that may be a real street. Every reference picture covers that text with a black box (`scripts/layout_mask_reference.py`); the facts were measured before and are not changed by it. The `url` of each reference page is its file name.

## How it was measured

- App: `apps/porchlight` at the submitted commit, served by the public Web Host `runtime/web/server.cjs` (public runtime 1.6.0, Core API 1.2.0) with only Porchlight loaded, through `scripts/gui-host.cjs`, Node.js v21.2.0.
- Run: a new sandbox run with the synthetic evaluation seed `okafor` (`datasets/evaluation/okafor/`), the package's default seed; clock Monday 2026-12-28 08:00 America/Chicago. `cancel` and `after_cancel` are measured last, and `after_cancel` cancels visit `v-585` in that run only.
- Browser: Playwright 1.49, Chromium 131.0.6778.33 headless, in a local Apptainer image of `mcr.microsoft.com/playwright/python:v1.49.0-jammy`. Viewport 1440 × 900 on both sides. Settle 1200 ms on both sides; a Porchlight page is measured after it reports it has finished loading (`#app[aria-busy=false]`), and after a write once its confirmation message has gone. Skill `layout_facts.py`, facts version 9.
- Commands:

```sh
# Reference, from apps/porchlight/evidence/layout; $D is the folder of the MHTML files, $GLC the skill's scripts/
python3 $GLC/layout_facts.py reference.json --width 1440 --height 900 --browser chromium --shots shots-ref \
  schedule=file://$D/01-schedule.mhtml details=file://$D/02-service-details.mhtml change=file://$D/03-request-change.mhtml \
  cancel=file://$D/04-cancel-dialog.mhtml after_cancel=file://$D/05-after-cancel.mhtml request_new=file://$D/06-request-new.mhtml \
  staff=file://$D/08-staff.mhtml staff_profile=file://$D/09-staff-profile.mhtml timeline=file://$D/10-timeline.mhtml profile=file://$D/11-profile.mhtml \
  notifications=file://$D/12-notifications.mhtml
python3 ../../scripts/layout_mask_reference.py reference.json $D "<street>" "<town>"

# Porchlight and the scores, from apps/porchlight
node scripts/layout-capture.cjs
```

`scripts/layout-capture.cjs` starts the Host with the `okafor` seed, runs `scripts/layout_capture.py` (the skill's `FACTS` measurement, after the clicks and form entries each state needs) to write `candidate.json` and `shots-app/`, and then runs `layout_compare.py reference.json candidate.json`, which writes `layout-compare.txt` and `report/`. It uses `python3` with Playwright, `PORCHLIGHT_PYTHON` for another interpreter, or `PORCHLIGHT_PLAYWRIGHT_SIF=<path>/playwright-python.sif` for the Apptainer image, as the browser test does. The Porchlight `url` of each page is its path, because the Host's port changes on every run; the access token is not recorded.
