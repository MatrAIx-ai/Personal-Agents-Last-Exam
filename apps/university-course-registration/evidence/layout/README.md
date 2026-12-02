# Layout comparison with the reference

The Catalog and the Course detail page of this App, measured against the two public pages of the reference they correspond to, with the repository's `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). The skill measures in a real browser the structure each page was laid out with (the bar at the top, columns, the content column, repeated blocks, the share of pictures) and scores each pair from 0 to 1. It is an aid to the reference comparison, not an acceptance, and it says nothing about whether the controls work: that is in [../gui/README.md](../gui/README.md).

| Pair | Reference page | This App's page | Score |
| :--- | :--- | :--- | :--- |
| `catalog` | Class search, Spring 2027, subject Computer Science: [classes.berkeley.edu/search/class](https://classes.berkeley.edu/search/class?f%5B0%5D=term%3A8589&f%5B1%5D=subject_area%3A5582) | Catalog, Winter 2027, department Computer Science: `/?department=Computer+Science` | **0.98** |
| `course` | Class page, COMPSCI 61B Data Structures, lecture 001: [classes.berkeley.edu/content/2027-spring-compsci-61b-001-lec-001](https://classes.berkeley.edu/content/2027-spring-compsci-61b-001-lec-001) | Course detail, CS240 Data Structures: `/class/cs240` | **0.83** |
| | | Average, both pairs scored | **0.91**, pass (pass mark 0.50) |

The same subject is on both sides (computer science classes of one term; the data structures class), and the search shows a comparable number of classes in the first 2,400 px that are measured: about five rows on the reference, five here. The totals differ: the reference search finds 59 classes, and the seed measured here holds five computer science courses, all on one page; the page has no pager.

## Files

| File | What it is |
| :--- | :--- |
| [reference.json](reference.json) | The measured facts of the two reference pages |
| [candidate.json](candidate.json) | The measured facts of this App's two pages |
| [layout-compare.txt](layout-compare.txt) | The score of each pair, fact by fact, and the verdict |
| [report/index.html](report/index.html) | The report page: each pair side by side, with its score and its table of facts. It loads nothing from elsewhere. GitHub shows an HTML file as source, so open it from a checkout |
| `report/shots/` | The four pictures the report shows: each page's first 2,400 px at 1280 px wide |

## How it was measured

Measured on 2026-12-02, from the commit that contains these files.

| | |
| :--- | :--- |
| App | `university-course-registration` 1.0.0 on public runtime 1.6.0, Core API 1.2.0 |
| Host | the public Web Host, `runtime/web/server.cjs`, on loopback, started by `dev/serve.cjs` |
| Run measured | run `serve-capacity`, profile `sandbox`, scenario seed `fixtures/scenarios/capacity.json` (synthetic account `ucr-ife`, clock 2027-01-11T09:00:00-05:00), freshly loaded and unchanged |
| Browser | Google Chrome 158.0.8127.107, headless, driven by Playwright 1.56.0 for Python (Python 3.14.3) |
| Viewport | 1280 by 900 on both sides, device scale factor 1 |
| Settle time | reference: 6,000 ms after load, then until the search page's own "Loading results." notice is gone; this App: 2,500 ms |
| Skill | `gui-layout-compare`, facts version 9, pass mark 0.50, ceiling 0.97 (its defaults) |

The commands, from this directory, with the skill's scripts in `K=<checkout>/skills/env/skills/gui-layout-compare/scripts`:

```sh
# Step 2, the reference side. The skill's own measurement; see below for the one thing this wrapper adds.
python3 ../../dev/layout-reference.py reference.json --shots shots-ref

# Step 2, this App. In another terminal: node ../../dev/serve.cjs --scenario capacity --port 4392
python3 $K/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 2500 --shots shots-app \
  --first "<the access link serve.cjs printed>" \
  "catalog=http://127.0.0.1:4392/?department=Computer+Science" "course=http://127.0.0.1:4392/class/cs240"

# Step 3: score, and write report/
python3 $K/layout_compare.py reference.json candidate.json \
  --title "University Course Registration and the UC Berkeley class schedule" > layout-compare.txt
```

`shots-ref/` and `shots-app/` are where step 2 writes its pictures. Step 3 copies them into `report/shots/`, and only that copy is kept here, so each picture is in the package once. To score again from the two JSON files without touching the report, add `--no-report` to step 3.

### The reference pictures

The reference is a public class schedule: both pages open without an account. Each prints the name of the class's instructor. `dev/layout-reference.py` therefore measures a page first, exactly as it is served, and only then replaces the instructor names in the page before taking its picture (18 places on the search page, 3 on the class page). The facts in `reference.json` are those of the unchanged page; only the pictures differ from what the site shows. No MHTML capture was made or kept: the pages were measured live.

The approved proposal says public university pages are cited as interaction references and not redistributed as screenshots. The GUI review of 2026-12-02 asks for this report, which shows the reference beside the implementation, so these two pictures of public pages are in the package for that purpose and nowhere else in it. If maintainers prefer, they can be dropped and the report kept as numbers.

## What the scores say

`catalog`, 0.98. The frame, the two columns, the filter blocks and the row width agree almost exactly. Two differences remain:

- **List row height, 340 px against 407 px.** A reference row carries a paragraph of catalog description and a room; this App's data model has neither, so a row is shorter. The 340 px is a minimum the stylesheet sets on wide screens (`.result{min-height:340px}` in `gui/site/site.css`): the height of a course with three sections, so that every row is as tall as the tallest. Left to their content, the five measured rows are 340, 290, 290, 290 and 315 px, and a course with one section has empty space under its button, where the reference prints its description. The pass does not rest on this: at 290 px this fact would agree 71% instead of 84%, and the page would score 0.97 (worked out from the table in `layout-compare.txt`, not measured again).
- **Cells per row, 9 against 7.** A row here lists every section of the course with its days and hours, where the reference has one row per section.

`course`, 0.83. The frame, the two columns (380 px and 660 px) and the content width agree. The differences:

- **List row height, 97 px against 38 px, and cells per row, 3 against 0.** The largest set of repeated rows on the reference page is a set of thin rule lines; here it is the set of enrollment options, each with its times, its state and its button. The reference page has no such rows because it offers no action: enrollment happens after sign-in. This difference is intended.
- **Picture share, 8% against 9%.** The reference draws its reserved seats as a chart; this page draws the seats of each section as a chart of about the same size.

Colours and type are listed by the skill and not scored. They are this App's own on purpose: a reference is a comparison of structure and workflow, not an order to copy a university's branding.

## Not measured, and why

| This App's page | Reference counterpart | Layout |
| :--- | :--- | :--- |
| My schedule | The student's own class list in CalCentral | N/A: behind a student sign-in |
| Waitlists & offers | The waitlist position and status in CalCentral | N/A: behind a student sign-in |
| Change review & activity | The shopping cart, its validate step, enroll, swap and drop in CalCentral | N/A: behind a student sign-in |
| Academic record & rules | The student's academic summary in CalCentral | N/A: behind a student sign-in |

The skill measures a live page, or a saved copy of one; it cannot measure a picture, and a help article about a screen is not that screen. So these four stay N/A for the score. They are not left without a reference, though: the university's public documentation shows real screenshots of the Enrollment Center (review and submit, the success and drop messages, "View My Classes", the waitlist position, the swap steps), and [../reference-comparison.md](../reference-comparison.md) pairs each with this App's page and says what is alike and what differs. The text job aids ("How to Enroll", "How Waitlists Work", "Enrollment Errors Messages") are compared in words there too.

## Before this revision

The page as submitted on 2026-11-30 (commit `27649f3`) was measured the same way on 2026-12-02, on the default seed (its Catalog view and its Course detail view), and scored against the reference measurements above: 0.51 and 0.36, average 0.43, below the pass mark. It had a navigation column on the left edge where the reference has none, no bar at the top, list rows 63 px high and no pictures. Those two measurements are not kept in the package.
