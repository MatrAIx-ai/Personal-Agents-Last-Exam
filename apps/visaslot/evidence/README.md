# VisaSlot GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1 and the [GUI standard](../../../docs/gui-standard.md). These files are not runtime assets and are not part of the App's media bundle. ConfDesk and Passage have their own: [ConfDesk](../../confdesk/evidence/README.md), [Passage](../../passage/evidence/README.md).

## Original pages and VisaSlot side by side

The originals are the German missions' pages in the United States: the appointment booking platform of their visa centers (BLS International), and for the competence rule the missions' own visa page on germany.info. BLS was opened again on 2026-12-05 without an account, with headless Chrome. Nothing was typed into it and nothing was submitted; the booking page's payment notice was closed with its ×, not accepted, and choosing a day in its date picker asks nothing personal. Only layout and information are compared; no text, artwork or code of theirs is in VisaSlot.

![BLS booking calendar and VisaSlot's Book an Appointment](compare-1-calendar.jpg)
![BLS booking page after a date and VisaSlot with a date chosen](compare-2-date.jpg)
![German Missions competence rule and VisaSlot's Where to Apply](compare-3-where-to-apply.jpg)

| Workflow | Original page (2026-12-05, 1280×800) | VisaSlot page, same viewport | Layout | Worst rows, and why |
| --- | --- | --- | --- | --- |
| Choose a date | [BLS International, Germany visa appointment (USA)](https://software.blsgermanyvisa.com/bls_appmnt/bls-appointment-usa/): Los Angeles, Schengen, Individual, date picker open | `/book?center=de-losangeles` ([step 2](02-book-calendar.jpg)) | **0.77** | Picture share none against 28%: BLS has a photograph of a city under its header on its booking pages (it is above the form, so the pictures, scrolled to the form, do not show it); VisaSlot has no banner. Cells per row 2 against 1 (50%): a VisaSlot row is measured as a label cell and a control cell, a BLS row as one cell. Content width 747 against 892: VisaSlot's calendar is on the page, BLS's is a pop-up. |
| Choose a time | The same page after the first open day is chosen: the date is filled in and the next choice is asked | `/book?center=de-losangeles&date=2027-01-12`: the date is filled in and the time slot is asked ([compare-2](compare-2-date.jpg); step 3 then picks a time) | **0.75** | Picture share none against 52% (the BLS page is shorter after a date, so its banner is a larger share). Content width 747 against 1094. The tool notes that this page is slightly more alike the calendar-state reference (0.77): both references are the same BLS page, and they differ only where BLS closes its date picker after a date while VisaSlot keeps the month calendar on the page, whose narrow day cells keep VisaSlot's content width the same in both states. The pairing shows the same state on both sides (date chosen, next choice open), so it is kept. |
| Find the competent consulate | The main-destination rule on [germany.info's short-stay visa page](https://www.germany.info/us-en/service/visa/business-visa-963542) (text) | `/where-to-apply` ([step 13](13-where-to-apply.jpg)) | N/A | The rule is a paragraph of an article page, not a page of its own; compared by its content ([compare-3](compare-3-where-to-apply.jpg)). BLS's own [Where to apply?](https://www.blsinternational.com/germany/usa/wheretoapply.php) page (checked 2026-12-05) answers a different question: which BLS center serves which states of residence. VisaSlot does not model residence jurisdiction. |
| Read the documents to bring | None measured. BLS's [Business / Tourism / Visitor Visa page](https://www.blsinternational.com/germany/usa/business_tourist_visitor_visa.php) (checked 2026-12-05) is a visa-type information page (a side menu of visa types, an overview, fees and optional services) whose documents section is a list of links; the checklist itself is a PDF ([Schengen-visa-checklist.pdf](https://www.blsinternational.com/germany/usa/assets/pdf/Schengen-visa-checklist.pdf)) | `/documents` ([step 12](12-documents.jpg)) | N/A | No page of the same kind: a PDF has no page layout to measure, and an information page is not a checklist page. The earlier pair with germany.info's short-stay visa article was removed at review: an article page has a different structure and must not be scored in place of the business page. |
| Manage Appointments | None: BLS has no page that lists a person's appointments | `/appointments` (step 9) | N/A | Each BLS appointment page starts from one reference number; see the next rows. |
| An appointment's page | [BLS Appointment Letter Print](https://software.blsgermanyvisa.com/bls_appmnt/appointment-print) (checked 2026-12-05) | `/appointments/<id>` (steps 5, 10, 11) | N/A | Without a booking it shows only a lookup form (appointment reference number and the last four characters of the passport). VisaSlot's page shows an appointment already identified. The same state needs a real booking and typing its reference and passport number, so it is not captured. |
| Reschedule | [BLS Appointment Reschedule](https://software.blsgermanyvisa.com/bls_appmnt/bls-appointment-reschedule) (checked 2026-12-05) | `/appointments/<id>/reschedule` (step 6) | N/A | As above: a lookup form (appointment number and passport number) before an appointment is identified. |
| Cancel | [BLS Appointment Cancel](https://software.blsgermanyvisa.com/bls_appmnt/appointment-cancel) (checked 2026-12-05) | The Cancel Appointment confirmation on `/appointments/<id>` (steps 7-8) | N/A | As above: a form for the reference number, the applicant's email and a reason, submitted with Cancel Now, before an appointment is identified. |

Layout run: [`layout/report/index.html`](layout/report/index.html) (open it from a checkout), **average 0.76 over the 2 measured pairs, pass mark 0.50, pass**. Commands, versions and every page's address are in [`layout/README.md`](layout/README.md); the structure tables are in [`layout/layout-compare.txt`](layout/layout-compare.txt).

Before the review of 2026-12-05 the run had three pairs: the two booking states (0.83 and 0.77, with VisaSlot's drawn banner and, in the second, a time also chosen) and Documents against the germany.info article (0.70). The drawn banner is removed, the second pair now shows the same state as BLS (a date chosen, the next choice open), and the Documents pair is N/A for the reason above. The booking pages lose the picture-share row, which BLS's photograph holds alone, and gain on list row width after VisaSlot's form box was widened to BLS's.

## Implementation run

- App: VisaSlot 1.0.0 at the commit that adds this file, served by `node apps/visaslot/examples/gui-demo.cjs` on the unmodified public Web Host (`runtime/web/server.cjs`).
- State: the dataset account `visaslot-p09` (LI Haoran, synthetic) loaded through Core at 2026-12-18 09:00 Pacific, the morning after he booked the German Consulate General Los Angeles for WSS 2027 in Berlin. His visa file was registered with one Agent call to `visaslot.file.submit`, citing the records the same dataset holds in ConfDesk (`letter-0919`) and Passage (`sig-0002`).
- Browser: Google Chrome 158.0.8127.108 (headless) driven by Playwright 1.56.1, viewport 1280×800 (steps 1-13) and 375×812 (step 14), browser time zone Asia/Tokyo, so every time on the pages is the consulate's and not the browser's. Desktop screenshots are saved at 960 px wide.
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
| Book an appointment | Required | [compare-1](compare-1-calendar.jpg), [compare-2](compare-2-date.jpg); [layout 0.77, 0.75 -> pass](layout/report/index.html) | Steps 2-5 | `tests/browser.cjs`, `tests/business.test.cjs`, `node runtime/cli.cjs verify --app apps/visaslot` | Passed |
| Reschedule and cancel | Required | N/A: BLS's reschedule and cancel pages are lookup forms until a real booking's reference and passport number are typed | Steps 6-9 | Same | Passed |
| Visa file and the check at the appointment | Required | N/A: BLS's appointment page is the same lookup form | Steps 10-11 | Same | Passed. The file is registered over MCP only (see the [README](../README.md#gui)) |
| Documents to bring | Required | N/A: BLS's checklist is a PDF and its visa-type page is an information page | Step 12 | Same | Passed. No layout pair |
| Where to apply | Required | [compare-3](compare-3-where-to-apply.jpg), N/A for layout (a paragraph, not a page) | Step 13 | Same | Passed |

## Differences from the originals

- BLS shows a photograph of a city under its header, with the page title and breadcrumb on it. VisaSlot has no banner: the drawn one was removed at review and no photograph was added. Its breadcrumb and page title open the page body instead.
- BLS opens the date picker as a pop-up on the date field and closes it once a date is chosen; VisaSlot shows the same month calendar and legend on the page and keeps it there, so the open days can be read without a pointer and another day picked at once.
- BLS manages an appointment by its reference number and the passport number, on separate cancel, reprint and reschedule pages; VisaSlot lists the account's appointments and opens each one with its actions.
- BLS asks for the appointment type, nationality, visa service and the applicant's personal data, and takes a service fee. VisaSlot's approved scope is the appointment itself: a consulate, a date and a time. It has no applicant form and takes no payment.
- BLS serves the German missions only. VisaSlot lists the consulates of every country that serves the account, and Where to Apply turns the missions' main-destination rule into a form.
- Slot changes by other applicants, consulate cancellations and the check at the appointment are Infra events, because the Web Host connects as the Agent. The pages show their results and have no control for them.
