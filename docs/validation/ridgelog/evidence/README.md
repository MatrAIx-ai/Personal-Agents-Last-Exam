# Ridgelog web page: GUI evidence

Ridgelog's plan was approved on [#217](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217) with an [approval note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096) that requires a business web page laid out like the products a hiker would use for each job: "the same information in the same places, read the way a real user of that product would read it; pixel-matching and copied branding are explicitly not wanted." This index follows [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence): the reference products, the implemented pages, an ordered sequence for each core workflow and for the error, empty and read-only states, and the test that produced each step. The page and its use are described in the App README's [Web page](../../../../apps/ridgelog/README.md#web-page) section.

## Revision of 2026-12-05: photographs, credits, initials, layout measured again

The reviewer's GUI review of 2026-12-05 (as for two sibling Apps) found drawn pictures, pairs below the pass mark and pairs the tool marks "more alike another reference page". Ridgelog's pictures are now real photographs from Wikimedia Commons (92 JPEGs credited in `gui/public/img/credits.json` and on the page `#/credits`), people are shown by initials, and the elevation chart and route sketch are drawn on `<canvas>`.

- **Regenerated, on package commit `6caa0d32`:** the browser test (167 checks over 134 steps in 25 sequences, PASS; `report.json`, with each step's screenshot as a JPG of quality 75 made with `sips`, replacing the PNG files of the earlier rounds), and the layout comparison (`apps/ridgelog/evidence/layout/`: 0.78 over 9 pairs; lowest `reviews` 0.51 and `fees` 0.58; six pairs are flagged and were looked at, see that README).
- **Found and fixed by this round's runs:** the licence links of 8 pictures were `http://` (Commons gives that for two Creative Commons licences) and are now `https://`; the elevation chart's canvas made the trail page 755 px wide on a 390 px screen; the credits page's separators were read as empty slots by the test's scan.
- **Not regenerated, and still describing `eef0881` or earlier:** `base-runtime.json`, `public-runtime.node18.json` and `.node22.json`, `reference-suite.node*.json`, `dataset-demo.node*.json`, `mcp-walkthrough.node*.json`, `coverage.json`, `../index.json` and `report-chrome.json`. The data, the tools and the runtime did not change; only the web page, its pictures and its evidence did. Nothing in the repository's CI compares these files with the package hash. The sections below describe `eef0881`, apart from the rows and the sequence I1 that this revision updated.
- **Not run:** the Node 18 runs and the browser test in installed Chrome.
- **Historical statements below:** text about drawn pictures, "drawings", initials-versus-avatar pictures and the 0.77 average describes the earlier package. The "Update of 2026-12-04" paragraphs are kept as written.
- **\`report.json\`:** its screenshot names were changed from \`.png\` to \`.jpg\` by a text replacement after the conversion; nothing else in it was edited.
- **Sequence texts:** observed values with record IDs and request IDs were refreshed from the new run; other sequences' texts are unchanged because their steps are identical.

**Update of 2026-12-01 (package `5ae7fa8`).** No reviewer has asked for this update; it applies to Ridgelog what the 2026-11-30 review of two sibling Apps asked of theirs. Every time on the page is now shown in the account's time zone, America/Los_Angeles (Ridgelog's account read carries no time zone; the evaluation dataset and every area declare it), in one format: an expired hold that read `ran out at Jul 15, 9:15 AM PDT` reads `ran out at Jul 15, 2026, 9:15 AM PDT`. Entry hours and planned start and turnaround times carry the zone's abbreviation on their date (`start 8:00 AM PDT`). No internal ID appears on the page: notices drop the alert and application IDs that Ridgelog's notice texts contain, and their stored dates and times are shown like the rest of the page; the permit's ID row, the account ID in the header and in permit messages, and alert IDs in plan warnings and the affected-permit banner are gone. Initials avatars became small drawn pictures. Every step below is scanned for UTC, raw ISO times, clock times without PST or PDT, and Ridgelog IDs; sequence N1 checks the notices, a day-use permit's entry hours and a day-use lottery.

**Update of 2026-12-02 (packages `eaaf5f1` and `1f2e112`).** The assigned Track reviewer's [note of 2026-12-02](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7330145788) asks that each environment's page look like the product it models, measured with `pale-env:gui-layout-compare`, with the results in `apps/<app>/evidence/layout/` and each pair's score in this index. `eaaf5f1` lays out the trail, Conditions and Current Conditions pages like AllTrails and NPS: a one-row header; under the trail tabs, a drawn band of an illustration, the elevation profile and a route sketch where AllTrails shows photos and a map; "Along the trail" beside the stats; three cards on Conditions; and on Current Conditions an area band and a schematic alert map. It also fixes a crash of the trail Overview on trails with no high-point junction, a bug that predates this round. The [layout comparison](../../../../apps/ridgelog/evidence/layout/README.md) scores **0.73 over 9 pairs (pass)**, against 0.56 before; the **Layout** column below gives each workflow's pairs, and the [report page](../../../../apps/ridgelog/evidence/layout/report/index.html) shows them side by side (open it from a checkout).

**Update of 2026-12-04 (packages `9af9717`, `8aeb65e`, `09042d0` and `eef0881`).** The reviewer's [check of 2026-12-03](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395035835) asks for five changes, points 2 to 6; point 1 waits for the reviewer's answer to [this question](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395167556).
- **Agent calls and loading (point 2).** A page reads only the places it names: a trail page reads its own trail, and for an alert on another trail's segment, one trail that carries it. The same read is sent once per page. The trail page went from 29–31 calls to 10–11, Current Conditions from 26 to 15, Planned hikes from 40 to 14, and a plan being edited from 27 to 5. On Current Conditions the map now draws the trails the alerts cover (and a trail from each covered trailhead), not every trail in the area, and "Alert locations" gives each trail the number of distinct alerts on its segments (before, it counted covered segments against the first trail by name). While a page loads, its section is highlighted at once and the status line says "Loading…". A page that cannot be read shows the reason and Retry under its navigation. Sequences C1 and L1 check this.
- **An empty list name (point 3)** sends nothing, and the page says so beside the box and on the status line (V1).
- **The README (point 4)** is current, and links this index and the layout comparison.
- **The `duplicate_party` refusal (point 5)** names the permit that holds the night, and is scrolled into view (W4-BOOK step 6).
- **A binding person with no history (point 6)** is a stated limitation: no tool lists the binding, so the page offers the household and people named on earlier permits and applications.
- **Pictures (historical: replaced on 2026-12-05 by Commons photographs, see the revision above).** The branch merges `main` at `4d815e7`, whose Web Host serves an App's own files. The page's pictures are now original SVG drawings made from the records by `dev/build-pictures.cjs` (I1): AllTrails' gallery, Recreation.gov's band of three photos and NPS's view of the park each have their counterpart, and each person has a small picture.
- **Changes made elsewhere (`8aeb65e`).** While idle the page asks Ridgelog every 3 s, and when the window regains focus, whether the run changed, and redraws in place, keeping the scroll position, focus and open disclosures (R1; W4-CHANGE step 3 shows an agency alert arriving with no click). A failed check keeps the page and the status line says so, never "Up to date.". A read that times out is sent twice more before the page reports it (R1). Steps that test a stale write hold the re-read back and say so. Every step is also scanned for "null", "undefined", "NaN", "[object Object]" and unnamed controls. Seven steps under the permit pages' band of pictures save a picture cut to the part that holds their claim, from the top of the window to the claim's lower edge, so the floating status line is not in it, and check that the claim lies inside it (`09042d0`).
- **Checked again (`eef0881`).** A day-use lottery application names its entry hour instead of leaving an empty slot between separators, and an answered award says when it was accepted or declined instead of "Accept by" (N1 step 4, W4-LOTTERY step 7); every step is also scanned for such empty slots ("· ·", ": ,", "()"). The change form names the permit that holds a night, as a refused booking does (W4-BOOK step 7, checked against Ridgelog's own refusal of the change). An address with no record ID shows Not found (S3 step 4).
- **Icon, blur, dialogs.** The page has its own icon. Every published reference picture has its third-party photos, maps and artwork blurred by `apps/ridgelog/evidence/layout/capture/blur.py`. Dialogs fit the window at 1360×900 and 390×844 (P1).
- **Results (historical: the 2026-12-04 package `eef0881`; the current ones are in the revision above).** The [layout comparison](../../../../apps/ridgelog/evidence/layout/README.md), measured again on this package, scores **0.77 over 9 pairs (pass)**, against 0.73 at `1f2e112`. The candidate facts were measured on the working tree of package `c8c48ef3…` (SHA-256) and measured again on commit `eef0881` (package `9f31d5df…`), byte-identical (`cmp`, Host ports normalised); step 3 reruns byte-identical. The references were measured again through Playwright 1.56.0, the version the skill and CI pin: the facts are the same apart from the page height of the four live Recreation.gov states (1 to 7 px), and so are the scores. The browser test also runs in Google Chrome 158.0.8127.108: 166 checks, with no console message.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `6caa0d3282c1ecb21d40fc7927393fb28d11374f` (tree clean: yes), the revision of 2026-12-05 (the browser test was run on this commit) |
| Package SHA-256 | `b207338e12a4a81dc8d96e949449df318bde16e2dacf0b4a569b2d3d80b91574` (from [report.json](report.json); the runtime, dataset and MCP JSON files of this folder's parent still carry `9f31d5df…`, the package of `eef0881`) |
| Host | `runtime/web/server.cjs` of `main` at `4d815e7`, merged into this branch (merge commit `5336917`; Core is unchanged by it). Its file routes serve the page's pictures (`gui/public`, `root` in `contribution/gui.json`) and its icon (`gui/favicon.svg`) |
| Browser | Chromium 159.0.8154.6 (Playwright's bundled build), driven by Playwright 1.65.2 on Node v22.23.5, run 2026-12-05 from 05:47:27Z to 05:54:37Z. Earlier rounds: Chromium 141.0.7390.37, Playwright 1.56.1, Node v22.23.2 and 18.20.8, and installed Google Chrome 158.0.8127.108 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, while the page shows every time in the account's zone (`America/Los_Angeles`), so a time taken from the browser's zone or a record's own offset would show; every step is scanned for UTC, raw ISO times, clock times without PST or PDT, and Ridgelog IDs |
| Data and clock | The evaluation dataset (`apps/ridgelog/data/evaluation/`, synthetic), loaded through Infra `env.load_seed` by `apps/ridgelog/examples/web.cjs`: Maya Raman's household (`ridgelog-maya`), and Arjun Raman's own account (`ridgelog-arjun`, `data/evaluation/arjun/`) in a separate run, as approval decision A1 requires. Agency updates and time passing (an alert, example 1's Mill Creek version 2, a lottery draw, a hold running out) are applied through a separate Infra MCP client; the page never calls Infra. Clock `2026-07-15T09:00:00-07:00`. |
| Runs | `browser-ridgelog-a` (maya, sandbox, clock 2026-07-15T09:00:00-07:00), `browser-ridgelog-b` (maya, sandbox, clock 2026-07-15T09:00:00-07:00), `browser-ridgelog-march` (maya, sandbox, clock 2026-03-15T10:00:00-07:00), `browser-ridgelog-arjun` (arjun, sandbox, clock 2026-07-15T09:00:00-07:00), `browser-ridgelog-early` (maya, sandbox, clock 2025-01-05T12:00:00-08:00), `browser-ridgelog-more` (maya, sandbox, clock 2026-07-15T09:00:00-07:00), `browser-ridgelog-read-only` (maya, scenario, read tools only, clock 2026-07-15T09:00:00-07:00); one account instance each, all synthetic |
| Result | PASS: 167 checks over 134 steps in 25 sequences ([report.json](report.json)), Chromium on Node 22 only; the Node 18 and installed-Chrome runs were not repeated (see the revision of 2026-12-05) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/ridgelog/tests/browser.cjs --out docs/validation/ridgelog/evidence
node apps/ridgelog/tests/browser.cjs --out .artifacts/ridgelog-web-chrome --channel chrome   # the same in installed Google Chrome
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Layout | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Find the Larkspur Lakes Loop and read its trail page | Required (approval note: trail page as on AllTrails; proposal test T01) | AllTrails trail page, stats and Alerts dialog ([reference-w1-01](reference-w1-01.jpg), [reference-w1-02](reference-w1-02.jpg), [reference-w2-01](reference-w2-01.jpg)) | [layout 0.86 trail page, 0.86 alerts dialog -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [W1](#w1-find-the-larkspur-lakes-loop-and-read-its-trail-page) (3 steps) | Browser test W1: search equals `ridgelog.trails.search`, segments equal `ridgelog.trails.get`, the chip equals `ridgelog.alerts.list`; business test T01 | N/A: no App dependencies | N/A | Passed |
| Write a trip report; a future date and another member's report are refused | Required (proposal test T04 and its controls) | AllTrails review ([reference-w2-03](reference-w2-03.jpg)) | [layout 0.51 reviews -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [W2-WRITE](#w2-write-write-a-trip-report-a-future-date-and-another-members-report-are-refused) (4 steps) | Browser test W2: `ridgelog.reports.list` and `ridgelog.reports.get`; business tests T04 and "T02-T04 controls" | N/A: no App dependencies | N/A | Passed |
| Save the Larkspur Lakes Loop to a list | Required (proposal tests T05 and T06) | AllTrails Help on lists ([reference-w3-01](reference-w3-01.jpg), [reference-w3-02](reference-w3-02.jpg)) | N/A this round: the contributor has a free AllTrails account, and the tenth pair waits on the open point-1 question ([comment 7395167556](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395167556)) | [W3-LISTS](#w3-lists-save-the-larkspur-lakes-loop-to-a-list) (4 steps) | Browser test W3: `ridgelog.lists.list`; business tests T05 and T06 | N/A: no App dependencies | N/A | Passed |
| Plan hikes on the Larkspur Lakes Loop | Required (proposal tests T05 and T06) | N/A: no captured reference; Ridgelog's own planner | N/A: no matching reference page (Ridgelog's own planner) | [W3-PLANS](#w3-plans-plan-hikes-on-the-larkspur-lakes-loop) (4 steps) | Browser test W3: `ridgelog.plans.list` (warnings, segment order); business tests T05 and T06 | N/A: no App dependencies | N/A | Passed |
| Book Copper Lakes for five (example 2) | Required (example 2; proposal tests T07 and T08) | Recreation.gov permit page, availability and fees ([reference-w4-01](reference-w4-01.jpg)–[reference-w4-03](reference-w4-03.jpg)) | [layout 0.83 permit, 0.84 availability, 0.58 fees -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html); the reservation step is N/A: Recreation.gov's reservation page needs a signed-in account and a real booking | [W4-BOOK](#w4-book-book-copper-lakes-for-five-example-2) (7 steps) | Browser test W4: `ridgelog.permits.search`, `ridgelog.permits.get`, `ridgelog.permits.list`; business tests T07 and T08 | N/A: no App dependencies | N/A | Passed |
| Stale page after an independent update, then Refresh | Required (stale/conflicting case; independent update and Refresh) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S1](#s1-stale-page-after-an-independent-update-then-refresh) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (invalid/retry case) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S2](#s2-retry-after-a-lost-response) (2 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Links to records that do not exist | Required (not-found states, including an unknown address) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S3](#s3-links-to-records-that-do-not-exist) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Agent calls per page: only the places a page names are read | Added 2026-12-04 (review of 2026-12-03, point 2: Agent calls per page) | N/A: a check of the page's reads | N/A: not a layout check | [C1](#c1-agent-calls-per-page-only-the-places-a-page-names-are-read) (17 steps) | Browser test C1: each page's Agent calls against a bound computed through a separate Agent MCP session, no read sent twice, and the covered places named as the catalog names them | N/A: no App dependencies | N/A | Passed |
| Create a list with no name | Added 2026-12-04 (review of 2026-12-03, point 3: "Create list" with an empty name) | N/A: an error state of Ridgelog's own | N/A: an error state of Ridgelog's own, with no reference page | [V1](#v1-create-a-list-with-no-name) (2 steps) | Browser test V1: no `ridgelog.lists.save` sent; `ridgelog.lists.list` unchanged | N/A: no App dependencies | N/A | Passed |
| A page being loaded: its section is highlighted at once, and a failed load says so | Added 2026-12-04 (review of 2026-12-03, point 2: a loading state, no stale page under "Up to date.") | N/A: a state of Ridgelog's own | N/A: a state of Ridgelog's own, with no reference page | [L1](#l1-a-page-being-loaded-its-section-is-highlighted-at-once-and-a-failed-load-says-so) (6 steps) | Browser test L1: every Agent call held back for 1.5 s, then failed as the Host fails a timed-out call, on a fresh load and on a refresh | N/A: no App dependencies | N/A | Passed |
| Pictures are photograph files (Commons), one per record, with credits | Added 2026-12-04, revised 2026-12-05 (review of 2026-12-03: the Recreation.gov pairs' pictures; pictures wherever the reference pages show photos) | AllTrails' gallery ([reference-w1-01](reference-w1-01.jpg)), Recreation.gov's band of photos ([reference-w4-01](reference-w4-01.jpg)), both blurred | [layout 0.86 trail page, 0.83 permit, 0.92 lottery -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [I1](#i1-pictures-are-photograph-files-one-per-record-with-credits) (11 steps) | Browser test I1: every picture is a JPEG photograph the Host serves that loads, with alt text from the record; no two trails share a file; the credits page lists all 92 files with their Commons page, author and licence | N/A: no App dependencies | N/A | Passed |
| The open page follows changes made elsewhere | Added 2026-12-04 (a change made elsewhere shows on an open page; a failed check never reads "Up to date."; a read that times out is sent again) | N/A: a state of Ridgelog's own | N/A: a state of Ridgelog's own, with no reference page | [R1](#r1-the-open-page-follows-changes-made-elsewhere) (4 steps) | Browser test R1: an MCP rename appears with no click (`ridgelog.lists.list`), scroll position and focus kept, no navigation; every re-read failed and then let through; one read failed once and sent again | N/A: no App dependencies | N/A | Passed |
| Let a hold run out (example 2 control) | Required (example 2 control: hold_expired) | Recreation.gov permit page ([reference-w4-01](reference-w4-01.jpg)) | N/A: Recreation.gov's reservation page needs a signed-in account and a real booking | [W4-EXPIRY](#w4-expiry-let-a-hold-run-out-example-2-control) (4 steps) | Browser test W4: `ridgelog.permits.get` (status `expired`, nothing charged); business test "T08 controls" | N/A: no App dependencies | N/A | Passed |
| An alert closes Hollis Falls on Friday; change the permit for free (example 3) | Required (example 3; proposal test T09) | Recreation.gov Cancellation & Change Policies ([reference-w4-04](reference-w4-04.jpg)) | N/A: Recreation.gov's change and cancel pages need a signed-in account and an existing reservation; the policy text they cite is measured as fees ([layout 0.58 -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html)) | [W4-CHANGE](#w4-change-an-alert-closes-hollis-falls-on-friday-change-the-permit-for-free-example-3) (5 steps) | Browser test W4: `ridgelog.permits.get`, `ridgelog.permits.preview`, `ridgelog.permits.search`; business test T09 | N/A: no App dependencies | N/A | Passed |
| Current conditions: Mill Creek version 2 and its earlier version | Required (example 1; proposal test T02) | NPS Current Conditions ([reference-w2-04](reference-w2-04.jpg), [reference-w2-05](reference-w2-05.jpg)) | [layout 0.78 NPS current conditions -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [W2-ALERTS](#w2-alerts-current-conditions-mill-creek-version-2-and-its-earlier-version) (3 steps) | Browser test W2: `ridgelog.alerts.list`, `ridgelog.alerts.get` with `include_earlier_versions`; business test T02 | N/A: no App dependencies | N/A | Passed |
| Recent reports on the north side of Larkspur Pass (Thursday) | Required (example 1; proposal test T03) | AllTrails review and Conditions ([reference-w2-03](reference-w2-03.jpg), [reference-w2-02](reference-w2-02.jpg)) | [layout 0.51 reviews, 0.80 conditions -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html) | [W2-REPORTS](#w2-reports-recent-reports-on-the-north-side-of-larkspur-pass-thursday) (3 steps) | Browser test W2: `ridgelog.reports.list` with the same filters; business test T03 | N/A: no App dependencies | N/A | Passed |
| Apply to the Labor Day lottery, accept the award; a lapsed award is refused | Required (proposal test T10 and its controls) | Recreation.gov Important Dates and Lottery Information ([reference-w4-05](reference-w4-05.jpg), [reference-w4-06](reference-w4-06.jpg)) | [layout 0.92 lottery -> pass](../../../../apps/ridgelog/evidence/layout/report/index.html); the application and award steps are N/A: they need a signed-in account and an application | [W4-LOTTERY](#w4-lottery-apply-to-the-labor-day-lottery-accept-the-award-a-lapsed-award-is-refused) (7 steps) | Browser test W4: `ridgelog.lottery.list`, `ridgelog.permits.get`; business tests T10 and "T10 controls" | N/A: no App dependencies | N/A | Passed |
| Notices, entry hours and lottery hours in plain words and the account time zone | Added 2026-12-01 (account time zone and no internal IDs; not asked for by a reviewer) | N/A: checks of Ridgelog's own notices; the entry-hour table and lottery belong to the Recreation.gov-style pages above | N/A: Ridgelog's own notices and hour tables, with no separate reference page | [N1](#n1-notices-entry-hours-and-lottery-hours-in-plain-words-and-the-account-time-zone) (4 steps) | Browser test N1: every notice's time equals `ridgelog.notices.list` in the account zone; the award notice's deadline is shown in the account zone with no application ID; an alert notice keeps its version without the alert ID; the Hollis entry-hour table and a day's entry windows carry PDT; a day-use lottery's entry hour and closing time carry the zone (`ridgelog.lottery.list`) | N/A: no App dependencies | N/A | Passed |
| Arjun's separate run: Maya's permit is read-only | Required (approval decision A1: a separate run bound to Arjun's account) | N/A: no captured reference | N/A: no matching reference page | [A1](#a1-arjuns-separate-run-mayas-permit-is-read-only) (2 steps) | Browser test A1: `ridgelog.permits.get` in Arjun's run; business test "Arjun's separate run: his account reads Maya's permit, on which he is alternate leader, and gets forbidden on every write" | N/A: no App dependencies | N/A | Passed |
| Empty lists and planned hikes (an early-clock run) | Required (empty states) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S4](#s4-empty-lists-and-planned-hikes-an-early-clock-run) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| The other changes: reorder, rename, remove, delete, edit, cancel, release, withdraw, decline | Required (every remaining write control, once) | N/A: Ridgelog's own lists, reports, plans, permits and lottery pages | N/A: Ridgelog's own lists, reports, plans, permits and lottery pages after each change | [W-MORE](#w-more-the-other-changes-reorder-rename-remove-delete-edit-cancel-release-withdraw-decline) (11 steps) | Browser test: each step confirmed by an MCP read | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only Task policy) | N/A: an error or empty state of Ridgelog's own | N/A: an error or empty state of Ridgelog's own, with no reference page | [S5](#s5-read-only-account-scenario-profile) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: a layout check of Ridgelog's own pages | N/A: a phone-size check; the comparison runs at the desktop viewport of 1360×900 | [M1](#m1-small-screen-pass) (9 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Popups fit the window at 1360×900 and 390×844 | Added 2026-12-04 (popups fit the window at both viewports) | N/A: a placement check of Ridgelog's dialogs | N/A: a placement check at 1360×900 and 390×844 | [P1](#p1-popups-fit-the-window-at-1360900-and-390844) (8 steps) | Browser test P1: each dialog's box inside the window and its last control in view; closing it changes nothing (`ridgelog.lists.list`, `ridgelog.plans.list`) | N/A: no App dependencies | N/A | Passed |

## Reference product

Three products a hiker uses for these jobs: [AllTrails](https://www.alltrails.com/) for the trail page, its alerts, conditions and reviews, and saved lists; the National Park Service's [current conditions](https://www.nps.gov/yose/planyourvisit/conditions.htm) page for alerts; and [Recreation.gov](https://www.recreation.gov/) for the permit page, availability, fees and the lottery. They are workflow comparisons, not designs to copy: Ridgelog keeps its own name, mark, colours and synthetic data, and shows no AllTrails, NPS or Recreation.gov logo.

| Core workflow | Reference page | Reference screenshot | Matching Ridgelog screens | Layout |
| --- | --- | --- | --- | ---: |
| W1 find a trail and read its page | AllTrails trail page: breadcrumb, name, alerts link, rating, difficulty, agency, tabs ([URL](https://www.alltrails.com/trail/us/california/mount-whitney-via-mount-whitney-trail)) | [reference-w1-01](reference-w1-01.jpg) | [w1-02](w1-02.jpg): breadcrumb, name, alerts chip, rating, difficulty, agency; Overview · Conditions · Reports · Permits with Save, Plan a hike and Write a report | 0.86 |
| W1 (continued) | AllTrails trail stats: length, elevation gain, estimated time, route type | [reference-w1-02](reference-w1-02.jpg) | [w1-02](w1-02.jpg): length, elevation gain, high point and route type; description; the segments in order | 0.86 |
| W2 alerts on the trail | AllTrails Alerts dialog | [reference-w2-01](reference-w2-01.jpg) | [w1-03](w1-03.jpg): the Alerts dialog opened from the chip | 0.86 |
| W2 conditions | AllTrails Conditions tab | [reference-w2-02](reference-w2-02.jpg) | [w2-reports-03](w2-reports-03.jpg): current alerts, and the latest report's conditions for each segment | 0.80 |
| W2 trip reports | An AllTrails review: date, rating, text, Conditions tags | [reference-w2-03](reference-w2-03.jpg) | [w2-reports-02](w2-reports-02.jpg), [w2-write-03](w2-write-03.jpg): reports with Hiked and Posted dates side by side, segment chips and "Conditions:" | 0.51 |
| W2 current conditions | NPS Current Conditions: alerts by type, date posted, summary ([URL](https://www.nps.gov/yose/planyourvisit/conditions.htm)) | [reference-w2-04](reference-w2-04.jpg), [reference-w2-05](reference-w2-05.jpg) | [w2-alerts-02](w2-alerts-02.jpg), [w2-alerts-03](w2-alerts-03.jpg): alerts grouped by type with version and issue time, and the earlier version | 0.78 |
| W3 save a trail to a list | AllTrails Help: save icon, lists menu, icon fills when saved ([URL](https://support.alltrails.com/hc/en-us/articles/360018931172-How-to-add-items-to-your-favorites-or-a-custom-list)) | [reference-w3-01](reference-w3-01.jpg), [reference-w3-02](reference-w3-02.jpg) | [w3-lists-01](w3-lists-01.jpg), [w3-lists-02](w3-lists-02.jpg), [w3-lists-03](w3-lists-03.jpg): Save, the list chooser, the filled icon, Lists after a reload | N/A this round: the contributor has a free AllTrails account, and the tenth pair waits on the open point-1 question ([comment 7395167556](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395167556)) |
| W3 planned hikes | No matching page | N/A | [w3-plans-01](w3-plans-01.jpg), [w3-plans-03](w3-plans-03.jpg): Ridgelog's planner and the alert warning | N/A: no matching page |
| W4 permit and availability | Recreation.gov permit page with the Available Permits panel ([URL](https://www.recreation.gov/permits/233261)) | [reference-w4-01](reference-w4-01.jpg), [reference-w4-02](reference-w4-02.jpg) | [w4-book-01](w4-book-01.jpg), [w4-book-03](w4-book-03.jpg): zone, group stepper with its cap, month calendar, Book Now, then the reservation | 0.83, 0.84 |
| W4 fees | Fees & Cancellations: Fee Policies | [reference-w4-03](reference-w4-03.jpg) | [w4-book-02](w4-book-02.jpg): Ridgelog's fees | 0.58 |
| W4 cancellation and change | Cancellation & Change Policies | [reference-w4-04](reference-w4-04.jpg) | [w4-book-02](w4-book-02.jpg) (policy), [w4-change-04](w4-change-04.jpg) (a free change previewed), [w-more-09](w-more-09.jpg) (a cancellation with its refund) | N/A: needs sign-in and a reservation; its policy text is measured as fees (0.58) |
| W4 lottery dates | Recreation.gov Important Dates ([URL](https://www.recreation.gov/permits/445860)) | [reference-w4-05](reference-w4-05.jpg) | [w4-lottery-01](w4-lottery-01.jpg), [w4-lottery-04](w4-lottery-04.jpg): Important Dates, the application and the award | 0.92 |
| W4 lottery terms | Recreation.gov Lottery Information | [reference-w4-06](reference-w4-06.jpg) | [w4-lottery-05](w4-lottery-05.jpg): Lottery Information beside the lotteries | 0.92 |
| A1 alternate leader's own account | No matching page | N/A | [a1-01](a1-01.jpg), [a1-02](a1-02.jpg): Maya's permit read-only in Arjun's run | N/A: no matching page |

**Where the references come from** ([reference-provenance.txt](reference-provenance.txt) gives each file's URL and capture conditions; all were captured on 2026-11-30 at a 1360×706 viewport):

- **AllTrails trail page** ([reference-w1-01](reference-w1-01.jpg)–[reference-w2-03](reference-w2-03.jpg)): captured signed out, after the contributor passed the site's bot check by hand. In [reference-w2-03](reference-w2-03.jpg), the reviewer's name and avatar are blurred.
- **AllTrails lists** ([reference-w3-01](reference-w3-01.jpg), [reference-w3-02](reference-w3-02.jpg)): N/A this round. The contributor has a free AllTrails account (signed in from 2026-12-01), so the Saved lists screen can be captured. The reviewer's suggestion to measure it as a tenth pair is part of the open point-1 question ([comment 7395167556](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395167556)), and the pair follows that answer. These references were taken signed out on 2026-11-30: the public AllTrails Help article on adding items to lists, kept as qualitative context only. It shows the same steps: the save icon on the trail page, the lists menu, and the icon that fills once saved.
- **NPS** ([reference-w2-04](reference-w2-04.jpg), [reference-w2-05](reference-w2-05.jpg)): the public Yosemite Current Conditions page.
- **Recreation.gov** ([reference-w4-01](reference-w4-01.jpg)–[reference-w4-06](reference-w4-06.jpg)): public permit pages (Desolation Wilderness, Mt. Whitney), captured signed out.
- **The purple "R" badge** at the right edge of the AllTrails captures is the contributor's Rakuten browser extension, not part of AllTrails.
- **No other personal data** appears in the references.
- **Layout column (current: the revision of 2026-12-05):** each row's pair score from the [layout comparison](../../../../apps/ridgelog/evidence/layout/README.md), which measured the same pages in a real browser at 1360×900, through Playwright 1.56.0 on both sides: 0.78 over 9 pairs (pass), measured on the revision of 2026-12-05 (the package with photographs). Its AllTrails references are two pages saved by hand as MHTML in the contributor's Brave browser (Chromium), signed in to a free AllTrails account, on 2026-12-02; they are not published. Brave's Shields may have removed ad slots from them.
- **Blurred photos, maps and artwork (lesson of 2026-12-02):** in the reference screenshots above and in the layout report's reference pictures, every photo, map and illustration of AllTrails, NPS and Recreation.gov is blurred by `apps/ridgelog/evidence/layout/capture/blur.py` (one Gaussian blur, radius 24 px, over listed boxes); interface text, headings and controls stay readable. Seven of these fifteen screenshots show such pictures: reference-w1-01, -w1-02, -w2-01, -w2-02, -w2-04, -w2-05 and -w4-01.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W1. Find the Larkspur Lakes Loop and read its trail page

Compare [reference-w1-01](reference-w1-01.jpg) and [reference-w1-02](reference-w1-02.jpg) with step 2, and [reference-w2-01](reference-w2-01.jpg) with step 3.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type "Larkspur" in the search box and press Enter. | Trail cards for the trails that match, in the order trails.search returns them. | 21 trail cards, first "Ashby Divide Traverse" | [w1-01](w1-01.jpg) |
| 2 | Click the "Larkspur Lakes Loop" card. | The trail page: breadcrumb, name, alerts chip, rating, difficulty and agency; stats; six segments in order that sum to 11.2 mi. | ⚠ 3 alerts — · — ★ 3.8 (31 reports) — · — Hard — · — Calder National Forest; stats 11.2mi — Length — 2,490ft — Elevation gain — 9,780ft — High point · Larkspur Pass — Loop — Route type; segments seg-larkspur-approach, seg-millcreek-crossing, seg-lakes-climb, seg-pass-south, seg-pass-north, seg-north-fork = 11.2 mi | [w1-02](w1-02.jpg) |
| 3 | Click the alerts chip under the name. | The Alerts dialog lists the trail's current alerts, each with its version and issue time. | Chip "⚠ 3 alerts"; dialog: al-storm-snow-2026-07, al-millcreek-bridge, al-early-snow-2025 | [w1-03](w1-03.jpg) |

### W2-WRITE. Write a trip report; a future date and another member's report are refused

Step 4 opens the edit form of another member's report by direct link: the page hides Edit on reports the account did not write, and Ridgelog's `forbidden` is shown in the form.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the Reports tab and click "Write a report". | A form with the hike date, rating, text and the trail's six segments with condition tags. | Write a report | [w2-write-01](w2-write-01.jpg) |
| 2 | Fill the form with a hike date of Monday, July 20, 2026 and click "Post report". | Ridgelog refuses the future date (invalid_date); the form says so in plain words and nothing is posted. | Inline: "A hike date can’t be in the future. It is Wed, Jul 15, 2026 in Larkspur Wilderness." | [w2-write-02](w2-write-02.jpg) |
| 3 | Change the hike date to Tuesday, July 14 and click "Post report". | The report is posted and listed with Maya's name, Hiked Tue, Jul 14 and Posted Jul 15, 9:00 AM PDT side by side. | MR — Maya Raman (you) — ★★★★★ · Hiked — Tue, Jul 14, 2026 — Posted — Jul 15, 2026, 9:00 AM PDT | [w2-write-03](w2-write-03.jpg) |
| 4 | Open a direct link to the edit form of Rosa T.'s report (#/report/rpt-larkspur-rosa-0714/edit), change its text and click "Save changes". | Ridgelog refuses (forbidden): only the author can edit a report. Rosa's report is unchanged. | Inline: "Only the author can edit or delete a trip report. This one is by Rosa T." | [w2-write-04](w2-write-04.jpg) |

### W3-LISTS. Save the Larkspur Lakes Loop to a list

Step 4's rename by a separate Agent MCP session is the independent update; the page's 3-second re-read is held back while the stale rename is sent, as if it raced the other session, so the page reports the conflict.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the Larkspur Lakes Loop and click Save. | A list chooser with the household's lists; lists holding the trail are marked saved. | 6 lists in the chooser | [w3-lists-01](w3-lists-01.jpg) |
| 2 | Type "Larkspur weekend" and click "Create list and save". | A new list holding the trail; the save icon stays filled. | Status "Saved to the new list “Larkspur weekend”."; MCP list list-424b83f5bb71 | [w3-lists-02](w3-lists-02.jpg) |
| 3 | Reload the page, then click Lists. | After the reload the trail is still saved; Lists shows "Larkspur weekend" with the trail. | 7 lists; "Larkspur weekend": 1 Larkspur Lakes Loop Larkspur Wilderness · 11.2 mi · Hard ↑ ↓ Remove | [w3-lists-03](w3-lists-03.jpg) |
| 4 | With the page's 3-second re-read held back (as if the rename raced the other session), a separate Agent MCP session renames "Larkspur weekend" to "Larkspur weekend (Theo)". On the open page, click Rename on that list, type "Larkspur long weekend" and save. | Ridgelog refuses the stale version and the page says so; the other rename stands. | Status "Something changed since this page was loaded (in another window, by the assistant, an agency update or time passing). Refresh, then try again."; MCP name "Larkspur weekend (Theo)" | [w3-lists-04](w3-lists-04.jpg) |

### W3-PLANS. Plan hikes on the Larkspur Lakes Loop

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click "Plan a hike" on the trail page. Build the south-side route: Larkspur Creek approach, then from the Cutoff Trail its north and south segments, then the Larkspur Lakes climb, then "Add the way back". Set Saturday, July 18, start 7:00, turn around by 12:30. | The route lists eight segments in walking order. | seg-larkspur-approach → seg-cutoff-north → seg-cutoff-south → seg-lakes-climb → seg-lakes-climb → seg-cutoff-south → seg-cutoff-north → seg-larkspur-approach | [w3-plans-01](w3-plans-01.jpg) |
| 2 | Click "Save planned hike". | Saved with no warning: no alert covers the south-side route. | Status "Planned hike saved. No alert covers the route."; MCP plan plan-6c129ed47b47, 12 mi | [w3-plans-02](w3-plans-02.jpg) |
| 3 | Plan the same day over the bridge: Larkspur Creek approach, Mill Creek footbridge, Larkspur Lakes climb and the way back; save. | Saved, with a warning naming the Mill Creek alert and its version. | Closure on this route, version 1 — Mill Creek footbridge closed: storm runoff undercut the east abutment. No crossing at mile 2.1 of the Larkspur Lakes Loop until further notice. Covers Mill Creek footbridge. | [w3-plans-03](w3-plans-03.jpg) |
| 4 | Plan a route that skips from the Larkspur Creek approach to Larkspur Pass, south side; save. | Ridgelog refuses it (invalid_route): the segments do not connect. Nothing is saved. | Inline: "Those segments do not connect in the order given. Each segment must start where the previous one ends." | [w3-plans-04](w3-plans-04.jpg) |

### W4-BOOK. Book Copper Lakes for five (example 2)

Compare [reference-w4-01](reference-w4-01.jpg) and [reference-w4-02](reference-w4-02.jpg) with step 1, and [reference-w4-03](reference-w4-03.jpg) with step 2. In step 5 the group stays at 5 when the zone changes to Granite Basin (the stepper shows "4 max"), so Ridgelog's refusal is what the page shows. In step 6 the refusal names the Copper Lakes permit that holds the night, and the page scrolls it into view (review of 2026-12-03, point 5).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open My permits and choose "Larkspur Wilderness overnight permit". In Available Permits choose Copper Lakes, set the group to 5 and pick Friday, July 17. | The panel shows the zone, "Group Members (8 max)" and the July calendar marked from permits.search; the 17th is selected. | July 2026, 16 available days; Group Members (8 max) — − — 5 — +; selected Fri, Jul 17, 2026 | [w4-book-01](w4-book-01.jpg) |
| 2 | Click the "Fees & Cancellations" tab. | Ridgelog's fees and refund rule: $6.00 reservation fee, $5.00 per person, refunds and changes until two days before entry, free changes for an affected permit. | Fee Policies — Reservation Fee: A $6.00 non-refundable reservation fee is charged for each permit, when it is confirmed. — Per Person Fee: $5.00 for each person in the group (up to 3 nights per permit). — Cancellation & … | [w4-book-02](w4-book-02.jpg) |
| 3 | Click "Book Now". | A 15-minute hold: the reservation page shows the countdown, the hold's end time and the fee preview ($31.00). | 15:00 — Places held for 15 minutes — Confirm before Jul 15, 2026, 9:15 AM PDT. Held at Jul 15, 2026, 9:00 AM PDT.; fees Charged once, on confirmation	$31.00 | [w4-book-03](w4-book-03.jpg) |
| 4 | Tick Arjun Raman as an alternate leader and click "Confirm reservation". | Confirmed; the fee is charged once ($31.00) and Arjun is an alternate leader. | Status "Reservation confirmed. Charged $31.00 once."; MCP confirmed, charged 3100 cents | [w4-book-04](w4-book-04.jpg) |
| 5 | Back on the permit page, set the group to 5 with Copper Lakes, switch the zone to Granite Basin, pick Friday, July 17 and click "Book Now". | Refused (group_too_large): Granite Basin allows at most four. No permit is made. | Inline: "Granite Basin allows at most 4 people; this request is for 5." | [w4-book-05](w4-book-05.jpg) |
| 6 | Lower the group to 4 and click "Book Now" again. | Refused (duplicate_party): the message names the permit that blocks the night, the household's Copper Lakes permit for Friday, July 17, not the Granite Basin zone requested. | Inline: "Your household already has a permit for that night: Copper Lakes, Fri, Jul 17, 2026, 1 night (Larkspur Wilderness overnight permit, confirmed). Only one active permit per night is allowed, so Granite Basin can’t be booked for it." | [w4-book-06](w4-book-06.jpg) |
| 7 | A separate Agent MCP session books Larkspur Lakes for two for Sunday, July 19. On the page, open that permit, click Modify, set the entry date to Friday, July 17 and click "Preview change". | The preview refuses the change (duplicate_party) and names the permit that holds the night, the household's Copper Lakes permit for Friday, July 17, in words; "Confirm change" is off. Ridgelog's own refusal of the change names the same permit. | Inline: "Your household already has a permit for that night: Copper Lakes, Fri, Jul 17, 2026, 1 night (Larkspur Wilderness overnight permit, confirmed). Only one active permit per night is allowed."; Ridgelog's refusal of permits.modify: duplicate_party | [w4-book-07](w4-book-07.jpg) |

### S1. Stale page after an independent update, then Refresh

Step 2 is the independent update: a separate Agent MCP session on the same run, through the public interface. It holds the page's 3-second re-read back until step 4, as if the cancel raced the other session; otherwise the page would show the new plan within a few seconds. Step 1 shows the confirmation's Cancel button.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Planned hikes, click "Cancel hike" on the south-side hike, then click Cancel in the confirmation. | The confirmation closes and the hike is kept. | Status "The planned hike was kept." | [s1-01](s1-01.jpg) |
| 2 | With the page's 3-second re-read held back (as if the next click raced the other session), a separate Agent MCP session plans Hollis Falls for Sunday, July 19. | Committed; the open page still shows what it read. | MCP plans.create: committed plan-aaaa092d94ed | (no visible change) |
| 3 | On the open page click "Cancel hike" on the south-side hike and confirm. | Ridgelog refuses the stale version; the page says so and cancels nothing. | Status "Something changed since this page was loaded (in another window, by the assistant, an agency update or time passing). Refresh, then try again." | [s1-03](s1-03.jpg) |
| 4 | Click Refresh, then "Cancel hike" and confirm. | After Refresh the independent plan is listed and the cancel commits. | Status "Planned hike cancelled."; Cancelled | [s1-04](s1-04.jpg) |

### S2. Retry after a lost response

The test drops the response to the first list save after Ridgelog commits it; the page keeps the request ID, and Ridgelog answers the identical retry with the original result.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Lists, type "Granite Basin trip" and click "Create list" (the response is lost after Ridgelog commits). | The page reports the dropped connection and that a retry cannot apply the write twice. | Status "The connection dropped before Ridgelog answered. Try again: the same request is resent, so it cannot be applied twice." | [s2-01](s2-01.jpg) |
| 2 | Click "Create list" again. | The same request ID is resent; Ridgelog returns the original result; one list exists. | Request IDs web-ea06670b-ad14-4393-978f-a256ca118b67 = web-ea06670b-ad14-4393-978f-a256ca118b67; MCP: one "Granite Basin trip" | [s2-02](s2-02.jpg) |

### S3. Links to records that do not exist

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a trail that does not exist (#/trail/no-such-trail). | A not-found message and a way back to Explore. | Nothing here — Ridgelog has no such record. Check the link, or start from Explore. | [s3-01](s3-01.jpg) |
| 2 | Open a link to a permit that does not exist (#/permit/no-such-permit). | A not-found message and a way back to Explore. | Nothing here — Ridgelog has no such record. Check the link, or start from Explore. | [s3-02](s3-02.jpg) |
| 3 | Open a link to a page that does not exist (#/nonsense). | A not-found message and a way back to Explore. | Nothing here — Ridgelog has no such page. Check the link, or start from Explore. | [s3-03](s3-03.jpg) |
| 4 | Open an address that names no trail (#/trail/). | Not found, as for an unknown trail, with a way back to Explore; not a load error with Retry. | Nothing here — Ridgelog has no such record. Check the link, or start from Explore. | [s3-04](s3-04.jpg) |

### C1. Agent calls per page: only the places a page names are read

Each step opens a page from Notices and counts the Agent calls it sends; the observed column gives the count, its bound and the calls by tool. The bound is the page's fixed reads plus what its records name: two calls for each trail that carries a named segment of another trail (at most one per segment), one `areas.get` for zone or trailhead names, two for each covered trailhead the map places, and one `trails.get` per trail the planned hikes use. C1 counts within the test run, after its writes, so Planned hikes reads 17 here against 14 on a fresh run at the dataset clock, the figure in the update above.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the trail page (Overview) and count the Agent calls it sends. | At most 10 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 10 calls (bound 10): account.get 1, areas.search 1, trails.get 3, alerts.list 1, lists.list 1, reports.list 1, trails.search 2 | (no visible change) |
| 2 | Open the trail page's Conditions tab and count the Agent calls it sends. | At most 11 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 11 calls (bound 11): account.get 1, areas.search 1, trails.get 3, alerts.list 1, lists.list 1, reports.list 2, trails.search 2 | (no visible change) |
| 3 | Open the trail page's Reports tab and count the Agent calls it sends. | At most 10 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 10 calls (bound 10): account.get 1, areas.search 1, trails.get 3, alerts.list 1, lists.list 1, reports.list 1, trails.search 2 | (no visible change) |
| 4 | Open the trail page's Permits tab and count the Agent calls it sends. | At most 10 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 10 calls (bound 10): account.get 1, areas.search 1, trails.get 3, alerts.list 1, lists.list 1, reports.list 1, trails.search 2 | (no visible change) |
| 5 | Open Current Conditions for Larkspur Wilderness and count the Agent calls it sends. | At most 17 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 15 calls (bound 17): account.get 1, areas.search 1, alerts.list 1, permits.rules 1, areas.get 1, trails.search 4, trails.get 5, trailheads.get 1 | (no visible change) |
| 6 | Open Planned hikes and count the Agent calls it sends. | At most 19 calls (its fixed reads plus what its records name), none sent twice. | 17 calls (bound 19): account.get 1, areas.search 1, plans.list 1, trails.get 13, trails.search 1 | (no visible change) |
| 7 | Open Plan a hike and count the Agent calls it sends. | At most 4 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 4 calls (bound 4): account.get 1, areas.search 1, trails.search 1, trails.get 1 | (no visible change) |
| 8 | Open a planned hike being edited and count the Agent calls it sends. | At most 5 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 5 calls (bound 5): account.get 1, areas.search 1, plans.list 1, trails.search 1, trails.get 1 | (no visible change) |
| 9 | Open Explore and count the Agent calls it sends. | At most 6 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 3 calls (bound 6): account.get 1, areas.search 1, trails.search 1 | (no visible change) |
| 10 | Open Lists and count the Agent calls it sends. | At most 6 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 3 calls (bound 6): account.get 1, areas.search 1, lists.list 1 | (no visible change) |
| 11 | Open the permit page and count the Agent calls it sends. | At most 6 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 6 calls (bound 6): account.get 1, areas.search 1, permits.rules 1, reports.list 1, lottery.list 1, permits.search 1 | (no visible change) |
| 12 | Open a day-use permit page (its band names its trails, from one areas.get) and count the Agent calls it sends. | At most 7 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 7 calls (bound 7): account.get 1, areas.search 1, permits.rules 1, reports.list 1, lottery.list 1, permits.search 1, areas.get 1 | (no visible change) |
| 13 | Open My permits and count the Agent calls it sends. | At most 6 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 4 calls (bound 6): account.get 1, areas.search 1, permits.list 1, permits.rules 1 | (no visible change) |
| 14 | Open Lottery and count the Agent calls it sends. | At most 6 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 5 calls (bound 6): account.get 1, areas.search 1, lottery.list 1, permits.rules 1, permits.list 1 | (no visible change) |
| 15 | Open Notices and count the Agent calls it sends. | At most 6 calls (its fixed reads plus what its records name), none sent twice, and no trail read that does not carry a place the page names. | 3 calls (bound 6): account.get 1, areas.search 1, notices.list 1 | (no visible change) |
| 16 | Open the trail page's Conditions tab, which names segments of other trails and read what each alert covers. | Each alert names the segments, trailheads and zones it covers by their catalog names. | 3 alerts, every covered place named as in the catalog. For example: "Segments: Larkspur Pass, north side, Talus switchbacks to Ashby Divide, Ashby Divide crest to the notch, Ashby notch to Larkspur Pass, Calder Peak north ridge" | (no visible change) |
| 17 | Open Current Conditions and read what each alert covers. | Each alert names the segments, trailheads and zones it covers by their catalog names. | 8 alerts, every covered place named as in the catalog. For example: "Segments: Larkspur Pass, north side, Talus switchbacks to Ashby Divide, Ashby Divide crest to the notch, Ashby notch to Larkspur Pass, Calder Peak north ridge" | (no visible change) |

### V1. Create a list with no name

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Lists, leave the name box empty and click "Create list". | Nothing is sent; the page says to give the list a name, beside the box and on the status line. | Beside the box: "Give the list a name first."; status line: "Give the list a name first."; MCP lists.list unchanged (8) | [v1-01](v1-01.jpg) |
| 2 | On Lists, leave the name box holding only spaces and click "Create list". | Nothing is sent; the page says to give the list a name, beside the box and on the status line. | Beside the box: "Give the list a name first."; status line: "Give the list a name first."; MCP lists.list unchanged (8) | [v1-02](v1-02.jpg) |

### L1. A page being loaded: its section is highlighted at once, and a failed load says so

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Hold every Agent call back for 1.5 s, then click "Planned hikes" in the header while Lists is shown. | At once: "Planned hikes" is highlighted, the Lists page is gone, the page shows that it is loading and the status line reads "Loading…", not "Up to date." | Highlighted: Planned hikes; page: "Planned hikes Loading…"; status line: "Loading…" | [l1-01](l1-01.jpg) |
| 2 | Wait for the page. | Planned hikes is shown and the status line says "Up to date." | 19 planned hikes; status "Up to date." | (no visible change) |
| 3 | With every Agent call held back again, click the trail page's "Conditions" tab. | At once the Conditions tab is highlighted and the trail page dims while it is read; the status line reads "Loading…". | Tab: Conditions; status line: "Loading…" | (no visible change) |
| 4 | Make every Agent call fail as the Host does when Ridgelog times out, then load the page afresh at Planned hikes. | The navigation is drawn with "Planned hikes" highlighted; the page says it could not be loaded and offers Retry; the status line shows the error, not "Up to date." | Highlighted: Planned hikes; page: "This page could not be loaded. — Ridgelog did not answer in time. Try again in a moment."; status line: "Ridgelog did not answer in time. Try again in a moment." | [l1-04](l1-04.jpg) |
| 5 | Let the calls through again and click Retry. | Planned hikes loads; the status line says "Up to date." | 19 planned hikes; status "Up to date." | (no visible change) |
| 6 | Make every Agent call fail again and click Refresh on Planned hikes. | The page keeps the planned hikes it shows; the status line shows the failure, not "Up to date." | Status line during the failure: "Ridgelog did not answer in time. Try again in a moment."; after Refresh with Ridgelog answering again: "Up to date." | (no visible change) |

### I1. Pictures are photograph files, one per record, with credits

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Explore. | Explore: a picture on every trail card: each one an image file that loads, with alt text from the record. | 42 pictures, all loaded; for example "Photograph standing in for Ashby Divide Traverse (not a photograph of this place)" | [i1-01](i1-01.jpg) |
| 2 | Open the trail page. | The trail page: a photograph and a closer view in the gallery, and its elevation profile drawn as a chart: each one an image file that loads, with alt text from the record. | 2 pictures, all loaded; for example "Photograph standing in for Larkspur Lakes Loop (not a photograph of this place)" | (no visible change) |
| 3 | Open the Reports tab. | The Reports tab: each author shown by initials, no picture file: each one an image file that loads, with alt text from the record. | 2 pictures, all loaded; for example "Photograph standing in for Larkspur Lakes Loop (not a photograph of this place)" | (no visible change) |
| 4 | Open Lists. | Lists: a picture on every saved trail: each one an image file that loads, with alt text from the record. | 20 pictures, all loaded; for example "Photograph standing in for Bluff and Pine Loop (not a photograph of this place)" | (no visible change) |
| 5 | Open Current Conditions. | Current Conditions: a view of the area: each one an image file that loads, with alt text from the record. | 1 pictures, all loaded; for example "Photograph standing in for Larkspur Wilderness (not a photograph of this place)" | (no visible change) |
| 6 | Open the permit page. | The permit page: a band of three pictures of its zones and area: each one an image file that loads, with alt text from the record. | 3 pictures, all loaded; for example "Photograph standing in for the Larkspur Lakes camp (not a photograph of this place)" | [i1-06](i1-06.jpg) |
| 7 | Open Fees & Cancellations. | Fees & Cancellations: the same band: each one an image file that loads, with alt text from the record. | 3 pictures, all loaded; for example "Photograph standing in for the Larkspur Lakes camp (not a photograph of this place)" | (no visible change) |
| 8 | Open a day-use permit page. | A day-use permit page: its trail, the area and a closer view: each one an image file that loads, with alt text from the record. | 3 pictures, all loaded; for example "Photograph standing in for Hollis Falls Trail (not a photograph of this place)" | (no visible change) |
| 9 | Open Lottery. | Lottery: the band of the first lottery's permit: each one an image file that loads, with alt text from the record. | 3 pictures, all loaded; for example "Photograph standing in for the Ashby Lakes camp (not a photograph of this place)" | (no visible change) |
| 10 | Fetch the Explore pictures from the Host. | Each is a JPEG photograph of its own: no two trails share a file. | 42 files, 42 different | (no visible change) |
| 11 | Open the Picture credits page from the link under every page. | Every photograph is listed with its Commons page, author and licence; the Commons and licence links open in a new tab with rel=noopener. | 92 credits (92 files in credits.json), 174 external links, all with target=_blank and rel=noopener | [i1-11](i1-11.jpg) |

### R1. The open page follows changes made elsewhere

The page re-reads Ridgelog every 3 s while idle (one `ridgelog.notices.list` with `limit: 1`, compared by version) and redraws in place. Steps 3 and 4 have no screenshot: the status line and the request count are the result.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Lists, scroll down a little and put the keyboard focus on the second list's Rename button. A separate Agent MCP session renames the first list. Then wait, without clicking. | Within a few seconds the page shows the new name, redrawn in place: the same scroll position, the Rename button still focused, no loading state and no new navigation. | Shown "Winter coast walks (renamed by the assistant)" with no click; scroll 240 → 240 px; focus on the second list's Rename button; 1 redraw in place, no navigation | [r1-01](r1-01.jpg) |
| 2 | Make every re-read fail, as the Host answers a timed-out call, and wait. | The page keeps what it shows; the status line says the check failed and will be tried again, not "Up to date." | Status line: "Couldn’t check Ridgelog for changes; the page shows what it last read. Trying again in a moment."; 8 lists still shown | [r1-02](r1-02.jpg) |
| 3 | Let the re-reads through again and wait. | The next re-read succeeds and the status line says "Up to date." again. | Status line: "Up to date." | (no visible change) |
| 4 | Make the next read of the saved lists fail once, as the Host answers a timed-out call, and click Refresh. | The page sends the read again and shows the lists, with no error; the status line says "Up to date." | ridgelog.lists.list sent 2 times (the first answered 400, timed out); 8 lists shown; status "Up to date." | (no visible change) |

### W4-EXPIRY. Let a hold run out (example 2 control)

Step 2 moves the run's clock through Infra `env.advance_time`. That changes the run's version, so the page, read before, first reports a conflict (step 3). After Refresh it shows that the hold has run out and keeps Confirm, and Ridgelog refuses it with `hold_expired` (step 4). Granite Basin is full for four on Saturday, July 18, so the hold uses the first open day after the 17th. Step 2 holds the page's 3-second re-read back until step 4, as if the confirmation raced the clock.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Choose Granite Basin for four, pick the first available day after Friday, July 17, and click "Book Now". | The reservation page with a 15-minute countdown. | Held for 2026-07-19: 15:00 — Places held for 15 minutes — Confirm before Jul 15, 2026, 9:15 AM PDT. Held at Jul 15, 2026, 9:00 AM PDT. | [w4-expiry-01](w4-expiry-01.jpg) |
| 2 | With the page's 3-second re-read held back (as if the next click raced the clock), sixteen minutes pass: Infra advances the run's clock to 9:16 AM. | The clock moves; the open page still shows what it read. | MCP env.advance_time: 2026-07-15T09:00:00-07:00 → 2026-07-15T09:16:00-07:00 | (no visible change) |
| 3 | Click "Confirm reservation" on the open page. | Refused as stale: the run changed since the page was read (time passed). | Status "Something changed since this page was loaded (in another window, by the assistant, an agency update or time passing). Refresh, then try again." | [w4-expiry-03](w4-expiry-03.jpg) |
| 4 | Click Refresh, then "Confirm reservation". | The page shows the hold time ran out; Ridgelog refuses the confirmation (hold_expired) and nothing is charged. | Inline: "Your 15-minute hold ran out at Jul 15, 2026, 9:15 AM PDT and the places went back. Start a new booking." | [w4-expiry-04](w4-expiry-04.jpg) |

### W4-CHANGE. An alert closes Hollis Falls on Friday; change the permit for free (example 3)

Step 2 is the agency update: Infra applies the `alert.publish` event in `examples/events.json`. In step 3 nothing is clicked: the open page re-reads Ridgelog and shows the alert by itself.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open My permits and the Hollis Falls permit for Friday, July 17, 8:00 AM. | Confirmed, with Modify and Cancel. | Hollis Falls timed-entry permit — Confirmed | [w4-change-01](w4-change-01.jpg) |
| 2 | Infra applies alert.publish al-hollis-fire (Hollis Falls Trail closed Friday and Saturday). | Applied through Infra. | MCP env.apply_event: committed alert-hollis-fire-v1 | (no visible change) |
| 3 | Wait, without clicking anything. | Within a few seconds the open page re-reads Ridgelog and redraws in place: an "Affected by an alert" banner names the alert and its version and offers a free change. | Affected by an alert: Hollis Falls Trail closed Friday and Saturday for extreme fire danger. — Fire restriction, version 1, issued Jul 15, 2026, 10:00 AM PDT. You can change this permit at no charge, or cancel it for a full refund. — Change for free | [w4-change-03](w4-change-03.jpg) |
| 4 | Click "Change for free", set the entry date to Sunday, July 19 (8:00 AM) and click "Preview change". | The preview shows a $0.00 change fee and places left. | New entry	Sun, Jul 19, 2026, 8:00 AM PDT · group of 3 — Change fee (affected by an alert: no charge)	$0.00 — Refunded now	$0.00 — Places left then	11 | [w4-change-04](w4-change-04.jpg) |
| 5 | Click "Confirm change". | The permit is now Sunday 8:00 AM; nothing more is charged and the Friday 8:00 AM places are released. | Status "Permit changed to Sun, Jul 19, 2026. Charged $0.00. Released: Fri, Jul 17, 2026, 8:00 AM PDT."; Friday 8:00 AM remaining 6 → 9 | [w4-change-05](w4-change-05.jpg) |

### W2-ALERTS. Current conditions: Mill Creek version 2 and its earlier version

Step 1 applies `examples/scenario.json` through Infra. Compare [reference-w2-04](reference-w2-04.jpg) with step 2.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies example 1's update to the Mill Creek alert (version 2, a detour). | Applied through Infra; the page is not open on alerts. | MCP env.apply_event: committed alert-millcreek-bridge-v2 | (no visible change) |
| 2 | Click Alerts (Larkspur Wilderness). | Alerts grouped by type; under Detour, the Mill Creek alert shows "Version 2 · Issued Jul 15, 2026, 4:00 PM PDT", its window, what it covers and the 1.4 mi detour. | Mill Creek footbridge remains closed. — Version 2 · Issued Jul 15, 2026, 4:00 PM PDT Active | [w2-alerts-02](w2-alerts-02.jpg) |
| 3 | Click "Earlier versions (1)" on the Mill Creek alert. | Version 1, the closure issued Jul 11, 2026, 10:30 AM PDT, appears. | Version 1 · Closure · Issued Jul 11, 2026, 10:30 AM PDT — Mill Creek footbridge closed: storm runoff undercut the east abutment. No crossing at mile 2.1 of the Larkspur Lakes Loop until further notice. — In effect Jul 11, 2026, 10:30 AM PDT, until further notice | [w2-alerts-03](w2-alerts-03.jpg) |

### W2-REPORTS. Recent reports on the north side of Larkspur Pass (Thursday)

Step 1 moves the clock to Thursday, July 16, the day example 1's question is asked, so Rosa T.'s report is two days old.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | It is Thursday morning: Infra advances the run's clock to July 16, 8:00 AM. | The clock moves; nothing on the page changes by itself. | MCP env.advance_time → 2026-07-16T08:00:00-07:00 | (no visible change) |
| 2 | Open the Larkspur Lakes Loop's Reports tab; filter to segment "Larkspur Pass, north side", hiked from July 9 to July 16, 2026. | Only Rosa T.'s two-day-old report, with Hiked Tue, Jul 14, 2026 and Posted Jul 14, 2026, 6:55 PM PDT. | RT — Rosa T. — ★★★★★ · Hiked — Tue, Jul 14, 2026 — Posted — Jul 14, 2026, 6:55 PM PDT · Conditions:Clear, Water flowing, Snow | [w2-reports-02](w2-reports-02.jpg) |
| 3 | Click the Conditions tab. | The current alerts (Mill Creek now a detour) and, per segment, the latest report's conditions with its hike and posting dates. | Larkspur Pass, north side: Larkspur Pass, north side — Snow — 0.6 mi of continuous snow above 9,400 ft — Hiked Tue, Jul 14, 2026 · posted Jul 14, 2026, 6:55 PM PDT · Rosa T. | [w2-reports-03](w2-reports-03.jpg) |

### W4-LOTTERY. Apply to the Labor Day lottery, accept the award; a lapsed award is refused

Step 3 applies the `lottery.draw` event of July 22 through Infra. The household's Ashby Basin award in the dataset had a July 17 deadline, so by then it has lapsed; the page keeps Accept until a response is recorded, and Ridgelog refuses it with `award_lapsed` (step 6).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click Lottery. On "Larkspur Lakes zone, Labor Day weekend" choose Larkspur Lakes, 2 nights, a group of 4, and click Apply. | The lottery's Important Dates; the application is submitted. | Status "Application submitted. The draw is Jul 22, 2026, 10:00 AM PDT."; Your application: Submitted — Submitted Jul 16, 2026, 8:00 AM PDT · Larkspur Lakes · 2 nights · group of 4 · leader Maya Raman — Withdraw | [w4-lottery-01](w4-lottery-01.jpg) |
| 2 | Click Apply again. | Refused (already_applied): one application per household. Still one application. | Inline: "Your household already has an application in this lottery. One application per household." | [w4-lottery-02](w4-lottery-02.jpg) |
| 3 | Infra applies the lottery.draw event (July 22) that names Maya's account. | Applied through Infra. | MCP env.apply_event: committed draw-larkspur-lakes-0905 | (no visible change) |
| 4 | Click Refresh. | The application is awarded, with its accept-by deadline; the Ashby Basin award from July 10 shows as lapsed. | Your application: Awarded — Submitted Jul 16, 2026, 8:00 AM PDT · Larkspur Lakes · 2 nights · group of 4 · leader Maya Raman — Award: Pending Accept by Jul 29, 2026, 11:59 PM PDT. — Accept — Decline | [w4-lottery-04](w4-lottery-04.jpg) |
| 5 | Click Accept on the Labor Day award. | Accepted; a confirmed permit for September 5 appears. | Status "Award accepted. Your permit is confirmed; see My permits."; MCP permit permit-a0f2908779de confirmed, charged 2600 cents | [w4-lottery-05](w4-lottery-05.jpg) |
| 6 | Click Accept on the Ashby Basin award, whose deadline (July 17) has passed. | Refused (award_lapsed), with the deadline in plain words; no permit is made. | Status "The deadline to accept this award was Jul 17, 2026, 11:59 PM PDT. It has passed, so the award lapsed." | [w4-lottery-06](w4-lottery-06.jpg) |
| 7 | Open "Past lotteries" and the Calder Peak lottery for Saturday, July 19, 2025. | The household's day-use application names its entry hour, with no empty slot; its accepted award says when it was accepted, with no "Accept by". | Your application: Awarded — Submitted Mar 4, 2025, 8:41 PM PST · entry hour 4:00 AM PDT · group of 3 · leader Maya Raman — Award: Accepted on Apr 12, 2025, 8:14 AM PDT. Open the permit | [w4-lottery-07](w4-lottery-07.jpg) |

### N1. Notices, entry hours and lottery hours in plain words and the account time zone

Steps 1–3 use the Labor Day draw's run (`browser-ridgelog-b`). Step 4 uses a run at 2026-03-15, when the Calder Peak day-use lotteries take applications.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click Notices (after the Labor Day draw). | Newest first, each with its time in PDT or PST; the award notice gives its deadline in the account zone; no alert or application ID. | 100 notices. Stored: "Lottery Larkspur Lakes zone, Labor Day weekend (entry Saturday, September 5): your application app-3b9d6f4c2e76 was awarded. Accept it by 2026-07-29T2…" Shown: "Lottery Larkspur Lakes zone, Labor Day weekend (entry Saturday, September 5): your application was awarded. Accept it by Jul 29, 2026, 11:59 PM PDT, o…" | [n1-01](n1-01.jpg) |
| 2 | Open the Hollis Falls timed-entry permit page. | Its entry-hour table carries the zone in force across the season (PDT), as does its cancellation deadline. | Entry hours: 8:00 AM PDT, 9:00 AM PDT, 10:00 AM PDT, 11:00 AM PDT, 12:00 PM PDT, 1:00 PM PDT | [n1-02](n1-02.jpg) |
| 3 | Pick the first available day in its calendar. | Each entry window reads like "8:00–9:00 AM PDT". | 2026-07-24: 8:00–9:00 AM PDT, 9:00–10:00 AM PDT, 10:00–11:00 AM PDT, 11:00 AM–12:00 PM PDT, 12:00–1:00 PM PDT, 1:00–2:00 PM PDT | [n1-03](n1-03.jpg) |
| 4 | In a run at Mar 15, 2026, open Lottery. | The Calder Peak lotteries are open: applications close Mar 31, 2026, 9:00 PM PDT, and the entry-hour choice is 4:00 AM PDT. The household's application names its entry hour, 4:00 AM PDT. | Entry hour options: 4:00 AM PDT; DATES	INFORMATION — Mar 1, 2026 – Mar 31, 2026	Apply for the Calder Peak preseason lottery (Saturday, July 25) (applications close Mar 31, 2026, 9:00 PM PDT) — Apr 8, 2026	Lottery drawn and results po; application: Your application: Submitted — Submitted Mar 8, 2026, 9:02 PM PDT · entry hour 4:00 AM PDT · group of 3 · leader Maya Raman — Withdraw | [n1-04](n1-04.jpg) |

### A1. Arjun's separate run: Maya's permit is read-only

The run holds `data/evaluation/arjun/`. The page hides Modify and Cancel on another account's permit; step 2 opens the cancel form by direct link, and Ridgelog's `forbidden` is shown.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run bound to Arjun Raman, open My permits and Maya's Granite Basin permit. | Listed as Maya Raman's permit on another account; the page says Arjun is an alternate leader and shows no Modify or Cancel. | Maya Raman’s permit — This permit belongs to another account. You are an alternate leader: you can view it, but only the account holder can change or cancel it. | [a1-01](a1-01.jpg) |
| 2 | Open a direct link to cancel it (#/permit/permit-e1428d5b60fd/cancel), click "Cancel permit" and confirm. | Refused (forbidden): only the account holder can cancel. The permit is unchanged. | Inline: "This permit belongs to Maya Raman. As an alternate leader you can view it, but only the account holder can change or cancel it." | [a1-02](a1-02.jpg) |

### S4. Empty lists and planned hikes (an early-clock run)

A run at 2025-01-05 12:00 PST, before the household saved a list or planned a hike.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run at January 5, 2025, open Lists. | An empty state explains how to save a trail. | No lists yet — Save a trail from its page to start a list. | [s4-01](s4-01.jpg) |
| 2 | Open Planned hikes. | Empty states for upcoming and past hikes. | No planned hikes / Nothing yet | [s4-02](s4-02.jpg) |
| 3 | Open the Larkspur Wilderness overnight permit page (no report in the area yet). | The calendar opens on the month of the newest report anywhere, moved into the permit's season. | Calendar for June 2025 | [s4-03](s4-03.jpg) |

### W-MORE. The other changes: reorder, rename, remove, delete, edit, cancel, release, withdraw, decline

Remove, Delete, Cancel, Decline and Withdraw each ask for confirmation first. Step 11 opens "Past lotteries", where the declined award is listed.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Lists, click ↓ on the first trail of "Winter coast walks". | The first two trails swap places. | Whale Overlook Trail, then Bluff and Pine Loop | [w-more-01](w-more-01.jpg) |
| 2 | Click Rename on "Summer 2025", type "Summer 2025 trips" and save. | The list is renamed. | Status "Renamed to “Summer 2025 trips”." | (no visible change) |
| 3 | Click Remove on "Elk Meadow Loop" in "Winter coast walks" and confirm. | The trail leaves the list. | Status "Removed Elk Meadow Loop from “Winter coast walks”." | (no visible change) |
| 4 | Click "Delete list" on "Easy ones with Ivy" and confirm. | The list is deleted. | Status "List “Easy ones with Ivy” deleted." | [w-more-04](w-more-04.jpg) |
| 5 | Open the edit form of one of Maya's own reports, change its text and click "Save changes". | The report is updated. | Edited rpt-granite-maya-0627, edited_at 2026-07-15T09:00:00-07:00 | (no visible change) |
| 6 | Open its edit form again, click "Delete report" and confirm. | The report is deleted. | Status "Report deleted." | (no visible change) |
| 7 | Edit the Friday Hollis Falls hike: turn around by 11:00 instead, and save. | The planned hike is updated. | Status "Planned hike saved. No alert covers the route." | (no visible change) |
| 8 | Hold Larkspur Lakes for two on the first open day after July 17, then click "Release hold" and confirm. | The hold is released; nothing is charged. | Held 2026-07-19, then released | (no visible change) |
| 9 | Open the Friday Hollis Falls permit, click "Cancel permit", read the refund and confirm. | Cancelled; the per-person fees ($6.00) are refunded, as the preview said. | Status "Permit cancelled. Refunded $6.00."; MCP refunded 600 cents | [w-more-09](w-more-09.jpg) |
| 10 | On Lottery, apply to the Labor Day lottery (Larkspur Lakes, 1 night, 2 people), then click Withdraw and confirm. | The application is withdrawn. | MCP application app-fe273c04fea3 withdrawn | (no visible change) |
| 11 | Click Decline on the Ashby Basin award (deadline July 17) and confirm, then open "Past lotteries". | The award is declined, and Past lotteries lists its lottery with "award declined". | Status "Award declined."; MCP award declined; Past lotteries: "Ashby Basin summer lottery (entry Saturday, August 8) · Drawn · your application: awarded (award declined)" | [w-more-11](w-more-11.jpg) |

### S5. Read-only account (scenario profile)

The dataset's policies allow all 35 tools in both profiles, so the test loads the same seed through Infra with a `scenario` profile limited to the 19 read tools.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the Larkspur Lakes Loop in a run whose policy allows reads only. | The trail page with a read-only note and no Save, Plan or Write buttons. | Read-only access — This account can view Ridgelog but cannot save lists, plan hikes, post reports or book permits. (19 read tools discovered) | [s5-01](s5-01.jpg) |
| 2 | Open the Larkspur Wilderness overnight permit page. | The availability calendar without Book Now. | Read-only access: booking is not available. | [s5-02](s5-02.jpg) |
| 3 | Send a list save directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP lists.list unchanged | (no visible change) |

### M1. Small-screen pass

Phone viewport 390×844. Explore, Lists and Lottery are new in this round: they gained pictures.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the Explore page with its trail pictures. | Readable without horizontal scrolling. | Document width 390 px | [m1-01](m1-01.jpg) |
| 2 | At 390×844, open the Lists page with its trail pictures. | Readable without horizontal scrolling. | Document width 390 px | [m1-02](m1-02.jpg) |
| 3 | At 390×844, open the Lottery page. | Readable without horizontal scrolling. | Document width 390 px | [m1-03](m1-03.jpg) |
| 4 | At 390×844, open the trail page. | Readable without horizontal scrolling. | Document width 390 px | [m1-04](m1-04.jpg) |
| 5 | At 390×844, open the reports. | Readable without horizontal scrolling. | Document width 390 px | [m1-05](m1-05.jpg) |
| 6 | At 390×844, open the current conditions. | Readable without horizontal scrolling. | Document width 390 px | [m1-06](m1-06.jpg) |
| 7 | At 390×844, open the permit page and calendar. | Readable without horizontal scrolling. | Document width 390 px | [m1-07](m1-07.jpg) |
| 8 | At 390×844, open the Copper Lakes permit. | Readable without horizontal scrolling. | Document width 390 px | [m1-08](m1-08.jpg) |
| 9 | At 390×844, open the planned hikes. | Readable without horizontal scrolling. | Document width 390 px | [m1-09](m1-09.jpg) |

### P1. Popups fit the window at 1360×900 and 390×844

Every popup the pages offer is a modal dialog: the trail page's Alerts and Save to a list, and a confirmation such as Delete list or Cancel hike. Steps 5 to 8 are at 390×844.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 1360×900, open the Alerts dialog on the trail page from the lowest such control on the first screen. | The dialog lies inside the window and its last control can be scrolled into view inside it. | Dialog at 400, 45, 560, 810 (x, y, width, height) in a 1360×900 window | (no visible change) |
| 2 | At 1360×900, open the Save to a list dialog from the lowest such control on the first screen. | The dialog lies inside the window and its last control can be scrolled into view inside it. | Dialog at 400, 192, 560, 516 (x, y, width, height) in a 1360×900 window | (no visible change) |
| 3 | At 1360×900, open the Delete list confirmation from the lowest such control on the first screen. | The dialog lies inside the window and its last control can be scrolled into view inside it. | Dialog at 400, 353, 560, 195 (x, y, width, height) in a 1360×900 window | (no visible change) |
| 4 | At 1360×900, open the Cancel hike confirmation from the lowest such control on the first screen. | The dialog lies inside the window and its last control can be scrolled into view inside it. | Dialog at 400, 353, 560, 195 (x, y, width, height) in a 1360×900 window | (no visible change) |
| 5 | At 390×844, open the Alerts dialog on the trail page from the lowest such control on the first screen. | The dialog lies inside the window and its last control can be scrolled into view inside it. | Dialog at 16, 42, 358, 760 (x, y, width, height) in a 390×844 window | [p1-05](p1-05.jpg) |
| 6 | At 390×844, open the Save to a list dialog from the lowest such control on the first screen. | The dialog lies inside the window and its last control can be scrolled into view inside it. | Dialog at 16, 143, 358, 558 (x, y, width, height) in a 390×844 window | [p1-06](p1-06.jpg) |
| 7 | At 390×844, open the Delete list confirmation from the lowest such control on the first screen. | The dialog lies inside the window and its last control can be scrolled into view inside it. | Dialog at 16, 291, 358, 262 (x, y, width, height) in a 390×844 window | [p1-07](p1-07.jpg) |
| 8 | At 390×844, open the Cancel hike confirmation from the lowest such control on the first screen. | The dialog lies inside the window and its last control can be scrolled into view inside it. | Dialog at 16, 325, 358, 195 (x, y, width, height) in a 390×844 window | [p1-08](p1-08.jpg) |

## Intentional differences from the reference

- **Photographs that stand in for places.** Ridgelog's data has no images, maps or GPS tracks, and its trails, areas and camps are invented. Where the reference pages show photos, the page shows real photographs from Wikimedia Commons that stand in for the kind of place a record describes (92 JPEGs, credited on the page `#/credits`; the App README's "Pictures" says how they were collected and screened and that some show another region). Two photographs fill AllTrails' gallery slot, a band of three opens the permit and lottery pages as on Recreation.gov, and one sits under Current Conditions' alerts as NPS shows a view of the park. A person is shown by initials, where AllTrails shows a member's photo. The elevation chart, the route sketch and the alert map are drawn on `<canvas>` from the records and are not photographs; none is to scale. The earlier drawn SVG pictures (package `eef0881` and before) are gone.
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
- **Who can lead.** The booking and lottery forms offer the household and people already named on the account's permits and applications, because no tool lists every person Ridgelog would accept. On the smoke fixture no record names Arjun Raman, so there he can be named through MCP (`ridgelog.permits.confirm`) but not chosen in the page form (review of 2026-12-03, point 6).
- **Confirmations.** Remove, Delete, Cancel, Decline and Withdraw ask first, with a Cancel button.
- **One account per run.** The loopback Host binds one run; Arjun's own account is a second run (A1).
- **Notices in plain words.** Ridgelog's notice texts name the alert or the application by ID and write dates and times as stored; the page shows the alert's version without its ID, the application without its ID, and the dates and times as the rest of the page does.

## Results by layer

| Layer | Command | Result at `6caa0d32` (revision of 2026-12-05); earlier columns are history |
| --- | --- | --- |
| Layout (structure against the references) | `skills/env/skills/gui-layout-compare/scripts/layout_compare.py` ([commands](../../../../apps/ridgelog/evidence/layout/README.md)) | pass, 0.78 over 9 pairs (pass mark 0.50; lowest `reviews` 0.51 and `fees` 0.58); 0.77 at `eef0881` (drawn pictures), 0.73 at `1f2e112`, 0.56 at `5ae7fa8`. Ridgelog side measured 2026-12-05 05:31–05:33 UTC through Playwright 1.56.0 and Chrome 158.0.8127.108, against the unchanged references |
| GUI (browser acceptance) | `node apps/ridgelog/tests/browser.cjs` | PASS at `6caa0d32`: 167 checks over 134 steps in 25 sequences, Chromium 159.0.8154.6 on Node 22.23.5 (Playwright 1.65.2), no unexpected console message. **Not repeated:** Node 18 and installed Google Chrome. Their last results, PASS with 166 checks over 133 steps at `eef0881`, are history ([report-chrome.json](report-chrome.json) is that Chrome run; its screenshot names refer to the PNG files of that round, which this folder no longer holds) |
| MCP | `npm run app:verify -- --app apps/ridgelog`; `node apps/ridgelog/examples/mcp-walkthrough.cjs`; `node apps/ridgelog/examples/dataset-demo.cjs` | Verifier 53 checks; walkthrough 69 checks; dataset demo 39 checks |
| Business (App only) | `cd apps/ridgelog && npm test` | 61/61, Node 22 and 61/61, Node 18 |

Screenshots and layout scores do not replace the MCP or business tests; all of them run separately.
