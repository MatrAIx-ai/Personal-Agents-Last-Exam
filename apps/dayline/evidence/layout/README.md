# Dayline: layout comparison with Google News

Dayline's pages are measured against Google News's pages in a real browser with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/` on `main` at `4d815e7`; its scripts are the same as at `a53babc`, used unmodified). The skill compares the structure each browser laid out and scores each page pair from 0 to 1: the top bar, side rail, columns, content column, cards, list rows and picture share. The score supports layout review; it is not App acceptance, which follows the review checklist. It adds to the reference screenshots and the ordered sequences of the GUI evidence index and does not replace them.

**Result: pass, 0.76, with three of the four expected pairs.**
- The three pairs measured so far (`section`, `full-coverage`, `save-menu`) are all scored. Their average is **0.76** against the default pass mark of 0.50, and `layout_compare.py --json` reports `complete: true`, `status: pass` for them.
- Before this round's GUI change (package `69c0e26`), the same pages scored **0.41** against the same references.
- **The fourth expected pair, `saved` (Following → Saved stories), follows.** Its saved file holds one saved story, and the skill finds cards and list rows only in groups of at least three. The page will be saved again with at least three saved stories and added to both lists; until then it is in neither.

Open [report/index.html](report/index.html) from a checkout to see each pair side by side; GitHub shows HTML files as source.

## Pairs and scores

| Pair | Google News page (reference) | Dayline page | Evidence screens | Before (`69c0e26`) | Layout (`4c51787`) |
| --- | --- | --- | --- | ---: | ---: |
| section | The Sports section, signed in, from the top (`section.mhtml`). | `#/front/local`, the Valley front page, from the top. | w1-01 | 0.36 | **0.67** |
| full-coverage | Full Coverage of the section's lead cluster, opened from "See more headlines & perspectives" (`full-coverage.mhtml`). | `#/story/gulls-owls`, the story group that "Full coverage of this story" opens. | w1-03, w1-05 | 0.51 | **0.96** |
| save-menu | The Sports section with the More menu of an article in the lead cluster open, "Save for later" at its top (`save-menu.mhtml`). | `#/front/local` after clicking More actions (⋮) on the lead edition: "Save to reading list" at its top. | the same menu as w3-01, on the Valley lead | 0.36 | **0.65** |
| saved | Following → Saved stories, signed in: **pending re-capture** with at least three saved stories. | `#/saved`, the reading list after a reload. | w3-03 | — | — |
| **Average per pair** (3 pairs) | | | | 0.41 | **0.76** |
| **Average per distinct page** (2 Google News pages) | | | | 0.44 | **0.81** |

**Why the Valley front page.**
- **Two section pages in W1:** workflow W1, story discovery from two sections, opens two of Dayline's section front pages: Valley in step 1 (w1-01) and Sports in step 4 (w1-04). Either one is a counterpart of Google News's section page.
- **Sports has too little content:** at the dataset clock, the Sports front page holds two stories with four editions. That is below the skill's minimum of three blocks of one kind, so its story clusters cannot form a row group. Valley holds four stories with five editions.
- **Sports as context:** the Sports front page is kept in [sports/layout-compare.txt](sports/layout-compare.txt), measured with the same commands against the same references. It scores **0.39** for both `section` and `save-menu`, because its six row and card facts score 0. Its "more alike the reference page full-coverage" notes come from the same gap: without row or card groups, the page resembles Full Coverage as much as the section page.

**Coverage.**
- **Pages behind the pairs:** the three scored pairs cover **two distinct Google News pages** and **two Dayline routes**. `section` and `save-menu` share Google News's Sports section and Dayline's `#/front/local`, and `save-menu` differs only by its open menu.
- **Average per pair:** the three pairs count equally.
- **Average per distinct page:** the two pairs on the section page are first averaged to that page's score (0.66), then averaged with Full Coverage (0.96).
- **Saved stories:** when it is added, it brings a third Google News page and a third Dayline route.

**Same page, same state.** Each Google News page was rendered by Chrome from its saved file before measuring, and every pair was then checked in the report's pictures:
- `section` shows a section page from the top on both sides.
- `full-coverage` shows a story's full coverage on both sides.
- `save-menu` shows the same section page with an article's menu open on both sides. The saved Google News page kept the menu open in the render, with "Save for later" at its top. Dayline's menu has "Save to reading list" first.

The report notes that `save-menu` is "more alike the reference page section (0.66)" than its own reference (0.65). Both references are the same Google News page, differing only by the open menu, so the two scores are nearly equal; the pictures show the right pairing.

## Where the pages differ

These are the worst rows of each structure table in [layout-compare.txt](layout-compare.txt).

| Pair | Score | Worst rows (Dayline / Google News, agreement) | Explanation |
| --- | ---: | --- | --- |
| section, save-menu | 0.67, 0.65 | cards: none / 1×504×96, 0% (three facts); list row height 315 / 442 px, 71%; cells per row 6 (7 with the menu open) / 5, 71–83%. Top bar 113/113, content start 276/276, content width 766/783, list row width 808/840 and picture share 9% / 9–10% agree at 96–100%. | Google News's Sports section shows each story cluster as a lead article with its photo and three more outlets' articles beside it. The skill finds its list rows in the clusters and its cards in the three articles beside each lead. Dayline lays its front page out the same way: one column of story clusters, the lead with its picture, the other outlets beside it, then the full-coverage button. But no Dayline front page at the dataset clock has three editions beside a lead; the most is two, on Sports. So the card facts score 0, and Dayline's clusters are shorter than Google News's. |
| full-coverage | 0.96 | card height 121 / 102, 84%; content start 124 / 148, 84%; content width 1046 / 935, 89% | The structure agrees: a title over a two-across grid of 516 px tiles, each with its outlet, headline, time and picture. The rest is spacing: Dayline's tiles are taller (121 against 102 px) and its content starts higher and runs wider. Google News's page also has more sections ("Top news", "Posts on X", "All coverage"); Dayline's story group has one "Coverage" panel, since the story has four editions. |

**Before** (package `69c0e26`, [before/layout-compare.txt](before/layout-compare.txt)): the pages had a 138 px header with the status line in it, a reading pane beside the page (two columns, the content starting at 65 px), and no pictures. The Valley front page scored 0.36 and Full Coverage 0.51.

**Pictures.** Dayline's pictures are original artwork made for it: one scene per edition and one mark per outlet (`gui/public/img/`, from `dev/build-pictures.cjs`). Their share of the page (5–9%) is close to Google News's photo share (6–10%).

## How the Google News pages were taken

- **Saving:** on 2026-12-02 between 06:29 and 06:31 UTC, the contributor saved each page from their own Chrome with "Save as → Webpage, Single File". The browser was signed in to the contributor's Google account, with a window 1360 px wide (viewport 755 px high, the display's limit).
- **For the save-menu page,** the More menu of a lead-cluster article was opened first.
- **For the Saved stories page,** one story was saved for the capture and removed again afterwards; that page is pending re-capture, as above.
- **Not published:** the files hold the account, so they stay on the contributor's machine, outside the repository.
- **Measuring:** `layout_facts.py` measured them through their `file://` URLs in Google Chrome at 1360×900, on 2026-12-02 at 12:12 UTC. `capture/prepare_reference.py` then replaced each URL in `reference.json` with the file's name and the public page it was saved from.
- **Render artifacts:** the saved pages render with two small differences from the live site. An icon font is missing, so the word "chevron_right" shows after each cluster heading. A few photos lower on the Sports page did not survive the save, but they keep their boxes on the page.
- **Ads and extensions:** the saved files contain no ad frames and no browser-extension nodes, so nothing was removed before measuring.

## Pictures and personal data

- **What is blurred** in the three Google News pictures:
  - the account button and its avatar in the header;
  - on Full Coverage, the whole "Posts on X" block: other people's names, handles, avatars and post text;
  - every journalist's byline ("By …"), and in the open menu, the two items that name the article's journalists ("Go to …"). These are other people's names;
  - every news photo: each picture at least 80 px wide and high. The publishers' photos are third-party pictures that are not ours to republish.
- **What stays readable:** headlines, outlet names and their small marks, times, icons and the page structure, which the comparison is about.
- **How:**
  - `capture/prepare_reference.py` finds these areas in each saved page as rendered and writes them to `capture/blur-regions.json` (page pixels). It then blurs them in the measured pictures.
  - Every area gets one treatment: it is shrunk 16 times, scaled back up and given a 24 px Gaussian blur, so no face, name or word can be read. An area under the open menu stops at the menu's edge, so the menu stays readable.
  - This was done before the report was built. It changes no fact.
- **Dayline's pictures** show only the evaluation dataset's invented outlets, people and places, and are not blurred.
- **What the files hold:**
  - `reference.json`: facts and each page's file name and public URL only. It has no text from the pages, no local path and no account detail.
  - `candidate.json`, `before/candidate.json` and `sports/candidate.json`: the local Host's addresses (`http://127.0.0.1:…`).
  - `report/index.html`: names the pages by file name and public URL, and loads nothing from elsewhere.

## Expected pairs not measured

Each row of the GUI evidence index (`docs/validation/dayline/evidence/README.md`) that is not a scored pair:

| Evidence row | Status |
| --- | --- |
| W3 Saved stories (`saved`; reference-w3-02, w3-03) | **Pending re-capture**, not N/A. Any signed-in account has the page, but the saved file holds one story. It is added to both lists when saved again with at least three stories. |
| W3 remove and its confirmation (reference-w3-03, -04; w3-05, w3-07) | Not measured: these are moments within the page, a menu item and then a short-lived toast, and no saved file holds them. They stay screenshot references in the evidence index (captured by hand on 2026-11-30). |
| W3 empty Saved stories (reference-w3-05; s3-03) | Not measured: no saved file of the empty page. It stays a screenshot reference in the evidence index (captured by hand on 2026-11-30). |
| W2 trace a credited edition | N/A: Google News has no matching page, as the evidence index records. |
| W4 private reading lists in two account instances | N/A: Google News has no matching page, as the evidence index records. |
| S1–S5 stale page, lost response, unknown edition and no results, read-only account, times and names | N/A: error, empty and checking states of Dayline's own pages. |
| M1 small-screen pass (390×844) | N/A: a layout check of Dayline's own pages; the evidence has no Google News reference at that width. |

No help page is used as a pair.

## How it was measured

| Item | Value |
| --- | --- |
| App | Dayline package commit `4c51787`, on the public Web Host `runtime/web/server.cjs` of `main` `a53babc` (merged into the branch), Node 22.23.2. "Before" is package `69c0e26`, the package pushed before this round, on the same Host. |
| Run | Synthetic only: the evaluation dataset, reader Ana Torres, at the dataset clock 2026-10-14 07:00 PDT (run `layout-a` of `capture/dayline-hosts.cjs`). |
| Browser | Google Chrome 158.0.8127.107, headless, through Playwright 1.56.0 on Python 3.13.7, for every page on both sides. |
| Viewport, settle | 1360×900 on both sides, the desktop viewport of the GUI evidence; device scale 1; settle time 1200 ms (the skill's default). |
| Facts | `facts_version` 9 in `reference.json`, `candidate.json`, `before/candidate.json` and `sports/candidate.json`. |
| Reference capture | Saved 2026-12-02 06:29–06:31 UTC; measured 2026-12-02 12:12 UTC. |
| Dayline capture | `4c51787` measured 2026-12-02 12:12 UTC; `69c0e26` measured 12:13 UTC. |

`capture/measure.sh` runs every step, from the repository root:

```sh
PY=/path/to/python-with-playwright-1.56 MHTML=/path/to/mhtml-folder BEFORE=/path/to/copy-of-db11a25 \
  apps/dayline/evidence/layout/capture/measure.sh
```

These are its steps as run from this folder, `apps/dayline/evidence/layout`, with `S=../../../../skills/env/skills/gui-layout-compare/scripts`:

```sh
# Step 2, references: the saved Google News pages (kept outside the repository), then blur and drop local paths
python3 $S/layout_facts.py reference.json --width 1360 --height 900 --shots shots-ref \
  section=file:///path/to/section.mhtml full-coverage=file:///path/to/full-coverage.mhtml save-menu=file:///path/to/save-menu.mhtml
python3 capture/prepare_reference.py reference.json /path/to/mhtml-folder capture/blur-regions.json

# Step 2, Dayline (writes hosts.json outside the repository: its links open a session)
node capture/dayline-hosts.cjs /path/outside/hosts.json 4400 4401 &
python3 $S/layout_facts.py candidate.json --width 1360 --height 900 --shots shots-app --first "<run A access link>" \
  section="http://127.0.0.1:4400/#/front/local" full-coverage="http://127.0.0.1:4400/#/story/gulls-owls" \
  save-menu="http://127.0.0.1:4400/#/front/local" --click "save-menu=More actions for “Valley libraries"
# sports/candidate.json: the same, from sports/, with #/front/sports and --click "save-menu=More actions for “Ortega"

# Step 3
python3 $S/layout_compare.py reference.json candidate.json --title "Dayline and Google News" > layout-compare.txt
python3 $S/layout_compare.py reference.json before/candidate.json --title "Dayline before this round and Google News" --no-report > before/layout-compare.txt
python3 $S/layout_compare.py reference.json sports/candidate.json --title "Dayline's Sports front page and Google News (context)" --no-report > sports/layout-compare.txt
```

**Before:** package `69c0e26` was measured in the same states, from `before/`, on Hosts started by `capture/dayline-hosts.cjs` from an archive of the branch at `db11a25`. That archive holds package `69c0e26` and the Web Host of `main` `a53babc`. Its routes (that package had no edition menu):
- `section`: `#/front/local`;
- `full-coverage`: `#/story/gulls-owls/gulls-recap-1`, the story group with an edition open in its reading pane;
- `save-menu`: `#/front/local/library-1`, the same lead edition open in the reading pane, with its "Save to reading list" button.

**Reproducing.**
- **Step 3 alone:** re-running it from this folder rebuilds the three `layout-compare.txt` files byte for byte. It also rebuilds `report/`, identical except for the time on the report's "built" line.
- **All of `capture/measure.sh`,** run in a fresh copy of the repository:
  - **Byte for byte:** every facts file, `capture/blur-regions.json`, the three blurred Google News pictures and the three `layout-compare.txt` files.
  - **Dayline's pictures:** they matched except the two `save-menu` pictures (Valley and Sports), which differed visibly in a small area inside one picture each: about 215×29 px in a scene picture and 18×18 px in an outlet mark. No fact changed.
  - **The report:** it differed only in its build time.
- **Picture paths:** every `shot` path in the four facts files resolves inside this folder (`shots-ref/`, `shots-app/`, `before/shots/`, `sports/shots/`).

## Files

- `reference.json`, `candidate.json`: the measured facts of Google News's pages and of Dayline at `4c51787`, in pair order, with their pictures in `shots-ref/` (blurred) and `shots-app/`. They are enough to rerun step 3.
- `layout-compare.txt`: step 3's output, with every structure table.
- `report/`: the report page and copies of its pictures.
- `before/`: `candidate.json`, `shots/` and `layout-compare.txt`, the facts, pictures and scores of package `69c0e26` against the same references.
- `sports/`: `candidate.json`, `shots/` and `layout-compare.txt`, Dayline's Sports front page at `4c51787` in the same pairs, kept as context.
- `capture/`:
  - `measure.sh`: the whole run;
  - `dayline-hosts.cjs`: starts the runs;
  - `prepare_reference.py`: blurs and removes local paths;
  - `blur-regions.json`: what was blurred.

**Not kept:** `hosts.json`, whose access links open a session, and the saved Google News files.
