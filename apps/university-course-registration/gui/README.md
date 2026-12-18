# University Course Registration: Web pages

This App's business interface is a small website: the class schedule of one university for the term open for registration, Winter 2026, with the student's earlier terms to look back at, and the signed-in student's registration.

| File | What it is |
| :--- | :--- |
| `site/index.html` | The page |
| `site/site.css` | Its stylesheet |
| `site/art/*.png` | The picture shown beside each class, one per department; drawn by `dev/generate-artwork.cjs` from nothing but the department's name |
| `site/favicon.ico` | The site's icon, drawn by the same script. A browser asks for one by itself; with it, no request the page causes fails |
| `src/app.js` | The controller: it reads and writes through the Agent MCP tools and draws every view |
| `src/view.js` | The compatible reviewer renderer; the business pages do not use it |

The public Web Host (`runtime/web/server.cjs`) serves them on loopback and forwards only the Agent MCP tools the current permission profile allows. `contribution/gui.json` names `site/` as the one folder the Host publishes and asks it to serve the page at every view's address. Nothing else of the package is served.

From the repository root:

```sh
node runtime/web/server.cjs --app university-course-registration --registry apps/university-course-registration/registry.local.json --run web-demo --state-dir <state-dir> --profile sandbox
```

Open the access link the Host prints. The Host needs Node.js 18 or later and no package installation. A new run starts from the default seed with the chosen profile; starting the Host on an existing run never resets it or changes its profile. Use `--profile scenario` on a fresh run for a read-only site. Seeds, resets, events and the clock stay on the separate Infra MCP connection: the pages have no route to them.

`node dev/serve.cjs --scenario capacity` (from the package directory) does the same on a scenario seed with 21 courses, which it first loads through Infra into a new run. `node dev/serve.cjs --scenario full-term` loads the full term instead: 52 courses and 102 sections in `fixtures/display/`, the seed the layout is measured on, with a student who holds four courses.

## Try it by hand

With the default seed (the student is Noor Haddad, enrolled in MATH221 and STAT210, on the waitlist for CS240):

1. **Find and enroll.** In the Catalog type `history` in the search box and press **Search**. In the HIST105 row click **View course details**, then **Enroll in LEC 1**. Change review shows the schedule and credits after the change. Click **Confirm**. The page says "You are enrolled in HIST105 LEC 1" with a confirmation number; reload the page and HIST105 is still in My schedule.
2. **A refusal.** Back in the Catalog open ECON101, then **Enroll in LEC 1**. The review says "Time conflict" and names the two classes; there is no Confirm button. Click **Close**.
3. **Filters.** In the Catalog tick **Open** in the filter column: PSYC100 (full) and PHYS150 (its only lab is full) leave the list. The address now ends in `?open=1`; reload, or press back.
4. **A waitlist.** Open PSYC100, click **Join waitlist for LEC 1**, then **Confirm**. Waitlists & offers now lists it with your position; **Leave waitlist** takes you off again.
5. **Withdraw.** In My schedule click HIST105, then **Withdraw from HIST105**, then **Confirm**.
6. **An earlier term.** In the term switch at the top click **Fall 2025**: the Catalog shows that term's classes, each section Closed, with no button to enroll. Open CS240: Noor enrolled in it that term and withdrew in the first week. Click **Winter 2025** and then **My schedule**: the two courses she completed, with their grades. Click **Back to Winter 2026**: My schedule is as you left it.

A seat offer and a class-time change come from outside the pages, through Infra events; `tests/browser.walkthrough.cjs` applies them, and the sequences in [../evidence/gui/README.md](../evidence/gui/README.md) show each step.

## The six views

The pages show the same ledger an MCP client sees, for the same run and state directory. They store nothing in the browser: the address says which view is open, and Refresh reads the App again.

| View | Address | Reads | What it is for |
| :--- | :--- | :--- | :--- |
| Catalog | `/`, with the search in the query, for example `/?q=history&open=1` | `catalog.search` | Finding a course. A column of filters (department, open seats, days, credits, format, the student's own registration) beside the classes found; each row has the course's picture, a line of credits, format and prerequisites, and one table of its sections with days, time and open seats, the same four columns on every row. On a small screen the filters fold into one button that says how many are on. A row offers no change; "View course details" leads on. |
| Course detail | `/class/<course code>` | `course.get`, `record.get` | One course. A narrow column: the title and the department, then when each section meets, credits and format, each prerequisite with whether it is completed, and the registration deadline; then the enrollment totals, open seats first; then the other classes of the department, folded under their heading. A wide column, first and boxed: where the student stands, in one sentence; each way of taking the course (a lecture, or a lecture with a lab) with what stands in its way, its times, its seats and the one button for it (enroll, join the waitlist, swap to it, or wait to swap while keeping the place); taking it in place of a course held elsewhere; the sections with their seats, as lines and as a chart; prerequisites with whether each is completed, the registration deadline and the credits in use. |
| My schedule | `/schedule`, `/schedule/<course code>` | `schedule.get` | Enrollments and meeting times, credits, a time conflict with the university's change that caused it, pending swaps. Offers swaps to other sections of the same course, and withdrawal. |
| Waitlists & offers | `/waitlists`, `/waitlists/<course code>` | `waitlist.list` | Own entries with position, what each still waits for and what holds it back; a seat offer with its deadline, at the top, with its two answers. Offers accepting or declining an offer and leaving a waitlist. |
| Academic record & rules | `/record` | `record.get` | The student, the completed courses with term and grade, credits this term against the limit, the term calendar, and every rule of the policy record in words. Read-only. |
| Change review & activity | `/changes` | `change.preview`, `activity.list` | The one proposed change, with what the App says would follow, to confirm or cancel; the result of the last confirmed change; and the list of the changes the student made and the notices they were sent, newest first. |

## Earlier terms

A term switch at the top of every page lists the terms `record.get` returns: Winter 2026, open for registration, then Fall, Summer and Winter 2025, which have ended. The Catalog's filter column has the same choice in its Term box. Choosing an earlier term adds `?term=<term ID>` to the address and shows the Catalog, a course page, My schedule or Change review & activity for that term, read with `term_id` through `catalog.search`, `course.get`, `schedule.get` and `activity.list`: the term as it stood when it closed. A note at the top says so and links back to Winter 2026.

In an earlier term the page offers no change. A section says Closed instead of its open seats; a course page marks every option Registration closed and lists what the student did about the course that term; My schedule lists the courses the student completed then, with the grade the academic record gives each; Change review & activity lists that term's changes and notices. The filters for open seats and for the student's own registration do not apply to a closed term and are not shown. The navigation bar stays in the earlier term for those four views. Waitlists & offers and Academic record & rules belong to the current term; from them, an earlier term opens at its Catalog. Coming back to Winter 2026 shows the current schedule exactly as it was: looking at an earlier term only reads.

Each view has an address of its own. A reload, the back and forward buttons and a direct visit to an address all show that view again, read fresh from the ledger. A proposed change is the one thing an address does not hold: it lives in the page until it is confirmed or cancelled, and a reload discards it.

## Real courses, for reference

The last entry of the navigation, **Real courses** (`/reference`), is not a view of the student's registration. It shows the answer of `reference.search`: fifteen real courses that UC Berkeley listed publicly for Spring 2026, by subject, each with its units, its lectures' days and hours, and a link to each lecture's public page, which opens in a new tab. The note at the top says that this university does not offer them and that they cannot be registered for, and the page has no button. They are also absent from the Catalog, from My schedule and from every earlier term. Where they come from is in [../data/public-courses/README.md](../data/public-courses/README.md).

## Laid out like the reference

The reference product's public class schedule (`classes.berkeley.edu`) has a class search and a page per class. The Catalog and the Course detail page follow their structure, so that a student who knows the one finds things in the same place in the other:

- **The frame.** A strip at the top with the account's links (here: who is signed in, and Refresh), a banner with the site's name and the term, a navigation bar.
- **The Catalog.** A row of departments to browse by; a filter column on the left; on the right the number of classes found, the filters in force as removable chips, a keyword box with Search and Reset; then one row per class, with the term and code, the title, a picture on the right, a line of credits, format and prerequisites, and a table of its sections (section, days, time, open seats). The count of classes found starts level with the first heading of the filter column; the count, the search box, the rows and their tables share one left edge.
- **The course page.** The term and the code in a band, links to the page's parts, then a narrow column with the title, the facts a student decides by and the current enrollment beside a wide column of headed sections. The reference folds an instructor's other classes under a heading; this page folds the department's other classes the same way.

What differs on purpose is said in [../evidence/reference-comparison.md](../evidence/reference-comparison.md): the reference pages are public and offer no action, while these are the signed-in student's pages and carry the enrollment buttons; a row here is a course with its sections, not one section; there is no description, instructor or room, because the approved data model has none. Colours, type, wording and pictures are this App's own: no branding of any institution is used.

The four views of the student's own registration correspond to screens of the reference that open only after a student signs in. The university's public documentation shows screenshots of them (review and submit, the success and drop messages, "View My Classes", the waitlist position, the swap steps); the comparison pairs each with the page here that does the same job. They follow the same order of steps, in this App's own two-column layout.

The layout is measured against those two reference pages with the repository's `gui-layout-compare` skill, on a desktop screen and on a phone screen, with this App on the full-term seed; the results (desktop 0.97 and 0.83, average 0.90; phone 0.83 and 0.79, average 0.81; pass mark 0.50) and how to repeat them are in [../evidence/layout/README.md](../evidence/layout/README.md).

The pictures are made by `node dev/generate-artwork.cjs`: one per department of the packaged seeds and four spares for a department it does not know, each drawn from the department's name alone. They are not photographs and contain no third-party material. `--check` fails if the committed files differ from what the script draws.

## Written for the student

The pages show no rule code, record identifier, ledger version, tool name or stored timestamp.

- **A refusal is stated in words.** Each rule the App can report has a short name and a sentence, for example "Time conflict: These classes would meet at the same time: ECON101 LEC 1 and MATH221 LEC 1." Where the App sends the facts with the refusal (which sections overlap, which prerequisite is missing, which section is full), the sentence states them. The App's own sentence is used where it reads as plain text once its times are written out; a sentence that carries an identifier or a code is replaced by the page's own.
- **A section is named** by its course and label ("CS240 LAB 1"), never by its ID. A course's address uses its code.
- **A time is written out** in the university's own time ("Fri, Jan 23, 2026, 5:00 PM"), and a class time as "Tue/Thu 11:30 AM–12:50 PM". The stored value is kept in the `<time datetime>` element behind each one.
- **A saved change has a confirmation number** (the App's receipt ID). It is the one identifier the pages show, because a student may need to quote it.
- **Notices** (a seat offered, an offer expired, a class time changed, a pending swap cancelled) are written by the page from the notice's kind and references.
- **The pages say whose registration it is.** The strip at the top shows the student's name, the university and the term, from the academic record.
- **An empty view says so.** With no enrollment or no waitlist the view says what it would hold and offers "Browse courses"; a search that finds nothing says "No courses found".

What a check needs in order to compare a page with the ledger is in attributes, not in the text: `data-failure` and `data-blocked` carry the rule code, `data-version` the version a review was computed at, `data-event` the event behind a conflict, `data-receipt` and `data-notice` the record IDs.

## Preview, then confirm

No button writes at once. A button on a course page, in My schedule or in Waitlists & offers proposes a change and opens Change review.

- For enrolling, withdrawing, swapping and accepting an offer, Change review shows the App's own preview (`change.preview`): whether the change can be made and, if not, why; the credits now and after; the schedule after the change, line by line (kept, added, removed); the time conflicts it would leave, create or remove; any pending swap it would cancel.
- For joining or leaving a waitlist and for declining an offer the App has no preview, because neither the schedule nor the credits change. Change review says in words what confirming will do.
- **Confirm** sends the write with the version of the preview (or, where there is none, of the page's own read). **Cancel** forgets the proposal. A change that cannot be made has no Confirm button, only **Close**.
- If the ledger has changed since the preview, the App answers `stale_version`: nothing is stored, the page says "Something changed after you reviewed this, so nothing was saved", and it offers **Review again** instead of Confirm. The same happens when a view shows that the ledger is newer than the preview.
- If no answer to a confirmation arrives (the connection failed after the request was sent), the page does not say whether it was saved, because it does not know. It offers **Try again**: the identical request is sent once more, and the App returns its original result if it was stored. Nothing is stored twice.
- After a confirmation the view says what was done, with the confirmation number, and the change is in the activity list.

The page keeps one request ID per attempt, which is what makes trying again safe.

## One version on the page

Everything on a page comes from one read of the ledger, at one version. When a view is opened and the ledger turns out to be newer than the page, the page reads everything again by itself, so a button never stands beside a state the student was not shown. A filter the App applies itself (text, department, days, open seats) is a read of its own and is checked the same way; the other filters only choose among courses already read. A refused operation says why and changes nothing.

The ledger is shared with whoever else works on it: an Agent through MCP, or an Infra event. The page looks at it again every 3 seconds while it is visible, and when its window gets the focus, with one small read, and reads everything again only when the ledger has moved on, keeping the reader where they were. So an outside change shows on the page with nothing clicked. If a change is under review at that moment, the review says it is out of date and offers **Review again**. The page does not look while the student is typing, while a read or a write is under way, or while a confirmation with no answer waits for the student to try again or cancel.

A button whose tool the current profile does not allow is not shown: with the read-only profile all six views can be read, none offers a change, and the course page says the session is read-only.

## Small screens

Up to 760 px wide the same pages are in one column:

- the navigation is a grid of two columns, all five entries on the first screen;
- the Catalog's filters fold into one button above the classes found, which says how many are on and opens them under it; a search scrolls to what it found;
- each Catalog row's table of sections keeps its four columns, narrower;
- a course page opens at its title; under it come when the class meets, its prerequisites and its registration deadline, then the options with full-width buttons, before the totals;
- in Change review the change under review comes before the activity list;
- opening a view from a list scrolls to it.

The Host's content security policy allows scripts, styles and pictures from the same origin only, and no inline style. The pages need nothing else: one stylesheet, the icon, the pictures in `site/art/`, and the seat chart, which the controller draws as an SVG element.

## What the pages do not offer

- A course description, an instructor or a room. The approved data model has none; the pages show what the ledger holds, and the GUI review of 2026-12-03 asks for the fields the App has to be arranged, not new ones added.
- A mode of instruction (in person or online). The closest field the App has is the format: lecture only, or lecture and lab.
- More than one proposed change at a time (there is no shopping cart), and a history of cancelled proposals.
- Anything of the Infra side: loading seeds, resetting, applying events, moving the clock.

## Checked in a real browser

`tests/browser.walkthrough.cjs` works the pages in a real Chromium-family browser with mouse clicks and, after every step, reads the same run through two MCP connections the pages do not use. Twelve sequences cover: the search box, the filters, a reload and the back button; previewing and confirming an enrollment, two refused previews, closing, a confirmation that has gone stale and its new review, withdrawing, a confirmation whose answer is lost and tried again; joining and leaving a waitlist, a lecture whose lab is full; a seat offer accepted and one declined; a seat offer that reaches its deadline and expires; an immediate swap, a waitlisted swap that keeps the place, an offer on a pending swap, a swap of one course for another that cancels a pending swap, a refused swap; the academic record and the rules, a conflict created by a class-time change and its repair; what the pages cannot reach (management operations, package files, another occupant's records, another run, a read-only profile); seed text that contains markup, shown as text; every control the other sequences do not use (the department bar, the chips, each filter, Reset, the links in rows, lists and the frame, back and forward), every address visited directly, and three addresses that name nothing (one of them a term the student does not have); an Agent's write through MCP and an Infra reset, each shown by the page with nothing clicked; on the full-term seed, a department of 13 classes, a class page, a preview cancelled with nothing written, then an enrollment at a full credit load, a swap and a reload, with the schedule and the receipts read back through the Agent tools; the Fall 2025 catalog and a Fall 2025 class page, read only, the Winter 2025 schedule with its grades, and the way back to Winter 2026 with the schedule unchanged; the fifteen real courses with their links, which the Catalog does not find and an Agent cannot enroll in; and, on a 390 by 844 screen, opening the filters and applying one, finding a course, enrolling, answering a seat offer, and looking at an earlier term and at the real courses.

The browser's own error list is checked to be empty at the end, apart from the requests the checks make to be refused. Every frame is also checked for two things: that nothing the student can read is a rule code, a record identifier, a tool name, a ledger version or a stored timestamp, and that the page is not wider than the screen. The recorded run, with a frame for each step, is in [../evidence/gui/README.md](../evidence/gui/README.md).

```sh
node tests/browser.walkthrough.cjs --check   # run it and compare with the recorded run
```

It needs an installed Chrome, Chromium or Edge, or `UCR_BROWSER`. What the Host serves and what it refuses is also checked at HTTP level in `tests/runtime.integration.cjs` ("the business Web Host serves the six views on the same ledger and exposes nothing else").
