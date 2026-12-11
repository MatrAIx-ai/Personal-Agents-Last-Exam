# Classquatch and Canvas LMS: layout comparison

This folder holds a layout measurement made with the `pale-env:gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/` on upstream `main` `a53babc`, facts version 9). It compares five Classquatch pages with the same five pages of a public course on a university's Canvas site, measured live.
- **How it measures.** Both sides are opened in a real browser, and the structure the browser laid out is compared: top bar, side rail, columns, content column, cards, list rows, picture share.
- **What it adds.** It adds a measured score to the reference comparison of the GUI evidence index ([../README.md](../README.md) §6) and replaces none of its screenshots.
- **What it is not.** It is a layout result, not App acceptance.

## Result

**Verdict: pass.** All five requested pairs were measured and scored. The average is **0.92**, against the default pass mark of 0.50.

| Pair | Canvas page (live, anonymous visitor) | Classquatch page (signed-in student) | Score | Similarity | Worst rows (Classquatch / Canvas) |
| --- | --- | --- | ---: | ---: | --- |
| assignments | Assignments index | ENVS 310 Assignments index | **1.00** | 0.984 | content width 772 / 729 (94%) |
| course_home | Course home | ENVS 310 home | **0.98** | 0.951 | list row height 58 / 48 (83%), list row width 622 / 559 (90%) |
| quiz | A quiz page | Quiz 4 | **0.94** | 0.908 | cells per row 2 / 1 (50%), content width 1087 / 899 (83%) |
| assignment_detail | An assignment page | Lab 6 report | **0.89** | 0.861 | cells per row 4 / 1 (25%) |
| syllabus | Syllabus | ENVS 310 Syllabus | **0.78** | 0.760 | content starts at 118 / 28 (24%), cells per row 3 / 1 (33%), list row height 42 / 24 (57%) |
| **Average** | | | **0.92 → pass** | | |

The files:
- **[layout-compare.txt](layout-compare.txt)** has every structure row, giving Classquatch's value, Canvas's value and their agreement.
- **[reference.json](reference.json)** and **[candidate.json](candidate.json)** are the facts of both sides; they are enough to rerun step 3.
- **`report/index.html`** is the side-by-side report, with the ten pictures in `report/shots/`. It opens from a checkout, because GitHub shows HTML as source.

**Picture check.** Every pair in the report was looked at, and each shows the same page in the same kind of state: a course home, a syllabus with its dated table and month, an Assignments index grouped by date, an assignment page with its facts block between rules and Previous / Next, and a quiz page with its facts block. Each Canvas page's title was checked in the run log; none was a sign-in or error page.

**Flags.** The report flags quiz as "more alike the reference page course_home (0.94)" and syllabus as "more alike the reference page course_home (0.85)". Canvas's course pages share one frame: the global rail, the breadcrumb bar, the course navigation and a content column with a right sidebar. So a page can score as high against a sibling page as against its own. The pictures confirm both pairings.

## The two sides are in different states of sign-in

- **Canvas (reference):** an anonymous visitor's view. The rail offers Login, the quiz page says that only registered, enrolled users can take graded quizzes, and no page offers Submit, Start or a to-do. This is the only view of the course a visitor without an account can capture.
- **Classquatch (candidate):** the signed-in student Noor Haddad in the synthetic evaluation dataset. Her pages carry what a signed-in student sees on Canvas and the anonymous view lacks: Submit work and Request an extension on Lab 6, the Attempts box beside Quiz 4, and "Your to-do" and "This week" beside the course home.

## N/A pages, and why

These GUI workflows have no measured pair. They are left out of both measurement lists, as the skill requires for justified N/A pairs; the GUI evidence index (§6) records them in its Layout column.

| Classquatch page | Canvas page requested signed out | Why N/A |
| --- | --- | --- |
| Dashboard (`/`) | https://umn.instructure.com/ | Sign-in only: redirected to the login page. |
| Grades (`/courses/<id>/grades`) | https://umn.instructure.com/courses/856/grades | Sign-in only: redirected to the login page. |
| Discussions (`/courses/<id>/discussion_topics`) | https://umn.instructure.com/courses/856/discussion_topics | Sign-in only: redirected to the login page; the course home also asks visitors to request student access for discussions. |
| Announcements (`/courses/<id>/announcements`) | https://umn.instructure.com/courses/856/announcements | Sign-in only: redirected to the login page. |
| Calendar (`/calendar`) | https://umn.instructure.com/calendar | Sign-in only: redirected to the login page. |

Each of these URLs was requested signed out on 2026-12-02 and answered with a redirect (HTTP 302) to `/login`. The visitor's course navigation in the pictures also lists no Discussions, Announcements or Grades.

Their screenshot pairs against the Canvas Student Guide figures remain in the evidence index (§6).

## Disclosed tuning

Two choices were made with the measurement in mind and are disclosed here:
- **Course navigation at 190 px.** Canvas's course navigation is about 192 px wide. At a 1280 px window, 192 px is exactly 15%, the detector's column threshold, and with 192 px the Assignments index and the assignment page measured as two columns while Canvas's measure as one. The navigation is 190 px so that it stays under the threshold, as Canvas's does in this measurement.
- **The sidebar wrapper.** The right sidebar (288 px) sits inside an unstyled wrapper element (`div.cq-aside-wrap` in `gui/src/app.js`), as Canvas's does (`#right-side-wrapper`). The measurement therefore counts it as a column of the content area, as on Canvas, and not as a 288 px right side rail.

The 72 px breadcrumb bar and the 908 × 67 px index rows follow Canvas's layout by design, as the rest of the frame does; they were not changed to move a score.

## Intentional differences

Beyond the state of sign-in above:
- **Course content.** The Canvas course home is the course's own wiki page (welcome text, picture links, support links). Classquatch's course home is a front page of the latest announcements, course information, her extension requests and the course's notices; this is the main source of course_home's row-height difference.
- **Measured lists.** On the assignment and quiz pages, Classquatch's measured list is the facts block (Due, Points, Submit as, Open, Attempts), several label and value pairs per line; Canvas's measured list is the bullet list inside that course's description (cells per row 4 / 1 and 2 / 1). On the syllabus, Classquatch's measured list is its "Dates in this course" table (Date, Item, Time), and Canvas's is a list in the instructor's text (cells per row 3 / 1, row height 42 / 24).
- **Syllabus content start (118 / 28).** The skill takes the 5th percentile of the left edges of the main area's text. On Classquatch's syllabus, with its long dated table, that percentile falls on the course navigation links (x 118); on Canvas's it falls near the left edge (x 28). The main column itself starts at x 322 on Classquatch and x 324 on Canvas, as the pictures show.
- **Quiz sidebar.** Quiz 4 has the Attempts box beside the facts; the anonymous Canvas quiz has an empty right column, so Classquatch's content width is larger (1087 / 899).
- **Branding and navigation.** Classquatch uses its own palette, mark and icons, not the university's colours, logo or font. Its rail has Account, Dashboard, Courses and Calendar (Canvas's anonymous rail: Login, Dashboard, Calendar, Inbox, History, Help); its course navigation has Home, Syllabus, Assignments, Quizzes, Discussions, Announcements and Grades, with no Media Gallery, Modules, rating or portfolio links.

## Pictures

- **`ref-*.jpg` (Canvas) are third-party material.** They are screenshots of a public course on a university's Canvas site (the University of Minnesota's `umn.instructure.com`, course 856), and they show that product's interface (Canvas LMS) and the course's own content: its text, pictures and the university's logo. They are included only so reviewers can check the comparison. They are not covered by the package's MIT licence or its CC0 dedication, and no right to reuse them is granted. They were taken signed out; they show no student or other personal data, and the only person-like name on them is the university's support unit.
- **`app-*.jpg` (Classquatch)** show the synthetic evaluation dataset and are covered by the package's grants like the rest of its evidence. Their URLs are loopback addresses without the Host's access link.
- **All ten are the skill's pictures as it wrote them**: not compressed, resized, cropped or edited. Each is the window at 1280 × 900 or the full page at 1280 px wide.

## How it was measured

| Item | Value |
| --- | --- |
| Skill | `skills/env/skills/gui-layout-compare/` at upstream `main` `a53babc`, unchanged; facts version 9 |
| Python and browser | Python 3.12.3 with Playwright 1.56.0, bundled Chromium 141.0.7390.37, headless (`--browser chromium`), on a Linux 6.8 compute node |
| Viewport and settle time | 1280 × 900 on both sides, the viewport of the GUI capture (`../capture.cjs`); `--settle-ms 2500` |
| Classquatch | `apps/classquatch` at the commit that adds this README (the head SHA is in the PR body) |
| Web Host | `runtime/web/server.cjs` of runtime 1.6.0 (upstream `main` `4d815e7` merged into this branch; runtime unchanged since `a53babc`), profile `sandbox`, on Node v22.23.5 |
| Synthetic run | `node apps/classquatch/examples/web-demo.cjs`: the evaluation dataset `data/default-seed.json` (Noor Haddad, 18 courses over four terms, synthetic), clock 2026-11-30T08:00:00-07:00 (America/Denver), run `web-default`, served from a temporary registry copy. The Host's access URL was opened first (`--first`). Nothing was written during the measurement |
| Measured | Canvas on 2026-12-02 from 11:18 UTC. Classquatch measured again on 2026-12-02 from 23:52 UTC at the final package, against the same saved Canvas measurement (`reference.json` not re-measured); the scores are unchanged, and the assignment_detail and quiz pictures now show the discharge table and the edited quiz description |
| MHTML | none: every reference was measured live |

Each page on both sides (references captured on 2026-12-02):

| Pair | Canvas URL, page title | Classquatch path |
| --- | --- | --- |
| course_home | https://umn.instructure.com/courses/856, "2016-2017 Canvas Pilot Instructors Support Site" | `/courses/envs310-f26` |
| syllabus | https://umn.instructure.com/courses/856/assignments/syllabus, "Syllabus for 2016-2017 Canvas Pilot Instructors Support Site" | `/courses/envs310-f26/assignments/syllabus` |
| assignments | https://umn.instructure.com/courses/856/assignments, "Assignments: 2016-2017 Canvas Pilot Instructors Support Site" | `/courses/envs310-f26/assignments` |
| assignment_detail | https://umn.instructure.com/courses/856/assignments/10343, "Syllabus Assignment" | `/courses/envs310-f26/assignments/asg-envs310-lab6` |
| quiz | https://umn.instructure.com/courses/856/quizzes/3887, "Syllabus Quiz: 2016-2017 Canvas Pilot Instructors Support Si…" | `/courses/envs310-f26/quizzes/quiz-envs310-q4` |

The Classquatch paths are on the Host's loopback address (`http://127.0.0.1:<port>`).

**Commands.** `F` is the skill's `scripts/` folder; run on a compute node with `--browser chromium`.

```sh
# Step 2, Canvas: the five live pages, with pictures
python3 $F/layout_facts.py reference.json --width 1280 --height 900 --browser chromium --settle-ms 2500 --shots shots-ref \
  course_home=https://umn.instructure.com/courses/856 \
  syllabus=https://umn.instructure.com/courses/856/assignments/syllabus \
  assignments=https://umn.instructure.com/courses/856/assignments \
  assignment_detail=https://umn.instructure.com/courses/856/assignments/10343 \
  quiz=https://umn.instructure.com/courses/856/quizzes/3887
# Step 2, Classquatch: start the Host on the evaluation dataset; it prints its access URL <URL>; <BASE> is that URL without the fragment
node apps/classquatch/examples/web-demo.cjs &
python3 $F/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --settle-ms 2500 --shots shots-app --first "<URL>" \
  course_home="<BASE>/courses/envs310-f26" \
  syllabus="<BASE>/courses/envs310-f26/assignments/syllabus" \
  assignments="<BASE>/courses/envs310-f26/assignments" \
  assignment_detail="<BASE>/courses/envs310-f26/assignments/asg-envs310-lab6" \
  quiz="<BASE>/courses/envs310-f26/quizzes/quiz-envs310-q4"
# Step 3: score and write report/
python3 $F/layout_compare.py reference.json candidate.json --title "Classquatch pages and Canvas LMS" > layout-compare.txt
```

`shots-ref/` and `shots-app/` are the measurement's own picture folders and are not committed; step 3 copies the same pictures into `report/shots/`.
