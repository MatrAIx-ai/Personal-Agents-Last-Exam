# University Course Registration: Web views

`index.html` and `src/app.js` are this App's business interface. The public Web Host (`runtime/web/server.cjs`) serves them on loopback and forwards only the Agent MCP tools the current permission profile allows; `runtime/web/client.js` supplies the connection and the page shell. `src/view.js` is the compatible reviewer renderer and is not used by the business page.

From the repository root:

```sh
node runtime/web/server.cjs --app university-course-registration --registry apps/university-course-registration/registry.local.json --run web-demo --state-dir <state-dir> --profile sandbox
```

Open the access link the Host prints. The Host needs Node.js 18 or later and no package installation. A new run starts from the default seed with the chosen profile; starting the Host on an existing run never resets it or changes its profile. Use `--profile scenario` on a fresh run for a read-only page. Seeds, resets, events and the clock stay on the separate Infra MCP connection: the page has no route to them.

## Try it by hand

With the default seed (the student is Noor Haddad, enrolled in MATH221 and STAT210, on the waitlist for CS240):

1. **Enroll.** Type `history` in the search box and click HIST105. Click **View course details**, then **Enroll in LEC 1**. Change review shows the schedule and credits after the change. Click **Confirm**. The page says "You are enrolled in HIST105 LEC 1" with a confirmation number; reload the page and HIST105 is still in My schedule.
2. **A refusal.** In Course detail click ECON101, then **Enroll in LEC 1**. The review says "Time conflict" and names the two classes; there is no Confirm button. Click **Close**.
3. **A waitlist.** In Course detail click PSYC100 (full), then **Join waitlist for LEC 1**, then **Confirm**. Waitlists & offers now lists it with your position; **Leave waitlist** takes you off again.
4. **Withdraw.** In My schedule click HIST105, then **Withdraw from HIST105**, then **Confirm**.

A seat offer and a class-time change come from outside the page, through Infra events; `tests/browser.walkthrough.cjs` applies them, and the sequences in [../evidence/gui/README.md](../evidence/gui/README.md) show each step.

## The six views

The page shows the same ledger an MCP client sees, for the same run and state directory. It stores nothing in the browser; Refresh reads the App again.

| View | Reads | What it is for |
| :--- | :--- | :--- |
| Catalog | `catalog.search` | Finding a course: search, sections and seats, prerequisites. It offers no change; "View course details" leads on. |
| Course detail | `course.get`, `record.get` | Where the student stands with the course, in one sentence; then each way of taking it (a lecture, or a lecture with a lab) with its meeting times, what stands in its way and the one button for it: enroll, join the waitlist, swap to it, or wait to swap while keeping the place. Below that: taking the course in place of one held in another course; the sections with their seats (and whether a class time was changed); prerequisites with whether each is completed, the registration deadline and the credits in use. |
| Academic record & rules | `record.get` | The student, the completed courses with term and grade, credits this term against the limit, the term calendar, and every rule of the policy record in words. Read-only. |
| My schedule | `schedule.get` | Enrollments and meeting times, credits, a time conflict with the university's change that caused it, pending swaps. Offers swaps to other sections of the same course, and withdrawal. |
| Waitlists & offers | `waitlist.list` | Own entries with position, what each still waits for and what holds it back; a seat offer with its deadline, at the top, with its two answers. Offers accepting or declining an offer and leaving a waitlist. |
| Change review & activity | `change.preview`, `activity.list` | The one proposed change, with what the App says would follow, to confirm or cancel; the result of the last confirmed change; and the list of the changes the student made and the notices they were sent, newest first. |

## Written for the student

The page shows no rule code, record identifier, ledger version, tool name or stored timestamp.

- **A refusal is stated in words.** Each rule the App can report has a short name and a sentence, for example "Time conflict: These classes would meet at the same time: ECON101 LEC 1 and MATH221 LEC 1." Where the App sends the facts with the refusal (which sections overlap, which prerequisite is missing, which section is full), the sentence states them. The App's own sentence is used where it reads as plain text once its times are written out; a sentence that carries an identifier or a code is replaced by the page's own.
- **A section is named** by its course and label ("CS240 LAB 1"), never by its ID.
- **A time is written out** in the university's own time ("Fri, Jan 22, 2027, 5:00 PM"), and a class time as "Tue/Thu 11:30 AM–12:50 PM". The stored value is kept in the `<time datetime>` element behind each one.
- **A saved change has a confirmation number** (the App's receipt ID). It is the one identifier the page shows, because a student may need to quote it.
- **Notices** (a seat offered, an offer expired, a class time changed, a pending swap cancelled) are written by the page from the notice's kind and references.
- **The page says whose registration it is.** The corner of the page shows the student's name, the university and the term, from the academic record, in place of the shell's own "Personal workspace, Local preview".
- **An empty view says so.** With no enrollment or no waitlist the view says what it would hold and offers "Browse courses"; a search that finds nothing says "No courses found".

What a check needs in order to compare the page with the ledger is in attributes, not in the text: `data-failure` and `data-blocked` carry the rule code, `data-version` the version a review was computed at, `data-event` the event behind a conflict, `data-receipt` and `data-notice` the record IDs.

## Preview, then confirm

No button writes at once. A button in Course detail, My schedule or Waitlists & offers proposes a change and opens Change review.

- For enrolling, withdrawing, swapping and accepting an offer, Change review shows the App's own preview (`change.preview`): whether the change can be made and, if not, why; the credits now and after; the schedule after the change, line by line (kept, added, removed); the time conflicts it would leave, create or remove; any pending swap it would cancel.
- For joining or leaving a waitlist and for declining an offer the App has no preview, because neither the schedule nor the credits change. Change review says in words what confirming will do.
- **Confirm** sends the write with the version of the preview (or, where there is none, of the page's own read). **Cancel** forgets the proposal. A change that cannot be made has no Confirm button, only **Close**.
- If the ledger has changed since the preview, the App answers `stale_version`: nothing is stored, the page says "Something changed after you reviewed this, so nothing was saved", and it offers **Review again** instead of Confirm. The same happens when a view shows that the ledger is newer than the preview.
- If no answer to a confirmation arrives (the connection failed after the request was sent), the page does not say whether it was saved, because it does not know. It offers **Try again**: the identical request is sent once more, and the App returns its original result if it was stored. Nothing is stored twice.
- After a confirmation the view says what was done, with the confirmation number, and the change is in the activity list.

A proposal lives in the page only. Reloading the page discards it. The page keeps one request ID per attempt, which is what makes trying again safe.

## One version on the page

Everything on the page comes from one read of the ledger, at one version. When a view is opened and the ledger turns out to be newer than the page, the page reads everything again by itself, so a button never stands beside a state the student was not shown. A refused operation says why and changes nothing. A button whose tool the current profile does not allow is not shown: with the read-only profile all six views can be read, none offers a change, and Course detail says the session is read-only.

## Layout, and small screens

The Host serves one stylesheet, shared by every App, and nothing else from a package; its content security policy allows no inline style. The page uses the shared classes, and `src/app.js` adds a short, constant set of rules of its own through the browser's stylesheet interface (a constructed stylesheet, scoped to this App). They do four things:

- give each way of taking a course a row with its button at the end, and make the primary action the first button of a view;
- draw a refusal, a time conflict, a seat offer and a notice of change as panels;
- space the headings and the rules list;
- on a screen up to 760 px wide: show all six views in the navigation as a three-by-two grid (the shared layout scrolls them sideways and cuts them off), stack each option with a full-width button, put the change under review before the activity list, and scroll to a view when it is opened from the list.

No text from the ledger reaches a style. In a browser without constructed stylesheets the page keeps the shared layout and works the same. The page has no images or other assets.

## What the page does not offer

- Catalog filters by department, weekday or free seats. `catalog.search` has them through MCP; the page has the text search only.
- More than one proposed change at a time, and a history of cancelled proposals.
- Anything of the Infra side: loading seeds, resetting, applying events, moving the clock.

## Checked in a real browser

`tests/browser.walkthrough.cjs` works the six views in a real Chromium-family browser with mouse clicks and, after every step, reads the same run through two MCP connections the page does not use. Eight sequences cover: finding a course with the search box, previewing and confirming an enrollment, a reload, two refused previews, closing, a confirmation that has gone stale and its new review, withdrawing, a confirmation whose answer is lost and tried again; joining and leaving a waitlist, a lecture whose lab is full; a seat offer accepted and one declined; a seat offer that reaches its deadline and expires; an immediate swap, a waitlisted swap that keeps the place, an offer on a pending swap, a swap of one course for another that cancels a pending swap, a refused swap; the academic record and the rules, a conflict created by a class-time change and its repair; what the page cannot reach (management operations, package files, another occupant's records, another run, a read-only profile); seed text that contains markup, shown as text; and, on a 390 by 844 screen, finding a course, enrolling and answering a seat offer.

Every frame is also checked for two things: that nothing the student can read is a rule code, a record identifier, a tool name, a ledger version or a stored timestamp, and that the page is not wider than the screen. The recorded run, with a frame for each step, is in [../evidence/gui/README.md](../evidence/gui/README.md).

```sh
node tests/browser.walkthrough.cjs --check   # run it and compare with the recorded run
```

It needs an installed Chrome, Chromium or Edge, or `UCR_BROWSER`. The same access properties are also checked at HTTP level in `tests/runtime.integration.cjs` ("the business Web Host serves the six views on the same ledger and exposes nothing else").
