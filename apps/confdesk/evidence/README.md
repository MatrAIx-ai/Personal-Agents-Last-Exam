# ConfDesk GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. VisaSlot and Passage have their own: [VisaSlot](../../visaslot/evidence/README.md), [Passage](../../passage/evidence/README.md).

## Reference products

Public pages named in the approved proposal, accessed 2026-11-24 for the source notes in the [README](../README.md#source-notes). They are linked rather than captured: their screenshots belong to their owners, and ConfDesk copies the workflow, not their branding or layout.

| Reference | Workflow it illustrates | ConfDesk counterpart |
| --- | --- | --- |
| [ConfTool](https://www.conftool.net/) registration | Registration periods; author registration tied to a submission; a review page before the binding registration and payment | Registration view with the window and rate; Preview registration, then Confirm registration with a payment label (steps 1–7) |
| Typical IEEE/ACM author-registration pages | One registered author per accepted paper by a deadline, or the paper leaves the program | The paper's status ("Awaiting an author registration", then "In the program") (steps 1, 5) |
| Typical conference visa-letter pages | A letter for registered participants, with the details on file, a stated processing time and a correction route | Invitation letters view; Request letter correction; the corrected letter (steps 8–11) |

## Implementation run

- App: ConfDesk 1.0.0 at the commit submitted with `/submit-implementation`, served by `node runtime/web/server.cjs --app confdesk --registry registry.paperwork.json --run confdesk-evidence --state-dir <dir> --profile sandbox`, with the shipped `fixtures/` (account `confdesk-mingyu`, synthetic). The run starts at the registry's `initial_time`, 2027-02-08 20:30 Chicago.
- Browser: the Chromium 156 browser pane of the Claude desktop app on macOS, viewport 1280×800, browser time zone America/Chicago (the conference desk's business calendar is also America/Chicago). Screenshots are scaled to 800×500.
- Infra steps between page actions (the registration window opening, the letter and the correction being issued, clock moves) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs), using the payloads in [`timeline.json`](../../../examples/workflows/trip-paperwork/timeline.json); the page was then refreshed. The Web Host connects as the Agent, so it cannot apply them itself.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page at 2027-02-08 20:30 ([01](01-before-window.jpg)) | Registration not open yet, rate not set; paper #214 awaiting an author registration | As expected |
| 2 | Preview registration for paper #214 ([02](02-preview-not-open.jpg)) | Rejected: the window opens 2027-02-22 09:00; nothing recorded | "Author registration opens at 2027-02-22T09:00:00-06:00; it is not open yet."; the form stays open |
| — | Infra: `confdesk.registration.open` at 2027-02-22 09:00, clock to 09:05; Refresh | Window open, author rate USD 720.00 | As expected |
| 3 | Preview registration ([03](03-preview.jpg)) | `confdesk.register.preview` returns a single-use preview ID, the rate and what it covers; nothing is registered | Preview `pv-…`, USD 720.00, four "covers" items; paper still awaiting registration |
| 4 | Confirm registration: the preview ID and "NPU travel card ending 7710" ([04](04-confirm-form.jpg)) | Payment labels are offered as choices | As expected |
| 5 | Submit ([05](05-registered.jpg)) | `confdesk.register.confirm` commits; the paper is in the program | "Registration confirmed."; "In the program" |
| 6 | Scroll to the registration ([06](06-registration-record.jpg)) | `SCDA27-R-0388`, completed 09:05, USD 720.00 paid with the chosen label; the name on file is the misspelled `ZHOU Mingyu` | As expected |
| 7 | Confirm again with the same preview ([07](07-preview-used.jpg)) | Rejected as used; no second registration or payment | "This preview was already used for registration SCDA27-R-0388." |
| — | Infra: `confdesk.letter.issue` at 2027-03-08 10:00 (10th business day), clock to 2027-03-10 18:10; Refresh | | |
| 8 | Invitation letters ([08](08-letter-wrong-name.jpg)) | `letter-0388` printed with the details on file | "Mr. Mingyu ZHOU", issued 2027-03-08 |
| 9 | Request letter correction, surname `ZHAO` ([09](09-correction-form.jpg)) | Only the wrong field is filled | As expected |
| 10 | Submit ([10](10-correction-pending.jpg)) | `confdesk.letter.request_correction` commits; expected after 12 business days | `correction-0388-1` pending, requested 2027-03-10 18:10, expected 2027-03-26 |
| — | Infra: clock to 2027-03-26 10:00, `confdesk.correction.issue`; Refresh | | |
| 11 | Invitation letters ([11](11-corrected-letter.jpg)) | `letter-0388-c1` with `ZHAO Mingyu`; the correction is issued | As expected |
| 12 | Reload the page, open Registration ([12](12-after-reload.jpg)) | The registration and payment come from stored state; the name on file is now `ZHAO Mingyu` | As expected |

The same transitions are covered without a browser by `tests/business.test.cjs` (window, preview expiry, reuse and mismatch, confirm, deadline, letter and correction computations) and by the [trip-paperwork workflow](../../../examples/workflows/trip-paperwork/README.md), which also checks that each notice reaches Mail.

## Differences from the references

- The window opening, letters and corrections are Infra events at their scheduled times (the Apps never self-schedule), so the page shows their result but has no control for them.
- Payment is a label recorded against the registration, as the approved scope says; no card form or payment processing.
- The Mail notices for the registration and the letters are not shown here; they are checked in Mail by the workflow.
- The count beside the section heading is the Host's list counter and stays 0 for this page.
