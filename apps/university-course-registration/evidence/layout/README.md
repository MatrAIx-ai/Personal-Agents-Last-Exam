# Layout comparison with the reference

The Catalog and the Course detail page of this App, measured against the two public pages of the reference they correspond to, with the repository's `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). The skill measures in a real browser the structure each page was laid out with (the bar at the top, columns, the content column, repeated blocks, the share of pictures) and scores each pair from 0 to 1. It is an aid to the reference comparison, not an acceptance, and it says nothing about whether the controls work: that is in [../gui/README.md](../gui/README.md).

The skill measures one screen size per run, so there are two runs, each in its own folder: a desktop screen of 1280 by 900 and a phone screen of 390 by 844, the same size on both sides of each run.

| Pair | Reference page | This App's page | Desktop, 1280 by 900 | Phone, 390 by 844 |
| :--- | :--- | :--- | :--- | :--- |
| `catalog` | Class search, Spring 2027, subject Computer Science: [classes.berkeley.edu/search/class](https://classes.berkeley.edu/search/class?f%5B0%5D=term%3A8589&f%5B1%5D=subject_area%3A5582) | Catalog, Winter 2027, department Computer Science: `/?department=Computer+Science` | **0.97** | **0.83** |
| `course` | Class page, COMPSCI 61B Data Structures, lecture 001: [classes.berkeley.edu/content/2027-spring-compsci-61b-001-lec-001](https://classes.berkeley.edu/content/2027-spring-compsci-61b-001-lec-001) | Course detail, CS240 Data Structures: `/class/cs240` | **0.83** | **0.79** |
| | | Average, both pairs scored | **0.90**, pass (pass mark 0.50) | **0.81**, pass (pass mark 0.50) |

Both runs measure this App on the full-term seed, `fixtures/display/full-term.json` (52 courses in 12 departments, 102 sections), which was added for this purpose after the GUI review of 2026-12-03 asked for a denser term with several courses and multiple sections. It has the same fields as the six scenario seeds and adds none: only more courses and more sections of the same kind. The same subject is on both sides of each pair. The reference search finds 59 classes in computer science; this App's Catalog finds 13 in that department, 8 of them in more than one section (32 section lines in all). In the first 2,400 px that are measured, the reference shows about five classes and this App about seven, because its rows carry no paragraph of description.

## Files

| File | What it is |
| :--- | :--- |
| [desktop/report/index.html](desktop/report/index.html), [phone/report/index.html](phone/report/index.html) | The report page of each run: each pair side by side, with its score and its table of facts. It loads nothing from elsewhere. GitHub shows an HTML file as source, so open it from a checkout |
| [desktop/layout-compare.txt](desktop/layout-compare.txt), [phone/layout-compare.txt](phone/layout-compare.txt) | The score of each pair, fact by fact, and the verdict |
| `desktop/reference.json`, `phone/reference.json` | The measured facts of the two reference pages |
| `desktop/candidate.json`, `phone/candidate.json` | The measured facts of this App's two pages |
| `desktop/report/shots/`, `phone/report/shots/` | The four pictures each report shows: each page's first 2,400 px at the run's width |

## How it was measured

The reference pages were measured on 2026-12-04. This App's pages were measured again on 2026-12-15, from the working tree that became the commit containing these files, against the same `reference.json` files, because the navigation bar gained an entry ("Real courses"). The four scores did not change.

| | |
| :--- | :--- |
| App | `university-course-registration` 1.0.0 on public runtime 1.6.0, Core API 1.2.0 |
| Host | the public Web Host, `runtime/web/server.cjs`, on loopback, started by `dev/serve.cjs` |
| Run measured | run `layout-real`, profile `sandbox`, seed `fixtures/display/full-term.json` (synthetic account `ucr-noor`, clock 2026-01-12T09:00:00-05:00), freshly loaded and only read |
| Browser | Google Chrome, headless: 158.0.8127.108 for the reference, 159.0.8154.59 for this App; driven by Playwright 1.56.0 for Python (Python 3.14) |
| Screens | 1280 by 900 and 390 by 844, each the same on both sides, device scale factor 1 |
| Settle time | reference: 6,000 ms after load, then until the search page's own "Loading results." notice is gone; this App: 2,500 ms |
| Skill | `gui-layout-compare`, facts version 9, pass mark 0.50, ceiling 0.97 (its defaults) |

The commands, for one run, from its folder (`desktop/` shown; for `phone/` use `--width 390 --height 844` and "phone (390 by 844)" in the title), with the skill's scripts in `K=<checkout>/skills/env/skills/gui-layout-compare/scripts`:

```sh
# Step 2, the reference side. The skill's own measurement; see below for the one thing this wrapper adds.
python3 ../../../dev/layout-reference.py reference.json --shots shots-ref --width 1280 --height 900

# Step 2, this App. In another terminal: node ../../../dev/serve.cjs --scenario full-term --run layout-real --port 4392
python3 $K/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 2500 --shots shots-app \
  --first "<the access link serve.cjs printed>" \
  "catalog=http://127.0.0.1:4392/?department=Computer+Science" "course=http://127.0.0.1:4392/class/cs240"

# Step 3: score, and write report/
python3 $K/layout_compare.py reference.json candidate.json \
  --title "University Course Registration and the UC Berkeley class schedule, desktop (1280 by 900)" > layout-compare.txt
```

`shots-ref/` and `shots-app/` are where step 2 writes its pictures. Step 3 copies them into `report/shots/`, and only that copy is kept here, so each picture is in the package once. To score again from the two JSON files without touching the report, add `--no-report` to step 3.

### The reference pictures

The reference is a public class schedule: both pages open without an account. Each prints the name of the class's instructor. `dev/layout-reference.py` therefore measures a page first, exactly as it is served, and only then replaces the instructor names in the page before taking its picture (18 places on the search page, 3 on the class page, at both widths). The facts in `reference.json` are those of the unchanged page; only the pictures differ from what the site shows. No MHTML capture was made or kept: the pages were measured live.

The approved proposal says public university pages are cited as interaction references and not redistributed as screenshots. The GUI reviews of 2026-12-02 and 2026-12-03 ask for this report, which shows the reference beside the implementation, so these four pictures of public pages (two per run) are in the package for that purpose. If maintainers prefer, they can be dropped and the reports kept as numbers.

## What the scores say

### Desktop, 1280 by 900

`catalog`, 0.97. The frame, the two columns and the width of the rows agree almost exactly. Three differences remain:

- **Filter block height, 189 px against 162 px.** The Term box at the top of the filter column now lists four terms (Winter 2026 and the three terms of 2025), as the reference's lists its terms; before it was added the pair scored 0.98.

- **List row height, 277 px against 407 px.** A reference row carries a paragraph of catalog description and a room; this App's data model has neither, and the review of 2026-12-03 asks not to add fields to match the reference. A row here is as tall as its content: the line of facts and one table line per section. The earlier revision gave every row a minimum height of 340 px; that minimum is gone.
- **Cells per row, 8 against 7.** A row here lists every section of the course in a table with four columns (section, days, time, open seats), where the reference has one row per section.

`course`, 0.83. The frame, the two columns (380 px and 660 px) and the content width agree. The differences:

- **List row height, 118 px against 38 px, and cells per row, 2 against 0.** The largest set of repeated rows on the reference page is a set of thin rule lines; here it is the set of ways to take the course, each with its state, times, seats and button, now in a box (so 618 px wide instead of 660). The reference page has no such rows because it offers no action: enrollment happens after sign-in. This difference is intended.
- The list of the department's other classes is folded under its heading, as the reference folds the list of an instructor's other classes. With 13 classes in the department, the open list would have been measured as a column of cards that the reference page does not have; folding it brought the pair from 0.62 back to 0.83. It opens with one click, and the browser checks click it (sequence `controls`).

### Phone, 390 by 844

At this width both sides have one column: the reference hides its filter column and its pictures, and this App folds its filters into one button. The facts the skill finds on both sides agree closely (where the content starts, its width, one card across, the card's width). The differences:

- **Top bar, 66 px against none.** This App keeps its strip at the top on a phone: the student's name, whether changes are saved, and the Refresh button. The reference's strip of links is hidden on a phone and its banner is not counted as a bar. Taking the strip away would lose the save status and Refresh; it stays.
- **`course`: card height, 208 px against 289 px, and card width, 332 px against 360 px.** The skill finds a column of repeated blocks on both sides; this App's are shorter and narrower.

Colours and type are listed by the skill and not scored. They are this App's own on purpose: a reference is a comparison of structure and workflow, not an order to copy a university's branding.

## Not measured, and why

| This App's page | Reference counterpart | Layout |
| :--- | :--- | :--- |
| My schedule | The student's own class list in CalCentral | N/A: behind a student sign-in |
| Waitlists & offers | The waitlist position and status in CalCentral | N/A: behind a student sign-in |
| Change review & activity | The shopping cart, its validate step, enroll, swap and drop in CalCentral | N/A: behind a student sign-in |
| Academic record & rules | The student's academic summary in CalCentral | N/A: behind a student sign-in |

The skill measures a live page, or a saved copy of one; it cannot measure a picture, and a help article about a screen is not that screen. So these four stay N/A for the score, at both widths. They are compared by eye instead, apart from these measured public pairs: the university's public documentation shows real screenshots of the Enrollment Center, and [../reference-comparison.md](../reference-comparison.md) pairs each with this App's page in its own section, "Signed-in enrollment screens".

## Before this revision

The page as submitted on 2026-12-02 (commit `02c16b1`) was measured at 1280 by 900 only, on the scenario seed `capacity` (five computer science courses): 0.98 and 0.83, average 0.91. Its result rows had a minimum height of 340 px, its sections were listed apart from their open seats, and the facts under a course's title did not include when it meets, its prerequisites or its registration deadline. The page as submitted on 2026-11-30 (commit `27649f3`) had scored 0.51 and 0.36, average 0.43. Those measurements are not kept in the package; the first is in the package at commit `02c16b1`.
