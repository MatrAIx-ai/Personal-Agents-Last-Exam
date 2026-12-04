# ConfDesk GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1 and the [GUI standard](../../../docs/gui-standard.md). These files are not runtime assets and are not part of the App's media bundle. VisaSlot and Passage have their own: [VisaSlot](../../visaslot/evidence/README.md), [Passage](../../passage/evidence/README.md).

## Original pages and ConfDesk side by side

The approved proposal names two kinds of original: ConfTool for the registration, and conferences' visa-letter pages for the letters. The visa-letter and registration-information pages are public and were measured live on 2026-12-02, without an account and with nothing entered. ConfTool's registration pages exist only inside an account on a conference's installation, so they are not measured; ConfTool's own documentation screenshots (captured 2026-11-30) are set beside ConfDesk for review by eye. Only layout and information are compared; no text, logos or code of theirs are in ConfDesk.

![ACM visa support letter request and ConfDesk's Request Letter Correction](compare-6-letter-request.jpg)
![ICCAD 2026 visa invitation letter page and ConfDesk's Invitation Letter](compare-7-letters.jpg)
![DATE 2027 registration page and ConfDesk's Conference Information](compare-8-conference.jpg)
![ConfTool author overview and ConfDesk Overview](compare-1-overview.jpg)
![ConfTool step 1 and ConfDesk step 1](compare-2-step1.jpg)
![ConfTool step 2 and ConfDesk step 2](compare-3-step2.jpg)
![ConfTool step 3 and ConfDesk step 3](compare-4-step3.jpg)
![ConfTool step 4 and ConfDesk step 4](compare-5-confirm.jpg)

| Workflow | Original page | ConfDesk page, same viewport (1280×800) | Layout | Worst rows, and why |
| --- | --- | --- | --- | --- |
| Request a letter with corrected details | [ACM Visa Support Letter Request](https://supportletters.acm.org/), step 1 of 3, live | `/letters/correction` ([step 12](12-correction-form.jpg)) | **0.69** | Top bar 193 px against none: ACM's request is a page of its own, ConfDesk's keeps the desk's header. Content width 324 against 808 and picture share 17% against none: the header banner again. The instruction rail (384 px), field rows (96 against 94 px) and one field per row agree. |
| See the letter and what it states | [ICCAD 2026, Visa Invitation Letter](https://iccad.com/2026/travel/visa-invitation-letter), live | `/letters` ([step 10](10-letter-issued.jpg)) | **0.60** | List row height 36 against 144 and cells 2 against 1: ConfDesk states each fact as a label and value line, ICCAD as paragraphs. Top bar 193 against 274 px; picture share 19% against none (the banner). |
| Read the dates, the author rate and the rules | [DATE 2027, Registration](https://www.date-conference.com/registration), live | `/conference` ([step 15](15-conference.jpg)) | **0.63** | List row height 179 against 48 and cells 3 against 1: ConfDesk groups the facts in headed blocks, DATE lists them as lines. Content width 782 against 1080. Top bar (193 against 196) and content start agree. |
| Overview | [ConfTool, Instructions for Authors](https://www.conftool.net/en/user-documentation/instructions-for-authors.html), image 4 (documentation) | `/` ([step 1](01-overview.jpg)) | N/A | The live page needs an account on a conference's ConfTool installation. Compared by eye: the welcome line, then the options, each an icon, a link and one line. |
| Register, steps 1-3 | [ConfTool, Registration for Participation](https://www.conftool.net/en/user-documentation/registration-for-participation.html), images 1-3 (documentation) | `/register?step=1`, `2`, `3` (steps [3](03-step1.jpg), [4](04-step2.jpg), [5](05-step3.jpg)) | N/A | As above. Compared by eye: the step bar, the participant status information, the item with its price, the payment choice, and the Return / Proceed buttons. |
| Register, step 4 | [ConfTool configuration documentation, participant registration](https://www.conftool.net/configuration_documentation/configuration_participant_registration.html), image 5 | `/register?step=4` ([step 6](06-step4.jpg)) | N/A | As above. Compared by eye: name and organization, status, the Qty / Description / Unit price / Fee table with its total, payment details, the terms to confirm, Confirm Purchase. |
| Your registration; the letter as printed; your submission; account details | ConfTool's pages after a registration | `/registration`, `/letters/<id>`, `/submission`, `/account` (steps 2, 8, 11, 14) | N/A | Behind the same account, and ConfTool's documentation has no screenshot of them. Reviewed by the ordered demonstration below. |

Layout run: [`layout/report/index.html`](layout/report/index.html) (open it from a checkout), **average 0.64 over the 3 measured pairs, pass mark 0.50, pass**. Commands, versions and every page's address are in [`layout/README.md`](layout/README.md); the structure tables are in [`layout/layout-compare.txt`](layout/layout-compare.txt).

## Implementation run

- App: ConfDesk 1.0.0 at the commit that adds this file, served by `node apps/confdesk/examples/gui-demo.cjs --when before` on the unmodified public Web Host (`runtime/web/server.cjs`).
- State: the dataset account `confdesk-wss27-p09` (LI Haoran, WSS 2027 in Berlin, synthetic), loaded through Core as it was at 2026-12-09 13:00 Pacific, five minutes before he registered: the registration, payment, letter, notices and events the delivered seed records after that time are left out, so the four steps can be walked. The registration made on the page is then the dataset's own (the same number, fee and payment method; a business test checks this). The layout pairs use the delivered seed as it is (`--when after`).
- Browser: Google Chrome 158.0.8127.89 (headless) driven by Playwright 1.56.1, viewport 1280×800 (steps 1-15) and 375×812 (step 16), browser time zone Asia/Tokyo. Screenshots are full pages saved at 960 px wide.
- The whole sequence is [`tests/browser.cjs`](../tests/browser.cjs): `node apps/confdesk/tests/browser.cjs` repeats it and writes its 32 checks to `.artifacts/confdesk/report.json`. Each step below reads its result back through the Agent's MCP tools; Infra steps (the clock, the letter and the corrected letter issued by the desk) are applied by the test through Core on the same run, with the desk's own business-day computation in each event.

## Ordered demonstration

| Step | Action on the page | Visible result | MCP readback |
| --- | --- | --- | --- |
| 1 | Open the access link ([01](01-overview.jpg)) | "Welcome, Haoran Li"; "Author registration is open until 11 December 2026, 11:59pm." | `confdesk.conference.get`: window `open` |
| — | Each option, the bar links and the breadcrumb | Each opens its own page and returns | — |
| 2 | Your Submission ([02](02-submission.jpg)) | Paper #397, "Accepted, awaiting an author registration", the deadline | `confdesk.paper.status`: `registered: false` |
| 3 | Register as Participant ([03](03-step1.jpg)) | Step 1 of 4: Author, the paper, name and organization on file | — |
| 4 | Proceed to Step 2 ([04](04-step2.jpg)) | The fee EUR 660.00 (the later author rate) and until when the price is held; a reload stays on step 2; Return and Back work | `confdesk.register.preview`: 66000 cents |
| 5 | Proceed to Step 3, then Proceed to Step 4 without a payment method ([05](05-step3.jpg)) | "Choose a payment method."; the step does not change | — |
| 6 | Choose the saved card, Proceed to Step 4, Confirm Purchase without the terms ([06](06-step4.jpg)) | "Please confirm the registration terms."; nothing is registered | `confdesk.registration.get`: `registration: null` |
| 7 | Infra: clock 45 minutes on; tick the terms, Confirm Purchase ([07](07-price-expired.jpg)) | Refused in words (the held price has expired); back on step 2 with a new registration time; nothing charged | Still `null` |
| 8 | Proceed to Step 3 (the card is still chosen), Step 4, tick, Confirm Purchase ([08](08-registration.jpg)) | "Thank you. Your registration WSS27-R-0919 is complete; your invitation letter is due on 16 December 2026." on Your Registration; still there after a reload; the register address now shows the existing registration | `confdesk.register.confirm` committed: `WSS27-R-0919`, EUR 660.00, one payment; the paper is `in_program` |
| 9 | Invitation Letter ([09](09-letter-due.jpg)) | The due date; no correction is offered before a letter exists | `confdesk.letter.get`: no letter, `letter_expected_on` 2026-12-16 |
| 10 | Infra: clock to 16 December, `confdesk.letter.issue` ([10](10-letter-issued.jpg)) | Without a reload: the letter is listed, with what it states | `current.id` is `letter-0919` |
| 11 | Show Letter ([11](11-letter.jpg)) | The letter as printed: "This letter confirms that Mr. Haoran LI, born 14 March 1998 …" | — |
| 12 | Request Letter Correction; Request Correction unchanged, then with Given names empty ([12](12-correction-form.jpg)) | "Nothing was changed."; "Given names cannot be empty."; nothing is sent | No correction request |
| 13 | Given names "Hao Ran", Request Correction ([13](13-correction-pending.jpg)) | "Correction requested. The corrected letter is expected on …"; In progress; no second correction is offered | `confdesk.letter.request_correction` committed with only `{given_names: "Hao Ran"}`, `pending` |
| 14 | Infra: clock to the expected date, then `confdesk.correction.issue` applied between the page's four reads; open the first letter, then the current one ([14](14-corrected-letter.jpg)) | The page reads again rather than keep the mixed reading. Without a reload: the corrected letter is current; the first one says it was superseded and links to it; the account shows the corrected name | `current.name_on_letter` is `LI Hao Ran`; `letter-0919` is `superseded` |
| 15 | Conference Information ([15](15-conference.jpg)) | The author rates with the current one marked, the letter rules and the desk's holidays | `confdesk.conference.get` |
| 16 | Phone width, every page ([16](16-phone-letters.jpg)) | No page scrolls sideways | — |
| — | Direct addresses of every route; an unknown address or letter; Back and Forward | Each opens its page; "Page Not Available" | — |
| — | The shipped fixture, before its window opens | Overview gives the opening time; going to step 2 is refused in words and stays on step 1 | — |
| — | The delivered seed in the read-only profile | The registration and letter are shown; no correction is offered | — |

No script errors and no failed requests occurred during the run (the test fails on either). The same transitions are covered without a browser by `tests/business.test.cjs` and by the trip-paperwork workflow, which checks the confirmation and letter notices in Mail.

## Delivery evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- |
| Author registration, four steps | Required | [compare-1](compare-1-overview.jpg) to [compare-5](compare-5-confirm.jpg) from ConfTool's documentation; layout N/A (the live pages need an account) | Steps 1-8 | `tests/browser.cjs`, `tests/business.test.cjs`, `node runtime/cli.cjs verify --app apps/confdesk` | Passed. Layout not measured for these pages |
| Invitation letter | Required | [compare-7](compare-7-letters.jpg); [layout 0.60 -> pass](layout/report/index.html) | Steps 9-11 | Same | Passed |
| Letter correction | Required | [compare-6](compare-6-letter-request.jpg); [layout 0.69 -> pass](layout/report/index.html) | Steps 12-14 | Same | Passed |
| Conference information | Required | [compare-8](compare-8-conference.jpg); [layout 0.63 -> pass](layout/report/index.html) | Step 15 | Same | Passed |

## Differences from the originals

- ConfTool registers many participant types and items (dinners, proceedings, workshops). ConfDesk's approved scope is one author registration per accepted paper, so step 2 has one item and its price.
- ConfTool takes payment details in step 3. ConfDesk offers the payment methods saved in the account by their label and never asks for a card number.
- ACM's visa support letter request is a public form for a first letter. ConfDesk issues the first letter itself after registration, so its form is the correction of a letter already issued, with the same instruction rail and stacked fields.
- Opening the registration window, the deadline and issuing letters are Infra events, because the Web Host connects as the Agent. The pages show their results and have no control for them.
