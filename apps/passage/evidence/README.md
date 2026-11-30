# Passage GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. See also [ConfDesk](../../confdesk/evidence/README.md) and [VisaSlot](../../visaslot/evidence/README.md).

## Reference and implementation side by side

The references are public university international-office pages from the [README source notes](../README.md#source-notes). They were captured on 2026-11-29 at a 1280-pixel window, without signing in: with headless Chrome, or in the Claude desktop browser where a site refuses headless Chrome. It is here to compare the workflow, not to copy branding or layout.

![Cal Poly Pomona's Travel Signature Request page and Passage's requests](compare-1-request.jpg)
![USC's Travel Signature section and Passage's signatures](compare-2-usc.jpg)
![Harvard's Travel Signature Request Form page and Passage's request confirmation](compare-3-harvard.jpg)

| Reference | Workflow it illustrates | Passage counterpart | Captured |
| --- | --- | --- | --- |
| [Cal Poly Pomona ISSO](https://cpp.edu/international/students/isso-forms/travel-signature-request.shtml) | Complete the travel signature request; allow a number of business days, weekends and holidays excluded; the signed I-20 arrives by email | Request travel signature; My requests with "5 business days … weekends and office holidays do not count" and the expected date; email receipt (steps 2–4) | Yes, [compare-1](compare-1-request.jpg) |
| [Harvard HIO request form](https://www.hio.harvard.edu/forms/travel-signature-request) | Request the travel signature through an e-form; the signed I-20 is emailed within three to five business days | Request travel signature with a confirmation that says what happens (step 2) | Yes, [compare-3](compare-3-harvard.jpg), in the Claude desktop browser (Harvard's server refuses headless Chrome). The e-form itself is behind university sign-in. |
| [USC OIS, Travel Signature](https://ois.usc.edu/students/travel/requirements-for-re-entry-to-the-us/travelsignature/) | Only school officials sign; a valid signature is needed to re-enter | The signed I-20 with its validity (step 5) | Yes, [compare-2](compare-2-usc.jpg). The link in the proposal (`ois.usc.edu/?p=104`) now returns "Page Not Found"; this is its current page. |
| [Vanderbilt ISSS](https://www.vanderbilt.edu/isss/immigration/travel/), [Stony Brook](https://www.stonybrook.edu/commcms/visa/immigration-status/f1-students/Travel/Travel%20Endorsement) | Processing times of a few business days; request ahead of departure | Expected Mon, Feb 15, 2027 (step 3) | Linked |
| [Colorado State ISSS](https://international.colostate.edu/isss/resources/travel/) | A signature allows re-entry for about one year | Valid until the anniversary; the old signature shown as lapsed on its date (steps 5–6) | Linked |

## Implementation run

- App: Passage 1.0.0 at the commit submitted with `/submit-implementation`, served by `node runtime/web/server.cjs --app passage --registry registry.paperwork.json --run passage-evidence-v2 --state-dir <new dir> --profile sandbox`. Before the page was opened, the run was loaded with the fixture minus `req-0142` and its notice, the history before the student asks, as the [README](../README.md#state-and-time) describes (`gui-evidence.cjs passage … '[{"fresh_passage":true}]'`). Account `passage-mingyu`, synthetic. The clock starts at 2027-02-08 20:30 Chicago.
- Browser: the Chromium 156 browser pane of the Claude desktop app on macOS, viewport 1280×800 (steps 1–7) and 375×812 (step 8), browser time zone America/Chicago (the office's time zone). Desktop screenshots are scaled to 800×500.
- Infra steps (processing events, clock moves) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs) and the payload in [`timeline.json`](../../../examples/workflows/trip-paperwork/timeline.json); the page was then refreshed or reloaded.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page ([01](01-current-signature.jpg)) | The current signature `sig-0141` is valid and lapses on 2027-03-09; no request in processing; the side panel offers Request travel signature | "Your travel signature is valid until Tue, Mar 9, 2027."; "Valid until Tue, Mar 9, 2027 (29 days left)" |
| 2 | Request travel signature ([02](02-request-confirm.jpg)) | A confirmation that says what will happen | "Send a travel signature request for your I-20 to the international office? You get an email receipt now and another when it is signed." |
| 3 | Confirm ([03](03-request-submitted.jpg)) | `passage.travel_signature.request` commits `req-0142`, 5 business days, expected 2027-02-15 | "Request submitted. Check your email for the receipt."; `req-0142` In processing, expected Mon, Feb 15, 2027; the side panel says it is in processing |
| 4 | Request again and confirm ([04](04-repeat-no-duplicate.jpg)) | No second request while one is in processing: the tool returns the pending request (`created: false`) | My requests still lists only `req-0142` in processing |
| — | Infra: `passage.request.processed` at 2027-02-12 | Rejected as `not_due` (due 2027-02-15); nothing changes | "Request req-0142 is not due until 2027-02-15 (office date now 2027-02-12)." |
| — | Infra: the same event at 2027-02-15 10:00; Refresh | | Committed |
| 5 | I-20 & signature ([05](05-signed.jpg)) | `sig-0142` signed 2027-02-15, valid until 2028-02-15, is the current signature | "Signed Mon, Feb 15, 2027 · Valid · current", 365 days left; `sig-0141` still valid, 22 days left |
| — | Infra: clock to 2027-03-09 09:00 | | |
| 6 | Reload the page ([06](06-after-reload-old-lapsed.jpg)) | State comes from storage; `sig-0141` is lapsed from its `valid_until` date | "Signed Mon, Mar 9, 2026 · Lapsed", "Lapsed on Tue, Mar 9, 2027"; `sig-0142` valid, 343 days left |
| 7 | My requests ([07](07-requests-processed.jpg)) | `req-0142` processed with `sig-0142` | "Signed Mon, Feb 15, 2027, 10:00 AM · signature sig-0142" |
| 8 | Phone width, I-20 & signature ([08](08-mobile-signature.jpg)) | Readable at phone width without sideways scrolling | As expected |

The same transitions are covered by `tests/business.test.cjs` (business days with holidays, early and replayed events, wrong computations, lapse dates with month-end clamping) and by the [trip-paperwork workflow](../../../examples/workflows/trip-paperwork/README.md), which also checks that both notices reach Mail.

## Differences from the references

- Processing is an Infra event that carries the business-day computation; Passage checks it against its own rule. The page shows the result but cannot sign.
- Step 4 shows the success message again because the tool succeeds by returning the pending request; nothing new is created, and the side panel and list show the one pending request.
- The receipt and signature emails go to Mail and are checked there by the workflow.
- The e-form asks only for confirmation: the student's details are already on the I-20, and travel dates are not part of the approved scope.
