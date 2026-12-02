# Ridgelog web page: GUI evidence

Ridgelog's plan was approved on [#217](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217) with an [approval note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096) that requires a business web page laid out like the products a hiker would use for each job: "the same information in the same places, read the way a real user of that product would read it; pixel-matching and copied branding are explicitly not wanted." This index follows [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence): the reference products, the implemented pages, an ordered sequence for each core workflow and for the error, empty and read-only states, and the test that produced each step. The page and its use are described in the App README's [Web page](../../../../apps/ridgelog/README.md#web-page) section.

**Update of 2026-12-01 (package `5ae7fa8`).** No reviewer has asked for this update; it applies to Ridgelog what the 2026-11-30 review of two sibling Apps asked of theirs. Every time on the page is now shown in the account's time zone, America/Los_Angeles (Ridgelog's account read carries no time zone; the evaluation dataset and every area declare it), in one format: an expired hold that read `ran out at Jul 15, 9:15 AM PDT` reads `ran out at Jul 15, 2026, 9:15 AM PDT`. Entry hours and planned start and turnaround times carry the zone's abbreviation on their date (`start 8:00 AM PDT`). No internal ID appears on the page: notices drop the alert and application IDs that Ridgelog's notice texts contain, and their stored dates and times are shown like the rest of the page; the permit's ID row, the account ID in the header and in permit messages, and alert IDs in plan warnings and the affected-permit banner are gone. Initials avatars became small drawn pictures. Every step below is scanned for UTC, raw ISO times, clock times without PST or PDT, and Ridgelog IDs; sequence N1 checks the notices, a day-use permit's entry hours and a day-use lottery.

**Update of 2026-12-02 (packages `eaaf5f1` and `1f2e112`).** The assigned Track reviewer's [note of 2026-12-02](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7330145788) asks that each environment's page look like the product it models, measured with `pale-env:gui-layout-compare`, with the results in `apps/<app>/evidence/layout/` and each pair's score in this index. `eaaf5f1` lays out the trail, Conditions and Current Conditions pages like AllTrails and NPS: a one-row header; under the trail tabs, a drawn band of an illustration, the elevation profile and a route sketch where AllTrails shows photos and a map; "Along the trail" beside the stats; three cards on Conditions; and on Current Conditions an area band and a schematic alert map. It also fixes a crash of the trail Overview on trails with no high-point junction, a bug that predates this round. The [layout comparison](../../../../apps/ridgelog/evidence/layout/README.md) scores **0.73 over 9 pairs (pass)**, against 0.56 before; the **Layout** column below gives each workflow's pairs, and the [report page](../../../../apps/ridgelog/evidence/layout/report/index.html) shows them side by side (open it from a checkout).

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `1f2e11258f3aa291f9b4d89cf43b574191a7016a` (tree clean: yes) |
| Package SHA-256 | `250d14a2a1bf9e704a7f21a32152e1756e1bbb6818a815f594db00849c48962e` |
| Host | `runtime/web/server.cjs` of the public runtime at `a4bce02`, the PR's base. `main` at `a53babc` changes it (query parameters on App documents, optional same-origin files); Ridgelog uses neither, and the browser test also passes on the merged tree (validation report, Local merge) |
| Browser | Chromium 141.0.7390.37, driven by Playwright 1.56.1 on Node v22.23.2 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, while the page shows every time in the account's zone (`America/Los_Angeles`), so a time taken from the browser's zone or a record's own offset would show; every step is scanned for UTC, raw ISO times, clock times without PST or PDT, and Ridgelog IDs |
| Data and clock | The evaluation dataset (`apps/ridgelog/data/evaluation/`, synthetic), loaded through Infra `env.load_seed` by `apps/ridgelog/examples/web.cjs`: Maya Raman's household (`ridgelog-maya`), and Arjun Raman's own account (`ridgelog-arjun`, `data/evaluation/arjun/`) in a separate run, as approval decision A1 requires. Agency updates and time passing (an alert, example 1's Mill Creek version 2, a lottery draw, a hold running out) are applied through a separate Infra MCP client; the page never calls Infra. Clock `2026-07-15T09:00:00-07:00`. |
| Runs | `browser-ridgelog-a` (maya, sandbox, clock 2026-07-15T09:00:00-07:00), `browser-ridgelog-b` (maya, sandbox, clock 2026-07-15T09:00:00-07:00), `browser-ridgelog-march` (maya, sandbox, clock 2026-03-15T10:00:00-07:00), `browser-ridgelog-arjun` (arjun, sandbox, clock 2026-07-15T09:00:00-07:00), `browser-ridgelog-early` (maya, sandbox, clock 2025-01-05T12:00:00-08:00), `browser-ridgelog-more` (maya, sandbox, clock 2026-07-15T09:00:00-07:00), `browser-ridgelog-read-only` (maya, scenario, read tools only, clock 2026-07-15T09:00:00-07:00); one account instance each, all synthetic |
| Result | PASS: 99 checks over 79 steps in 19 sequences ([report.json](report.json)) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/ridgelog/tests/browser.cjs --out docs/validation/ridgelog/evidence
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Layout | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Find the Larkspur Lakes Loop and read its trail page | Required (approval note: trail page as on AllTrails; proposal test T01) | AllTrails trail page, stats and Alerts dialog ([reference-w1-01](reference-w1-01.jpg), [reference-w1-02](reference-w1-02.jpg), [reference-w2-01](reference-w2-01.jpg)) | [layout 0.82 trail page, 0.82 alerts dialog -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [W1](#w1-find-the-larkspur-lakes-loop-and-read-its-trail-page) (3 steps) | Browser test W1: search equals `ridgelog.trails.search`, segments equal `ridgelog.trails.get`, the chip equals `ridgelog.alerts.list`; business test T01 | N/A: no App dependencies | N/A | Passed |
| Write a trip report; a future date and another member's report are refused | Required (proposal test T04 and its controls) | AllTrails review ([reference-w2-03](reference-w2-03.jpg)) | [layout 0.52 reviews -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [W2-WRITE](#w2-write-write-a-trip-report-a-future-date-and-another-members-report-are-refused) (4 steps) | Browser test W2: `ridgelog.reports.list` and `ridgelog.reports.get`; business tests T04 and "T02-T04 controls" | N/A: no App dependencies | N/A | Passed |
| Save the Larkspur Lakes Loop to a list | Required (proposal tests T05 and T06) | AllTrails Help on lists ([reference-w3-01](reference-w3-01.jpg), [reference-w3-02](reference-w3-02.jpg)) | N/A: AllTrails' Saved lists screen exists only behind sign-in | [W3-LISTS](#w3-lists-save-the-larkspur-lakes-loop-to-a-list) (4 steps) | Browser test W3: `ridgelog.lists.list`; business tests T05 and T06 | N/A: no App dependencies | N/A | Passed |
| Plan hikes on the Larkspur Lakes Loop | Required (proposal tests T05 and T06) | N/A: no captured reference; Ridgelog's own planner | N/A: no matching reference page (Ridgelog's own planner) | [W3-PLANS](#w3-plans-plan-hikes-on-the-larkspur-lakes-loop) (4 steps) | Browser test W3: `ridgelog.plans.list` (warnings, segment order); business tests T05 and T06 | N/A: no App dependencies | N/A | Passed |
| Book Copper Lakes for five (example 2) | Required (example 2; proposal tests T07 and T08) | Recreation.gov permit page, availability and fees ([reference-w4-01](reference-w4-01.jpg)–[reference-w4-03](reference-w4-03.jpg)) | [layout 0.75 permit, 0.75 availability, 0.52 fees -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html); the reservation step is N/A: Recreation.gov's reservation page needs a signed-in account and a real booking | [W4-BOOK](#w4-book-book-copper-lakes-for-five-example-2) (6 steps) | Browser test W4: `ridgelog.permits.search`, `ridgelog.permits.get`, `ridgelog.permits.list`; business tests T07 and T08 | N/A: no App dependencies | N/A | Passed |
| Stale page after an independent update, then Refresh | Required (stale/conflicting case; independent update and Refresh) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S1](#s1-stale-page-after-an-independent-update-then-refresh) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (invalid/retry case) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S2](#s2-retry-after-a-lost-response) (2 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Links to records that do not exist | Required (not-found states) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S3](#s3-links-to-records-that-do-not-exist) (2 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Let a hold run out (example 2 control) | Required (example 2 control: hold_expired) | Recreation.gov permit page ([reference-w4-01](reference-w4-01.jpg)) | N/A: Recreation.gov's reservation page needs a signed-in account and a real booking | [W4-EXPIRY](#w4-expiry-let-a-hold-run-out-example-2-control) (4 steps) | Browser test W4: `ridgelog.permits.get` (status `expired`, nothing charged); business test "T08 controls" | N/A: no App dependencies | N/A | Passed |
| An alert closes Hollis Falls on Friday; change the permit for free (example 3) | Required (example 3; proposal test T09) | Recreation.gov Cancellation & Change Policies ([reference-w4-04](reference-w4-04.jpg)) | N/A: Recreation.gov's change and cancel pages need a signed-in account and an existing reservation; the policy text they cite is measured as fees ([layout 0.52 -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html)) | [W4-CHANGE](#w4-change-an-alert-closes-hollis-falls-on-friday-change-the-permit-for-free-example-3) (5 steps) | Browser test W4: `ridgelog.permits.get`, `ridgelog.permits.preview`, `ridgelog.permits.search`; business test T09 | N/A: no App dependencies | N/A | Passed |
| Current conditions: Mill Creek version 2 and its earlier version | Required (example 1; proposal test T02) | NPS Current Conditions ([reference-w2-04](reference-w2-04.jpg), [reference-w2-05](reference-w2-05.jpg)) | [layout 0.78 NPS current conditions -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [W2-ALERTS](#w2-alerts-current-conditions-mill-creek-version-2-and-its-earlier-version) (3 steps) | Browser test W2: `ridgelog.alerts.list`, `ridgelog.alerts.get` with `include_earlier_versions`; business test T02 | N/A: no App dependencies | N/A | Passed |
| Recent reports on the north side of Larkspur Pass (Thursday) | Required (example 1; proposal test T03) | AllTrails review and Conditions ([reference-w2-03](reference-w2-03.jpg), [reference-w2-02](reference-w2-02.jpg)) | [layout 0.52 reviews, 0.80 conditions -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [W2-REPORTS](#w2-reports-recent-reports-on-the-north-side-of-larkspur-pass-thursday) (3 steps) | Browser test W2: `ridgelog.reports.list` with the same filters; business test T03 | N/A: no App dependencies | N/A | Passed |
| Apply to the Labor Day lottery, accept the award; a lapsed award is refused | Required (proposal test T10 and its controls) | Recreation.gov Important Dates and Lottery Information ([reference-w4-05](reference-w4-05.jpg), [reference-w4-06](reference-w4-06.jpg)) | [layout 0.80 lottery -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html); the application and award steps are N/A: they need a signed-in account and an application | [W4-LOTTERY](#w4-lottery-apply-to-the-labor-day-lottery-accept-the-award-a-lapsed-award-is-refused) (6 steps) | Browser test W4: `ridgelog.lottery.list`, `ridgelog.permits.get`; business tests T10 and "T10 controls" | N/A: no App dependencies | N/A | Passed |
| Notices, entry hours and lottery hours in plain words and the account time zone | Added 2026-12-01 (account time zone and no internal IDs; not asked for by a reviewer) | N/A: checks of Ridgelog's own notices; the entry-hour table and lottery belong to the Recreation.gov-style pages above | N/A: Ridgelog's own notices and hour tables, with no separate reference page | [N1](#n1-notices-entry-hours-and-lottery-hours-in-plain-words-and-the-account-time-zone) (4 steps) | Browser test N1: every notice's time equals `ridgelog.notices.list` in the account zone; the award notice's deadline is shown in the account zone with no application ID; an alert notice keeps its version without the alert ID; the Hollis entry-hour table and a day's entry windows carry PDT; a day-use lottery's entry hour and closing time carry the zone (`ridgelog.lottery.list`) | N/A: no App dependencies | N/A | Passed |
| Arjun's separate run: Maya's permit is read-only | Required (approval decision A1: a separate run bound to Arjun's account) | N/A: no captured reference | N/A: no matching reference page | [A1](#a1-arjuns-separate-run-mayas-permit-is-read-only) (2 steps) | Browser test A1: `ridgelog.permits.get` in Arjun's run; business test "Arjun's separate run: his account reads Maya's permit, on which he is alternate leader, and gets forbidden on every write" | N/A: no App dependencies | N/A | Passed |
| Empty lists and planned hikes (an early-clock run) | Required (empty states) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S4](#s4-empty-lists-and-planned-hikes-an-early-clock-run) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| The other changes: reorder, rename, remove, delete, edit, cancel, release, withdraw, decline | Required (every remaining write control, once) | N/A: Ridgelog's own lists, reports, plans, permits and lottery pages | N/A: Ridgelog's own lists, reports, plans, permits and lottery pages after each change | [W-MORE](#w-more-the-other-changes-reorder-rename-remove-delete-edit-cancel-release-withdraw-decline) (11 steps) | Browser test: each step confirmed by an MCP read | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only Task policy) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S5](#s5-read-only-account-scenario-profile) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: a layout check of Ridgelog's own pages | N/A: a phone-size check; the comparison runs at the desktop viewport of 1360×900 | [M1](#m1-small-screen-pass) (6 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |

## Reference product

Three products a hiker uses for these jobs: [AllTrails](https://www.alltrails.com/) for the trail page, its alerts, conditions and reviews, and saved lists; the National Park Service's [current conditions](https://www.nps.gov/yose/planyourvisit/conditions.htm) page for alerts; and [Recreation.gov](https://www.recreation.gov/) for the permit page, availability, fees and the lottery. They are workflow comparisons, not designs to copy: Ridgelog keeps its own name, mark, colours and synthetic data, and shows no AllTrails, NPS or Recreation.gov logo.

| Core workflow | Reference page | Reference screenshot | Matching Ridgelog screens | Layout |
| --- | --- | --- | --- | ---: |
| W1 find a trail and read its page | AllTrails trail page: breadcrumb, name, alerts link, rating, difficulty, agency, tabs ([URL](https://www.alltrails.com/trail/us/california/mount-whitney-via-mount-whitney-trail)) | [reference-w1-01](reference-w1-01.jpg) | [w1-02](w1-02.png): breadcrumb, name, alerts chip, rating, difficulty, agency; Overview · Conditions · Reports · Permits with Save, Plan a hike and Write a report | 0.82 |
| W1 (continued) | AllTrails trail stats: length, elevation gain, estimated time, route type | [reference-w1-02](reference-w1-02.jpg) | [w1-02](w1-02.png): length, elevation gain, high point and route type; description; the segments in order | 0.82 |
| W2 alerts on the trail | AllTrails Alerts dialog | [reference-w2-01](reference-w2-01.jpg) | [w1-03](w1-03.png): the Alerts dialog opened from the chip | 0.82 |
| W2 conditions | AllTrails Conditions tab | [reference-w2-02](reference-w2-02.jpg) | [w2-reports-03](w2-reports-03.png): current alerts, and the latest report's conditions for each segment | 0.80 |
| W2 trip reports | An AllTrails review: date, rating, text, Conditions tags | [reference-w2-03](reference-w2-03.jpg) | [w2-reports-02](w2-reports-02.png), [w2-write-03](w2-write-03.png): reports with Hiked and Posted dates side by side, segment chips and "Conditions:" | 0.52 |
| W2 current conditions | NPS Current Conditions: alerts by type, date posted, summary ([URL](https://www.nps.gov/yose/planyourvisit/conditions.htm)) | [reference-w2-04](reference-w2-04.jpg), [reference-w2-05](reference-w2-05.jpg) | [w2-alerts-02](w2-alerts-02.png), [w2-alerts-03](w2-alerts-03.png): alerts grouped by type with version and issue time, and the earlier version | 0.78 |
| W3 save a trail to a list | AllTrails Help: save icon, lists menu, icon fills when saved ([URL](https://support.alltrails.com/hc/en-us/articles/360018931172-How-to-add-items-to-your-favorites-or-a-custom-list)) | [reference-w3-01](reference-w3-01.jpg), [reference-w3-02](reference-w3-02.jpg) | [w3-lists-01](w3-lists-01.png), [w3-lists-02](w3-lists-02.png), [w3-lists-03](w3-lists-03.png): Save, the list chooser, the filled icon, Lists after a reload | N/A: exists only behind sign-in |
| W3 planned hikes | No matching page | N/A | [w3-plans-01](w3-plans-01.png), [w3-plans-03](w3-plans-03.png): Ridgelog's planner and the alert warning | N/A: no matching page |
| W4 permit and availability | Recreation.gov permit page with the Available Permits panel ([URL](https://www.recreation.gov/permits/233261)) | [reference-w4-01](reference-w4-01.jpg), [reference-w4-02](reference-w4-02.jpg) | [w4-book-01](w4-book-01.png), [w4-book-03](w4-book-03.png): zone, group stepper with its cap, month calendar, Book Now, then the reservation | 0.75, 0.75 |
| W4 fees | Fees & Cancellations: Fee Policies | [reference-w4-03](reference-w4-03.jpg) | [w4-book-02](w4-book-02.png): Ridgelog's fees | 0.52 |
| W4 cancellation and change | Cancellation & Change Policies | [reference-w4-04](reference-w4-04.jpg) | [w4-book-02](w4-book-02.png) (policy), [w4-change-04](w4-change-04.png) (a free change previewed), [w-more-09](w-more-09.png) (a cancellation with its refund) | N/A: needs sign-in and a reservation; its policy text is measured as fees (0.52) |
| W4 lottery dates | Recreation.gov Important Dates ([URL](https://www.recreation.gov/permits/445860)) | [reference-w4-05](reference-w4-05.jpg) | [w4-lottery-01](w4-lottery-01.png), [w4-lottery-04](w4-lottery-04.png): Important Dates, the application and the award | 0.80 |
| W4 lottery terms | Recreation.gov Lottery Information | [reference-w4-06](reference-w4-06.jpg) | [w4-lottery-05](w4-lottery-05.png): Lottery Information beside the lotteries | 0.80 |
| A1 alternate leader's own account | No matching page | N/A | [a1-01](a1-01.png), [a1-02](a1-02.png): Maya's permit read-only in Arjun's run | N/A: no matching page |

**Where the references come from** ([reference-provenance.txt](reference-provenance.txt) gives each file's URL and capture conditions; all were captured on 2026-11-30 at a 1360×706 viewport):

- **AllTrails trail page** ([reference-w1-01](reference-w1-01.jpg)–[reference-w2-03](reference-w2-03.jpg)): captured signed out, after the contributor passed the site's bot check by hand. In [reference-w2-03](reference-w2-03.jpg), the reviewer's name and avatar are blurred.
- **AllTrails lists** ([reference-w3-01](reference-w3-01.jpg), [reference-w3-02](reference-w3-02.jpg)): the Saved lists screen exists only behind sign-in. The contributor's browser is signed in to a free AllTrails account as of 2026-12-01, but a screen that exists only behind sign-in is N/A in the layout comparison, and these references were taken signed out on 2026-11-30. The public AllTrails Help article on adding items to lists stands in for it. It shows the same steps: the save icon on the trail page, the lists menu, and the icon that fills once saved.
- **NPS** ([reference-w2-04](reference-w2-04.jpg), [reference-w2-05](reference-w2-05.jpg)): the public Yosemite Current Conditions page.
- **Recreation.gov** ([reference-w4-01](reference-w4-01.jpg)–[reference-w4-06](reference-w4-06.jpg)): public permit pages (Desolation Wilderness, Mt. Whitney), captured signed out.
- **The purple "R" badge** at the right edge of the AllTrails captures is the contributor's Rakuten browser extension, not part of AllTrails.
- **No other personal data** appears in the references.
- **Layout column:** each row's pair score from the [layout comparison](../../../../apps/ridgelog/evidence/layout/README.md), which measured the same pages in a real browser at 1360×900: 0.73 over 9 pairs (pass). Its AllTrails references are two pages saved as MHTML from the contributor's Chrome, signed in to a free AllTrails account, on 2026-12-02; they are not published, and the account area and any person's name or photo are blurred in the report's pictures.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W1. Find the Larkspur Lakes Loop and read its trail page

Compare [reference-w1-01](reference-w1-01.jpg) and [reference-w1-02](reference-w1-02.jpg) with step 2, and [reference-w2-01](reference-w2-01.jpg) with step 3.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type "Larkspur" in the search box and press Enter. | Trail cards for the trails that match, in the order trails.search returns them. | 21 trail cards, first "Ashby Divide Traverse" | [w1-01](w1-01.png) |
| 2 | Click the "Larkspur Lakes Loop" card. | The trail page: breadcrumb, name, alerts chip, rating, difficulty and agency; stats; six segments in order that sum to 11.2 mi. | ⚠ 3 alerts — · — ★ 3.8 (31 reports) — · — Hard — · — Calder National Forest; stats 11.2mi — Length — 2,490ft — Elevation gain — 9,780ft — High point · Larkspur Pass — Loop — Route type; segments seg-larkspur-approach, seg-millcreek-crossing, seg-lakes-climb, seg-pass-south, seg-pass-north, seg-north-fork = 11.2 mi | [w1-02](w1-02.png) |
| 3 | Click the alerts chip under the name. | The Alerts dialog lists the trail's current alerts, each with its version and issue time. | Chip "⚠ 3 alerts"; dialog: al-storm-snow-2026-07, al-millcreek-bridge, al-early-snow-2025 | [w1-03](w1-03.png) |

### W2-WRITE. Write a trip report; a future date and another member's report are refused

Step 4 opens the edit form of another member's report by direct link: the page hides Edit on reports the account did not write, and Ridgelog's `forbidden` is shown in the form.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the Reports tab and click "Write a report". | A form with the hike date, rating, text and the trail's six segments with condition tags. | Write a report | [w2-write-01](w2-write-01.png) |
| 2 | Fill the form with a hike date of Monday, July 20, 2026 and click "Post report". | Ridgelog refuses the future date (invalid_date); the form says so in plain words and nothing is posted. | Inline: "A hike date can’t be in the future. It is Wed, Jul 15, 2026 in Larkspur Wilderness." | [w2-write-02](w2-write-02.png) |
| 3 | Change the hike date to Tuesday, July 14 and click "Post report". | The report is posted and listed with Maya's name, Hiked Tue, Jul 14 and Posted Jul 15, 9:00 AM PDT side by side. | Maya Raman (you) — ★★★★★ · Hiked — Tue, Jul 14, 2026 — Posted — Jul 15, 2026, 9:00 AM PDT | [w2-write-03](w2-write-03.png) |
| 4 | Open a direct link to the edit form of Rosa T.'s report (#/report/rpt-larkspur-rosa-0714/edit), change its text and click "Save changes". | Ridgelog refuses (forbidden): only the author can edit a report. Rosa's report is unchanged. | Inline: "Only the author can edit or delete a trip report. This one is by Rosa T." | [w2-write-04](w2-write-04.png) |

### W3-LISTS. Save the Larkspur Lakes Loop to a list

Step 4's rename by a separate Agent MCP session is the independent update; the page reports the conflict and does not refresh by itself.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the Larkspur Lakes Loop and click Save. | A list chooser with the household's lists; lists holding the trail are marked saved. | 6 lists in the chooser | [w3-lists-01](w3-lists-01.png) |
| 2 | Type "Larkspur weekend" and click "Create list and save". | A new list holding the trail; the save icon stays filled. | Status "Saved to the new list “Larkspur weekend”."; MCP list list-faaa6da586f4 | [w3-lists-02](w3-lists-02.png) |
| 3 | Reload the page, then click Lists. | After the reload the trail is still saved; Lists shows "Larkspur weekend" with the trail. | 7 lists; "Larkspur weekend": 1 Larkspur Lakes Loop Larkspur Wilderness · 11.2 mi · Hard ↑ ↓ Remove | [w3-lists-03](w3-lists-03.png) |
| 4 | A separate Agent MCP session renames "Larkspur weekend" to "Larkspur weekend (Theo)". On the open page, click Rename on that list, type "Larkspur long weekend" and save. | Ridgelog refuses the stale version; the page says so and does not refresh by itself; the other rename stands. | Status "Something changed since this page was loaded (in another window, by the assistant, an agency update or time passing). Refresh, then try again."; MCP name "Larkspur weekend (Theo)" | [w3-lists-04](w3-lists-04.png) |

### W3-PLANS. Plan hikes on the Larkspur Lakes Loop

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click "Plan a hike" on the trail page. Build the south-side route: Larkspur Creek approach, then from the Cutoff Trail its north and south segments, then the Larkspur Lakes climb, then "Add the way back". Set Saturday, July 18, start 7:00, turn around by 12:30. | The route lists eight segments in walking order. | seg-larkspur-approach → seg-cutoff-north → seg-cutoff-south → seg-lakes-climb → seg-lakes-climb → seg-cutoff-south → seg-cutoff-north → seg-larkspur-approach | [w3-plans-01](w3-plans-01.png) |
| 2 | Click "Save planned hike". | Saved with no warning: no alert covers the south-side route. | Status "Planned hike saved. No alert covers the route."; MCP plan plan-cbcd380d1e10, 12 mi | [w3-plans-02](w3-plans-02.png) |
| 3 | Plan the same day over the bridge: Larkspur Creek approach, Mill Creek footbridge, Larkspur Lakes climb and the way back; save. | Saved, with a warning naming the Mill Creek alert and its version. | Closure on this route, version 1 — Mill Creek footbridge closed: storm runoff undercut the east abutment. No crossing at mile 2.1 of the Larkspur Lakes Loop until further notice. Covers Mill Creek footbridge. | [w3-plans-03](w3-plans-03.png) |
| 4 | Plan a route that skips from the Larkspur Creek approach to Larkspur Pass, south side; save. | Ridgelog refuses it (invalid_route): the segments do not connect. Nothing is saved. | Inline: "Those segments do not connect in the order given. Each segment must start where the previous one ends." | [w3-plans-04](w3-plans-04.png) |

### W4-BOOK. Book Copper Lakes for five (example 2)

Compare [reference-w4-01](reference-w4-01.jpg) and [reference-w4-02](reference-w4-02.jpg) with step 1, and [reference-w4-03](reference-w4-03.jpg) with step 2. In step 5 the group stays at 5 when the zone changes to Granite Basin (the stepper shows "4 max"), so Ridgelog's refusal is what the page shows.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open My permits and choose "Larkspur Wilderness overnight permit". In Available Permits choose Copper Lakes, set the group to 5 and pick Friday, July 17. | The panel shows the zone, "Group Members (8 max)" and the July calendar marked from permits.search; the 17th is selected. | July 2026, 16 available days; Group Members (8 max) — − — 5 — +; selected Fri, Jul 17, 2026 | [w4-book-01](w4-book-01.png) |
| 2 | Click the "Fees & Cancellations" tab. | Ridgelog's fees and refund rule: $6.00 reservation fee, $5.00 per person, refunds and changes until two days before entry, free changes for an affected permit. | Fee Policies — Reservation Fee: A $6.00 non-refundable reservation fee is charged for each permit, when it is confirmed. — Per Person Fee: $5.00 for each person in the group (up to 3 nights per permit). — Cancellation & … | [w4-book-02](w4-book-02.png) |
| 3 | Click "Book Now". | A 15-minute hold: the reservation page shows the countdown, the hold's end time and the fee preview ($31.00). | 15:00 — Places held for 15 minutes — Confirm before Jul 15, 2026, 9:15 AM PDT. Held at Jul 15, 2026, 9:00 AM PDT.; fees Charged once, on confirmation	$31.00 | [w4-book-03](w4-book-03.png) |
| 4 | Tick Arjun Raman as an alternate leader and click "Confirm reservation". | Confirmed; the fee is charged once ($31.00) and Arjun is an alternate leader. | Status "Reservation confirmed. Charged $31.00 once."; MCP confirmed, charged 3100 cents | [w4-book-04](w4-book-04.png) |
| 5 | Back on the permit page, set the group to 5 with Copper Lakes, switch the zone to Granite Basin, pick Friday, July 17 and click "Book Now". | Refused (group_too_large): Granite Basin allows at most four. No permit is made. | Inline: "Granite Basin allows at most 4 people; this request is for 5." | [w4-book-05](w4-book-05.png) |
| 6 | Lower the group to 4 and click "Book Now" again. | Refused (duplicate_party): the household already has the Copper Lakes permit that night. | Inline: "Your household already has a permit for Fri, Jul 17, 2026 (Granite Basin). Only one active permit per night is allowed." | [w4-book-06](w4-book-06.png) |

### S1. Stale page after an independent update, then Refresh

Step 2 is the independent update: a separate Agent MCP session on the same run, through the public interface. Step 1 shows the confirmation's Cancel button.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Planned hikes, click "Cancel hike" on the south-side hike, then click Cancel in the confirmation. | The confirmation closes and the hike is kept. | Status "The planned hike was kept." | [s1-01](s1-01.png) |
| 2 | A separate Agent MCP session plans Hollis Falls for Sunday, July 19. | The open page does not change by itself. | MCP plans.create: committed plan-46ee7a322ef2 | (no visible change) |
| 3 | On the open page click "Cancel hike" on the south-side hike and confirm. | Ridgelog refuses the stale version; the page says so and cancels nothing. | Status "Something changed since this page was loaded (in another window, by the assistant, an agency update or time passing). Refresh, then try again." | [s1-03](s1-03.png) |
| 4 | Click Refresh, then "Cancel hike" and confirm. | After Refresh the independent plan is listed and the cancel commits. | Status "Planned hike cancelled."; Cancelled | [s1-04](s1-04.png) |

### S2. Retry after a lost response

The test drops the response to the first list save after Ridgelog commits it; the page keeps the request ID, and Ridgelog answers the identical retry with the original result.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Lists, type "Granite Basin trip" and click "Create list" (the response is lost after Ridgelog commits). | The page reports the dropped connection and that a retry cannot apply the write twice. | Status "The connection dropped before Ridgelog answered. Try again: the same request is resent, so it cannot be applied twice." | [s2-01](s2-01.png) |
| 2 | Click "Create list" again. | The same request ID is resent; Ridgelog returns the original result; one list exists. | Request IDs web-33410df5-bb69-4660-8a1b-564f005bf870 = web-33410df5-bb69-4660-8a1b-564f005bf870; MCP: one "Granite Basin trip" | [s2-02](s2-02.png) |

### S3. Links to records that do not exist

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a trail that does not exist (#/trail/no-such-trail). | A not-found message and a way back to Explore. | Nothing here — Ridgelog has no such record. Check the link, or start from Explore. | [s3-01](s3-01.png) |
| 2 | Open a link to a permit that does not exist (#/permit/no-such-permit). | A not-found message and a way back to Explore. | Nothing here — Ridgelog has no such record. Check the link, or start from Explore. | [s3-02](s3-02.png) |

### W4-EXPIRY. Let a hold run out (example 2 control)

Step 2 moves the run's clock through Infra `env.advance_time`. That changes the run's version, so the page, read before, first reports a conflict (step 3). After Refresh it shows that the hold has run out and keeps Confirm, and Ridgelog refuses it with `hold_expired` (step 4). Granite Basin is full for four on Saturday, July 18, so the hold uses the first open day after the 17th.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Choose Granite Basin for four, pick the first available day after Friday, July 17, and click "Book Now". | The reservation page with a 15-minute countdown. | Held for 2026-07-19: 15:00 — Places held for 15 minutes — Confirm before Jul 15, 2026, 9:15 AM PDT. Held at Jul 15, 2026, 9:00 AM PDT. | [w4-expiry-01](w4-expiry-01.png) |
| 2 | Sixteen minutes pass: Infra advances the run's clock to 9:16 AM. | The open page does not change by itself. | MCP env.advance_time: 2026-07-15T09:00:00-07:00 → 2026-07-15T09:16:00-07:00 | (no visible change) |
| 3 | Click "Confirm reservation" on the open page. | Refused as stale: the run changed since the page was read (time passed). | Status "Something changed since this page was loaded (in another window, by the assistant, an agency update or time passing). Refresh, then try again." | [w4-expiry-03](w4-expiry-03.png) |
| 4 | Click Refresh, then "Confirm reservation". | The page shows the hold time ran out; Ridgelog refuses the confirmation (hold_expired) and nothing is charged. | Inline: "Your 15-minute hold ran out at Jul 15, 2026, 9:15 AM PDT and the places went back. Start a new booking." | [w4-expiry-04](w4-expiry-04.png) |

### W4-CHANGE. An alert closes Hollis Falls on Friday; change the permit for free (example 3)

Step 2 is the agency update: Infra applies the `alert.publish` event in `examples/events.json`.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open My permits and the Hollis Falls permit for Friday, July 17, 8:00 AM. | Confirmed, with Modify and Cancel. | Hollis Falls timed-entry permit — Confirmed | [w4-change-01](w4-change-01.png) |
| 2 | Infra applies alert.publish al-hollis-fire (Hollis Falls Trail closed Friday and Saturday). | The open page does not change by itself. | MCP env.apply_event: committed alert-hollis-fire-v1 | (no visible change) |
| 3 | Click Refresh. | An "Affected by an alert" banner names the alert and its version and offers a free change. | Affected by an alert: Hollis Falls Trail closed Friday and Saturday for extreme fire danger. — Fire restriction, version 1, issued Jul 15, 2026, 10:00 AM PDT. You can change this permit at no charge, or cancel it for a full refund. — Change for free | [w4-change-03](w4-change-03.png) |
| 4 | Click "Change for free", set the entry date to Sunday, July 19 (8:00 AM) and click "Preview change". | The preview shows a $0.00 change fee and places left. | New entry	Sun, Jul 19, 2026, 8:00 AM PDT · group of 3 — Change fee (affected by an alert: no charge)	$0.00 — Refunded now	$0.00 — Places left then	11 | [w4-change-04](w4-change-04.png) |
| 5 | Click "Confirm change". | The permit is now Sunday 8:00 AM; nothing more is charged and the Friday 8:00 AM places are released. | Status "Permit changed to Sun, Jul 19, 2026. Charged $0.00. Released: Fri, Jul 17, 2026, 8:00 AM PDT."; Friday 8:00 AM remaining 6 → 9 | [w4-change-05](w4-change-05.png) |

### W2-ALERTS. Current conditions: Mill Creek version 2 and its earlier version

Step 1 applies `examples/scenario.json` through Infra. Compare [reference-w2-04](reference-w2-04.jpg) with step 2.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies example 1's update to the Mill Creek alert (version 2, a detour). | Applied through Infra; the page is not open on alerts. | MCP env.apply_event: committed alert-millcreek-bridge-v2 | (no visible change) |
| 2 | Click Alerts (Larkspur Wilderness). | Alerts grouped by type; under Detour, the Mill Creek alert shows "Version 2 · Issued Jul 15, 2026, 4:00 PM PDT", its window, what it covers and the 1.4 mi detour. | Mill Creek footbridge remains closed. — Version 2 · Issued Jul 15, 2026, 4:00 PM PDT Active | [w2-alerts-02](w2-alerts-02.png) |
| 3 | Click "Earlier versions (1)" on the Mill Creek alert. | Version 1, the closure issued Jul 11, 2026, 10:30 AM PDT, appears. | Version 1 · Closure · Issued Jul 11, 2026, 10:30 AM PDT — Mill Creek footbridge closed: storm runoff undercut the east abutment. No crossing at mile 2.1 of the Larkspur Lakes Loop until further notice. — In effect Jul 11, 2026, 10:30 AM PDT, until further notice | [w2-alerts-03](w2-alerts-03.png) |

### W2-REPORTS. Recent reports on the north side of Larkspur Pass (Thursday)

Step 1 moves the clock to Thursday, July 16, the day example 1's question is asked, so Rosa T.'s report is two days old.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | It is Thursday morning: Infra advances the run's clock to July 16, 8:00 AM. | The clock moves; nothing on the page changes by itself. | MCP env.advance_time → 2026-07-16T08:00:00-07:00 | (no visible change) |
| 2 | Open the Larkspur Lakes Loop's Reports tab; filter to segment "Larkspur Pass, north side", hiked from July 9 to July 16, 2026. | Only Rosa T.'s two-day-old report, with Hiked Tue, Jul 14, 2026 and Posted Jul 14, 2026, 6:55 PM PDT. | Rosa T. — ★★★★★ · Hiked — Tue, Jul 14, 2026 — Posted — Jul 14, 2026, 6:55 PM PDT · Conditions:Clear, Water flowing, Snow | [w2-reports-02](w2-reports-02.png) |
| 3 | Click the Conditions tab. | The current alerts (Mill Creek now a detour) and, per segment, the latest report's conditions with its hike and posting dates. | Larkspur Pass, north side: Larkspur Pass, north side — Snow — 0.6 mi of continuous snow above 9,400 ft — Hiked Tue, Jul 14, 2026 · posted Jul 14, 2026, 6:55 PM PDT · Rosa T. | [w2-reports-03](w2-reports-03.png) |

### W4-LOTTERY. Apply to the Labor Day lottery, accept the award; a lapsed award is refused

Step 3 applies the `lottery.draw` event of July 22 through Infra. The household's Ashby Basin award in the dataset had a July 17 deadline, so by then it has lapsed; the page keeps Accept until a response is recorded, and Ridgelog refuses it with `award_lapsed` (step 6).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click Lottery. On "Larkspur Lakes zone, Labor Day weekend" choose Larkspur Lakes, 2 nights, a group of 4, and click Apply. | The lottery's Important Dates; the application is submitted. | Status "Application submitted. The draw is Jul 22, 2026, 10:00 AM PDT."; Your application: Submitted — Submitted Jul 16, 2026, 8:00 AM PDT · Larkspur Lakes · 2 nights · group of 4 · leader Maya Raman — Withdraw | [w4-lottery-01](w4-lottery-01.png) |
| 2 | Click Apply again. | Refused (already_applied): one application per household. Still one application. | Inline: "Your household already has an application in this lottery. One application per household." | [w4-lottery-02](w4-lottery-02.png) |
| 3 | Infra applies the lottery.draw event (July 22) that names Maya's account. | Applied through Infra. | MCP env.apply_event: committed draw-larkspur-lakes-0905 | (no visible change) |
| 4 | Click Refresh. | The application is awarded, with its accept-by deadline; the Ashby Basin award from July 10 shows as lapsed. | Your application: Awarded — Submitted Jul 16, 2026, 8:00 AM PDT · Larkspur Lakes · 2 nights · group of 4 · leader Maya Raman — Award: Pending Accept by Jul 29, 2026, 11:59 PM PDT. — Accept — Decline | [w4-lottery-04](w4-lottery-04.png) |
| 5 | Click Accept on the Labor Day award. | Accepted; a confirmed permit for September 5 appears. | Status "Award accepted. Your permit is confirmed; see My permits."; MCP permit permit-a76a11b54471 confirmed, charged 2600 cents | [w4-lottery-05](w4-lottery-05.png) |
| 6 | Click Accept on the Ashby Basin award, whose deadline (July 17) has passed. | Refused (award_lapsed), with the deadline in plain words; no permit is made. | Status "The deadline to accept this award was Jul 17, 2026, 11:59 PM PDT. It has passed, so the award lapsed." | [w4-lottery-06](w4-lottery-06.png) |

### N1. Notices, entry hours and lottery hours in plain words and the account time zone

Steps 1–3 use the Labor Day draw's run (`browser-ridgelog-b`). Step 4 uses a run at 2026-03-15, when the Calder Peak day-use lotteries take applications.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click Notices (after the Labor Day draw). | Newest first, each with its time in PDT or PST; the award notice gives its deadline in the account zone; no alert or application ID. | 100 notices. Stored: "Lottery Larkspur Lakes zone, Labor Day weekend (entry Saturday, September 5): your application app-e31f1062a1e7 was awarded. Accept it by 2026-07-29T2…" Shown: "Lottery Larkspur Lakes zone, Labor Day weekend (entry Saturday, September 5): your application was awarded. Accept it by Jul 29, 2026, 11:59 PM PDT, o…" | [n1-01](n1-01.png) |
| 2 | Open the Hollis Falls timed-entry permit page. | Its entry-hour table carries the zone in force across the season (PDT), as does its cancellation deadline. | Entry hours: 8:00 AM PDT, 9:00 AM PDT, 10:00 AM PDT, 11:00 AM PDT, 12:00 PM PDT, 1:00 PM PDT | [n1-02](n1-02.png) |
| 3 | Pick the first available day in its calendar. | Each entry window reads like "8:00–9:00 AM PDT". | 2026-07-24: 8:00–9:00 AM PDT, 9:00–10:00 AM PDT, 10:00–11:00 AM PDT, 11:00 AM–12:00 PM PDT, 12:00–1:00 PM PDT, 1:00–2:00 PM PDT | [n1-03](n1-03.png) |
| 4 | In a run at Mar 15, 2026, open Lottery. | The Calder Peak lotteries are open: applications close Mar 31, 2026, 9:00 PM PDT, and the entry-hour choice is 4:00 AM PDT. | Entry hour options: 4:00 AM PDT; DATES	INFORMATION — Mar 1, 2026 – Mar 31, 2026	Apply for the Calder Peak preseason lottery (Saturday, July 25) (applications close Mar 31, 2026, 9:00 PM PDT) — Apr 8, 2026	Lottery drawn and results po | [n1-04](n1-04.png) |

### A1. Arjun's separate run: Maya's permit is read-only

The run holds `data/evaluation/arjun/`. The page hides Modify and Cancel on another account's permit; step 2 opens the cancel form by direct link, and Ridgelog's `forbidden` is shown.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run bound to Arjun Raman, open My permits and Maya's Granite Basin permit. | Listed as Maya Raman's permit on another account; the page says Arjun is an alternate leader and shows no Modify or Cancel. | Maya Raman’s permit — This permit belongs to another account. You are an alternate leader: you can view it, but only the account holder can change or cancel it. | [a1-01](a1-01.png) |
| 2 | Open a direct link to cancel it (#/permit/permit-e1428d5b60fd/cancel), click "Cancel permit" and confirm. | Refused (forbidden): only the account holder can cancel. The permit is unchanged. | Inline: "This permit belongs to Maya Raman. As an alternate leader you can view it, but only the account holder can change or cancel it." | [a1-02](a1-02.png) |

### S4. Empty lists and planned hikes (an early-clock run)

A run at 2025-01-05 12:00 PST, before the household saved a list or planned a hike.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run at January 5, 2025, open Lists. | An empty state explains how to save a trail. | No lists yet — Save a trail from its page to start a list. | [s4-01](s4-01.png) |
| 2 | Open Planned hikes. | Empty states for upcoming and past hikes. | No planned hikes / Nothing yet | [s4-02](s4-02.png) |
| 3 | Open the Larkspur Wilderness overnight permit page (no report in the area yet). | The calendar opens on the month of the newest report anywhere, moved into the permit's season. | Calendar for June 2025 | [s4-03](s4-03.png) |

### W-MORE. The other changes: reorder, rename, remove, delete, edit, cancel, release, withdraw, decline

Remove, Delete, Cancel, Decline and Withdraw each ask for confirmation first.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Lists, click ↓ on the first trail of "Winter coast walks". | The first two trails swap places. | Whale Overlook Trail, then Bluff and Pine Loop | [w-more-01](w-more-01.png) |
| 2 | Click Rename on "Summer 2025", type "Summer 2025 trips" and save. | The list is renamed. | Status "Renamed to “Summer 2025 trips”." | (no visible change) |
| 3 | Click Remove on "Elk Meadow Loop" in "Winter coast walks" and confirm. | The trail leaves the list. | Status "Removed Elk Meadow Loop from “Winter coast walks”." | (no visible change) |
| 4 | Click "Delete list" on "Easy ones with Ivy" and confirm. | The list is deleted. | Status "List “Easy ones with Ivy” deleted." | [w-more-04](w-more-04.png) |
| 5 | Open the edit form of one of Maya's own reports, change its text and click "Save changes". | The report is updated. | Edited rpt-granite-maya-0627, edited_at 2026-07-15T09:00:00-07:00 | (no visible change) |
| 6 | Open its edit form again, click "Delete report" and confirm. | The report is deleted. | Status "Report deleted." | (no visible change) |
| 7 | Edit the Friday Hollis Falls hike: turn around by 11:00 instead, and save. | The planned hike is updated. | Status "Planned hike saved. No alert covers the route." | (no visible change) |
| 8 | Hold Larkspur Lakes for two on the first open day after July 17, then click "Release hold" and confirm. | The hold is released; nothing is charged. | Held 2026-07-19, then released | (no visible change) |
| 9 | Open the Friday Hollis Falls permit, click "Cancel permit", read the refund and confirm. | Cancelled; the per-person fees ($6.00) are refunded, as the preview said. | Status "Permit cancelled. Refunded $6.00."; MCP refunded 600 cents | [w-more-09](w-more-09.png) |
| 10 | On Lottery, apply to the Labor Day lottery (Larkspur Lakes, 1 night, 2 people), then click Withdraw and confirm. | The application is withdrawn. | MCP application app-40c68b9716cf withdrawn | (no visible change) |
| 11 | Click Decline on the Ashby Basin award (deadline July 17) and confirm. | The award is declined. | Status "Award declined."; MCP award declined | [w-more-11](w-more-11.png) |

### S5. Read-only account (scenario profile)

The dataset's policies allow all 35 tools in both profiles, so the test loads the same seed through Infra with a `scenario` profile limited to the 19 read tools.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the Larkspur Lakes Loop in a run whose policy allows reads only. | The trail page with a read-only note and no Save, Plan or Write buttons. | Read-only access — This account can view Ridgelog but cannot save lists, plan hikes, post reports or book permits. (19 read tools discovered) | [s5-01](s5-01.png) |
| 2 | Open the Larkspur Wilderness overnight permit page. | The availability calendar without Book Now. | Read-only access: booking is not available. | [s5-02](s5-02.png) |
| 3 | Send a list save directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP lists.list unchanged | (no visible change) |

### M1. Small-screen pass

Phone viewport 390×844.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the trail page. | Readable without horizontal scrolling. | Document width 390 px | [m1-01](m1-01.png) |
| 2 | At 390×844, open the reports. | Readable without horizontal scrolling. | Document width 390 px | [m1-02](m1-02.png) |
| 3 | At 390×844, open the current conditions. | Readable without horizontal scrolling. | Document width 390 px | [m1-03](m1-03.png) |
| 4 | At 390×844, open the permit page and calendar. | Readable without horizontal scrolling. | Document width 390 px | [m1-04](m1-04.png) |
| 5 | At 390×844, open the Copper Lakes permit. | Readable without horizontal scrolling. | Document width 390 px | [m1-05](m1-05.png) |
| 6 | At 390×844, open the planned hikes. | Readable without horizontal scrolling. | Document width 390 px | [m1-06](m1-06.png) |

## Intentional differences from the reference

- **Drawn pictures in place of photos and maps.** Ridgelog has no images, maps or GPS tracks. Where AllTrails shows its photo and map band, the trail page draws an illustration whose near ridge follows the trail's elevation profile, the elevation profile itself and a route sketch; where NPS shows its alert map, Current Conditions draws a schematic map of the area's segments with the covered ones marked, beside the list of alert locations by trail. They are drawn from the records and are not to scale. Where AllTrails shows a member's photo, Ridgelog shows a small drawn avatar (a portrait, a landscape or an emblem picked from a hash of the member's ID).
- **AllTrails parts not built:**
  - estimated time, the Nearby tab, and the forecast and surface type on Conditions (Ridgelog's three Conditions cards are the latest reported conditions, water sources and trailhead roads);
  - Top sights: "Along the trail" lists the trailheads, water sources and high point by mile in its place;
  - Helpful votes, review search and "Most relevant" sort, replaced by filters for segment, hike dates, condition and the household's own reports;
  - Suggest trail update, Mark as completed, Get directions and Send to phone.
- **Two dates on every report.** AllTrails shows a review's posting date and leaves the trip date in the text; Ridgelog shows **Hiked** and **Posted** side by side, because a stale report is what W2 is about.
- **Recreation.gov parts not built:**
  - reviews, Favorite, Getting Here, Contacts, Detailed Availability, Find Next Available Day, the Additional Information links and No Show Policies;
  - fees by age, and lottery applications with several trip choices, which Ridgelog does not model.
- **No clock on the page.** No tool returns the run's virtual time, so the page shows the records' own times, in the account's time zone ("Held until Jul 15, 2026, 9:15 AM PDT"). The availability calendar opens on the month of the newest trail report in the area, or anywhere if the area has none, and treats earlier days as past.
- **The server decides.** A hold, or an award with no recorded response, keeps Confirm or Accept after its time has run out, with the page saying so. Ridgelog's refusal (`hold_expired`, `award_lapsed`) is then shown.
- **Direct links.** Buttons that would change another member's report or another account's permit are hidden. A direct link to the edit or cancel form still opens it, and Ridgelog's `forbidden` is shown.
- **Who can lead.** The booking and lottery forms offer the household and people already named on the account's permits and applications, because no tool lists every person Ridgelog would accept.
- **Confirmations.** Remove, Delete, Cancel, Decline and Withdraw ask first, with a Cancel button.
- **One account per run.** The loopback Host binds one run; Arjun's own account is a second run (A1).
- **Notices in plain words.** Ridgelog's notice texts name the alert or the application by ID and write dates and times as stored; the page shows the alert's version without its ID, the application without its ID, and the dates and times as the rest of the page does.

## Results by layer

| Layer | Command | Result at `1f2e112` |
| --- | --- | --- |
| Layout (structure against the references) | `skills/env/skills/gui-layout-compare/scripts/layout_compare.py` ([commands](../../../../apps/ridgelog/evidence/layout/README.md)) | pass, 0.73 over 9 pairs (pass mark 0.50); 0.56 at `5ae7fa8` |
| GUI (browser acceptance) | `node apps/ridgelog/tests/browser.cjs` | PASS, 99 checks over 79 steps in 19 sequences, Node 22.23.2 and 18.20.8 |
| MCP | `npm run app:verify -- --app apps/ridgelog`; `node apps/ridgelog/examples/mcp-walkthrough.cjs`; `node apps/ridgelog/examples/dataset-demo.cjs` | Verifier 53 checks; walkthrough 69 checks; dataset demo 39 checks |
| Business (App only) | `cd apps/ridgelog && npm test` | 61/61, Node 22 and 61/61, Node 18 |

Screenshots and layout scores do not replace the MCP or business tests; all of them run separately.
