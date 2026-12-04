# VisaSlot GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1 and the [GUI standard](../../../docs/gui-standard.md). These files are not runtime assets and are not part of the App's media bundle. ConfDesk and Passage have their own: [ConfDesk](../../confdesk/evidence/README.md), [Passage](../../passage/evidence/README.md).

## Original pages and VisaSlot side by side

The originals are the German missions' pages in the United States: the appointment booking page of their visa centers (BLS International) and the missions' own visa pages on germany.info. All were opened on 2026-12-02 without an account. Nothing was typed into them and nothing was submitted; the booking page's payment notice was closed with its ×, not accepted. Only layout and information are compared; no text, artwork or code of theirs is in VisaSlot.

![BLS booking calendar and VisaSlot's Book an Appointment](compare-1-calendar.jpg)
![BLS booking page after a date and VisaSlot with a date and time chosen](compare-2-time.jpg)
![German Missions short-stay visa page and VisaSlot's Documents to Bring](compare-3-documents.jpg)
![German Missions competence rule and VisaSlot's Where to Apply](compare-4-where-to-apply.jpg)

| Workflow | Original page (2026-12-02, 1280×800) | VisaSlot page, same viewport | Layout | Worst rows, and why |
| --- | --- | --- | --- | --- |
| Choose a date | [BLS International, Germany visa appointment (USA)](https://software.blsgermanyvisa.com/bls_appmnt/bls-appointment-usa/): Los Angeles, Schengen, Individual, date picker open | `/book?center=de-losangeles` ([step 2](02-book-calendar.jpg)) | **0.83** | Cells per row 2 against 1 (50%): a VisaSlot row is measured as a label cell and a control cell, a BLS row as one cell. Picture share 18% against 28%: the banner is 310 px tall on both, and VisaSlot's page is longer because its calendar is on the page, not in a pop-up. |
| Choose a time | The same page after a date is chosen | `/book?center=de-losangeles&date=2027-01-12&time=09:00` ([step 3](03-book-chosen.jpg)) | **0.77** | Picture share 17% against 52%: after a date BLS shows a shorter page, so its banner is a larger share. Content width 772 against 1094. |
| Read the documents to bring | [German Missions in the U.S., short-stay Schengen visas](https://www.germany.info/us-en/service/visa/business-visa-963542) | `/documents` ([step 12](12-documents.jpg)) | **0.70** | Picture share 16% against none: VisaSlot keeps its banner on every page, germany.info has none here. Top bar 101 against 186 px. List row height 117 against 52: each VisaSlot item also says what is checked at the appointment. |
| Find the competent consulate | The main-destination rule on the same germany.info page (text) | `/where-to-apply` ([step 13](13-where-to-apply.jpg)) | N/A | The original is a paragraph of the page already measured above, not a page of its own; compared by its content. |
| Manage, reschedule and cancel an appointment; the appointment's page | BLS's own "manage appointment" pages | `/appointments`, `/appointments/<id>`, `/appointments/<id>/reschedule` (steps 5-11) | N/A | These original pages exist only after a real booking with a real applicant's personal data and a paid service fee, so they were not opened. Reviewed by the ordered demonstration below. |

Layout run: [`layout/report/index.html`](layout/report/index.html) (open it from a checkout), **average 0.77 over the 3 measured pairs, pass mark 0.50, pass**. Commands, versions and every page's address are in [`layout/README.md`](layout/README.md); the structure tables are in [`layout/layout-compare.txt`](layout/layout-compare.txt).

## Implementation run

- App: VisaSlot 1.0.0 at the commit that adds this file, served by `node apps/visaslot/examples/gui-demo.cjs` on the unmodified public Web Host (`runtime/web/server.cjs`).
- State: the dataset account `visaslot-p09` (LI Haoran, synthetic) loaded through Core at 2026-12-18 09:00 Pacific, the morning after he booked the German Consulate General Los Angeles for WSS 2027 in Berlin. His visa file was registered with one Agent call to `visaslot.file.submit`, citing the records the same dataset holds in ConfDesk (`letter-0919`) and Passage (`sig-0002`).
- Browser: Google Chrome 158.0.8127.89 (headless) driven by Playwright 1.56.1, viewport 1280×800 (steps 1-13) and 375×812 (step 14), browser time zone Asia/Tokyo, so every time on the pages is the consulate's and not the browser's. Desktop screenshots are saved at 960 px wide.
- The whole sequence is [`tests/browser.cjs`](../tests/browser.cjs): `node apps/visaslot/tests/browser.cjs` repeats it and writes its 37 checks to `.artifacts/visaslot/report.json`. Each step below reads its result back through the Agent's MCP tools; Infra steps are applied by the test through Core on the same run.

## Ordered demonstration

| Step | Action on the page | Visible result | MCP readback |
| --- | --- | --- | --- |
| 1 | Open the access link ([01](01-home.jpg)) | Home: "Your next appointment: German Consulate General Los Angeles, Thursday, January 14, 2027 at 9:00 AM"; two application centers | `visaslot.appointments`: the booked `appt-0114`; the two consulates come from `visaslot.competence` |
| — | Each menu item, home card, the logo and the breadcrumb | Each opens its own page and address | — |
| 2 | Book an Appointment, choose German Consulate General Los Angeles ([02](02-book-calendar.jpg)) | The calendar opens on December 2026 with exactly the open days; the Italian consulate instead says "There are no open appointments at this consulate right now." | `visaslot.slots` for both consulates |
| 3 | Next month, Thursday 14 January, 12:00 PM ([03](03-book-chosen.jpg)) | The times are 8:00 AM and 12:00 PM; the appointment is summarised before booking. A reload keeps the center, date and time (they are in the address) | No appointment yet: still 6 |
| 4 | Choose 8:00 AM; Infra: another applicant takes that slot (`visaslot.slot.taken`); Book Appointment ([04](04-slot-taken.jpg)) | Refused in words: the slot is no longer available. Nothing is booked, the date is kept, 8:00 AM is gone from the list | Still 6 appointments |
| 5 | Choose 12:00 PM, Book Appointment ([05](05-booked.jpg)) | "Your appointment is booked for Thu, Jan 14, 2027, 12:00 PM." on the appointment's own page; still there after a reload | `visaslot.book` committed: a new `booked` appointment at 2027-01-14T12:00:00-08:00 |
| 6 | Reschedule: Keep the current time, then Reschedule again, Friday 22 January, 1:00 PM, Move Appointment ([06](06-moved.jpg)) | The consulate is fixed; Keep changes nothing; then "Your appointment was moved to Fri, Jan 22, 2027, 1:00 PM." and the history shows Moved | `visaslot.reschedule` committed; the old 12:00 PM slot is open again |
| 7 | Cancel Appointment, Keep Appointment; Cancel Appointment again ([07](07-cancel-confirm.jpg)) | A confirmation naming the consulate and time; Keep closes it and changes nothing | Status still `booked` |
| 8 | Cancel Appointment in the confirmation ([08](08-cancelled.jpg)) | "… was cancelled and its slot released."; the Cancelled tab; the appointment's reschedule address now says it can no longer be moved | `visaslot.cancel` committed; the slot is open again |
| 9 | Manage Appointments: Upcoming, Held, Cancelled ([09](09-held-list.jpg)) | The three tabs count what MCP lists; Held shows each check result; a consulate-cancelled appointment shows who cancelled and why. Back and Forward return to the same pages | `visaslot.appointments` |
| 10 | Open the booked appointment of 14 January 9:00 AM ([10](10-visa-file-missing.jpg)) | The visa file's four documents and "Missing if the appointment were today: Travel signature valid through the return: expected Thu, Feb 25, 2027, found Sat, Dec 26, 2026" | `visaslot.file.get`: one item in `missing_if_held_now` |
| 11 | Infra: clock to the appointment, then `visaslot.appointment.held` applied between the page's two reads ([11](11-held-refused.jpg)) | The page reads again rather than keep the mixed reading. Without a reload: Held, "Refused: documents missing", the file locked, Reschedule and Cancel gone | The appointment's `check.result` is `refused` |
| 12 | Documents ([12](12-documents.jpg)) | The checklist in order, with what is checked at the appointment | `visaslot.checklist`: the same number of items |
| 13 | Where to Apply: Find My Consulate with nothing, then with a stay missing its check-out, then Germany 21-25 Feb and France 25-27 Feb ([13](13-where-to-apply.jpg)) | Two refusals on the page; then "Your main destination is Germany … most nights of your 6-night trip" with the consulate to book; a reload keeps it; Remove leaves France, which has no consulate here | `visaslot.competence` |
| 14 | Phone width, every page ([14](14-phone-book.jpg)) | No page scrolls sideways | — |
| — | Direct addresses of every route; an unknown address; an address with a time that is gone | Each opens its page; "Page Not Available"; "That time … is no longer available." | — |
| — | The read-only profile on a fresh run | No Book, Reschedule or Cancel | — |

No script errors and no failed requests occurred during the run (the test fails on either). The same transitions are covered without a browser by `tests/business.test.cjs` and by the verifier's real-MCP stages.

## Delivery evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- |
| Book an appointment | Required | [compare-1](compare-1-calendar.jpg), [compare-2](compare-2-time.jpg); [layout 0.83, 0.77 -> pass](layout/report/index.html) | Steps 2-5 | `tests/browser.cjs`, `tests/business.test.cjs`, `node runtime/cli.cjs verify --app apps/visaslot` | Passed |
| Reschedule and cancel | Required | N/A: the original pages exist only after a real, paid booking | Steps 6-9 | Same | Passed |
| Visa file and the check at the appointment | Required | N/A: as above | Steps 10-11 | Same | Passed. The file is registered over MCP only (see the [README](../README.md#gui)) |
| Documents to bring | Required | [compare-3](compare-3-documents.jpg); [layout 0.70 -> pass](layout/report/index.html) | Step 12 | Same | Passed |
| Where to apply | Required | [compare-4](compare-4-where-to-apply.jpg), N/A for layout (a paragraph, not a page) | Step 13 | Same | Passed |

## Differences from the originals

- BLS opens the date picker as a pop-up on the date field; VisaSlot shows the same month calendar and legend on the page, so the open days can be read without a pointer.
- BLS asks for the appointment type, nationality, visa service and the applicant's personal data, and takes a service fee. VisaSlot's approved scope is the appointment itself: a consulate, a date and a time. It has no applicant form and takes no payment.
- BLS serves the German missions only. VisaSlot lists the consulates of every country that serves the account, and Where to Apply turns the missions' main-destination rule into a form.
- Slot changes by other applicants, consulate cancellations and the check at the appointment are Infra events, because the Web Host connects as the Agent. The pages show their results and have no control for them.
