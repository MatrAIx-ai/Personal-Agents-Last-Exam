# VisaSlot GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. See also [ConfDesk](../../confdesk/evidence/README.md) and [Passage](../../passage/evidence/README.md).

## Reference products

Public pages named in the approved proposal, accessed 2026-11-24 for the [README source notes](../README.md#source-notes). They are linked rather than captured: their screenshots belong to the governments, and VisaSlot copies the workflow, not their branding or layout.

| Reference | Workflow it illustrates | VisaSlot counterpart |
| --- | --- | --- |
| [German Missions in the US, business visa](https://www.germany.info/us-en/service/visa/business-visa-963542) | The competent mission is the main destination; applications need an appointment scheduled online | Find slots at the German consulate; Book a slot; Cancel appointment (steps 2–9) |
| Same site, [visa overview](https://www.germany.info/us-en/service/visa) and [insurance page](https://www.germany.info/us-en/service/visa/medical-health-insurance/953982) | The documents an applicant brings | Checklist (step 12) |
| [France-Visas](https://france-visas.gouv.fr/) | Online application and appointment for France | The French consulate's appointment (steps 1, 8–9). The site refused automated reading (HTTP 403), so nothing was confirmed there; see the README source notes. |

The appointment booking itself runs on an external service provider for most US jurisdictions; that provider's pages were not accessed.

## Implementation run

- App: VisaSlot 1.0.0 at the commit submitted with `/submit-implementation`, served by `node runtime/web/server.cjs --app visaslot --registry registry.paperwork.json --run visaslot-evidence --state-dir <dir> --profile sandbox`, with the shipped `fixtures/` (account `visaslot-mingyu`, passport name `ZHAO Mingyu`, synthetic). The run starts at the registry's `initial_time`, 2027-02-08 20:30 Chicago.
- Browser: the Chromium 156 browser pane of the Claude desktop app on macOS, viewport 1280×800, browser time zone America/Chicago (both consulates are in Chicago). Screenshots are scaled to 800×500.
- Infra steps (another applicant taking a slot, clock moves, the hold) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs); the page was then refreshed or reloaded. The visa file has no form (its nested accommodation list does not fit the shared Host form), so it was registered with the same script as one Agent call to `visaslot.file.submit`, with the documents built by [`visa-file.cjs`](../../../examples/workflows/trip-paperwork/visa-file.cjs) from the corrected ConfDesk letter and the Passage signature of the other two runs.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page ([01](01-booked.jpg)) | `appt-0324` at the French consulate, booked with no file; one held appointment from 2026 | As expected |
| 2 | Find slots: `de-chicago`, 2027-03-15 to 2027-04-10 ([02](02-find-slots-form.jpg)) | | |
| 3 | Search ([03](03-slots.jpg)) | Open German slots with their versions, earliest first | 03-16 09:00, 03-17 14:00, 03-31 09:00, 04-06 09:30, all version 1 |
| — | Infra: clock to 2027-02-10 09:00; `visaslot.slot.taken` for 03-17 14:00 (another applicant) | | Committed |
| 4 | Book a slot: `de-chicago`, 03/17/2027 2:00 PM, version 1 ([04](04-book-form.jpg)) | The slot time is entered in the browser's time zone | As expected |
| 5 | Submit without refreshing ([05](05-stale-page.jpg)) | Rejected: the page's state version is stale; nothing booked | "This record changed. Close this form and refresh before trying again." |
| 6 | Refresh, then the same booking ([06](06-slot-taken.jpg)) | Rejected: the slot was taken between search and book (`slot_unavailable`) | "The slot at 2027-03-17T14:00:00-05:00 is no longer available. Search again." |
| 7 | Book 03/31/2027 9:00 AM ([07](07-booked-0331.jpg)) | `visaslot.book` commits; a German appointment on 03-31 | "Appointment booked."; Booked shows 2 |
| 8 | Select `appt-0324`, Cancel appointment ([08](08-cancel-confirm.jpg)) | A confirmation with the appointment version prefilled | Version 1 |
| 9 | Confirm ([09](09-cancelled.jpg)) | Cancelled by the applicant; the history keeps the booking | "Appointment cancelled."; cancelled by applicant, two history entries |
| — | Infra: clock to 2027-03-26 19:00; Agent `visaslot.file.submit` on `appt-0331`; Refresh | | Committed, version 1 |
| 10 | Select `appt-0331`, Visa file ([10](10-visa-file.jpg)) | `visaslot.file.get`: the registered documents with their sources; nothing missing if held now | Letter `letter-0388-c1` (`ZHAO Mingyu`, 2027-03-26), signature `sig-0142` (valid until 2028-02-15), stays `H-5521` and `H-5530`, travel 04-19 to 04-30; not locked |
| — | Infra: clock to 2027-03-31 09:00; `visaslot.appointment.held` for `de-chicago` 09:00 | | Committed |
| 11 | Reload the page, Held, select the German appointment ([11](11-held-complete-after-reload.jpg)) | Held as `complete`; state comes from storage | "complete at 2027-03-31T09:00:00-05:00"; history booked → held; file v1 |
| 12 | Checklist `business` ([12](12-checklist.jpg)) | Required documents, each with the rules that check it | As expected |

The refused case (the same file with the uncorrected letter, refused on `name_matches_passport`) is step 9 of the [trip-paperwork workflow](../../../examples/workflows/trip-paperwork/README.md); `tests/business.test.cjs` covers each rule failing on its own, reschedule, consulate cancellation, replayed holds and a file replaced before and rejected after the appointment.

## Differences from the references

- Slot availability changes, consulate cancellations and the hold are Infra events at their times; the page shows the result.
- The visa file is registered through MCP, not a form (see the implementation run above). The page shows it read-only.
- No visa decision, fees, biometrics or document uploads, as in the approved scope. The check applies six rules to the registered facts.
- Step 5's message is the shared Host's text for a stale state version; step 6 is VisaSlot's own `slot_unavailable`.
