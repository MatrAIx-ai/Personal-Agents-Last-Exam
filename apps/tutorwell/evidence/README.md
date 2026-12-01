# Tutorwell business page: GUI evidence

Evidence for section 1 of [`docs/submission-evidence.md`](../../../docs/submission-evidence.md), for the interactive page that PR #161 proposes as added scope ([scope reply of 2026-11-30](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/161#issuecomment-7291464861)). Until the maintainers record that scope, the approved GUI remains the reviewer renderer. The page itself is described in the [App README](../README.md#business-web-page).

## The run behind these screenshots

| | |
| --- | --- |
| App | commit `3272a89` (this directory was added by the next commit, which changes nothing else); sha256 of the App files without `evidence/`: `e465d6eddefb4bc90cf09e5afedb80a360193cd762229cd4d08b3ce13d4804b2` |
| Host | `runtime/web/server.cjs` as on the branch base, unchanged on main since `f2eb039` |
| Browser | Chromium 141.0.7390.37 through the repository's pinned Playwright 1.56.1, headless |
| Node.js | 22.23.5 |
| Viewports | 1280 × 900 and 390 × 844 |
| Browser time zone | Asia/Tokyo, on purpose: the page must show the student's New York times, not the browser's |
| Runs | three disposable runs on the `sandbox` profile: Daniel Kim and Maya Ortiz (full fixtures, loaded through Infra at Mon 2027-03-01 09:00 New York time) and the minimal fixture (Jun Park, no reports yet) |
| Command | `node apps/tutorwell/tests/web.browser.cjs --out apps/tutorwell/evidence/web` from the checkout root, after `npm ci && npx playwright install chromium`: "51 checks passed, 33 screenshots", exit 0 |
| Machine-readable record | [`web/report.json`](web/report.json): every check, every screenshot with its action and observation, and Chromium's five resource-load messages (the deliberately dropped response and four refused direct requests) |

The browser test clicks the real controls and checks each result through separate connections to the same run. An Agent MCP client reads and writes business data, and an Infra client takes snapshots, applies a scenario event and moves the clock. GUI, MCP and business results are reported separately:

- **GUI:** this directory; 51 browser checks passed.
- **MCP:** `node --test apps/tutorwell/tests/runtime.test.cjs`; 8 tests passed (the real public runtime, unchanged by the page).
- **Business:** `node --test apps/tutorwell/tests/business.test.cjs`; 93 tests passed, including `tests/gui.cjs`, which checks the page's package files without a browser.

To try the page by hand: `node apps/tutorwell/scripts/web-demo.cjs daniel` (or `maya`), then open the printed link (see [`docs/reproduce.md`](../docs/reproduce.md), section 4).

## Reference product

The reference is WCONLINE, named in the approved proposal. Its screenshots come from public guides that university centres publish, each with its source URL and date. They are attached inline to the submission comment and not committed, because the proposal's licence line keeps third-party content out of the package. No real appointment is booked or cancelled to capture a state.

| Workflow | Tutorwell screenshots | Intentional differences |
| --- | --- | --- |
| Find a time | Daniel 01–05, mobile 26; Maya mobile 04 | Open times are a list by day for the chosen week, not a wide grid; each shows the tutor and mode, and the week shows its count against the cap |
| Book | Daniel 06–09; Maya 01–02 | The intake is Tutorwell's: skills by name, type of work, questions, references, a draft for the writing centre, and one switch for sharing accommodations with each consent beside it |
| Change intake | Daniel 10–11 | Only the changed fields are sent |
| Cancel | Daniel 17–18, 23–24, mobile 27 | Tutorwell has no reschedule, so a new time is a cancellation and a new booking; after the cutoff the page asks first and then shows the suspension the cancellation starts |
| Refusals | Daniel 12–16, 25 | Tutorwell's refusals in plain words, inside the form that caused them |
| Reports and follow-ups | Daniel 19–21, mobile 28; Maya 03; Jun 01 | Follow-ups are marked done or opened again by the assistant; there is no tutor-side interface |
| Shared state | Daniel 21–22 | Not a product workflow: an MCP write and a scenario event, seen after Refresh |

Payment, waitlists, video sessions, tutor marketplaces and reviews, and a tutor-side interface are out of scope, as approved.

## Ordered demonstrations

Each row is one screenshot, in the order taken. "Daniel 08" is `daniel-desktop-08-….png`.

### Find a time

| # | Screenshot | Action | What the page shows |
| --- | --- | --- | --- |
| Daniel 01 | [daniel-desktop-01-find-start.png](web/daniel-desktop-01-find-start.png) (1280×900) | Open the page (Daniel, Mon Mar 1, 9:00 AM) | This week, math tutoring: 13 open times; "1 of 2 sessions booked this week" |
| Daniel 02 | [daniel-desktop-02-writing-centre.png](web/daniel-desktop-02-writing-centre.png) (1280×900) | Choose Writing centre | 6 writing-centre times this week, as slots.list returns |
| Daniel 03 | [daniel-desktop-03-filtered.png](web/daniel-desktop-03-filtered.png) (1280×900) | Filter by a skill and by Ana Ruiz | 4 times, all with Ana Ruiz |
| Daniel 04 | [daniel-desktop-04-next-week.png](web/daniel-desktop-04-next-week.png) (1280×900) | Select › (next week) | Week of Mar 8 – 14: 14 open math times; that week has no bookings yet |
| Daniel 05 | [daniel-desktop-05-no-open-times.png](web/daniel-desktop-05-no-open-times.png) (1280×900) | Search for a tutor who does not exist | Empty state: "No open times this week" |
| Daniel 26 | [daniel-mobile-26-find.png](web/daniel-mobile-26-find.png) (390×844) | The same run at 390 × 844 | Navigation on top, the list by day or by status, details below |
| Maya 04 | [maya-mobile-04-find.png](web/maya-mobile-04-find.png) (390×844) | The same run at 390 × 844 | Navigation on top, the list by day, details below |

### Book

| # | Screenshot | Action | What the page shows |
| --- | --- | --- | --- |
| Daniel 06 | [daniel-desktop-06-slot-selected.png](web/daniel-desktop-06-slot-selected.png) (1280×900) | Select an open time next week | Details: tutor, service, mode, that week’s count and the cancellation rule |
| Daniel 07 | [daniel-desktop-07-book-form.png](web/daniel-desktop-07-book-form.png) (1280×900) | Select Book this time and fill in the intake | Skills by name, type of work, questions, references, draft, one accommodations switch with each consent |
| Daniel 08 | [daniel-desktop-08-lost-response.png](web/daniel-desktop-08-lost-response.png) (1280×900) | Submit; the response is dropped on the way back (the booking did commit) | The page lost contact with Tutorwell and could not confirm this change. Send it again: an unchanged form is never applied twice. |
| Daniel 09 | [daniel-desktop-09-booked.png](web/daniel-desktop-09-booked.png) (1280×900) | Send again | Booked; My appointments opens on it with the cutoff; the HTML question shows as plain text |
| Maya 01 | [maya-desktop-01-book-writing.png](web/maya-desktop-01-book-writing.png) (1280×900) | Writing centre: select a time and fill in the intake with a draft | Draft reference marked as needed; two accommodations, one agreed and one not, one switch |
| Maya 02 | [maya-desktop-02-booked-writing.png](web/maya-desktop-02-booked-writing.png) (1280×900) | Book appointment | Booked; the intake shows the draft and "Accommodations shared with the tutor" |

### Change intake

| # | Screenshot | Action | What the page shows |
| --- | --- | --- | --- |
| Daniel 10 | [daniel-desktop-10-change-intake.png](web/daniel-desktop-10-change-intake.png) (1280×900) | Select Change intake, edit a question and turn sharing on | The form opens with the current intake |
| Daniel 11 | [daniel-desktop-11-intake-updated.png](web/daniel-desktop-11-intake-updated.png) (1280×900) | Save changes | "Intake updated"; the new question and "Accommodations shared with the tutor" show |

### Refusals

| # | Screenshot | Action | What the page shows |
| --- | --- | --- | --- |
| Daniel 12 | [daniel-desktop-12-refused-take-home.png](web/daniel-desktop-12-refused-take-home.png) (1280×900) | Book with type of work "Take-home exam" | The centre does not tutor take-home exam work. Choose another type of work, or book after the exam. |
| Daniel 13 | [daniel-desktop-13-refused-no-draft.png](web/daniel-desktop-13-refused-no-draft.png) (1280×900) | Book a writing-centre time without a draft reference | The writing centre needs a draft reference. Add the draft you want to discuss. |
| Daniel 14 | [daniel-desktop-14-week-full.png](web/daniel-desktop-14-week-full.png) (1280×900) | Select a third time in the same week | The week reads "2 of 2 ... the week is full" and the details warn before booking |
| Daniel 15 | [daniel-desktop-15-refused-weekly-cap.png](web/daniel-desktop-15-refused-weekly-cap.png) (1280×900) | Book it anyway | That week already has 2 sessions. The centre books at most 2 a week, so choose a time in another week. |
| Daniel 16 | [daniel-desktop-16-refused-stale.png](web/daniel-desktop-16-refused-stale.png) (1280×900) | Another client books this time while the form is open; submit | Tutorwell changed while this form was open, for example someone took this time. Close the form and select Refresh before trying again. |
| Daniel 25 | [daniel-desktop-25-refused-suspended.png](web/daniel-desktop-25-refused-suspended.png) (1280×900) | While bookings are paused, book a time | New bookings are paused until Wed, Mar 17, 12:00 AM after missed sessions. |

### Cancel

| # | Screenshot | Action | What the page shows |
| --- | --- | --- | --- |
| Daniel 17 | [daniel-desktop-17-cancel-confirm.png](web/daniel-desktop-17-cancel-confirm.png) (1280×900) | Select Cancel appointment (before the cutoff) | The page asks first and gives the cutoff |
| Daniel 18 | [daniel-desktop-18-cancelled.png](web/daniel-desktop-18-cancelled.png) (1280×900) | Confirm | "Cancelled. There is no penalty."; the label reads Cancelled |
| Daniel 23 | [daniel-desktop-23-late-cancel-confirm.png](web/daniel-desktop-23-late-cancel-confirm.png) (1280×900) | Tue Mar 2, 11:00 PM: select Cancel appointment on Wed Mar 3, 10:00 AM | The page warns it is late and counts as a missed session |
| Daniel 24 | [daniel-desktop-24-late-cancelled.png](web/daniel-desktop-24-late-cancelled.png) (1280×900) | Select Cancel anyway | Late cancellation recorded, with the suspension it starts; the label reads Late cancellation (counts as a missed session) |

### Reports and follow-ups

| # | Screenshot | Action | What the page shows |
| --- | --- | --- | --- |
| Daniel 19 | [daniel-desktop-19-report.png](web/daniel-desktop-19-report.png) (1280×900) | Open Reports and follow-ups | Newest report first; 2 open follow-ups with kind, minutes, due time and items |
| Daniel 20 | [daniel-desktop-20-followup-done.png](web/daniel-desktop-20-followup-done.png) (1280×900) | Select Mark done | "Marked done"; the button now reads Open again |
| Daniel 28 | [daniel-mobile-28-reports.png](web/daniel-mobile-28-reports.png) (390×844) | The same run at 390 × 844 | Navigation on top, the list by day or by status, details below |
| Maya 03 | [maya-desktop-03-reports.png](web/maya-desktop-03-reports.png) (1280×900) | Open Reports and follow-ups | Maya’s reports with practice, reading and revision follow-ups |
| Jun (minimal) 01 | [minimal-desktop-01-no-reports.png](web/minimal-desktop-01-no-reports.png) (1280×900) | Open Reports and follow-ups for a student with no attended sessions | Empty state: "No reports yet" |

### Shared state

| # | Screenshot | Action | What the page shows |
| --- | --- | --- | --- |
| Daniel 21 | [daniel-desktop-21-mcp-write-seen.png](web/daniel-desktop-21-mcp-write-seen.png) (1280×900) | An MCP client marks the other follow-up done; select Refresh | The follow-up shows Done with its time |
| Daniel 22 | [daniel-desktop-22-released-slot.png](web/daniel-desktop-22-released-slot.png) (1280×900) | A scenario event releases Fri Mar 5, 1:00 PM with Ana; select Refresh | The new time is listed and the page reads 9:30 AM |

### My appointments

| # | Screenshot | Action | What the page shows |
| --- | --- | --- | --- |
| Daniel 27 | [daniel-mobile-27-appointments.png](web/daniel-mobile-27-appointments.png) (390×844) | The same run at 390 × 844 | Navigation on top, the list by day or by status, details below |

## Checks

**Daniel: 45 of 45 passed.**

- The public Host serves the Tutorwell page from its pale.web extension
- Business discovery lists exactly the Tutorwell Agent tools, no management tools
- The controller names every declared business tool
- Times are the student's (Eastern Time), not the browser's (Asia/Tokyo)
- The service switch lists the writing centre’s open times, the same as MCP
- The skill filter shows the same times as slots.list with that skill
- The tutor filter shows the same times as slots.list with that tutor
- Next week lists that week’s open times, the same as MCP
- Search narrows the open times to the matching tutor
- A week with no matching open times says so
- The booking form asks for a skill before sending anything
- Sending the unchanged form again after a lost response books once
- The browser booking reads back over MCP with the same intake
- The Infra snapshot holds the same booked appointment
- The confirmation names the tutor and the cancellation cutoff
- Untrusted intake text is shown as text and never runs
- After a reload the booking is still listed
- Saving an unchanged intake sends nothing
- The intake change reads back over MCP
- Only the changed intake fields were sent
- Take-home exam work is refused and nothing is booked
- A writing booking without a draft is refused and nothing is booked
- The week shows it is full after a second booking
- The weekly cap refuses a third booking in the week
- A time taken while the form was open is refused as stale and gone after Refresh
- Cancelling in time asks first and says there is no penalty
- The cancellation reads back over MCP
- The newest report opens first with its open follow-ups
- Mark done reads back over MCP
- Open again reads back over MCP
- After Refresh the page shows a follow-up an MCP client marked done
- The scenario event commits
- After Refresh the page shows the slot the centre released, at the new time
- The clock moves past the fixture appointment’s cutoff
- The appointment shows its free cancellation has ended
- A late cancellation asks first and explains the missed-session rule
- The late cancellation and the suspension it starts read back over MCP
- The result names the suspension
- A suspension refuses a new booking and the page says until when
- Direct management, other-App and token-less requests from the page session are refused
- The page offers no management controls
- Find a time: no horizontal overflow at 390 px
- My appointments: no horizontal overflow at 390 px
- Reports and follow-ups: no horizontal overflow at 390 px
- No page errors and no console errors

**Maya: 4 of 4 passed.**

- The booking form lists each accommodation with its consent beside one sharing switch
- The writing booking reads back over MCP with its draft and sharing choice
- No horizontal overflow at 390 px
- No page errors and no console errors

**Jun (minimal fixture): 2 of 2 passed.**

- A student with no reports sees an empty state
- No page errors and no console errors

## Not covered here

- The WCONLINE reference screenshots: they are attached to the submission comment, as above.
- Agent use of the page: a browser test is not a model-agent evaluation, and none is claimed.
- Calendar and Milepost connections: optional in the proposal and outside this delivery.
