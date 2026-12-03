# Dayline: layout comparison with Google News

Dayline's pages are measured against Google News's pages in a real browser with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/` on `main` at `4d815e7`; its scripts are the same as at `a53babc`, used unmodified). The skill compares the structure each browser laid out and scores each page pair from 0 to 1: the top bar, side rail, columns, content column, cards, list rows and picture share. The score supports layout review; it is not App acceptance, which follows the review checklist. It adds to the reference screenshots and the ordered sequences of the GUI evidence index and does not replace them.

**Result: pass, 0.78, complete: all four expected pairs are scored.**
- **Scored pairs:** `section`, `full-coverage`, `save-menu` and `saved`, with an average of **0.78** against the default pass mark of 0.50. `layout_compare.py --json` reports `complete: true`, `status: pass` and `expected_pairs: 4`.
- **Before this round** (package `69c0e26`), the same pages scored **0.44** against the same references.
- **Also measured, outside the expected pairs: the empty Saved stories page.**
  - **Which page:** W3's main page is Saved stories with stories (`saved`); the empty list is Dayline's S3 empty state.
  - **Result:** measured as context, the skill leaves it unscored ("the reference shows no content column, card grid or list").
  - **Where:** its facts and that output are kept in [saved-empty/](saved-empty/layout-compare.txt), beside the run and in neither list.
  - **Side-by-side:** it stays in the GUI evidence index.

Open [report/index.html](report/index.html) from a checkout to see each pair side by side; GitHub shows HTML files as source.

## Pairs and scores

| Pair | Google News page (reference) | Dayline page | Evidence screens | Before (`69c0e26`) | Now |
| --- | --- | --- | --- | ---: | ---: |
| section | The Sports section, signed in, from the top (`section.mhtml`). | `#/front/local`, the Valley front page, from the top. | w1-01 | 0.36 | **0.67** |
| full-coverage | Full Coverage of the section's lead cluster, opened from "See more headlines & perspectives" (`full-coverage.mhtml`). | `#/story/gulls-owls`, the story group that "Full coverage of this story" opens. | w1-03, w1-05 | 0.51 | **0.96** |
| save-menu | The Sports section with the More menu of an article in the lead cluster open, "Save for later" at its top (`save-menu.mhtml`). | `#/front/local` after clicking More actions (⋮) on the lead edition: "Save to reading list" at its top. | the same menu as w3-01, on the Valley lead | 0.36 | **0.65** |
| saved | Following → Saved stories with three saved stories (`saved.mhtml`). | `#/saved`, the reading list after saving the recap (18 editions). | w3-03 | 0.51 | **0.86** |
| **Average per pair** (4 pairs) | | | | 0.44 | **0.78** |
| **Average per distinct page** (3 Google News pages) | | | | 0.46 | **0.82** |

**Measured package.** Dayline was measured on package `4e8b6c1` and re-checked on the final package; see the GUI evidence index.

**Why the Valley front page.**
- **Two section pages in W1:** workflow W1, story discovery from two sections, opens two of Dayline's section front pages: Valley in step 1 (w1-01) and Sports in step 4 (w1-04). Either one is a counterpart of Google News's section page.
- **Sports has too little content:** at the dataset clock, the Sports front page holds two stories with four editions. That is below the skill's minimum of three blocks of one kind, so its story clusters cannot form a row group. Valley holds four stories with five editions.
- **Sports as context:** the Sports front page is kept in [sports/layout-compare.txt](sports/layout-compare.txt), measured with the same commands against the same two references (`sports/reference.json`, the `section` and `save-menu` facts of `reference.json`). It scores **0.39** for both, because its six row and card facts score 0. Its "more alike the reference page …" notes come from the same gap.

**Coverage.**
- **Pages behind the pairs:** the four pairs cover **three distinct Google News pages** and **three Dayline routes**:
  - Google News: the Sports section, Full Coverage and Saved stories;
  - Dayline: `#/front/local`, `#/story/gulls-owls` and `#/saved`.

  `section` and `save-menu` share a page on each side, and `save-menu` differs only by its open menu.
- **Average per pair:** the four pairs count equally.
- **Average per distinct page:** the two pairs on the section page are first averaged to that page's score (0.66), then averaged with Full Coverage (0.96) and Saved stories (0.86).

**Same page, same state.** Each Google News page was rendered by installed Google Chrome from the file saved in Brave before measuring, and every pair was then checked in the report's pictures:
- `section` shows a section page from the top on both sides.
- `full-coverage` shows a story's full coverage on both sides.
- `save-menu` shows the section page with an article's menu open on both sides. The saved Google News page kept the menu open in the render, with "Save for later" at its top. Dayline's menu has "Save to reading list" first.
- `saved` shows the saved-items page with saved stories on both sides.

The report notes that `save-menu` is "more alike the reference page section (0.66)" than its own reference (0.65). Both references are the same Google News page, differing only by the open menu, so the two scores are nearly equal; the pictures show the right pairing.

## Where the pages differ

These are the worst rows of each structure table in [layout-compare.txt](layout-compare.txt).

| Pair | Score | Worst rows (Dayline / Google News, agreement) | Explanation |
| --- | ---: | --- | --- |
| section, save-menu | 0.67, 0.65 | cards: none / 1×504×96, 0% (three facts); list row height 315 / 442 px, 71%; cells per row 6 (7 with the menu open) / 5, 71–83%. Top bar 113/113, content start 276/276, content width 766/783, list row width 808/840 and picture share 9% / 9–10% agree at 96–100%. | Google News's Sports section shows each story cluster as a lead article with its photo and three more outlets' articles beside it. The skill finds its list rows in the clusters and its cards in the three articles beside each lead. Dayline lays its front page out the same way: one column of story clusters, the lead with its picture, the other outlets beside it, then the full-coverage button. But no Dayline front page at the dataset clock has three editions beside a lead; the most is two, on Sports. So the card facts score 0, and Dayline's clusters are shorter than Google News's. |
| full-coverage | 0.96 | card height 121 / 102, 84%; content start 124 / 148, 84%; content width 1046 / 935, 89% | The structure agrees: a title over a two-across grid of 516 px tiles, each with its outlet, headline, time and picture. The rest is spacing: Dayline's tiles are taller (121 against 102 px) and its content starts higher and runs wider. Google News's page also has more sections ("Top news", "Posts on X", "All coverage"); Dayline's story group has one "Coverage" panel, since the story has four editions. |
| saved | 0.86 | picture share 12% / 3%, 27%; card height 189 / 142, 75%; content width 932 / 802, 86% | Both pages show saved stories as cards three across, about 335 px wide (3×336 / 3×333). The reader's list holds 18 editions (17 from the dataset and the recap), six rows of cards with pictures; Google News's page held the three stories saved for the capture, one row. So Dayline's page is longer and pictures cover more of it. Each Dayline card also has a footer with the saved time and Remove, which makes it taller. |

**Before** (package `69c0e26`, [before/layout-compare.txt](before/layout-compare.txt)): the pages had a 138 px header with the status line in it, a reading pane beside the page (two columns, the content starting at 59–65 px), and no pictures. The Valley front page scored 0.36, Full Coverage 0.51 and the reading list 0.51. On that package the Valley front page already opens its lead in the reading pane, so its `section` and `save-menu` pages look the same, and the two pairs share one picture.

**Pictures.** Dayline's pictures are original artwork made for it: one scene per edition and one mark per outlet (`gui/public/img/`, from `dev/build-pictures.cjs`). On the section and Full Coverage pages their share (5–9%) is close to Google News's photo share (6–10%).

## How the Google News pages were taken

- **Saving, first round:** on 2026-12-02 between 06:29 and 06:31 UTC, the contributor saved the Sports section, Full Coverage and the save menu by hand in their Brave browser (Chromium) with "Save as → Webpage, Single File". The browser was signed in to the contributor's Google account, with a window 1360 px wide (viewport 755 px high, the display's limit). For the save-menu page, the More menu of a lead-cluster article was opened first.
- **Saving, Saved stories:** on 2026-12-02 between 19:26 and 19:33 UTC, the same way, the contributor saved the Saved stories page twice:
  - with three Sports stories saved for the capture (`saved.mhtml`), removed again afterwards;
  - empty (`saved-empty.mhtml`).

  The window was between 1288 and 1440 px wide, because it could not be set to exactly 1360 px on that display; both widths are above the page's 1280 px breakpoint.
- **Not published:** the files hold the account, so they stay on the contributor's machine, outside the repository.
- **Measuring:** `layout_facts.py` measured every page through its `file://` URL in Google Chrome at 1360×900, on 2026-12-02 at 19:45 UTC. `capture/prepare_reference.py` then replaced each URL in the facts with the file's name and the public page it was saved from.
- **Render artifacts:** the saved pages render with two small differences from the live site. An icon font is missing, so the word "chevron_right" shows after each cluster heading. A few photos lower on the Sports page did not survive the save, but they keep their boxes on the page.
- **Ads and extensions:** the saved files contain no ad frames and no browser-extension nodes, so nothing was removed before measuring. Brave's built-in ad blocking (Shields) may have removed ad slots before the pages were saved, so the measured pages may lack ad slots that the live site shows in other browsers.

## Pictures and personal data

- **What is blurred** in the Google News pictures:
  - the account button and its avatar in the header;
  - on Full Coverage, the whole "Posts on X" block: other people's names, handles, avatars and post text;
  - every journalist's byline ("By …"), and in the open menu, the two items that name the article's journalists ("Go to …"). These are other people's names;
  - every news photo: each article picture Google News serves, at least 80 px wide and high. The publishers' photos are third-party pictures that are not ours to republish;
  - on Saved stories, the contributor's own saved stories: the whole block that holds them, with their photos, outlets, headlines, times and bylines.
- **What stays readable:** headlines elsewhere, outlet names and their small marks, times, icons, Google News's own interface (its empty Saved stories illustration included) and the page structure, which the comparison is about.
- **How:**
  - `capture/prepare_reference.py` finds these areas in each saved page as rendered and writes them to `capture/blur-regions.json` (page pixels). It then blurs them in the measured pictures.
  - Every area gets one treatment: it is shrunk 16 times, scaled back up and given a 24 px Gaussian blur, so no face, name or word can be read. An area under the open menu stops at the menu's edge, so the menu stays readable.
  - This was done before the report was built. It changes no fact.
- **Dayline's pictures** show only the evaluation dataset's invented outlets, people and places, and are not blurred.
- **What the files hold:**
  - `reference.json`, `sports/reference.json` and `saved-empty/reference.json`: facts and each page's file name and public URL only. They hold no text from the pages, no local path and no account detail.
  - The Dayline facts files: the local Host's addresses (`http://127.0.0.1:…`).
  - `report/index.html`: names the pages by file name and public URL, and loads nothing from elsewhere.

## Evidence rows without a scored pair

Each row of the GUI evidence index (`docs/validation/dayline/evidence/README.md`) that is not a scored pair:

| Evidence row | Status |
| --- | --- |
| W3 empty Saved stories (s3-03) | Context, not an expected pair. Measured, the skill leaves it unscored, so it is kept in [saved-empty/](saved-empty/layout-compare.txt) and in neither list. The side-by-side stays in the evidence index. |
| W3 remove and its notice (w3-05, w3-07) | Not measured: these are moments within the page, a menu item and then a short-lived notice, and no saved file holds them. They stay screenshot references in the evidence index (older captures of 2026-11-30, 1360×706). |
| W2 trace a credited edition | N/A: Google News has no matching page, as the evidence index records. |
| W4 private reading lists in two account instances | N/A: Google News has no matching page, as the evidence index records. |
| S1–S7 changes made elsewhere, lost response, unknown edition and no results, read-only account, times and names, routes, controls | N/A: states and checks of Dayline's own pages. |
| M1 small-screen pass (390×844) | N/A: a layout check of Dayline's own pages; the evidence has no Google News reference at that width. |

No help page is used as a pair.

## How it was measured

| Item | Value |
| --- | --- |
| App | Dayline package commit `4e8b6c1`, on the public Web Host `runtime/web/server.cjs` of `main` `a53babc` (merged into the branch), Node 22.23.2. "Before" is package `69c0e26`, the package pushed before this round, on the same Host. |
| Runs | Synthetic only: the evaluation dataset, reader Ana Torres, at the dataset clock 2026-10-14 07:00 PDT, started by `capture/dayline-hosts.cjs`:<br>• run `layout-a` as shipped;<br>• run `layout-b` after an Agent MCP session saves the recap;<br>• run `layout-c` after an Agent MCP session removes every saved edition. |
| Browser | Google Chrome 158.0.8127.107, headless, through Playwright 1.56.0 on Python 3.13.7, for every page on both sides. |
| Viewport, settle | 1360×900 on both sides, the desktop viewport of the GUI evidence; device scale 1; settle time 1200 ms (the skill's default). |
| Facts | `facts_version` 9 in every facts file. |
| Reference capture | Saved 2026-12-02 06:29–06:31 UTC and 19:26–19:33 UTC; measured 2026-12-02 19:45 UTC. |
| Dayline capture | `4e8b6c1` measured 2026-12-02 19:45 UTC; `69c0e26` measured 19:46 UTC. |

`capture/measure.sh` runs every step, from the repository root:

```sh
PY=/path/to/python-with-playwright-1.56 MHTML=/path/to/mhtml-folder BEFORE=/path/to/copy-of-db11a25 \
  apps/dayline/evidence/layout/capture/measure.sh
```

These are its steps as run from this folder, `apps/dayline/evidence/layout`, with `S=../../../../skills/env/skills/gui-layout-compare/scripts`:

```sh
# Step 2, references: the saved Google News pages (kept outside the repository), then blur and drop local paths
python3 $S/layout_facts.py reference.json --width 1360 --height 900 --shots shots-ref \
  section=file:///path/to/section.mhtml full-coverage=file:///path/to/full-coverage.mhtml \
  save-menu=file:///path/to/save-menu.mhtml saved=file:///path/to/saved.mhtml
(cd saved-empty && python3 ../$S/layout_facts.py reference.json --width 1360 --height 900 --shots shots-ref saved-empty=file:///path/to/saved-empty.mhtml)
python3 capture/prepare_reference.py /path/to/mhtml-folder capture/blur-regions.json reference.json saved-empty/reference.json

# Step 2, Dayline: three runs (writes hosts.json outside the repository: its links open a session), one session each
node capture/dayline-hosts.cjs /path/outside/hosts.json 4400 4401 4402 &
python3 $S/layout_facts.py .part-a.json --width 1360 --height 900 --shots shots-app --first "<run A access link>" \
  section="http://127.0.0.1:4400/#/front/local" full-coverage="http://127.0.0.1:4400/#/story/gulls-owls" \
  save-menu="http://127.0.0.1:4400/#/front/local" --click "save-menu=More actions for “Valley libraries"
python3 $S/layout_facts.py .part-b.json --width 1360 --height 900 --shots shots-app --first "<run B access link>" saved="http://127.0.0.1:4401/#/saved"
python3 capture/merge_facts.py candidate.json .part-a.json .part-b.json --dedupe
# saved-empty/candidate.json: run C's #/saved, from saved-empty/; sports/candidate.json: run A's #/front/sports in
# the section and save-menu pairs (--click "save-menu=More actions for “Ortega"), from sports/

# Step 3
python3 capture/merge_facts.py sports/reference.json reference.json --only section,save-menu
python3 $S/layout_compare.py reference.json candidate.json --title "Dayline and Google News" > layout-compare.txt
python3 $S/layout_compare.py reference.json before/candidate.json --title "Dayline before this round and Google News" --no-report > before/layout-compare.txt
python3 $S/layout_compare.py sports/reference.json sports/candidate.json --title "Dayline's Sports front page and Google News (context)" --no-report > sports/layout-compare.txt
python3 $S/layout_compare.py saved-empty/reference.json saved-empty/candidate.json --title "Empty Saved stories (not scored)" --no-report > saved-empty/layout-compare.txt
```

- **Joining the runs:** each Dayline run is its own Web Host and session, so `layout_facts.py` measures each run in a call of its own. `capture/merge_facts.py` joins the parts in pair order and changes no fact; it only rewrites each picture path to stay relative to the joined file.
- **`--dedupe`:** a page whose picture is byte-identical to an earlier page's points to that picture, and the copy is deleted. This happens once, for "before" `save-menu`.

**Before:** package `69c0e26` was measured in the same states, from `before/`, on Hosts started by `capture/dayline-hosts.cjs` from an archive of the branch at `db11a25`. That archive holds package `69c0e26` and the Web Host of `main` `a53babc`. Its routes (that package had no edition menu):
- `section`: `#/front/local`;
- `full-coverage`: `#/story/gulls-owls/gulls-recap-1`, the story group with an edition open in its reading pane;
- `save-menu`: `#/front/local/library-1`, the same lead edition open in the reading pane, with its "Save to reading list" button;
- `saved`: `#/saved` on run B.

**Reproducing.**
- **Step 3 alone:** re-running it from this folder rebuilds the four `layout-compare.txt` files byte for byte. It also rebuilds `report/`, identical except for the time on the report's "built" line.
- **All of `capture/measure.sh`,** run in a fresh copy of the repository, gave the same 40 files:
  - **byte for byte:** every facts file, `capture/blur-regions.json`, every blurred Google News picture and the four `layout-compare.txt` files;
  - **Dayline's `section` picture:** it differed in 8 pixels inside one scene picture (an image's rasterisation). No fact changed;
  - **the report:** it differed only in its build time.
- **Picture paths:** every `shot` path in the facts files resolves inside this folder.

## Files

- `reference.json`, `candidate.json`: the measured facts of Google News's pages and of Dayline at `4e8b6c1`, in pair order, with their pictures in `shots-ref/` (blurred) and `shots-app/`. They are enough to rerun step 3.
- `layout-compare.txt`: step 3's output, with every structure table.
- `report/`: the report page and its own copies of the pictures, so it opens alone.
- `before/`: `candidate.json`, `shots/` and `layout-compare.txt`, the facts, pictures and scores of package `69c0e26` against the same references.
- `sports/`: `reference.json` (the `section` and `save-menu` facts of `reference.json`), `candidate.json`, `shots/` and `layout-compare.txt`: Dayline's Sports front page in those two pairs, kept as context.
- `saved-empty/`: `reference.json`, `candidate.json`, `shots-ref/` (blurred), `shots-app/` and `layout-compare.txt`: the empty Saved stories page, an empty state measured as context and left unscored by the skill, outside the expected pairs.
- `capture/`:
  - `measure.sh`: the whole run;
  - `dayline-hosts.cjs`: starts the runs;
  - `merge_facts.py`: joins the runs' facts;
  - `prepare_reference.py`: blurs and removes local paths;
  - `blur-regions.json`: what was blurred, page by page.

**Not kept:** `hosts.json`, whose access links open a session, and the saved Google News files.
