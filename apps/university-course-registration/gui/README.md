# University Course Registration: Web views

`index.html` and `src/app.js` are this App's business interface. The public Web Host (`runtime/web/server.cjs`) serves them on loopback and forwards only the Agent MCP tools the current permission profile allows; `runtime/web/client.js` supplies the connection and the page shell. `src/view.js` is the compatible reviewer renderer and is not used by the business page.

From the repository root:

```sh
node runtime/web/server.cjs --app university-course-registration --registry apps/university-course-registration/registry.local.json --run web-demo --state-dir <state-dir> --profile sandbox
```

Open the access link the Host prints. The Host needs Node.js 18 or later and no package installation. A new run starts from the default seed with the chosen profile; starting the Host on an existing run never resets it or changes its profile. Use `--profile scenario` on a fresh run for a read-only page. Seeds, resets, events and the clock stay on the separate Infra MCP connection: the page has no route to them.

## The six views

The page shows the same ledger an MCP client sees, for the same run and state directory. It stores nothing in the browser; Refresh reads the App again.

| View | Reads | What it is for |
| :--- | :--- | :--- |
| Catalog | `catalog.search` | Finding a course: search, sections and seats, what it requires. It offers no change; "Open course detail" leads on. |
| Course detail | `course.get`, `record.get` | Everything that decides whether a course can be taken: sections with times and seats (and whether a section's times were changed), lecture and lab combinations, each prerequisite with whether it is completed, the registration window, credits in use. The changes that apply are proposed here: enroll, join a waitlist, swap to another section, wait to swap while keeping the place, and take the course in place of one held in another course. |
| Academic record & rules | `record.get` | The student, the completed courses with term and grade, credits this term against the limit, the term calendar, and every rule of the policy record in words. Read-only. |
| My schedule | `schedule.get` | Enrollments and meeting times, credits, time conflicts with the event that caused them, pending swaps. Proposes withdrawal and swaps to other sections of the same course. |
| Waitlists & offers | `waitlist.list` | Own entries with rank, what each still waits for and what blocks it; offers with their deadline and whether it has passed. Proposes accepting or declining an offer and leaving a waitlist. |
| Change review & activity | `change.preview`, `activity.list` | The one proposed change, with what the App says would follow, to confirm or discard; the result of the last confirmed change; and the list of all receipts and notices, newest first. |

## Preview, then confirm

No button writes at once. A button in Course detail, My schedule or Waitlists & offers proposes a change and opens Change review.

- For enrolling, withdrawing, swapping and accepting an offer, Change review shows the App's own preview (`change.preview`): whether the change is allowed and, if not, the rule it fails; the credits now and after; the schedule after the change, line by line (kept, added, removed); the overlaps it would leave, create or remove; any pending swap it would cancel; and the ledger version the preview was computed at.
- For joining or leaving a waitlist and for declining an offer the App has no preview, because neither the schedule nor the credits change. Change review says in words what confirming will do.
- **Confirm** sends the write with the version of the preview (or, where there is none, of the page's own read). **Discard** forgets the proposal. A change that is not allowed has no Confirm button.
- If the ledger has changed since the preview, the App answers `stale_version`: nothing is stored, the page says so, and it offers **Preview again** instead of Confirm. The same happens when a view shows that the ledger is newer than the preview.
- If no answer to a confirmation arrives (the connection failed after the request was sent), the page does not say whether it was stored, because it does not know. It offers **Ask again**: the identical request is sent once more, and the App returns its original result if it was stored. Nothing is stored twice.
- After a confirmation the view shows the App's receipt, and the receipt is in the activity list.

A proposal lives in the page only. Reloading the page discards it. The page keeps one request ID per attempt, which is what makes asking again safe.

## One version on the page

Everything on the page comes from one read of the ledger, at one version. When a view is opened and the ledger turns out to be newer than the page, the page reads everything again by itself, so a button never stands beside a state the student was not shown. A refused operation shows the App's own message and changes nothing. A button whose tool the current profile does not allow is not shown: with the read-only profile all six views can be read and none offers a change.

Timestamps are shown exactly as the App stores them, with their UTC offset, so an offer deadline reads the same in the page and through MCP.

## What the page does not offer

- Catalog filters by department, weekday or free seats. `catalog.search` has them through MCP; the page has the text search only.
- More than one proposed change at a time, and a history of discarded proposals.
- Anything of the Infra side: loading seeds, resetting, applying events, moving the clock.

The page uses the shared stylesheet only; it has no images or other assets.

## Checked in a real browser

`tests/browser.walkthrough.cjs` works the six views in a real Chromium-family browser with mouse clicks and, after every step, reads the same run through two MCP connections the page does not use. Seven sequences cover: finding a course with the search box, previewing and confirming an enrollment, a reload, two refused previews, discarding, a confirmation that has gone stale and its new preview, withdrawing, a confirmation whose answer is lost and asked for again; joining and leaving a waitlist, a lecture whose lab is full; a seat offer accepted and one declined; a seat offer that reaches its deadline and expires; an immediate swap, a waitlisted swap that keeps the place, an offer on a pending swap, a swap of one course for another that cancels a pending swap, a refused swap; the academic record and the rules, a conflict created by a section-time change and its repair; what the page cannot reach (management operations, package files, another occupant's records, another run, a read-only profile); and seed text that contains markup, shown as text. The recorded run, with a frame for each step, is in [../evidence/gui/README.md](../evidence/gui/README.md).

```sh
node tests/browser.walkthrough.cjs --check   # run it and compare with the recorded run
```

It needs an installed Chrome, Chromium or Edge, or `UCR_BROWSER`. The same properties are also checked at HTTP level in `tests/runtime.integration.cjs` ("the business Web Host serves the six views on the same ledger and exposes nothing else").
