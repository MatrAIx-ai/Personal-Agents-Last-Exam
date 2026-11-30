# ConfDesk GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. VisaSlot and Passage have their own: [VisaSlot](../../visaslot/evidence/README.md), [Passage](../../passage/evidence/README.md).

## Reference and implementation side by side

The references are ConfTool's public demonstration installation and the registration screenshots in ConfTool's own user documentation, captured on 2026-11-29 with headless Chrome at a 1280-pixel window, without signing in. It is here to compare the workflow, not to copy branding or layout.

![ConfTool demo entry page and ConfDesk's registration page](compare-1-registration-entry.jpg)
![ConfTool's confirm step and ConfDesk's preview](compare-2-confirm.jpg)
![ConfTool's payment step and ConfDesk's Confirm registration](compare-3-payment.jpg)

| Reference | Workflow it illustrates | ConfDesk counterpart | Captured |
| --- | --- | --- | --- |
| [ConfTool](https://www.conftool.net/), [public demo](https://www.conftool.net/demo/pro/index.php?page=login&lang=1) | A conference page with its dates and place, and the entry to participant registration | Registration: the conference, dates and city, the registration window and rate, the paper (step 1) | Yes, [compare-1](compare-1-registration-entry.jpg) |
| [ConfTool user documentation, Registration for Participation](https://www.conftool.net/en/user-documentation/registration-for-participation.html) | Payment details, then a binding confirmation that shows the fee and what it covers | Preview registration (rate and what it covers, nothing paid yet), then Confirm registration with a payment label (steps 3–7) | Yes, [compare-2](compare-2-confirm.jpg) (step 4 of 4) and [compare-3](compare-3-payment.jpg) (step 3 of 4): ConfTool's own documentation screenshots of its demo registration. The live demo pages need an account, which was not created. |
| Typical IEEE/ACM author-registration pages | One registered author per accepted paper by a deadline, or the paper leaves the program | The paper's status ("Awaiting an author registration", then "In the program") (steps 1, 5) | Linked in the proposal |
| Typical conference visa-letter pages | A letter for registered participants, with the details on file, a stated processing time and a correction route | Invitation letters; Request letter correction; the corrected letter (steps 8–11) | Linked in the proposal |

## Implementation run

- App: ConfDesk 1.0.0 at the commit submitted with `/submit-implementation`, served by `node runtime/web/server.cjs --app confdesk --registry registry.paperwork.json --run confdesk-evidence-v2 --state-dir <new dir> --profile sandbox`, with the shipped `fixtures/` (account `confdesk-mingyu`, synthetic). The run starts at the registry's `initial_time`, 2027-02-08 20:30 Chicago.
- Browser: the Chromium 156 browser pane of the Claude desktop app on macOS, viewport 1280×800 (steps 1–12) and 375×812 (step 13), browser time zone America/Chicago (the conference desk's business calendar is also America/Chicago). Desktop screenshots are scaled to 800×500.
- Infra steps between page actions (the registration window opening, the letter and the correction being issued, clock moves) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs), using the payloads in [`timeline.json`](../../../examples/workflows/trip-paperwork/timeline.json); the page was then refreshed. The Web Host connects as the Agent, so it cannot apply them itself.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page at 2027-02-08 20:30 ([01](01-before-window.jpg)) | Registration not open yet, rate not set; paper #214 awaiting an author registration; the side panel says when to come back | "Registration: Not open yet"; "Registration opens Mon, Feb 22, 2027, 9:00 AM" |
| 2 | Preview registration for paper #214 ([02](02-preview-not-open.jpg)) | Rejected: the window opens 2027-02-22 09:00; nothing recorded | "Author registration opens at 2027-02-22T09:00:00-06:00; it is not open yet."; the form stays open |
| — | Infra: `confdesk.registration.open` at 2027-02-22 09:00, clock to 09:05; Refresh | Window open, author rate USD 720.00; the side panel offers Preview registration | As expected |
| 3 | Preview registration from the side panel ([03](03-preview.jpg)) | `confdesk.register.preview` returns a single-use preview with the rate and what it covers; nothing is registered | "Author registration: USD 720.00", preview `pv-…` expiring 9:35 AM, four "covers" items, "Nothing is registered or paid until you confirm." |
| 4 | Confirm registration on the preview, choose "NPU travel card ending 7710" ([04](04-confirm-form.jpg)) | The preview ID is filled in; payment labels are offered as choices | As expected |
| 5 | Submit ([05](05-registered.jpg)) | `confdesk.register.confirm` commits; the paper is in the program | "Registration confirmed."; "In the program"; the side panel gives the letter's due date, Mon, Mar 8, 2027 |
| 6 | Scroll to the registration ([06](06-registration-record.jpg)) | `SCDA27-R-0388`, completed 09:05, USD 720.00 paid with the chosen label; the name on file is the misspelled `ZHOU Mingyu` | As expected |
| 7 | Confirm registration again with the same preview ([07](07-preview-used.jpg)) | Rejected as used; no second registration or payment | "This preview was already used for registration SCDA27-R-0388." |
| — | Infra: `confdesk.letter.issue` at 2027-03-08 10:00 (10th business day), clock to 2027-03-10 18:10; Refresh | The side panel offers Request letter correction | As expected |
| 8 | Invitation letters ([08](08-letter-wrong-name.jpg)) | `letter-0388` printed with the details on file | "Mr. Mingyu ZHOU", issued Mon, Mar 8, 2027 |
| 9 | Request letter correction, surname `ZHAO` ([09](09-correction-form.jpg)) | Only the wrong field is filled | As expected |
| 10 | Submit ([10](10-correction-pending.jpg)) | `confdesk.letter.request_correction` commits; expected after 12 business days | "Correction requested."; `correction-0388-1` Pending, requested Wed, Mar 10, 6:10 PM, expected Fri, Mar 26, 2027 |
| — | Infra: clock to 2027-03-26 10:00, `confdesk.correction.issue`; Refresh | | |
| 11 | Invitation letters ([11](11-corrected-letter.jpg)) | `letter-0388-c1` with `ZHAO Mingyu`; the correction is issued | As expected; the correction shows Issued |
| 12 | Reload the page, open Registration ([12](12-after-reload.jpg)) | The registration and payment come from stored state; the name on file is now `ZHAO Mingyu` | As expected |
| 13 | Phone width, Invitation letters ([13](13-mobile-letters.jpg)) | Readable at phone width without sideways scrolling | Navigation wraps; details 15 px |

The same transitions are covered without a browser by `tests/business.test.cjs` (window, preview expiry, reuse and mismatch, confirm, deadline, letter and correction computations) and by the [trip-paperwork workflow](../../../examples/workflows/trip-paperwork/README.md), which also checks that each notice reaches Mail.

## Differences from the references

- The window opening, letters and corrections are Infra events at their scheduled times (the Apps never self-schedule), so the page shows their result but has no control for them.
- Payment is a label recorded against the registration, as the approved scope says; no card form or payment processing.
- The Mail notices for the registration and the letters are not shown here; they are checked in Mail by the workflow.
- Error messages are ConfDesk's business messages and name times by their stored timestamp (step 2).
- The preview is shown with ConfDesk's own layout through the Host's optional `render` hook for read results (see the [validation notes](../../../docs/validation/trip-paperwork-portals.md)).
