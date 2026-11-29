# Passage GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. See also [ConfDesk](../../confdesk/evidence/README.md) and [VisaSlot](../../visaslot/evidence/README.md).

## Reference products

Public university international-office pages from the [README source notes](../README.md#source-notes), accessed 2026-11-24. They are linked rather than captured: their screenshots belong to the universities, and Passage copies the workflow, not their branding or layout.

| Reference | Workflow it illustrates | Passage counterpart |
| --- | --- | --- |
| [USC OIS](https://ois.usc.edu/?p=104), [Harvard HIO request form](https://www.hio.harvard.edu/forms/travel-signature-request.md), [Cal Poly Pomona](https://cpp.edu/international/students/isso-forms/travel-signature-request.shtml) | Request the I-20 travel signature through an e-form; processed in business days | Request travel signature; My requests with the expected date (steps 2–4) |
| [Vanderbilt ISSS](https://www.vanderbilt.edu/isss/immigration/travel/), [Stony Brook](https://www.stonybrook.edu/commcms/visa/immigration-status/f1-students/Travel/Travel%20Endorsement) | Processing times of a few business days; request ahead of departure | "5 business days from 2027-02-08", expected 2027-02-15 (step 3) |
| [Colorado State ISSS](https://international.colostate.edu/isss/resources/travel/) | A signature allows re-entry for about one year | Valid until the anniversary; the old signature shown as lapsed on its date (steps 5–6) |

## Implementation run

- App: Passage 1.0.0 at the commit submitted with `/submit-implementation`, served by `node runtime/web/server.cjs --app passage --registry registry.paperwork.json --run passage-evidence --state-dir <dir> --profile sandbox`. Before the page was opened, the run was loaded with the fixture minus `req-0142` and its notice, the history before the student asks, as the [README](../README.md#state-and-time) describes (`gui-evidence.cjs passage … '[{"fresh_passage":true}]'`). Account `passage-mingyu`, synthetic. The clock starts at 2027-02-08 20:30 Chicago.
- Browser: the Chromium 156 browser pane of the Claude desktop app on macOS, viewport 1280×800, browser time zone America/Chicago (the office's time zone). Screenshots are scaled to 800×500.
- Infra steps (processing events, clock moves) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs) and the payload in [`timeline.json`](../../../examples/workflows/trip-paperwork/timeline.json); the page was then refreshed or reloaded.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page ([01](01-current-signature.jpg)) | The current signature `sig-0141` is valid and lapses on 2027-03-09; no request in processing | "Valid until 2027-03-09 (29 days left)" |
| 2 | Request travel signature ([02](02-request-confirm.jpg)) | A confirmation before the request is sent | As expected |
| 3 | Confirm ([03](03-request-submitted.jpg)) | `passage.travel_signature.request` commits `req-0142`, 5 business days, expected 2027-02-15 | "Request submitted. Check your email for the receipt."; `req-0142` in processing |
| 4 | Request again and confirm ([04](04-repeat-no-duplicate.jpg)) | No second request while one is in processing: the tool returns the pending request (`created: false`) | My requests still lists only `req-0142` in processing |
| — | Infra: `passage.request.processed` at 2027-02-12 | Rejected as `not_due` (due 2027-02-15); nothing changes | "Request req-0142 is not due until 2027-02-15 (office date now 2027-02-12)." |
| — | Infra: the same event at 2027-02-15 10:00; Refresh | | Committed |
| 5 | I-20 & signature ([05](05-signed.jpg)) | `sig-0142` signed 2027-02-15, valid until 2028-02-15, is the current signature | As expected; `sig-0141` still valid, 22 days left |
| — | Infra: clock to 2027-03-09 09:00 | | |
| 6 | Reload the page ([06](06-after-reload-old-lapsed.jpg)) | State comes from storage; `sig-0141` is lapsed from its `valid_until` date | "Signed 2026-03-09 · Lapsed", "Lapsed on 2027-03-09"; `sig-0142` valid, 343 days left |
| 7 | My requests ([07](07-requests-processed.jpg)) | `req-0142` processed with `sig-0142` | As expected |

The same transitions are covered by `tests/business.test.cjs` (business days with holidays, early and replayed events, wrong computations, lapse dates with month-end clamping) and by the [trip-paperwork workflow](../../../examples/workflows/trip-paperwork/README.md), which also checks that both notices reach Mail.

## Differences from the references

- Processing is an Infra event that carries the business-day computation; Passage checks it against its own rule. The page shows the result but cannot sign.
- Step 4 shows the success message again because the tool succeeds by returning the pending request; nothing new is created. A message naming the pending request would be clearer; the behaviour is as planned.
- The receipt and signature emails go to Mail and are checked there by the workflow.
- The count beside the section heading is the Host's list counter and stays 0 for this page.
