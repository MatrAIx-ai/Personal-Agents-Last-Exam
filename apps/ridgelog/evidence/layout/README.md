# Ridgelog: layout comparison with the reference pages

Ridgelog's pages are measured against the original pages in a real browser with `pale-env:gui-layout-compare` (`skills/env/skills/gui-layout-compare/` on `main` at `a53babc`). The skill compares the structure each browser laid out (top bar, side rail, columns, content column, cards, list rows, picture share) and scores each page pair from 0 to 1. This is a layout result, not App acceptance. It adds to the reference screenshots and the ordered sequences of the GUI evidence index; it does not replace them.

**Result: pass, 0.78.** All nine requested pairs are scored, and their average is **0.78** against the default pass mark of 0.50. This is a re-measurement of 2026-12-05 of the package whose pictures are real Commons photographs (see [Revision of 2026-12-05](#revision-of-2026-12-05)), replacing the 0.77 of the package with drawn pictures (2026-12-04, kept as `candidate-eef0881.json` and `layout-compare-eef0881.txt`). The same reference scored 0.73 for the layout change before that (package `eaaf5f1`, without pictures) and 0.56 before that (package `5ae7fa8`). **Two pairs are close to or under 0.60: `reviews` scores 0.51 (similarity 0.497, so only just above the mark) and `fees` 0.58.** Open [report/index.html](report/index.html) from a checkout (GitHub shows HTML files as source) to see each pair side by side.

## Pairs and scores

| Pair | Reference page | Ridgelog page | Evidence screens | Before (`5ae7fa8`) | Earlier (`eaaf5f1`) | Drawn pictures (`eef0881`) | Now |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| trail | AllTrails Mount Whitney Trail, https://www.alltrails.com/trail/us/california/mount-whitney-via-mount-whitney-trail, as loaded (`trail.mhtml`) | `#/trail/trail-larkspur-lakes-loop` | reference-w1-01, -02 · w1-02 | 0.48 | 0.82 | 0.86 | **0.86** |
| alerts-dialog | The same page with its Alerts dialog open (`alerts-dialog.mhtml`) | The same Ridgelog page after clicking "⚠ 3 alerts" | reference-w2-01 · w1-03 | 0.45 | 0.82 | 0.86 | **0.86** |
| conditions | The same page (`trail.mhtml`): AllTrails' Conditions tab is an anchor on it | `#/trail/trail-larkspur-lakes-loop/conditions` | reference-w2-02 · w2-reports-03 | 0.35 | 0.80 | 0.80 | **0.80** |
| reviews | The same page (`trail.mhtml`): AllTrails' Reviews tab is an anchor on it | `#/trail/trail-larkspur-lakes-loop/reports`, the unfiltered list | reference-w2-03 · w2-write-03 | 0.42 | 0.52 | 0.52 | **0.51** |
| nps | NPS Yosemite Current Conditions, https://www.nps.gov/yose/planyourvisit/conditions.htm | `#/alerts/area-larkspur-wilderness`, after example 1's Mill Creek version 2 | reference-w2-04, -05 · w2-alerts-02 | 0.46 | 0.78 | 0.78 | **0.78** |
| lottery | Recreation.gov Mt. Whitney, https://www.recreation.gov/permits/445860 (Important Dates, Lottery Information) | `#/lottery` | reference-w4-05, -06 · w4-lottery-01, -05 | 0.81 | 0.80 | 0.91 | **0.92** |
| permit | Recreation.gov Desolation Wilderness, https://www.recreation.gov/permits/233261, Overview | `#/permit-type/pt-larkspur-overnight` | reference-w4-01 · w4-book-01 | 0.76 | 0.75 | 0.82 | **0.83** |
| permit-availability | The same page with zone "01 Rockbound Lake" and a group of 2 | The same page with Copper Lakes, a group of 5 and Friday, July 17 picked | reference-w4-02 · w4-book-01 | 0.76 | 0.75 | 0.83 | **0.84** |
| fees | The same page, Fees & Cancellations tab | `#/permit-type/pt-larkspur-overnight/fees` | reference-w4-03, -04 · w4-book-02 | 0.53 | 0.52 | 0.58 | **0.58** |
| **Average** | | | | 0.56 | 0.73 | 0.77 | **0.78** |

The pictures account for the change since `eaaf5f1`: Recreation.gov's band of three photos has Ridgelog's band of three photographs, and the trail page's gallery holds two photographs. The change from the drawn pictures (`eef0881`, 0.77) to the photographs (0.78) shows in the pictures' share of each page (for example `fees` 29% to 27%, `lottery` 19% to 18%) and, for `reviews`, in where the content column starts; no other structure row moved. The `reference.json` used is the same file as before, its facts and its blurred pictures unchanged.

**Conditions and Reviews are scored pairs.** On AllTrails both tabs are in-page anchors of the trail page, so their reference is the whole trail page, measured from the top as the skill always measures. The skill makes a pair N/A only when "the original cannot show [the step] without a real purchase or sign-in" (SKILL.md, step 1). AllTrails shows both sections publicly, so neither pair is N/A. For context only: without these two pairs, the other seven average 0.81 (0.75 at `eaaf5f1`, 0.61 at `5ae7fa8`).

**Same page, same state.** Every pair was checked in the report's pictures:
- `trail` and `alerts-dialog` show the trail page on both sides, the second with its alerts dialog open;
- the Ridgelog alerts page shows the Mill Creek detour at version 2;
- the Fees tab is open on both sides;
- the zone, group and calendar are set on both sides of `permit-availability`.

The report flags six pairs as "more alike another reference page" (each with the pair's own score and the nearest other page's):
- `alerts-dialog` 0.86, nearest `trail` 0.86 (the same AllTrails page, with and without its dialog);
- `conditions` 0.80, nearest `alerts-dialog` 0.80 (the same AllTrails page again);
- `reviews` 0.51, nearest `lottery` 0.71;
- `permit` 0.83, nearest `lottery` 0.88;
- `permit-availability` 0.84, nearest `lottery` 0.89;
- `fees` 0.58, nearest `permit-availability` 0.60.

The three Recreation.gov references share one site template, and the four AllTrails references are one page, so a candidate resembles its neighbours' references as much as its own. The flags on `alerts-dialog` and `conditions` name another capture of the page they are paired with. The flags on `permit`, `permit-availability` and `fees` name another Recreation.gov page, and the one on `reviews` names Recreation.gov's lottery page, whose width, header and list rows resemble the trail page's lower sections; none names a page of a different kind of step.

**Looked at (the contributor's own check, not an independent one).** On 2026-12-05 the contributor looked at side-by-side pictures of reference and Ridgelog (the top 1,500 px of each) for all six flagged pairs, which include every pair under 0.60 (`reviews` and `fees`). Each shows the same kind of page on both sides: the trail page with and without its Alerts dialog and the Conditions tab, the Reports section against the AllTrails trail page's top (the reference this pair is measured against, described in the table below), Recreation.gov's permit Overview, availability and Fees & Cancellations tab against Ridgelog's permit page in the same tab and state. What the pictures cannot show is how a reviewer weighs a structural match: Ridgelog's pages have their own look, and `reviews` is a measurement of two different sections of the same kind of page, as the table says. 

The pictures show the right pairing. `permit` and `permit-availability` measure the same on both sides: choosing a zone and a group changes only the inside of the Available Permits column.

## Where the pages differ

These are the worst rows of each structure table in [layout-compare.txt](layout-compare.txt).

| Pair | Score | Worst rows (Ridgelog / reference, agreement) | Explanation |
| --- | ---: | --- | --- |
| reviews | 0.51 | columns 2 / none, 0%; cards none / 357×80, 0%; list row width 784 / 1120, 70%; content starts at 143 / 120, 84%; picture share 14% / 22%, 62% | The reference is the top of the AllTrails trail page, because the Reviews tab is an anchor on it. Ridgelog's Reports view follows AllTrails' own Reviews section (reference-w2-03): the rating summary on the left and the reports on the right. That second column costs the two column rows, and the summary has no counterpart of the trail page's "Top sights" cards. Stacking the summary above the list would score 0.65, but would move away from AllTrails' layout of that section, so the layout is kept. Its score is 0.51 (similarity 0.497): the pair passes the 0.50 mark by 0.003 of similarity, and `reviews` is the one pair this measurement moved down (0.52 to 0.51; its content column starts at 143 px against 130 px before, a change that was not diagnosed further). |
| fees | 0.58 | list rows none / 813 px, 24 px, 2 cells, 0% each; picture share 27% / 15%, 56%; top bar 64 / 104, 62% | Ridgelog writes its fee policy as paragraphs; Recreation.gov lists fee lines as rows. Ridgelog's band of pictures fills more of the shorter Ridgelog page. Ridgelog's header is one 64 px row, as on AllTrails; Recreation.gov's is 104 px. |
| permit, permit-availability | 0.83, 0.84 | cells per row 2 / 1, 50%; list row height 46 / 24, 52%; top bar 64 / 104, 62%; picture share 27% / 20% and 25% / 20% | Recreation.gov's largest list is a one-cell list of season rules; Ridgelog's is its two-cell zone table. The band is the same size on both sides; Ridgelog's page is shorter, so the band is a larger share of it. |
| nps | 0.78 | picture share 10% / 29%, 34%; list row height 162 / 70, 43%; cells per row 3 / 2, 67% | Ridgelog's alert locations map is drawn on a canvas and smaller than the NPS map. Its view of the area sits under the alerts, below the first 2400 px the skill measures, where NPS's webcam view sits higher on a longer page. Ridgelog's alert rows show each version's window, what it covers and any detour; NPS shows a title, a date and a summary with "more". |
| lottery | 0.92 | top bar 64 / 104, 62%; list row height 48 / 73, 66%; picture share 18% / 15%, 82% | Ridgelog's lottery cards are shorter than Recreation.gov's rows of dates. |
| conditions | 0.80 | cells per row 3 / 10, 30%; list row height 162 / 310, 52%; card height 132 / 80, 61%; picture share 14% / 22%, 62% | The reference's rows are the trail page's full-width sections; Ridgelog's are the current alerts. Ridgelog's card rows are the segments in its "Latest conditions" card. Its picture share is lower than the Overview's (14% against 22%) because the Conditions tab has the gallery but not the Overview's elevation picture. |
| trail, alerts-dialog | 0.86 | cells per row 2 / 10, 20%; list row height 84 / 310, 27%; content width 1120 / 1038 and 1002, 93% and 89% | The largest list on the AllTrails page is its full-width sections; on Ridgelog's trail page it is the segments. The picture shares agree (23% / 22% on `trail`, the gallery and the elevation chart together). |

**Pictures.** Ridgelog's tools return no photographs and no coordinates. Where the references show photos, Ridgelog shows real photographs from Wikimedia Commons (92 JPEG files in `gui/public/img/`, each with its Commons page, author and licence in `credits.json` and on the page `#/credits`; see the App README, "Pictures"). They stand in for the kind of place a record describes and are not photographs of the invented places:
- the trail page: two photographs (a landscape and a second, different one);
- the permit and lottery pages: a band of three photographs of the permit's zones or trails and its area;
- Current Conditions: a photograph of the area.

Three pictures are drawn on `<canvas>` from the records and are not photographs: the trail page's elevation chart and route sketch, and Current Conditions' map of the trails its alerts cover. None is to scale. The earlier drawn SVG pictures and their generator are gone.

## How the AllTrails references were taken

AllTrails serves a bot-check page to headless and scripted browsers, so its pages were saved by hand. On 2026-12-02 at 00:49 UTC, the contributor saved two pages by hand in the contributor's Brave browser (Chromium), with "Save as, Webpage, Single File":
- the Mount Whitney Trail page as loaded (`trail.mhtml`);
- the same page with its Alerts dialog open (`alerts-dialog.mhtml`).

The contributor's Brave browser was signed in to a free AllTrails account. Brave's Shields may have removed ad slots from the saved pages, so a difference where AllTrails would show an ad may come from them. The MHTML files are not published: they hold the whole page, including the account. They stay on the contributor's machine, outside the repository. `layout_facts.py` measured them through their `file://` URLs, and `reference.json` names them by file name only. Neither file shows a bot check.

**Cross-check.** On 2026-12-01 at about 19:55 UTC, the four AllTrails states were also measured in the contributor's own Brave browser, by running the skill's `FACTS` function in the live page. Those facts agree with the MHTML facts:
- the same structure: a 64 px top bar, no columns, a 1 × 357 × 80 card stack and 1120 × 310 px rows of 10 cells;
- the content starts at 120 px here against 113 px live (the live window had a scrollbar);
- the content widths are 1038 and 1002 px against 1039 and 1010 px;
- the pictures cover 22.0% against 22.3%.

Every pair's score is within 0.01 between the two.

## Pictures and personal data

- **Third-party photos, maps and artwork (lesson 20):** every photo, map and illustration of AllTrails, NPS and Recreation.gov in the report's reference pictures is blurred by `capture/blur.py` (one Gaussian blur, radius 24 px, over listed boxes): AllTrails' gallery photos, map, "Top sights" thumbnails and heatmap icon; NPS's Alert Locations map and webcam view; Recreation.gov's band of photos. Interface text, headings, tables and controls stay readable.
- **AllTrails:** the header's account area is blurred in all four pictures. The gallery and "Top sights" pictures showed landscapes, with no people and no names.
- **Recreation.gov:**
  - the Fees picture's guest reviews, which show reviewers' names, are blurred;
  - the Mt. Whitney photo strip's picture of two hikers is blurred.
  The pages were measured signed out.
- **NPS:** no people or names.
- **Ridgelog:** the evaluation dataset's invented people, who are shown by initials. The Commons photographs were screened by keyword, a face detector (0 files flagged in the final run) and the contributor's look at contact sheets of all 92 files; a sign, a building or a distant figure can remain (App README, "Pictures").

The blurring was applied to the measured reference pictures before the report was built (`capture/blur.py layout shots-ref`); it does not change the facts. The GUI evidence's own reference screenshots get the same treatment (`capture/blur.py evidence docs/validation/ridgelog/evidence`).

## N/A: rows not measured

These rows of the GUI evidence index are not measured this round. Five have no reference page that can be measured: Ridgelog's own pages, or Recreation.gov pages that need a real booking or application. The sixth, Saved lists, waits for the reviewer's answer. They are left out of both measurement lists, as the skill asks.

| Evidence row | Why N/A |
| --- | --- |
| W3 save a trail to a list (reference-w3-01, -02; w3-lists-01 to -03) | N/A this round. The contributor has a free AllTrails account, so the Saved lists screen can be captured. The reviewer's suggestion to measure it as a tenth pair is part of the open point-1 question ([comment 7395167556](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395167556)), and the pair follows that answer. The evidence's reference for this step is a Help article, kept as qualitative context only: the skill does not take it as the step's page. |
| W3 planned hikes (w3-plans-01, -03) | No matching reference page: Ridgelog's own planner. |
| W4 reservation (w4-book-03) | Recreation.gov's reservation and checkout page needs a signed-in account and a real booking. |
| W4 change and cancellation (w4-change-04, w-more-09) | Recreation.gov's modify and cancel pages need a signed-in account and an existing reservation. The policy text these rows cite (reference-w4-04) is measured under `fees`. |
| W4 lottery application and award (w4-lottery-04) | Recreation.gov's lottery application and award pages need a signed-in account and an application. |
| A1 the alternate leader's own account (a1-01, -02) | No matching reference page. |

## How it was measured

| Item | Value |
| --- | --- |
| App | The package of the revision of 2026-12-05 (photographs, credits page, initials for people; the evidence index names the commit), on the public Web Host `runtime/web/server.cjs` of `main` merged into the branch (the evidence index gives the commit), Node v22.23.5. "Drawn pictures" is package `eef0881`; "Earlier" is `eaaf5f1` on the Host as at `a4bce02`; "Before" is `5ae7fa8`. |
| Runs | Synthetic only: the evaluation dataset, Maya Raman's household (`ridgelog-maya`), at the dataset clock 2026-07-15 09:00 PDT. Run `layout-a` is as shipped. Run `layout-b` is the same, after Infra applies example 1's Mill Creek version 2 (`examples/scenario.json`) with `env.apply_event`; it is the state of the w2-alerts screens and is used for `nps` only. |
| Browser | Ridgelog side, 2026-12-05: Google Chrome 158.0.8127.108 (`--version`), headless, through Playwright 1.56.0 (the skill's CI pin) on Python 3.13.18, with the skill's `layout_facts.py` and this folder's `capture/forms.py`. The reference side is the unchanged `reference.json` ([below](#references-measured-again-under-playwright-1560)), measured through Playwright 1.56.0 and Chrome 158.0.8127.108 on 2026-12-04; the AllTrails pages from the MHTMLs saved in Brave. |
| Viewport, settle | 1360×900 on both sides, the desktop viewport of the GUI evidence; settle time 1200 ms (the default). |
| Reference capture | Not repeated on 2026-12-05: the facts and the blurred pictures of 2026-12-04 are reused byte for byte (`reference.json` differs from the committed one only in where `shot` points, to the report's copy). NPS and Recreation.gov: live and signed out, measured 2026-12-04 09:25 UTC (first 2026-12-02 00:56 UTC). AllTrails: the two MHTMLs saved 2026-12-02 00:49 UTC, measured 2026-12-04 09:25 UTC (first 2026-12-02 03:00 UTC). |
| Ridgelog capture | The revision's package measured 2026-12-05 from 05:31:15 to 05:32:55 UTC (a first run at 05:11 UTC, before a CSS fix to the trail page's elevation chart, is not the result; only this run is). The drawn-pictures package `eef0881` was measured 2026-12-04 07:00 UTC; `eaaf5f1` 2026-12-02 03:22 UTC; `5ae7fa8` 03:20 UTC. |

### References measured again under Playwright 1.56.0

The references were first measured through Playwright 1.65.2. On 2026-12-04 they were measured again with the commands below through Playwright 1.56.0, the version the skill and CI pin, so that both sides use one version.
- **AllTrails (the two MHTMLs) and NPS:** every fact is byte-identical.
- **The four live Recreation.gov states:** only the page height (`scroll_h`) differs, by a few pixels: permit 4,391 → 4,398, permit-availability 4,392 → 4,399, fees 3,400 → 3,407 and lottery 5,062 → 5,063. No score uses the page height.

`reference.json` now holds the 1.56.0 facts. Step 3 gives the same scores: `layout-compare.txt` and `before/layout-compare.txt` are byte-identical. With the report's own pictures, step 3 rebuilds `report/` identically apart from its build time. The report's reference pictures are those of the first measurement, blurred as described above; the second measurement's pictures were not used.

### Commands

Steps 2 and 3 of the skill, from the repository root, with `S=skills/env/skills/gui-layout-compare/scripts` and `L=apps/ridgelog/evidence/layout`, through Playwright 1.56.0:

```sh
# Step 2, references. NPS and Recreation.gov live; AllTrails from the two MHTMLs (kept outside the repository).
RG=https://www.recreation.gov/permits/233261
python3 $S/layout_facts.py ref-live.json --width 1360 --height 900 --shots shots-ref \
  nps=https://www.nps.gov/yose/planyourvisit/conditions.htm \
  permit=$RG fees=$RG lottery=https://www.recreation.gov/permits/445860 \
  --click "fees=Fees & Cancellations"
python3 $L/capture/forms.py ref ref-forms.json shots-ref
python3 $S/layout_facts.py ref-alltrails.json --width 1360 --height 900 --shots shots-ref \
  trail=file:///path/to/trail.mhtml alerts-dialog=file:///path/to/alerts-dialog.mhtml \
  conditions=file:///path/to/trail.mhtml reviews=file:///path/to/trail.mhtml
python3 $L/capture/blur.py layout shots-ref     # blur third-party photos, maps and artwork (needs Pillow)

# Step 2, Ridgelog: the two runs (writes hosts.json; keep it out of the repository: its links open a session)
node $L/capture/ridgelog-hosts.cjs . hosts.json &
A=<run layout-a access link from hosts.json>; B=<run layout-b access link>
python3 $S/layout_facts.py cand-a.json --width 1360 --height 900 --shots shots-app --first "$A" \
  "trail=${A%%#*}#/trail/trail-larkspur-lakes-loop" "alerts-dialog=${A%%#*}#/trail/trail-larkspur-lakes-loop" \
  "conditions=${A%%#*}#/trail/trail-larkspur-lakes-loop/conditions" "reviews=${A%%#*}#/trail/trail-larkspur-lakes-loop/reports" \
  "permit=${A%%#*}#/permit-type/pt-larkspur-overnight" "fees=${A%%#*}#/permit-type/pt-larkspur-overnight/fees" \
  "lottery=${A%%#*}#/lottery" --click alerts-dialog=alerts
python3 $S/layout_facts.py cand-b.json --width 1360 --height 900 --shots shots-app --first "$B" \
  "nps=${B%%#*}#/alerts/area-larkspur-wilderness"
python3 $L/capture/forms.py app cand-forms.json shots-app hosts.json

# Merge each side's parts into reference.json and candidate.json, with the same NAMEs, then step 3
python3 $S/layout_compare.py reference.json candidate.json --report $L/report \
  --title "Ridgelog and its reference pages (AllTrails, NPS, Recreation.gov)" > layout-compare.txt
python3 $S/layout_compare.py reference.json before/candidate.json --no-report > before/layout-compare.txt
```

- **`capture/forms.py`** reaches the one state that needs a form, `permit-availability`, on both sides: it chooses the zone in the select, sets the group with the stepper and, for Ridgelog, picks the date. It then measures with the skill's own `FACTS` and `shoot`, and writes the same JSON shape.
- **`capture/ridgelog-hosts.cjs`** starts the two runs through `apps/ridgelog/examples/web.cjs` and applies the event through Infra.
- **`capture/blur.py`** blurs the third-party photos, maps and artwork in the reference pictures (above).
- **Before:** `5ae7fa8` was measured with the same commands, on hosts started from a checkout of that package.
- **This round:** the reference facts were measured again through Playwright 1.56.0 (above). The reference pictures are the report's copies from the first measurement, blurred with `capture/blur.py`, and the report was rebuilt with step 3.

## Revision of 2026-12-05

What changed in this folder:
- **Pictures:** the pages' drawn SVGs are photographs from Wikimedia Commons; the Ridgelog side of every pair was measured again on that package (all 9 pairs, desktop 1360×900; Ridgelog has no phone layout pairs). The reference side is the unchanged `reference.json`.
- **Scores:** average 0.77 to 0.78; lowest pairs `reviews` 0.51 and `fees` 0.58; every other pair is at least 0.78.
- **A fix found by the measurement round:** the browser test's phone sweep showed the trail page 755 px wide at 390 px, because the elevation chart's `<canvas>` had no width rule; `.profile-pic canvas{width:100%;height:auto}` fixes it. It changed the trail page's picture share from 23% to 22% on desktop, so every pair was measured after it.
- **Files:** `candidate.json` and `layout-compare.txt` are the new measurement; `candidate-eef0881.json` and `layout-compare-eef0881.txt` keep the drawn-pictures package's facts and scores (their pictures are not kept). `report/` was rebuilt: every picture it names is in `report/shots/` (18 files), and `reference.json` and `candidate.json` now point their `shot` at those copies. `capture/finish.py` does that last step; `capture/ridgelog-hosts.cjs` takes optional ports.
- **Earlier text above:** the "Before", "Earlier" and "Drawn pictures" columns, and the 2026-12-02 to 2026-12-04 descriptions of the measured packages, are history. Statements about drawn pictures were replaced.

## Files

- `reference.json`, `candidate.json`: the measured facts of the references and of this round's Ridgelog package, in pair order. They are enough to rerun step 3.
- `layout-compare.txt`: step 3's output, with every structure table.
- `report/`: the report page and its pictures (blurred as described above).
- `before/candidate.json`, `before/layout-compare.txt`: the facts and scores of package `5ae7fa8` against the same reference.
- `capture/`: the helpers above, and `finish.py`, which points each facts file's `shot` at the report's copy and removes the capture folders.

The measured picture folders (`shots-ref/`, `shots-app/`) are not kept: the report holds copies of every picture, already blurred. Step 3 rerun from this folder alone builds a report without pictures, so give it `--report` elsewhere to keep this one. **Not kept:** `hosts.json`, whose access links open a session, and the MHTML files.
