# Tutorwell business page: GUI evidence

Evidence for section 1 of [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and for [`docs/gui-standard.md`](../../../docs/gui-standard.md). It covers the interactive page that PR #161 adds as scope beyond the approved reviewer renderer ([scope reply of 2026-11-30](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/161#issuecomment-7291464861)). The page is described in the [App README](../README.md#business-web-page).

## The run behind these screenshots

| | |
| --- | --- |
| App | Commit `f0e3b4c`. This directory was added by the next commit, which changes nothing else. sha256 of the App files without `evidence/`: `14a470b3b414…` (in `web/report.json`) |
| Host | `runtime/web/server.cjs` from main `a5d737b`, merged into this branch |
| Browser | Chromium 141.0.7390.37 through the repository's pinned Playwright 1.56.1, headless |
| Node.js | 22.23.5 |
| Viewports | 1280 × 900 and 390 × 844 |
| Browser time zone | Asia/Tokyo, on purpose: the page must show the student's New York times, not the browser's |
| Runs | Three disposable runs on the `sandbox` profile: Daniel Kim and Maya Ortiz (full fixtures, loaded through Infra at Mon 2027-03-01 09:00 New York time) and the minimal fixture (Jun Park, no reports yet) |
| Command | `node apps/tutorwell/tests/web.browser.cjs --out apps/tutorwell/evidence/web` from the checkout root, after `npm ci && npx playwright install chromium`: "63 checks passed, 36 screenshots", exit 0 |
| Record | [`web/report.json`](web/report.json): every check, and every screenshot with its address, action and observation. It also keeps Chromium's five resource-load messages: the deliberately dropped response and four refused direct requests |

The browser test clicks the real controls and visits each page and window by its address, with reload, back and forward. It checks each result through separate connections to the same run. An Agent MCP client reads and writes business data, and an Infra client takes snapshots, applies a scenario event and moves the clock. GUI, MCP and business results are reported separately:

- **GUI:** this directory; 63 browser checks passed.
- **MCP:** `node --test apps/tutorwell/tests/runtime.test.cjs`; 8 tests passed (the real public runtime, unchanged by the page).
- **Business:** `node --test apps/tutorwell/tests/business.test.cjs`; 93 tests passed, including `tests/gui.cjs`, which checks the page's package files without a browser.

To try the page by hand, run `node apps/tutorwell/scripts/web-demo.cjs daniel` (or `maya`) and open the printed link (see [`docs/reproduce.md`](../docs/reproduce.md), section 4).

## Pages and their addresses

| Page | Address | Screenshots |
| --- | --- | --- |
| Schedule (week of tutors by hour) | `#/schedule?service=…&tutor=…&skill=…&week=…` | Daniel 01–05, 08, 23; mobile 28; Maya 02, mobile 04 |
| New appointment window | `#/schedule/book/<slot>` | Daniel 06–07, 12–16, 26; Maya 01 |
| My appointments | `#/appointments` | Daniel 19, mobile 29 |
| Appointment window, change intake, cancel | `#/appointments/<id>`, `…/edit`, `…/cancel` | Daniel 09–11, 17–18, 24–25 |
| Session reports | `#/reports/<id>` | Daniel 20–22, mobile 30; Maya 03; Jun 01 |
| Centre policies | `#/policies` | Daniel 27, mobile 31 |

## Reference product and layout comparison

The reference is WCONLINE, named in the approved proposal. The layout follows its student pages: a centre banner and menu bar, a week schedule of tutors by hour, and an appointment window over the schedule. Tutorwell keeps its own name, colours and synthetic data.

The layout comparison of `docs/gui-standard.md`, section 3, measures WCONLINE's real pages with the `gui-layout-compare` skill. The skill needs live pages or MHTML saved from a signed-in session, and screenshots and help pages do not count for it. **Status: not yet run.**
- The reference pages are being saved from a WCONLINE schedule that the contributor can sign in to. No real appointment is booked or cancelled to reach a state.
- The comparison will cover the pages above, measured at 1280 × 900, with its output in `evidence/layout/`.
- A page WCONLINE does not show to a student will be recorded here as N/A, with the reason.
- Raw captures stay local. Personal data on reference pages is redacted before any picture is shared.

## Intentional differences

- Tutorwell has no reschedule tool. A new time is a cancellation and a new booking, and the window shows the cutoff before the cancellation.
- Centre policies have their own page with the student's standing: this week's count, missed sessions in the window and any pause.
- Session reports list the tutor's follow-ups, which the assistant can mark done or open again.
- Payment, waitlists, video sessions, tutor marketplaces and reviews, and a tutor-side interface are out of scope, as approved.

## Ordered demonstrations

Each row is one screenshot, in the order taken. "Daniel 08" is `daniel-desktop-08-….png`.

### Find a time

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 01 | [daniel-desktop-01-schedule.png](web/daniel-desktop-01-schedule.png) (1280×900) | `#/schedule` | Open the page (Daniel, Mon Mar 1, 9:00 AM) | Week of March 1 – 7: 13 open times; your appointment in gold; "Your appointments this week: 1 of 2" |
| Daniel 02 | [daniel-desktop-02-writing-centre.png](web/daniel-desktop-02-writing-centre.png) (1280×900) | `#/schedule` | Choose Schedule: Writing centre | 6 writing-centre times this week, as slots.list returns |
| Daniel 03 | [daniel-desktop-03-filtered.png](web/daniel-desktop-03-filtered.png) (1280×900) | `#/schedule` | Filter by a skill and by Ana Ruiz | 4 open times, all in Ana Ruiz's row |
| Daniel 04 | [daniel-desktop-04-next-week.png](web/daniel-desktop-04-next-week.png) (1280×900) | `#/schedule` | Select Next week › | Week of March 8 – 14: 14 open times; that week has no appointments yet |
| Daniel 05 | [daniel-desktop-05-no-open-times.png](web/daniel-desktop-05-no-open-times.png) (1280×900) | `#/schedule` | Select Next week › twice more | Week of March 22 – 28: "No open times." on each day |
| Maya 04 | [maya-mobile-04-schedule.png](web/maya-mobile-04-schedule.png) (390×844) | `#/schedule` | The same run at 390 × 844 | Menu on top, the week as a list by day |

### Book

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 06 | [daniel-desktop-06-book-form.png](web/daniel-desktop-06-book-form.png) (1280×900) | `#/schedule/book/mei-0308-1000` | Select an open time next week and fill in the appointment form | Tutor, date, time, place, the cancellation rule, then skills by name, type of work, questions, references, draft and one sharing switch with each consent |
| Daniel 07 | [daniel-desktop-07-lost-response.png](web/daniel-desktop-07-lost-response.png) (1280×900) | `#/schedule/book/mei-0308-1000` | Save appointment; the response is dropped on the way back (the booking did commit) | The page lost contact with Tutorwell and could not confirm this change. Send it again: an unchanged form is never applied twice. |
| Daniel 08 | [daniel-desktop-08-booked.png](web/daniel-desktop-08-booked.png) (1280×900) | `#/schedule` | Save appointment again | "Appointment saved" with the tutor and cutoff; the time is now your appointment in gold |
| Maya 01 | [maya-desktop-01-book-writing.png](web/maya-desktop-01-book-writing.png) (1280×900) | `#/schedule/book/noor-0301-1800` | Writing centre: select a time and fill in the form with a draft | Draft reference marked as needed; two accommodations, one agreed and one not, one switch |
| Maya 02 | [maya-desktop-02-booked-writing.png](web/maya-desktop-02-booked-writing.png) (1280×900) | `#/schedule` | Save appointment | "Appointment saved"; the writing-centre time is now your appointment in gold |

### My appointments

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 09 | [daniel-desktop-09-appointment.png](web/daniel-desktop-09-appointment.png) (1280×900) | `#/appointments/apt-13` | Select your appointment in the schedule | The appointment window: status, tutor, place, cutoff, intake and questions, with Change intake and Cancel appointment |
| Daniel 19 | [daniel-desktop-19-my-appointments.png](web/daniel-desktop-19-my-appointments.png) (1280×900) | `#/appointments` | Close the window | Upcoming and past appointments with tutor, service, place and a plain status label |
| Daniel 29 | [daniel-mobile-29-appointments.png](web/daniel-mobile-29-appointments.png) (390×844) | `#/appointments` | The same run at 390 × 844 | Menu on top, then the page; the schedule is a list by day |

### Change intake

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 10 | [daniel-desktop-10-change-intake.png](web/daniel-desktop-10-change-intake.png) (1280×900) | `#/appointments/apt-13/edit` | Select Change intake, edit a question and turn sharing on | The form opens with the current intake |
| Daniel 11 | [daniel-desktop-11-intake-updated.png](web/daniel-desktop-11-intake-updated.png) (1280×900) | `#/appointments/apt-13` | Save changes | "Intake updated"; the window shows the new question and "Accommodations shared with the tutor" |

### Refusals

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 12 | [daniel-desktop-12-refused-take-home.png](web/daniel-desktop-12-refused-take-home.png) (1280×900) | `#/schedule/book/mei-0301-1000` | Book with type of work "Take-home exam" | The centre does not tutor take-home exam work. Choose another type of work, or book after the exam. |
| Daniel 13 | [daniel-desktop-13-refused-no-draft.png](web/daniel-desktop-13-refused-no-draft.png) (1280×900) | `#/schedule/book/noor-0301-1800` | Book a writing-centre time without a draft reference | The writing centre needs a draft reference. Add the draft you want to discuss. |
| Daniel 14 | [daniel-desktop-14-week-full.png](web/daniel-desktop-14-week-full.png) (1280×900) | `#/schedule/book/mei-0301-1900` | Select a third time in the same week | The week reads "2 of 2, the week is full" and the form warns before sending |
| Daniel 15 | [daniel-desktop-15-refused-weekly-cap.png](web/daniel-desktop-15-refused-weekly-cap.png) (1280×900) | `#/schedule/book/mei-0301-1900` | Save appointment anyway | That week already has 2 appointments. The centre books at most 2 a week, so choose a time in another week. |
| Daniel 16 | [daniel-desktop-16-refused-stale.png](web/daniel-desktop-16-refused-stale.png) (1280×900) | `#/schedule/book/kofi-0308-1600` | Another client books this time while the form is open; Save appointment | Tutorwell changed while this window was open, for example someone took this time. Close the window to see the schedule as it is now. |
| Daniel 26 | [daniel-desktop-26-refused-suspended.png](web/daniel-desktop-26-refused-suspended.png) (1280×900) | `#/schedule/book/mei-0308-1000` | While bookings are paused, book a time | New bookings are paused until Wed, Mar 17, 12:00 AM after missed sessions. |

### Cancel

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 17 | [daniel-desktop-17-cancel-confirm.png](web/daniel-desktop-17-cancel-confirm.png) (1280×900) | `#/appointments/apt-13/cancel` | My appointments › View › Cancel appointment (before the cutoff) | The window asks first and gives the cutoff |
| Daniel 18 | [daniel-desktop-18-cancelled.png](web/daniel-desktop-18-cancelled.png) (1280×900) | `#/appointments/apt-13` | Cancel appointment | "Cancelled. There is no penalty."; the status reads Cancelled |
| Daniel 24 | [daniel-desktop-24-late-cancel-confirm.png](web/daniel-desktop-24-late-cancel-confirm.png) (1280×900) | `#/appointments/apt-12/cancel` | Tue Mar 2, 11:00 PM: Cancel appointment on Wed Mar 3, 10:00 AM | The window warns it is late and counts as a missed session |
| Daniel 25 | [daniel-desktop-25-late-cancelled.png](web/daniel-desktop-25-late-cancelled.png) (1280×900) | `#/appointments/apt-12` | Select Cancel anyway | Late cancellation recorded, with the suspension it starts; the status reads Late cancellation (counts as a missed session) |

### Session reports

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 20 | [daniel-desktop-20-report.png](web/daniel-desktop-20-report.png) (1280×900) | `#/reports` | Open Session reports | Newest report first; 2 open follow-ups with kind, minutes, due time and items |
| Daniel 21 | [daniel-desktop-21-followup-done.png](web/daniel-desktop-21-followup-done.png) (1280×900) | `#/reports` | Select Mark done | "Marked done"; the button now reads Open again |
| Daniel 30 | [daniel-mobile-30-reports.png](web/daniel-mobile-30-reports.png) (390×844) | `#/reports` | The same run at 390 × 844 | Menu on top, then the page; the schedule is a list by day |
| Maya 03 | [maya-desktop-03-reports.png](web/maya-desktop-03-reports.png) (1280×900) | `#/reports` | Open Session reports | Maya’s reports with practice, reading and revision follow-ups |
| Jun (minimal) 01 | [minimal-desktop-01-no-reports.png](web/minimal-desktop-01-no-reports.png) (1280×900) | `#/reports` | Open Session reports for a student with no attended sessions | Empty state: "No session reports yet" |

### Shared state

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 22 | [daniel-desktop-22-mcp-write-seen.png](web/daniel-desktop-22-mcp-write-seen.png) (1280×900) | `#/reports` | An MCP client marks the other follow-up done; select Refresh | The follow-up shows Done with its time |
| Daniel 23 | [daniel-desktop-23-released-slot.png](web/daniel-desktop-23-released-slot.png) (1280×900) | `#/schedule` | A scenario event releases Fri Mar 5, 1:00 PM with Ana; open the schedule | The new open time is in Ana Ruiz’s row and the page reads 9:30 AM |

### Centre policies

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 27 | [daniel-desktop-27-policies.png](web/daniel-desktop-27-policies.png) (1280×900) | `#/policies` | Open Centre policies | Booking and cancellation rules, the student’s standing and the accommodations on file |
| Daniel 31 | [daniel-mobile-31-policies.png](web/daniel-mobile-31-policies.png) (390×844) | `#/policies` | The same run at 390 × 844 | Menu on top, then the page; the schedule is a list by day |

### Schedule

| # | Screenshot | Address | Action | What the page shows |
| --- | --- | --- | --- | --- |
| Daniel 28 | [daniel-mobile-28-schedule.png](web/daniel-mobile-28-schedule.png) (390×844) | `#/schedule` | The same run at 390 × 844 | Menu on top, then the page; the schedule is a list by day |

## Checks

**Daniel: 57 of 57 passed.**

- The access link opens the schedule at its own address
- Business discovery lists exactly the Tutorwell Agent tools, no management tools
- The controller names every declared business tool
- Times are the student's (Eastern Time), not the browser's (Asia/Tokyo)
- The week schedule shows the same open times as slots.list, tutors by hour
- The schedule switch lists the writing centre’s open times, the same as MCP
- The skill filter shows the same times as slots.list with that skill
- The tutor filter shows the same times as slots.list with that tutor
- Reload keeps the filtered schedule at its address
- Next week lists that week’s open times, the same as MCP
- Back returns to this week
- Forward returns to next week
- A week with no open times says so on every day
- This week returns to the current week
- An open time opens the appointment form at its own address
- The appointment form asks for a skill before sending anything
- Sending the unchanged form again after a lost response books once
- The browser booking reads back over MCP with the same intake
- The Infra snapshot holds the same booked appointment
- The schedule confirms the booking and shows it in gold
- Your appointment opens its window, with untrusted text shown as text and never run
- Reload keeps the appointment window open at its address
- Saving an unchanged intake sends nothing
- The intake change reads back over MCP
- Only the changed intake fields were sent
- Take-home exam work is refused and nothing is booked
- A writing booking without a draft is refused and nothing is booked
- The week shows it is full after a second booking
- The form warns before a booking in a full week
- The weekly cap refuses a third booking in the week
- A time taken while the form was open is refused as stale and gone when the window closes
- My appointments lists the booking under Upcoming
- Cancelling in time asks first and says there is no penalty
- The cancellation reads back over MCP
- The newest report opens first with its open follow-ups
- Mark done reads back over MCP
- Open again reads back over MCP
- After Refresh the page shows a follow-up an MCP client marked done
- A report opens directly by its address
- The scenario event commits
- The schedule shows the time the centre released, at the new clock time
- The clock moves past the fixture appointment’s cutoff
- The appointment opens directly by its address and shows its free cancellation has ended
- A late cancellation asks first and explains the missed-session rule
- The late cancellation and the suspension it starts read back over MCP
- The result names the suspension
- A suspension refuses a new booking and the page says until when
- Centre policies show the rules and the student’s standing, including the pause
- An unknown address shows a page with a way back
- Direct management, other-App and token-less requests from the page session are refused
- No page offers a management control
- On a narrow screen the week becomes a list by day
- Schedule: no horizontal overflow at 390 px
- My appointments: no horizontal overflow at 390 px
- Session reports: no horizontal overflow at 390 px
- Centre policies: no horizontal overflow at 390 px
- No page errors and no console errors

**Maya: 4 of 4 passed.**

- The form lists each accommodation with its consent beside one sharing switch
- The writing booking reads back over MCP with its draft and sharing choice
- No horizontal overflow at 390 px
- No page errors and no console errors

**Jun (minimal): 2 of 2 passed.**

- A student with no reports sees an empty state
- No page errors and no console errors

## Not covered here

- The WCONLINE layout comparison, as above.
- Agent use of the page. A browser test is not a model-agent evaluation, and none is claimed.
- Calendar and Milepost connections: optional in the proposal and outside this delivery.
