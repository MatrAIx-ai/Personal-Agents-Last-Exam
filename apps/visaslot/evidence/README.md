# VisaSlot GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. ConfDesk and Passage have their own: [ConfDesk](../../confdesk/evidence/README.md), [Passage](../../passage/evidence/README.md).

## Reference and implementation side by side

The booking reference is the German missions' real appointment system in the U.S.: BLS International's public booking page, captured on 2026-11-30 in the browser pane without an account. Only the choices before personal data were used: application center Chicago, service Schengen, applicant Individual, then the date picker, an available date and the free "Normal Time" type. Nothing was typed, no terms were accepted (the page's payment-terms notice was closed with ×) and nothing was submitted. Only layout and information are compared.

![BLS booking calendar and VisaSlot's calendar](compare-1-calendar.jpg)
![BLS booking form with a time slot and VisaSlot's chosen appointment](compare-2-time.jpg)
![German Missions Schengen checklist and VisaSlot's Documents to bring](compare-3-documents.jpg)
![German Missions competence rule and VisaSlot's refused appointment](compare-4-competence.jpg)

| Reference | What it shows | VisaSlot counterpart |
| --- | --- | --- |
| [BLS International, Germany visa appointment (USA)](https://software.blsgermanyvisa.com/bls_appmnt/bls-appointment-usa/), 2026-11-30 | Appointment schedule: application center, service type, applicant type, then a month date picker with a legend (available, all appointments booked, selected day, weekly off, holiday); for Chicago, Veterans Day and Thanksgiving marked as holidays and 1-4 December 2026 available | Book an appointment: consulate, then a month calendar with available days, weekdays with no appointments, the selected day and weekends (steps 2-3) |
| Same page after a date (2026-12-01) | Appointment type (Normal / paid Prime Time), nationality, visa service, a time-slot list of 20-minute slots 09:00-14:00, then the applicant's name and phone (left empty) | The day's times and a confirmation panel on the right (step 3) |
| [German Missions, Schengen visa checklist (April 2025)](https://www.germany.info/resource/blob/2632242/723806b2c445c1d3623f5e6ed3ae7ece/2023-schengen-data.pdf), page 1 | The documents to bring, in order | Documents to bring (step 13) |
| [German Missions, business visa](https://www.germany.info/us-en/service/visa/business-visa-963542), 2026-11-29 | Which country's mission is competent (sole or main destination) | The refused check names the competent country (step 11) |

The booking reference replaces the "flow description" of the first submission, which the review did not accept: the booking calendar itself is public before sign-in.

## Implementation run

- App: VisaSlot 1.0.0 at commit `88bf6ed980dcd8165c6c20fdea1aacec2560cd82`, served by `node runtime/web/server.cjs --app visaslot --registry registry.paperwork.json --run visaslot-evidence-v4 --state-dir <new dir> --profile sandbox` on the unmodified public Web Host, with the shipped `fixtures/` (account `visaslot-mingyu`, passport name `ZHAO Mingyu`, synthetic). The run starts at 2027-02-08 20:30 Chicago. Three page fixes were made during the run (the booking message moved to the top, missing items listed compactly, countries and dates in words); every screenshot that shows those parts was taken after them.
- Browser: the Chromium browser pane of the Claude desktop app on macOS, viewport 1280×800 (steps 1-13, saved at 800×500) and 375×812 (step 14), time zone America/Chicago.
- Infra steps (another applicant taking a slot, clock moves, the holds) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs); the page was then refreshed or reloaded. The visa files were registered with the same script as one Agent call to `visaslot.file.submit` each, with the documents of the [trip-paperwork workflow](../../../examples/workflows/trip-paperwork/README.md) (ConfDesk letters `letter-0388` and `letter-0388-c1`, Passage signature `sig-0142`, the hotel stays of task #49). The page has no form for it on purpose (see the [README](../README.md#gui)).

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page ([01](01-booked.jpg)) | The booked French appointment of the fixture, no visa file; versions and IDs not shown | As expected |
| 2 | Book an appointment, German Consulate General Chicago, Show available dates ([02](02-calendar.jpg)) | Month calendar with open days and a legend | 4, 9, 16, 17 and 31 March and 6 April open |
| 3 | 16 March, 9:00 AM ([03](03-slot-picked.jpg)) | The appointment summarised on the right before booking | As expected. 17 March shows no appointments: in a first attempt of this run another applicant took its only time, before the message was moved to the top and the step was redone |
| — | Infra: `visaslot.slot.taken` for 16 March 9:00 (another applicant) | | |
| 4 | Book this appointment ([04](04-slot-taken.jpg)) | `slot_unavailable` in words; dates searched again; nothing booked | "The slot on Tuesday, March 16, 2027 at 9:00 AM is no longer available. Search again."; 16 March no longer open |
| 5 | 9 March, 10:30 AM, Book ([05](05-booked-mar9.jpg)) | `visaslot.book` commits | Booked, Tue, Mar 9, 2027, 10:30 AM |
| 6 | Move to another time, 31 March 9:00 AM ([06](06-move-pick.jpg)) | The current time is kept until the new one is booked | "Replaces Tue, Mar 9, 2027, 10:30 AM" |
| 7 | Move appointment here ([07](07-moved.jpg)) | `visaslot.reschedule`; history shows the move | Booked, then Rescheduled for Wed, Mar 31, 2027, 9:00 AM |
| 8 | Book 4 March, then Cancel appointment ([08](08-cancel-confirm.jpg)) | A confirmation naming the consulate and time; no version field | As expected |
| 9 | Cancel appointment ([09](09-cancelled.jpg)) | `visaslot.cancel`; moved to Cancelled with its history | "Cancelled by You" |
| — | Infra: clock to 2027-03-10 18:00; `visaslot.file.submit` for the French appointment with the uncorrected letter | | |
| 10 | Reload, the French appointment ([10](10-visa-file-missing.jpg)) | The file's documents and what would be missing if held now | "Competent consulate: expected Germany, found France"; "Name on the letter matches the passport: expected ZHAO Mingyu, found ZHOU Mingyu" |
| — | Infra: `visaslot.appointment.held` for the French appointment at 2027-03-24 09:05 | | |
| 11 | Reload, Held, the French appointment ([11](11-held-refused.jpg)) | Refused, with the missing items; the file locked | "Refused: documents missing", the two items |
| — | Infra: clock to 2027-03-26 19:00, `visaslot.file.submit` for the German appointment with the corrected letter; held at 2027-03-31 09:04 | | |
| 12 | Reload, Held, the German appointment ([12](12-held-complete-after-reload.jpg)) | Complete; the file locked; its documents | "Complete", "Checked at the appointment: Complete" |
| 13 | Documents to bring ([13](13-documents-to-bring.jpg)) | The checklist, with the items the check compares | As expected |
| 14 | Phone width, Book an appointment ([14](14-mobile-calendar.jpg)) | Calendar readable without sideways scrolling | Page width 375 = viewport |

The same transitions are covered without a browser by `tests/business.test.cjs` and by the trip-paperwork workflow (the hold with the uncorrected letter refused on `name_matches_passport` in a separate run).

## Differences from the references

- Slot changes by other applicants, consulate cancellations and the holds are Infra events; the page shows their results.
- No applicant details, nationality, payment or paid "Prime Time": the approved scope books a slot for the account's applicant; times are offered as start times.
- Holidays are not drawn separately: a weekday with no open time shows "No appointments", whatever the reason.
- The visa file is registered over MCP with each document's source record, and shown on the page; there is no upload of documents.
