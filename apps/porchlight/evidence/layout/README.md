# Layout evidence (`pale-env:gui-layout-compare`)

## Result: every pair N/A

Every reference page is a family-portal page of a home-care agency product, and each one is reached only through a family sign-in that the agency issues for a real client. The author has no such account, and none can be made without a real care relationship. Following the reviewer's note on PR #224 ("A state that only exists behind sign-in stays an N/A with its reason"), every pair is N/A, no reference was captured, and `layout_compare.py` was not run: with no reference facts there is nothing to score, so there is no `reference.json`, `layout-compare.txt` or `report/`. No web page was fetched or captured for this evidence.

| Pair (NAME) | Workflow | Porchlight page measured | Reference page | Score |
| --- | --- | --- | --- | --- |
| `week-schedule` | 1. Week schedule, hours against the authorization | `/schedule` | Family-portal schedule of an agency product (for example AxisCare, ShiftCare, AlayaCare): behind an agency-issued family sign-in | N/A (sign-in only) |
| `visit-detail` | 2. Visit detail, cancel, shorten, change request | `/visits/v-584` | The portal's visit page: behind the same sign-in | N/A (sign-in only) |
| `substitute-offers` | 3. Substitute offers | `/offers` | The portal's open-shift / substitute notices: behind the same sign-in | N/A (sign-in only) |
| `recorded-hours` | 4. Recorded hours and disputes | `/hours` | The portal's visit verification / timesheet view: behind the same sign-in | N/A (sign-in only) |
| `caregiver-roster` | 5. Caregiver roster and marks | `/caregivers` | The portal's care-team page: behind the same sign-in | N/A (sign-in only) |

The products' public marketing and help pages show parts of these screens but are not the business pages, and the skill says a help page must not replace the original page in layout scoring; they were not used.

## Public pages for manual comparison

The products below describe their family portals on public pages. These pages are product descriptions, not the signed-in portal pages, so they are not layout references and are not scored (`docs/gui-standard.md` §3: official documentation may support manual review but must not replace the business page). The author found them with a web search on 2026-12-10; no page was fetched or captured for this evidence. They are listed, not captured, because their text and images belong to their publishers.

| Product | Public page | What it describes |
| --- | --- | --- |
| AxisCare | https://axiscare.com/client-and-family-portals | Client and family portal: care calendar with caregiver, date and start and end times; care plan; billing |
| ShiftCare | https://shiftcare.com/us/platform/family-portal-app | Family portal: upcoming visits, the assigned caregivers and shared visit records |
| AlayaCare | https://alayacare.com/family-portal/ | Family portal: schedules, care updates, requests and payments |

Porchlight's pages follow the same split: a week schedule with caregivers and times, a visit page, requests and offers, recorded hours, and the care team. A reviewer with access to one of these portals can capture its pages and score them against `candidate.json` below.

## Candidate facts (our five pages)

`candidate.json` holds the measured structure of the five Porchlight pages, and `shots-app/` their pictures, so a reference captured later can be scored against them with step 3 of the skill without measuring again.

| Page | Top bar | Columns | Cards across × width | List rows | Pictures |
| --- | --- | --- | --- | --- | --- |
| `week-schedule` | 198 px | 1 | 7 × 174 px (the day columns) | none | 0% |
| `visit-detail` | 198 px | 2 | 1 × 314 px | 199 px, 2 cells | 0% |
| `substitute-offers` | 198 px | 1 | none | none | 0% |
| `recorded-hours` | 198 px | 1 | 6 × 203 px (the totals) | 62 px, 8 cells (the timesheet) | 0% |
| `caregiver-roster` | 198 px | 1 | 3 × 416 px | none | 0% |

The top bar is the utility bar, the header and the care-recipient band together. Pictures are 0% because the portal has no image content: avatars are initials on coloured discs and the agency mark is 40 px.

## How it was measured

- App: `apps/porchlight` at the submitted commit, served by the public Web Host `runtime/web/server.cjs` (public runtime 1.6.0, Core API 1.2.0) started with only Porchlight loaded through `scripts/gui-host.cjs`, Node.js v21.2.0.
- Run: a new sandbox run with the synthetic evaluation seed `okafor` (`datasets/evaluation/okafor/`) loaded through Infra `env.load_seed`; clock Monday 2026-12-28 08:00 America/Chicago. The visit page is visit `v-584` (Wednesday 2026-12-30 09:00-12:00, with a pending extend request).
- Browser: Playwright 1.49 Chromium 131.0.6778.33 headless, in a local Apptainer image of `mcr.microsoft.com/playwright/python:v1.49.0-jammy` (`PORCHLIGHT_PLAYWRIGHT_SIF`). Viewport 1440 × 900, settle 1500 ms. Skill `layout_facts.py`, facts version 9.
- Commands (from the repository root; the Host prints its access URL, here written `$ACCESS`, and its origin `$O`):

```sh
node apps/porchlight/scripts/gui-host.cjs --run layout-okafor-<time> --seed okafor --state-dir .artifacts/porchlight-gui/state
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/porchlight/evidence/layout/candidate.json \
  --width 1440 --height 900 --browser chromium --settle-ms 1500 --shots apps/porchlight/evidence/layout/shots-app \
  --first "$ACCESS" week-schedule="$O/schedule" visit-detail="$O/visits/v-584" substitute-offers="$O/offers" \
  recorded-hours="$O/hours" caregiver-roster="$O/caregivers"
```

The second command ran inside that image (`apptainer exec --cleanenv --env PYTHONPATH=…/pylib,PLAYWRIGHT_BROWSERS_PATH=/ms-playwright --bind <checkout>:<checkout> …/playwright-python.sif python3 …`); with a local Python Playwright and Google Chrome, drop `--browser chromium` instead. The page URLs in `candidate.json` name the loopback port of that one run; the access token is not recorded.
