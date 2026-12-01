# Passage GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. ConfDesk and VisaSlot have their own: [ConfDesk](../../confdesk/evidence/README.md), [VisaSlot](../../visaslot/evidence/README.md).

## Reference and implementation side by side

Travel signature e-forms sit behind each university's sign-in. As the review suggested, the substitute is the portal vendor's screens from public documentation: Louisiana State University's help article shows Sunapsis, the e-form system many international offices use (Georgia Tech, for example, runs its iStart portal on it), with an F-1 e-form, its required statements and Submit, the "Form submitted" page and the email notice. That e-form is a reduced course load request, not a travel signature, so the comparison is of the e-form's structure. The processing rule comes from Cal Poly Pomona's travel signature page. All captured on 2026-11-30, without an account; cookie banners were not accepted.

![Sunapsis e-form and Passage's travel signature e-form](compare-1-eform.jpg)
![Sunapsis FORM SUBMITTED and Passage after Submit](compare-2-submitted.jpg)
![Cal Poly Pomona's travel signature page and Passage's requests](compare-3-processing.jpg)

| Reference (captured 2026-11-30) | What it shows | Passage counterpart |
| --- | --- | --- |
| [LSU iTiger (Sunapsis), Student Request Confirmations](https://itservice.lsu.edu/TDClient/62/intlservices/KB/PrintArticle?ID=1536), e-form screenshot | An F-1 e-form: the client record, "(*) Information Required", statements to confirm, Submit | F-1 Travel Signature Request e-form: student and I-20, two required statements, Submit (step 2) |
| Same article, after Submit | "FORM SUBMITTED" and a thank-you line; an email that the request was updated | "FORM SUBMITTED" with the received and expected dates and the emailed receipt (step 3) |
| [Cal Poly Pomona ISSO, Travel Signature Request](https://cpp.edu/international/students/isso-forms/travel-signature-request.shtml) | Complete the request, allow 10 business days (weekends and holidays excluded), the signed I-20 arrives by email | My requests: each request's business days, expected date and signing date (step 5) |

Also read for the rules, as text: [USC OIS](https://ois.usc.edu/students/travel/requirements-for-re-entry-to-the-us/travelsignature/) (12 months, 6 on OPT), [Colorado State](https://international.colostate.edu/isss/resources/travel/) (2-3 business days), [Vanderbilt](https://www.vanderbilt.edu/isss/immigration/travel/) (5-7 business days) and [Case Western's request form](https://case.edu/international/sites/case.edu.international/files/2019-05/Travel%20Signature%20Request%20Form.pdf) (current address and phone on file).

## Implementation run

- App: Passage 1.0.0 at commit `88bf6ed980dcd8165c6c20fdea1aacec2560cd82`, served by `node runtime/web/server.cjs --app passage --registry registry.paperwork.json --run passage-evidence-v4 --state-dir <new dir> --profile sandbox` on the unmodified public Web Host. Before the page was opened, the run was loaded with the fixture minus `req-0142` and its notice, the history before the student asks (`gui-evidence.cjs passage … '[{"fresh_passage":true}]'`). Account `passage-mingyu`, synthetic. The clock starts at 2027-02-08 20:30 Chicago. The e-form was moved into the main column during the run; every screenshot that shows it was taken after that.
- Browser: the Chromium browser pane of the Claude desktop app on macOS, viewport 1280×800 (steps 1-6, saved at 800×500) and 375×812 (step 7), time zone America/Chicago.
- Infra steps (the processing event, clock moves) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs); the page was then reloaded.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page ([01](01-signature-valid.jpg)) | The I-20, the current signature and its lapse date | "Valid until Tue, Mar 9, 2027 (29 days left)"; no request or signature IDs shown |
| 2 | Request travel signature ([02](02-eform.jpg)) | The e-form with two required statements | As expected; Submit needs both boxes |
| 3 | Tick both, Submit ([03](03-form-submitted.jpg)) | `passage.travel_signature.request` creates a request and a receipt | "FORM SUBMITTED … expects to sign your I-20 by Mon, Feb 15, 2027. A receipt was emailed to you."; the new request in My requests |
| 4 | Request travel signature again, tick, Submit ([04](04-already-in-processing.jpg)) | `created: false`; nothing new; the page says so | "REQUEST ALREADY IN PROCESSING … No new request was sent."; still two requests (a separate capture from step 3) |
| — | Infra: `passage.request.processed` at 2027-02-12 16:00, before the due date | Refused, nothing changes | `not_due`: "Request req-0142 is not due until Monday, February 15, 2027 (today at the office is Friday, February 12, 2027)." |
| — | Infra: the same event at 2027-02-15 10:00 | Signed | committed |
| 5 | Reload, My requests ([05](05-processed.jpg)) | The request processed with its signing time | "Processed", signed Mon, Feb 15, 2027, 10:00 AM |
| — | Infra: clock to 2027-03-10 09:00 | | |
| 6 | Reload, I-20 & signature ([06](06-old-signature-lapsed.jpg)) | The new signature current, the old one lapsed | "Valid until Tue, Feb 15, 2028 (342 days left)"; "Lapsed on Tue, Mar 9, 2027" |
| 7 | Phone width, the e-form ([07](07-mobile-eform.jpg)) | Readable without sideways scrolling | Page width 375 = viewport |

The same transitions are covered without a browser by `tests/business.test.cjs` and by the trip-paperwork workflow, which checks the receipt and the signed notice in Mail.

## Differences from the references

- The e-form has no travel dates or attachments: Passage's request takes no fields (the approved scope), so the two statements are the page's own and are not stored.
- Processing is an Infra event on the due date; the page shows its result.
- The Mail notices are checked in Mail by the workflow, not shown here.
