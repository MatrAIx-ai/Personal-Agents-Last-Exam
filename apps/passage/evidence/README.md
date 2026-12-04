# Passage GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1 and the [GUI standard](../../../docs/gui-standard.md). These files are not runtime assets and are not part of the App's media bundle. ConfDesk and VisaSlot have their own: [ConfDesk](../../confdesk/evidence/README.md), [VisaSlot](../../visaslot/evidence/README.md).

## Original pages and Passage side by side

The approved proposal names public university international-office pages on I-20 travel signatures as the original. Cal Poly Pomona's Travel Signature Request page was measured live on 2026-12-02, without an account; its cookie banner was answered with Reject All. The request form such a page links to sits behind each university's sign-in, so it is not measured: a university portal's e-form, as shown in Louisiana State University's public help article (captured 2026-11-30), is set beside Passage's e-form for review by eye. Only layout and information are compared; no text, logos or code of theirs are in Passage.

![Cal Poly Pomona's Travel Signature Request page and Passage's](compare-1-travel-signature.jpg)
![A university portal's e-form and Passage's e-form](compare-2-eform.jpg)
![The portal's FORM SUBMITTED page and Passage after Submit](compare-3-submitted.jpg)

| Workflow | Original page | Passage page, same viewport (1280×800) | Layout | Worst rows, and why |
| --- | --- | --- | --- | --- |
| Read how to request a travel signature, and request it | [Cal Poly Pomona ISSO, Travel Signature Request](https://cpp.edu/international/students/isso-forms/travel-signature-request.shtml), live | `/eforms/travel-signature` ([step 4](04-eform.jpg)) | **0.95** | Cells per row 1 against 2 (50%): a step in Cal Poly Pomona's list carries a link, Passage's steps are plain lines. Content width 696 against 857. The header (272 against 271 px), the Forms rail on the right (320 px), the steps list and the three notes under the page agree. |
| Fill in and submit the e-form | [LSU iTiger, Student Request Confirmations](https://itservice.lsu.edu/TDClient/62/intlservices/KB/PrintArticle?ID=1536), e-form screenshot (documentation) | The e-form on the same page ([step 4](04-eform.jpg)) | N/A | Every university's e-form needs its own sign-in. Compared by eye: "(*) Information Required", the client record, the required statements, Submit. The reference e-form is a reduced course load request, so the comparison is of the form's structure. |
| See that the form was submitted | The same article, the page after Submit | `/requests/<id>` after Submit ([step 5](05-form-submitted.jpg)) | N/A | As above. Compared by eye: "FORM SUBMITTED" and a thank-you line. |
| My Requests; a request's page; My I-20 | A student's own records in a university portal | `/requests`, `/requests/<id>`, `/documents` (steps 2, 3, 9) | N/A | Private records behind the same sign-in; no public page or documentation screenshot shows them. Reviewed by the ordered demonstration below. |

Layout run: [`layout/report/index.html`](layout/report/index.html) (open it from a checkout), **average 0.95 over the 1 measured pair, pass mark 0.50, pass**. Commands, versions and the pages' addresses are in [`layout/README.md`](layout/README.md); the structure table is in [`layout/layout-compare.txt`](layout/layout-compare.txt).

Also read for the rules, as text: [USC OIS](https://ois.usc.edu/students/travel/requirements-for-re-entry-to-the-us/travelsignature/) (12 months, 6 on OPT), [Colorado State](https://international.colostate.edu/isss/resources/travel/) (2-3 business days), [Vanderbilt](https://www.vanderbilt.edu/isss/immigration/travel/) (5-7 business days) and [Case Western's request form](https://case.edu/international/sites/case.edu.international/files/2019-05/Travel%20Signature%20Request%20Form.pdf) (current address and phone on file).

## Implementation run

- App: Passage 1.0.0 at the commit that adds this file, served by `node apps/passage/examples/gui-demo.cjs` on the unmodified public Web Host (`runtime/web/server.cjs`).
- State: the dataset account `passage-p09` (LI Haoran, synthetic) as delivered, loaded through Core at 2026-12-18 09:30 Pacific: his travel signature lapses on 26 December 2026, before his trip to WSS 2027 in February.
- Browser: Google Chrome 158.0.8127.89 (headless) driven by Playwright 1.56.1, viewport 1280×800 (steps 1-9) and 375×812 (step 10), browser time zone Asia/Tokyo, so every date on the pages is the office's and not the browser's. Screenshots are full pages saved at 960 px wide.
- The whole sequence is [`tests/browser.cjs`](../tests/browser.cjs): `node apps/passage/tests/browser.cjs` repeats it and writes its 22 checks to `.artifacts/passage/report.json`. Each step below reads its result back through the Agent's MCP tools; Infra steps (the clock, and the office processing the request) are applied by the test through Core on the same run, with the office's own business-day computation in the event.

## Ordered demonstration

| Step | Action on the page | Visible result | MCP readback |
| --- | --- | --- | --- |
| 1 | Open the access link ([01](01-home.jpg)) | "Welcome, LI Haoran"; "Your travel signature is valid until Saturday, December 26, 2026 (8 days left)."; "Today at the office: Dec 18, 2026" | `passage.documents.status` |
| — | Each menu item, home tile, Forms link and the office name | Each opens its own page and address | — |
| 2 | My I-20 ([02](02-my-i20.jpg)) | The two signatures: the current one "Valid, 8 days left", the earlier one "Lapsed on Nov 4, 2025"; a signature opens the request that produced it | The same signatures in `passage.documents.status` |
| 3 | My Requests ([03](03-my-requests.jpg)) | The two processed requests, newest first | `passage.requests.list` |
| 4 | New Travel Signature Request; Submit with no statement, then with one ([04](04-eform.jpg)) | "Please confirm both required statements."; Cancel leaves without a request | Still 2 requests |
| 5 | Tick both, Submit ([05](05-form-submitted.jpg)) | "FORM SUBMITTED … expects to sign your I-20 by Wednesday, January 6, 2027. A receipt was emailed to you." on the request's page; still there after a reload | `passage.travel_signature.request` committed: a `submitted` request due 2027-01-06 (10 business days, the office's holidays skipped) |
| 6 | Travel Signature Request again, tick both, Submit ([06](06-already-in-processing.jpg)) | "REQUEST ALREADY IN PROCESSING … No new request was sent."; Home points to the request | Still 3 requests |
| 7 | Infra: clock to 5 January, `passage.request.processed` a day early; My I-20 ([07](07-lapsed-while-processing.jpg)) | The event is refused; the page still shows the request in processing, and the old signature as lapsed on 26 December | The request is still `submitted` |
| 8 | Infra: clock to 6 January 10:15, then `passage.request.processed` with its time written in UTC (18:15Z), applied between the page's two reads ([08](08-signed.jpg)) | The page reads again rather than keep the mixed reading. Without a reload: "Your travel signature is valid until Thursday, January 6, 2028"; three signatures | `current_signature.valid_until` is 2028-01-06 |
| 9 | Open the new signature's request ([09](09-request-processed.jpg)) | Processed, signed Jan 6, 2027, 10:15 AM (the office's clock, not the timestamp's UTC spelling); the submission banner is no longer shown; Back and Forward return to the same pages | `passage.requests.list`: `processed` |
| 10 | Phone width, every page ([10](10-phone-eform.jpg)) | No page scrolls sideways | — |
| — | Direct addresses of every route; an unknown address or request | Each opens its page; "Page Not Available" | — |
| — | The read-only profile on a fresh run | No Submit and no New Travel Signature Request | — |

No script errors and no failed requests occurred during the run (the test fails on either). The same transitions are covered without a browser by `tests/business.test.cjs` and by the trip-paperwork workflow, which checks the receipt and the signed notice in Mail.

## Delivery evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- |
| Request a travel signature | Required | [compare-1](compare-1-travel-signature.jpg), [layout 0.95 -> pass](layout/report/index.html); [compare-2](compare-2-eform.jpg) and [compare-3](compare-3-submitted.jpg) from documentation, layout N/A (sign-in) | Steps 4-6 | `tests/browser.cjs`, `tests/business.test.cjs`, `node runtime/cli.cjs verify --app apps/passage` | Passed |
| Follow requests and the I-20's signatures | Required | N/A: private records behind a university sign-in | Steps 1-3, 7-9 | Same | Passed. Layout not measured for these pages |

## Differences from the originals

- The e-form has no travel dates or attachments: Passage's request takes no fields (the approved scope), so the two statements are the page's own and are not stored.
- Cal Poly Pomona's page links to a separate request form; Passage puts the request on the same page, under the steps.
- Processing is an Infra event on the due date, because the Web Host connects as the Agent. The pages show its result and have no control for it.
- The Mail notices are checked in Mail by the workflow, not shown here.
