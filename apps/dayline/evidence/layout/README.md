# Dayline: layout comparison with Google News

Dayline's pages are measured against Google News's pages in a real browser with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/` on `main` at `4d815e7`; its scripts are the same as at `a53babc`, used unmodified). The skill compares the structure each browser laid out and scores each page pair from 0 to 1: the top bar, side rail, columns, content column, cards, list rows and picture share. The score supports layout review; it is not App acceptance, which follows the review checklist. It adds to the reference screenshots and the ordered sequences of the GUI evidence index and does not replace them.

**Result: pass at both sizes, complete: every expected pair is scored.** Dayline's side was measured again on 2026-12-05, after real photographs replaced its drawn pictures, against the same Google News facts. Every score is the same as before to two decimals, and no current pair is below 0.60.
- **Desktop, 1360×900:** `home` (new, 2026-12-11), `section`, `full-coverage`, `saved` and `saved-after-remove`, with an average of **0.95** against the default pass mark of 0.50. `layout_compare.py --json` reports `complete: true`, `status: pass` and `expected_pairs: 5`. `home` is Google News's Home page, which has a side column, against Dayline's landing front, which now has one (below); it scores **0.86**, the lowest of the five.
- **Phone, 390×844:** `section`, `full-coverage`, `saved`, `saved-after-remove` and `save-menu`, with an average of **0.79**. `home` is not measured on a phone: no phone capture of Google News's Home page was saved. On a phone Dayline's side column sits under the stories, in one column. `layout_compare.py --json` reports `complete: true`, `status: pass` and `expected_pairs: 5`.
- **Before the GUI iteration** (package `69c0e26`; historical, not measured again), the desktop pages scored **0.51** against the same references.
- **Also measured, outside the expected pairs:**
  - Dayline's Valley front page against the Sports section, as context: **0.95** ([valley/](valley/layout-compare.txt)). Measured on 2026-12-05, before the side column: the Valley front page is now the `home` pair's Dayline page and no longer looks like a Sports section, so this is historical and not measured again.
  - The empty Saved stories page, an empty state: measured as context, the skill leaves it unscored ("the reference shows no content column, card grid or list"). Its facts and that output are kept in [saved-empty/](saved-empty/layout-compare.txt), beside the run and in neither list. The side-by-side stays in the GUI evidence index.

Open [report/index.html](report/index.html) (desktop) and [phone/report/index.html](phone/report/index.html) (phone) from a checkout to see each pair side by side; GitHub shows HTML files as source.

## Pairs and scores

Each pair shows the same page in the same state on both sides. The saved pages are named by how many stories each side holds.

**Desktop, 1360×900** ([layout-compare.txt](layout-compare.txt)):

| Pair | Google News page (reference) | Dayline page | Evidence screens | Before (`69c0e26`) | Now |
| --- | --- | --- | --- | ---: | ---: |
| section | The Sports section, signed in, from the top (`sports-desktop.mhtml`). | `#/front/sports`, the Sports front page, from the top: 6 stories, 9 editions. | w1-04 | 0.20 | **0.96** |
| full-coverage | Full Coverage of the section's lead cluster, opened from "See more headlines & perspectives" (`full-coverage-desktop.mhtml`). | `#/story/gulls-owls`, the story group that "Full coverage of this story" opens. | w1-03, w1-05 | 0.52 | **0.97** |
| saved | Following → Saved stories with **4** stories saved (`saved-4-desktop.mhtml`). | `#/saved` with **4** Sports editions saved (run S4). | w3-03 (18 saved, the browser test's state) | 0.67 | **0.98** |
| saved-after-remove | Saved stories with **3** stories saved (`saved-3-desktop.mhtml`). | `#/saved` with **3**: run S4's four, then the first removed (run S3). | w3-07 (17 left, the browser test's state) | 0.67 | **0.99** |
| home | Google News's Home page, signed in, from the top (`home-desktop.mhtml`, saved 2026-12-11): Top stories beside a side column with Local news and Picks for you. | `#/front`, the landing front (Valley) from the top: its stories beside the side column with Latest elsewhere and Not read yet. | the walkthrough in the GUI evidence index | not measured | **0.86** |
| **Average per pair** (5 pairs) | | | | 0.51 (4 pairs) | **0.95** |
| **Average per distinct page** (4 Google News pages) | | | | 0.46 (3 pages) | **0.94** |

**Phone, 390×844** ([phone/layout-compare.txt](phone/layout-compare.txt)):

| Pair | Google News page (reference) | Dayline page | Evidence screens | Now |
| --- | --- | --- | --- | ---: |
| section | The Sports section in Google News's phone layout, from the top (`sports-phone.mhtml`). | `#/front/sports`, from the top. | m1-01 | **0.86** |
| save-menu | The same page with the lead story's ⋮ menu open, "Save for later" at its top (`sports-menu-phone.mhtml`). | `#/front/sports` after clicking More actions (⋮) on the lead edition: "Save to reading list" at its top. The menu opens above its button. | the same menu as w3-01, at 390×844 | **0.86** |
| full-coverage | Full Coverage of the lead cluster (`full-coverage-phone.mhtml`). | `#/story/gulls-owls`. | — | **0.75** |
| saved | Saved stories with **5** stories saved (`saved-4-phone.mhtml`; the file is named for the round's plan, but held five stories when saved). | `#/saved` with **5** Sports editions saved (run S5). | m1-02 (the browser test's state) | **0.74** |
| saved-after-remove | Saved stories with **3** stories saved (`saved-3-phone.mhtml`). | `#/saved` with **3** (run S3). | — | **0.75** |
| **Average per pair** (5 pairs) | | | | **0.79** |
| **Average per distinct page** (3 Google News pages) | | | | **0.79** |

**Measured package.** After more pictures were replaced, the seven pairs whose pages show a replaced picture (`section`, `saved` and `saved-after-remove` at both sizes, and the phone `save-menu`) were measured again on the package of the second picture review (2026-12-05); each score and flag is the same as in the run before. The `full-coverage` pairs and the Valley and empty-list context pages show no replaced picture and keep the facts of the package of the first picture review. The page code is the same at both; alt text changed. Those two packages were commits of a local history that was squashed before anything was pushed, so their commit names no longer exist; the page code they ran is the page code of the package this folder ships with. A third review replaced nine more evaluation pictures (`gulls-20250801-preview`, `gulls-20260720-wire`, `gulls-20260810-recap`, `gulls-20260911-recap`, `gulls-20261022-wire`, `calder-housing-permits-2025-2`, `faro-20260611-concejo`, `jobs-20260904-tallywire`, `nat-20261221`). None of them shows on any page of these pairs or on the Valley page (checked by listing every picture those pages load on the evaluation dataset at 1360 and 390 px: the Sports front page, the Gulls story group, the saved lists of runs S4 and S5; the Valley page is `#/front/local`), so no pair was measured again.

**The side column (2026-12-11).** The `home` pair was measured on the package that adds the side column to the landing front (Dayline `gui/src/app.js`; the commit is named in the validation documents). The four other desktop pairs were measured again on that package, on the 2026-12-11 working tree: section 0.96, full-coverage 0.97, saved 0.98 and saved-after-remove 0.99 (flagged as before), average 0.97, every score and flag as recorded above. The phone pairs show no landing front and were not measured again. The Valley context page was not measured again, as it is now the `home` pair's page. Only `home` was added to `reference.json` and `candidate.json`; the Google News pages of the other pairs were saved on 2026-12-03 and are not on the machine that ran this, so `capture/measure.sh` is documented for the whole run but this addition ran its steps for the one page.

**The saved states, side by side.**
- **Google News:** the contributor saved Sports stories in their account for the capture. The desktop page was saved with 4 stories, and the phone page later with 5. After stories were removed, both pages were saved again with 3. The 3 are not a subset of the desktop 4: they are the stories still saved at that point.
- **Dayline:** each run starts from the evaluation dataset's reading list. An Agent MCP session removes every saved edition, then saves 4 (run S4) or 5 (run S5) Sports editions in a fixed order (`capture/dayline-hosts.cjs`). Run S3 saves run S4's four and removes the first again, leaving 3.
- **Why these counts:** the skill scores a card group only from three blocks of one kind, so the state after a removal keeps three. On a phone, Dayline matches Google News's five.

**The Sports front page.** At the dataset clock, the evaluation dataset's Sports front page holds 6 stories with 9 editions, each lead with its picture. That is enough for the skill's row group, so Sports is now the `section` pair on both sides. The Valley front page, the earlier `section` page, is kept as context in [valley/](valley/layout-compare.txt) against the same reference and scores 0.95. Before (`69c0e26`), the Sports front page held 2 stories with 4 editions.

**Not measured: the desktop menu.** The contributor also saved the desktop Sports page with a story's ⋮ menu open (`sports-menu-desktop.mhtml`). The menu's items are in the saved file, but the menu does not appear when the page is rendered from it, because Google News positions it by script: the measured picture would show the page without it. The `save-menu` pair is therefore measured on a phone only, where the saved page renders with its menu open.

**Coverage.**
- **Pages behind the pairs:** at each size the pairs cover **three distinct Google News pages** and **three Dayline routes**, and on a desktop a fourth of each:
  - Google News: the Sports section, Full Coverage and Saved stories, and on a desktop its Home page;
  - Dayline: `#/front/sports`, `#/story/gulls-owls` and `#/saved`, and on a desktop `#/front`.

  `saved` and `saved-after-remove` share a page on each side in two states. On a phone, `section` and `save-menu` also share a page and differ only by the open menu.
- **Average per pair:** the pairs count equally.
- **Average per distinct page:** the pairs on one page are first averaged to that page's score, then the pages are averaged (four on a desktop, three on a phone).
  - Desktop: Sports 0.96, Full Coverage 0.97 and Saved stories 0.98.
  - Phone: Sports 0.86, Full Coverage 0.75 and Saved stories 0.74.
  - Before: Sports 0.20, Full Coverage 0.52 and Saved stories 0.67.

**Same page, same state.** Each Google News page was rendered by installed Google Chrome from the file saved in Brave (measured on 2026-12-03, not again). On 2026-12-05 the contributor's own check, not an independent audit, looked at the measured first screens of the nine pairs then current side by side (and again at those of the seven re-measured pairs), the three flagged ones included:
- `home` (added 2026-12-11, checked the same way on its own) shows each product's landing page from the top, with the stories column and the side column.
- `section` shows the Sports section from the top on both sides.
- `full-coverage` shows a story's full coverage on both sides.
- `saved` and `saved-after-remove` show the saved-items page with the counts above on both sides.
- `save-menu` shows the Sports page with the lead story's menu open on both sides.

On the saved pages Google News's stories are blurred whole, so what shows the same page there is the header, the "Saved stories" tab and the card block; the story counts are those recorded when the pages were saved.

The skill marks a pair that scores higher against another reference page of the same run than against its own ("more alike the reference page …"). On 2026-12-05 it marks three current pairs. The side-by-side check shows the right pairing in each, and each margin is 0.01:

| Run | Pair | Own score | Nearest other reference page | Why |
| --- | --- | ---: | ---: | --- |
| Desktop | saved-after-remove | 0.99 | saved, 1.00 | Both references are the same Saved stories page, with 4 and 3 stories. |
| Phone | saved | 0.74 | saved-after-remove, 0.75 | The same page with 5 and 3 stories. |
| Phone | full-coverage | 0.75 | saved, 0.76 | On a phone, both Google News pages are one column of cards under the same 56 px bar, and Dayline's story group, like its reading list, counts no picture (its thumbnails are under 100 px). |

The historical "before" run (`69c0e26`) also marks two: `saved` (0.67; saved-after-remove, 0.67) and `section` (0.20; saved-after-remove, 0.24).

## Where the pages differ

These are the worst rows of each structure table in [layout-compare.txt](layout-compare.txt) and [phone/layout-compare.txt](phone/layout-compare.txt), then the differences the skill does not measure.

| Pair | Score | Worst rows (Dayline / Google News, agreement) | Explanation |
| --- | ---: | --- | --- |
| home (desktop) | 0.86 | cards across 1 / 2, 50%; picture share 9% / 4%, 51%; card width 304 / 488 px, 62%; list row height 315 / 410 px, 77%. Top bar 113/113, columns 2/2, widest column 688/688, content start 176/176 and list row width 656/656 agree at 100%. | The structure agrees: two columns, a 688 px stories column beside a 336 px side column, both starting at the same place. The skill's card group on Google News's page is the two-across "For you" block below; Dayline has no such block, so its card group is the side column's rows (one across, 304 px). Dayline's pictures are larger (280 px leads, 64 px side thumbnails against Google News's 64 px) so its picture share is higher. Google News's Home also has a weather chip, a personalised For you grid and Your topics, which Dayline does not have (it has no accounts, places or interest settings). |
| section (desktop) | 0.96 | list row height 315 / 436 px, 72%; picture share 10% / 9%, 85%. Top bar 113/113, content start 276/276 and cells per row 5/5 agree at 100%. | Both pages show one column of story clusters, a lead with its picture and other outlets' articles beside it. Google News places three articles beside each lead, and Dayline places at most two, so Dayline's clusters are shorter. |
| full-coverage (desktop) | 0.97 | content start 124 / 148 px, 84%; picture share 5% / 6%, 87%; content width 1046 / 935, 89% | The structure agrees: a title over a two-across grid of 516 px tiles, each with its outlet, headline, time and picture. Dayline's content starts higher and runs wider. Google News's page also has more sections ("Top news", "Posts on X", "All coverage"); Dayline's story group has one "Coverage" panel, since the story has four editions. |
| saved, saved-after-remove (desktop) | 0.98, 0.99 | picture share 5% / 3% and 4% / 2%, 87–90%; content width 1038 / 932–938, 90%; card height 181 / 162, 90% | Both pages show the saved stories as cards three across, about 335 px wide (3×336 / 3×333). Each Dayline card also has a footer with the saved time and Remove, which makes it taller. |
| All phone pairs | 0.74–0.86 | top bar 154 / 56 px, 36% | **Dayline's design:** on a phone, Dayline's header keeps the search field and the section tabs on screen, under the brand and Refresh, so search and the sections stay on screen. Google News's phone bar is 56 px, with the menu button, the logo, a search icon, the apps button and the account. |
| full-coverage, saved, saved-after-remove (phone) | 0.75, 0.74, 0.75 | picture share 0 / 15–26%, 0% | **Dayline's design:** on a phone, Dayline's story group and reading list show an 88×88 px thumbnail beside each headline. The skill counts only pictures of at least 100 px on each side, so these pages count none. Google News opens these pages with a full-width photo. On the Sports page, where Dayline's leads are full width, the shares are 33% / 25%. |
| section, save-menu (phone) | 0.86 | card height 519 / 465 px, 90%; content start 26 / 16 px, 90% | The structure agrees: one column of story cards, the first lead with a full-width picture. |

**Differences the skill does not measure:**

| Difference | Google News | Dayline | Evidence |
| --- | --- | --- | --- |
| **Remove asks first** | Removing a saved story asks nothing: one click on the bookmark icon removes it at once. The toast reads "Story removed from Following", with **no Undo**, and the card stays on the page until a reload. | Remove opens a dialog with Cancel and Remove, because the evidence checklist asks for a cancel case. After Remove, the card leaves the list at once and the notice reads "Removed from your reading list." | w3-05 (the dialog), w3-07 (after Remove). Neither moment is in a saved page, so neither is scored. |
| **Picture labels** | News photos of the event, unlabelled. | Every edition picture of the evaluation dataset is a Wikimedia Commons photograph that stands in for the kind of subject the headline names, and carries a visible "Stock photo" label. | Every Dayline picture in this folder. |

**Before** (package `69c0e26`, [before/layout-compare.txt](before/layout-compare.txt)): the pages had a 138 px header with the status line in it, a reading pane beside the page (two columns, the content starting at 48–65 px), and no pictures. The Sports front page scored 0.20, Full Coverage 0.52, and Saved stories 0.67 with 4 and with 3 saved. "Before" is measured at 1360×900 only.

**Pictures.** Dayline's pictures in these runs are real photographs from Wikimedia Commons (`gui/public/img/e/`, collected by `dev/collect-pictures.cjs`), each credited in `gui/public/img/credits.json` with its Commons page, author and licence. On the desktop section and Full Coverage pages their share (5–10%) is close to Google News's photo share (6–9%).

**What changed on 2026-12-05.**
- Dayline's pictures: drawn SVG scenes and outlet marks became Commons photographs and outlet initials, and the picture label "Illustration" became "Stock photo". The header gained the "Picture credits" tab.
- Measured again: every Dayline page of both sizes, and the Valley and empty-list context pages; later the same day, the seven pairs that show a further replaced picture. The desktop saved pages' content width reads 1038 px (1031 before); no score changed to two decimals.
- Not measured again: the Google News pages (their facts and blurred pictures are the committed ones of 2026-12-03) and "before".
- No layout change was made for this measurement.

## How the Google News pages were taken

- **Saving:** on 2026-12-03 between 19:22 and 20:04 UTC, the contributor saved the pages by hand as single-file web pages (MHTML) in their Brave browser (Chromium), signed in to their Google account:
  - the desktop pages in a desktop window;
  - the phone pages with the DevTools device toolbar set to iPhone 12 Pro (390×844), so that Google News served its phone layout.

  For the menu pages, the lead story's ⋮ menu was opened first. The empty Saved stories page (`saved-empty.mhtml`) was saved on 2026-12-02 between 19:26 and 19:33 UTC in the same way.
- **Not published:** the files hold the account, so they stay on the contributor's machine, outside the repository.
- **Measuring:** `layout_facts.py` measured every page through its `file://` URL in Google Chrome, at 1360×900 for the desktop files and 390×844 for the phone files. `capture/prepare_reference.py` then replaced each URL in the facts with the file's name and the public page it was saved from.
- **Render artifacts:** the saved pages render with small differences from the live site:
  - an icon font is missing, so the word "chevron_right" shows after each cluster heading on the desktop Sports page;
  - the desktop menu does not appear (see "Not measured: the desktop menu").
- **Ads and extensions:** the saved files contain no ad frames and no browser-extension nodes, so nothing was removed before measuring. Brave's built-in ad blocking (Shields) may have removed ad slots before the pages were saved, so the measured pages may lack ad slots that the live site shows in other browsers.

## Pictures and personal data

- **What is blurred** in the Google News pictures:
  - the account button and its avatar in the header;
  - on Full Coverage, the whole "Posts on X" block: other people's names, handles, avatars and post text;
  - every journalist's byline ("By …"), and in an open menu, any item that names the article's journalist ("Go to …"). These are other people's names;
  - every news photo: each article picture Google News serves, at least 80 px wide and high. The publishers' photos are third-party pictures that are not ours to republish;
  - on Saved stories, the contributor's own saved stories: the whole block that holds them, with their photos, outlets, headlines, times and bylines.
- **What stays readable:** headlines elsewhere (public figures named in them included), outlet names and their small marks, times, icons, Google News's own interface (its empty Saved stories illustration included) and the page structure, which the comparison is about.
- **Nothing else from the account:** the phone Saved stories file also holds other modules from the account. None of them renders in the measured picture, which shows the header, the tabs and the blurred saved block.
- **How:**
  - `capture/prepare_reference.py` finds these areas in each saved page as rendered and writes them to `capture/blur-regions.json` (page pixels, under each facts file and page name). It then blurs them in the measured pictures.
  - Every area gets one treatment: it is shrunk 16 times, scaled back up and given a 24 px Gaussian blur, so no face, name or word can be read. An area under the open menu stops at the menu's edge, so the menu stays readable.
  - This was done before the reports were built. It changes no fact.
  - Every published Google News picture was checked whole and at full size.
- **Dayline's pictures** are Wikimedia Commons stock photographs under their own licences (CC0, public domain, CC BY, CC BY-SA; authors in `gui/public/img/credits.json`) and are not blurred. The screenshots in this folder show them resized and cropped; a CC BY-SA photograph in a screenshot stays under CC BY-SA. They were screened as the App README's [Pictures](../../README.md#pictures) section says, which does not guarantee a clean set.
- **What the files hold:**
  - `reference.json` (its `home` page was saved on 2026-12-11), `phone/reference.json`, `valley/reference.json` and `saved-empty/reference.json`: facts and each page's file name and public URL only. They hold no text from the pages, no local path and no account detail.
  - The Dayline facts files: the local Host's addresses (`http://127.0.0.1:…`).
  - `report/index.html` and `phone/report/index.html`: name the pages by file name and public URL, and load nothing from elsewhere.

## Evidence rows without a scored pair

Each row of the GUI evidence index (`docs/validation/dayline/evidence/README.md`) that is not a scored pair:

| Evidence row | Status |
| --- | --- |
| W3 the save menu at 1360×900 (w3-01) | Not measured: the desktop menu does not survive saving (see "Not measured: the desktop menu"). The same menu is scored at 390×844 (`save-menu`). |
| W3 remove and its notice (w3-05, w3-07) | A difference, not a pair: "Remove asks first" (see "Where the pages differ"). No saved page holds these moments. |
| W3 empty Saved stories (s3-03) | Context, not an expected pair. Measured, the skill leaves it unscored, so it is kept in [saved-empty/](saved-empty/layout-compare.txt) and in neither list. The side-by-side stays in the evidence index. |
| W2 trace a credited edition | N/A: Google News has no matching page, as the evidence index records. |
| W4 private reading lists in two account instances | N/A: Google News has no matching page, as the evidence index records. |
| S1–S8 changes made elsewhere, lost response, unknown edition and no results, read-only account, times and names, routes, controls, fresh loads | N/A: states and checks of Dayline's own pages. |
| R1–R3, the real-news run | Not measured: the pairs measure the evaluation run. The real-news run uses the same page code with its own content. |
| M1 small-screen pass (390×844) | Its Google News counterpart is scored: the phone pairs above. |

No help page is used as a pair.

## How it was measured

| Item | Value |
| --- | --- |
| App | Dayline's package of the second picture review for the seven pairs named under Measured package, of the first picture review for the `full-coverage` pairs and the context pages (see Measured package: both are commits of a squashed local history), on the public Web Host `runtime/web/server.cjs` of `main` `a53babc` (merged into the branch; unchanged since), Node 22.23.5. "Before" is package `69c0e26`, the package pushed before the GUI iteration, measured on 2026-12-03 with Node 22.23.2. |
| Runs | Synthetic only: the evaluation dataset, reader Ana Torres, at the dataset clock 2026-10-14 07:00 PDT, started by `capture/dayline-hosts.cjs`:<br>• run `layout-a` as shipped (the Sports and Valley front pages, the story group, the menu);<br>• runs `layout-s4` and `layout-s5`: an Agent MCP session removes every saved edition, then saves 4 or 5 Sports editions;<br>• run `layout-s3`: the four of run S4, then the first removed;<br>• run `layout-c`: every saved edition removed (the empty list). |
| Browser | Dayline's side (2026-12-05): installed Google Chrome 158.0.8127.108, headless, through Playwright 1.56.0 on Python 3.13.18. Google News's side and "before" (2026-12-03): Google Chrome 158.0.8127.107, Playwright 1.56.0, Python 3.13.7. |
| Viewport, settle | 1360×900 (the desktop viewport of the GUI evidence) and 390×844 (its phone viewport, M1) on both sides; device scale 1; settle time 1200 ms (the skill's default). |
| Facts | `facts_version` 9 in every facts file. |
| Reference capture | Saved 2026-12-03 19:22–20:04 UTC (`saved-empty.mhtml`: 2026-12-02 19:26–19:33 UTC). |
| Measured | Dayline's pages: 2026-12-05 09:42–09:43 UTC, and the seven re-measured pairs at 18:58 UTC, with the commands of steps 3 and 5 of `capture/measure.sh` on ports 8710–8714 in place of 4400–4404. Google News's pages and "before": one run of `capture/measure.sh` on 2026-12-03 between 22:11 and 22:15 UTC. |

`capture/measure.sh` runs every step, from the repository root (the whole script was last run on 2026-12-03):

```sh
PY=/path/to/python-with-playwright-1.56 MHTML=/path/to/mhtml-folder BEFORE=/path/to/copy-of-db11a25 \
  apps/dayline/evidence/layout/capture/measure.sh
```

Its steps:
1. **References:** `layout_facts.py` measures the saved Google News pages (kept outside the repository) at 1360×900 into `reference.json`, at 390×844 into `phone/reference.json`, and the empty Saved stories page into `saved-empty/reference.json`.
2. **Blur and paths:** `capture/prepare_reference.py` blurs the reference pictures and drops local paths from the facts.
3. **Dayline:** `capture/dayline-hosts.cjs` starts the five runs on ports 4400–4404. It writes their access links outside the repository, because the links open a session. `layout_facts.py` measures each run in a call of its own, at both sizes. On a phone, the `save-menu` page is measured after `--click "save-menu=More actions for “Ortega"`.
4. **Before:** the same states of package `69c0e26` at 1360×900, on ports 4405–4409.
5. **Scores:** `layout_compare.py` writes the five `layout-compare.txt` files and the two reports.

- **Joining the runs:** each Dayline run is its own Web Host and session. `capture/merge_facts.py` joins the parts in pair order and changes no fact; it only rewrites each picture path to stay relative to the joined file.
- **`--dedupe`:** a page whose picture is byte-identical to an earlier page's points to that picture, and the copy is deleted.

**Before:** package `69c0e26` was measured in the same states, from `before/`, on Hosts started by `capture/dayline-hosts.cjs` from an archive of the branch at `db11a25`. That archive holds package `69c0e26` and the Web Host of `main` `a53babc`. Its routes:
- `section`: `#/front/sports`;
- `full-coverage`: `#/story/gulls-owls/gulls-recap-1`, the story group with an edition open in its reading pane;
- `saved` and `saved-after-remove`: `#/saved` on runs S4 and S3.

**Reproducing.**
- **The scores:** after the later measurement, `layout_compare.py` rebuilt the desktop and phone `layout-compare.txt` files byte for byte as committed before it.
- **The whole script** was run twice on 2026-12-03, on package `76a7408` with the drawn pictures of that time (details in this file's history). It was not repeated for the photographs.
- **Picture paths:** every `shot` path in the facts files and every file the two report pages name exists inside this folder (checked on 2026-12-05).

## Files

- `reference.json`, `candidate.json`: the measured facts of Google News's desktop pages and of Dayline (commits as under How it was measured), in pair order, with their pictures in `shots-ref/` (blurred) and `shots-app/`. They are enough to rerun step 5.
- `layout-compare.txt`: the desktop scores, with every structure table.
- `report/`: the desktop report page and its own copies of the pictures, so it opens alone.
- `phone/`: the same for 390×844: `reference.json`, `candidate.json`, `shots-ref/` (blurred), `shots-app/`, `layout-compare.txt` and `report/`.
- `before/`: `candidate.json`, `shots/` and `layout-compare.txt`, the facts, pictures and scores of package `69c0e26` against the desktop references.
- `valley/`: `reference.json` (the `section` facts of `reference.json`), `candidate.json`, `shots/` and `layout-compare.txt`: Dayline's Valley front page against the Sports section, kept as context.
- `saved-empty/`: `reference.json`, `candidate.json`, `shots-ref/` (blurred), `shots-app/` and `layout-compare.txt`: the empty Saved stories page, an empty state measured as context and left unscored by the skill, outside the expected pairs.
- `capture/`:
  - `measure.sh`: the whole run;
  - `dayline-hosts.cjs`: starts the runs;
  - `merge_facts.py`: joins the runs' facts;
  - `prepare_reference.py`: blurs and removes local paths;
  - `blur-regions.json`: what was blurred, under each facts file and page.

**Not kept:** the runs' access links, which open a session, and the saved Google News files.
