# VisaSlot GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. See also [ConfDesk](../../confdesk/evidence/README.md) and [Passage](../../passage/evidence/README.md).

## Reference and implementation side by side

The reference pages are the ones named in the approved proposal and in the [README source notes](../README.md#source-notes). They were captured on 2026-11-29 at a 1280-pixel window, without signing in: with headless Chrome, or in the Claude desktop browser where a site refuses headless Chrome. They are here to compare the workflow, not to copy branding or layout.

![German Missions' Schengen visa page and VisaSlot's checklist](compare-1-competent-consulate.jpg)
![France-Visas home page and VisaSlot's French appointment](compare-2-france-visas.jpg)

| Reference | Workflow it illustrates | VisaSlot counterpart | Captured |
| --- | --- | --- | --- |
| [German Missions in the US, Schengen and business visa](https://www.germany.info/us-en/service/visa/business-visa-963542) | Apply at the mission of the main destination; the documents the mission checks | Checklist: "Appointment at the competent consulate" and the other items, each with the rule that checks it (step 12); Find slots at the German consulate (steps 2–7) | Yes, [compare-1](compare-1-competent-consulate.jpg) |
| Same site, [visa overview](https://www.germany.info/us-en/service/visa) and [insurance page](https://www.germany.info/us-en/service/visa/medical-health-insurance/953982) | The documents an applicant brings | Checklist (step 12) | Linked |
| [France-Visas](https://france-visas.gouv.fr/) | Online application and appointment for France | The French consulate's appointment (steps 1, 8–9) | Yes, [compare-2](compare-2-france-visas.jpg): the home page, in the Claude desktop browser (it refuses headless Chrome). The application itself needs an account and was not opened. |

Documented alternative for the booking screens: the appointment calendars themselves run on an external service provider that needs an applicant account and real passport data, so they were not opened. VisaSlot's slot list and booking are compared with the public pages' description of the process instead: find a slot at the competent consulate, book it, bring the listed documents.

## Implementation run

- App: VisaSlot 1.0.0 at the commit submitted with `/submit-implementation`, served by `node runtime/web/server.cjs --app visaslot --registry registry.paperwork.json --run visaslot-evidence-v2 --state-dir <new dir> --profile sandbox`, with the shipped `fixtures/` (account `visaslot-mingyu`, passport name `ZHAO Mingyu`, synthetic). The run starts at the registry's `initial_time`, 2027-02-08 20:30 Chicago.
- Browser: the Chromium 156 browser pane of the Claude desktop app on macOS, viewport 1280×800 (steps 1–12) and 375×812 (step 13), browser time zone America/Chicago (both consulates are in Chicago). Desktop screenshots are scaled to 800×500.
- Infra steps (another applicant taking a slot, clock moves, the hold) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs); the page was then refreshed or reloaded. The visa file has no form (its nested accommodation list does not fit the shared Host form), so it was registered with the same script as one Agent call to `visaslot.file.submit`, with the documents built by [`visa-file.cjs`](../../../examples/workflows/trip-paperwork/visa-file.cjs) from the corrected ConfDesk letter and the Passage signature of the other two runs.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page, select the booked appointment ([01](01-booked.jpg)) | `appt-0324` at the French consulate, booked with no file; one held appointment from 2026 | "Wed, Mar 24, 2027, 9:00 AM (consulate time)", "No visa file"; Held shows 1 |
| 2 | Find slots: `de-chicago`, 2027-03-15 to 2027-04-10 ([02](02-find-slots-form.jpg)) | | |
| 3 | Submit ([03](03-slots.jpg)) | Open German slots, earliest first, each with Book | Tue Mar 16 9:00 AM, Wed Mar 17 2:00 PM, Wed Mar 31 9:00 AM, Tue Apr 6 9:30 AM, all version 1 |
| — | Infra: clock to 2027-02-10 09:00; `visaslot.slot.taken` for 03-17 14:00 (another applicant) | | Committed |
| 4 | Book on the Mar 17, 2:00 PM row ([04](04-book-form.jpg)) | The form is filled from the row: consulate, time in the browser's time zone, slot version | `de-chicago`, 03/17/2027 02:00 PM, version 1 |
| 5 | Submit without refreshing ([05](05-stale-page.jpg)) | Rejected: the page's state version is stale; nothing booked | "This record changed. Close this form and refresh before trying again." |
| 6 | Refresh, then the same booking from Book a slot ([06](06-slot-taken.jpg)) | Rejected: the slot was taken between search and book (`slot_unavailable`) | "The slot at 2027-03-17T14:00:00-05:00 is no longer available. Search again." |
| 7 | Change the time to 03/31/2027 9:00 AM, submit ([07](07-booked-0331.jpg)) | `visaslot.book` commits; a German appointment on 03-31 | "Appointment booked."; Booked shows 2 |
| 8 | Select `appt-0324`, Cancel appointment ([08](08-cancel-confirm.jpg)) | A confirmation that names the appointment, with its version filled in and a way back | "Cancel your appointment at Consulate General of France in Chicago on Wed, Mar 24, 2027, 9:00 AM (consulate time)?"; Keep appointment / Cancel appointment |
| 9 | Cancel appointment ([09](09-cancelled.jpg)) | Cancelled by the applicant; the history keeps the booking | "Appointment cancelled."; cancelled by applicant; history Booked, Cancelled |
| — | Infra: clock to 2027-03-26 19:00; Agent `visaslot.file.submit` on `appt-0331`; Refresh | | Committed, version 1 |
| 10 | Select `appt-0331`, Visa file ([10](10-visa-file.jpg)) | `visaslot.file.get`: the registered documents with their sources; nothing missing if held now | "Nothing missing if the appointment were held now."; letter `ZHAO Mingyu` issued Mar 26 from ConfDesk `letter-0388-c1`; signature valid until Feb 15, 2028 from Passage `sig-0142`; stays DE Apr 19–25 and FR Apr 25–30; travel Apr 19–30 |
| — | Infra: clock to 2027-03-31 09:00; `visaslot.appointment.held` for `de-chicago` 09:00 | | Committed |
| 11 | Reload the page, Held, select the German appointment ([11](11-held-complete-after-reload.jpg)) | Held as `complete`; state comes from storage | "complete at Wed, Mar 31, 2027, 9:00 AM"; history Booked, Held; visa file v1 |
| 12 | Checklist `business` ([12](12-checklist.jpg)) | Required documents, each with the rules that check it | Each item shows "Checked by VisaSlot: …" or "Bring it; VisaSlot does not check it." |
| 13 | Phone width, Held ([13](13-mobile-held.jpg)) | Sections and actions reachable without sideways scrolling; readable type | Navigation wraps; titles 15 px, details 15 px |

The refused case (the same file with the uncorrected letter, refused on `name_matches_passport`) is step 9 of the [trip-paperwork workflow](../../../examples/workflows/trip-paperwork/README.md); `tests/business.test.cjs` covers each rule failing on its own, reschedule, consulate cancellation, replayed holds and a file replaced before and rejected after the appointment.

## Differences from the references

- Slot availability changes, consulate cancellations and the hold are Infra events at their times; the page shows the result.
- The visa file is registered through MCP, not a form (see the implementation run above). The page shows it read-only, as document cards.
- No visa decision, fees, biometrics or document uploads, as in the approved scope. The check applies six rules to the registered facts.
- Step 5's message is the shared Host's text for a stale state version; step 6 is VisaSlot's own `slot_unavailable`, which names the slot by its stored timestamp.
- Find slots, Visa file and Checklist show their result with VisaSlot's own layout through the Host's optional `render` hook for read results (see the [validation notes](../../../docs/validation/trip-paperwork-portals.md)).
