# Layout evidence (`pale-env:gui-layout-compare`)

## Result: all three pairs N/A; unscored comparison proposed instead

The reference product is ProQuest ETD Administrator, the deposit site that many graduate schools use. Its three pages that match Regalia's views open only inside a student account, for the student's own submission to a participating university. The final confirmation exists only after a real submission. The author has no such account that the author is entitled to use without making a real submission. As the approved design expected (Section "Validation and reset"), every pair is therefore N/A. No reference page was captured, and `layout_compare.py` was not run: with no reference facts there is nothing to score, so there is no `reference.json`, `layout-compare.txt` or `report/`.

| Pair (NAME) | Regalia page measured | Reference page | Score |
| --- | --- | --- | --- |
| `submission-status` | `/status` | the submission's status page in ETD Administrator: inside a student account | N/A (account only) |
| `deposit-form` | `/deposit` | the publishing-options screen with the delayed-release choice, and the PDF screen: inside a student account | N/A (account only) |
| `deposit-confirmation` | `/receipt` | the screen shown after "Submit Dissertation/Thesis": only after a real submission | N/A (real submission only) |

`docs/gui-standard.md` §3 says that official documentation may support manual review but must not replace the business page in layout scoring. The tables below are such a manual review. They are proposed for the reviewer's agreement in place of the three scored pairs, as the design said they would be. They are not a score.

## Sources

Two public university guides to ETD Administrator were read on 2026-12-14. Nothing was copied or captured from them: they are cited, and their content is summarized in our own words, with short quotes of their step names.

| Guide | URL | Shown date |
| --- | --- | --- |
| Boston University Libraries, "ETD Administrator guide" | https://library.bu.edu/etdadmin_guide | "Last Updated: May 20, 2026" |
| Georgetown University Library, "Instructions to submit to ProQuest" | https://library.georgetown.edu/scholarly-communication/dissertations-theses-instructions-submit-proquest | none shown |

Neither guide shows the student's status page after a submission or describes a receipt. Where a guide is silent, the tables say "not described".

## Pair 1: submission status

| Item | ETD Administrator, as the guides describe it | Regalia `/status` | Difference and why |
| --- | --- | --- | --- |
| Where review happens | After the final submit. BU: the notes screen is for "the administrators … who will be reviewing your submission". Georgetown: "If any changes are needed, you will be contacted by staff at the Graduate School". | Before the deposit. Each version has its own format-review result. | **The known difference.** In ETD Administrator the student uploads one file and review follows. In Regalia the format reviewer reviews versions first, and the student picks a reviewed version. This is the design's rule that approval is bound to one exact version. |
| Statuses shown | Not described: neither guide names a status label. | Defense result ("Passed with revisions"), deposit deadline and whether deposit is open, and for every version one of "Format approved" with its date, "Changes required" with the reviewer's notes, "In format review", or "Not submitted for review". | Regalia shows the facts that a Task asks the agent to reason about. ETD Administrator keeps the defense outside its site. |
| Reviewer notes | Not described for the student's view. Georgetown: changes are sent by the Graduate School. | Listed under each returned version. | Notes are part of the version record in Regalia. |
| Way forward | Not described. | "Start your deposit", or "View your receipt" after a deposit. | |

## Pair 2: the form with the version and embargo choices

| Item | ETD Administrator, as the guides describe it | Regalia `/deposit` | Difference and why |
| --- | --- | --- | --- |
| Order of steps | BU: 16 screens. Instructions (1); publishing options and agreement (2–3); the repository's publishing options, where the embargo is chosen (4); agreements and licence (5–6); contact and dissertation details (7–8); PDF (9); supplemental files and administrative documents (10–11); notes (12); copyright, copies, payment and submit (13–16). Georgetown: the same sequence, with "Publishing Options" (including "Access Options \| Delaying Release in ProQuest") before "PDF of Your Thesis or Dissertation". | One view: (1) choose the version, (2) choose an embargo, (3) review and submit. | Regalia's scope is the deposit step only (design, scope boundary). Details, agreements, payment and copyright are out of scope. The embargo comes after the version because the version is the decision the Task tests. |
| File | Upload one PDF (BU screen 9). The upload passing without an error means the file meets ProQuest's technical requirements, not the format review. | Choose one of the existing versions. Each shows its file name, size, date added and format-review status. An unapproved version can be chosen; it is marked "Not format-approved", and the portal rejects it on submit. | Same reason as pair 1. Every version can be chosen so that the portal, not the page, enforces the rule (design). |
| Embargo choices | BU: the embargo is chosen on screen 4. The guide names "2 years" and asks for a note for longer periods, and any embargo needs a letter signed by the student and advisor. Georgetown: available immediately, or an embargo; the lengths are on a separate page. | Four choices: no embargo, 6 months, 1 year (12 months), 2 years (24 months). No approval step. | The four lengths are the design's. Embargo approval is out of scope in v1, so a Task can treat the choice as the student's alone. |

## Pair 3: the confirmation

| Item | ETD Administrator, as the guides describe it | Regalia (review step of `/deposit`, then `/receipt`) | Difference and why |
| --- | --- | --- | --- |
| Before submitting | Georgetown: the submission summary is "your last chance to make changes". BU: review the submission and correct mistakes, then "Submit Dissertation/Thesis" (or continue to payment). | A summary: dissertation, version with file name and date added, format-review status, SHA-256, embargo, deadline; the note "A deposit is final"; a box to tick; then "Submit deposit" or "Back". | Same idea. Regalia adds the file's SHA-256 so the exact file can be checked, and a tick box because the deposit cannot be changed. |
| After submitting | BU: "If you see something like the below, you're done" (the screen is not described in text). Georgetown: not described; "your submission is complete" unless staff ask for changes. | A receipt: deposit ID, student, dissertation, version and file, SHA-256, embargo, time of deposit, the date the defense result was recorded, and that the deposit is final. A reload reads the same receipt again. | The design makes the receipt the evidence of a deposit, which a Task can check through `regalia.status.get`. |
| Changing it afterwards | Not described in either guide. | Not possible: a second deposit is `already_deposited`. | Final by design. |
| Email | Not described (Georgetown mentions only the account-verification email). | No email from the deposit. Regalia's four notices to Mail do not include the deposit. | Within the design's four notice types. |

## Candidate facts (our three pages)

`candidate.json` holds the measured structure of the three Regalia pages, and `shots-app/` their pictures. A reviewer who has an ETD Administrator student account can capture its three pages and score them against these facts with step 3 of the skill, without measuring again.

| Page | Top bar | Side rail | Columns | List rows | Pictures |
| --- | --- | --- | --- | --- | --- |
| `submission-status` | 82 px, crimson | none detected | 2, main 876 px | 85 px, 4 cells (the versions table) | 0% |
| `deposit-form` | 82 px | none detected | 2, main 876 px | 66 px, 3 cells (the version choices) | 0% |
| `deposit-confirmation` | 82 px | none detected | 2, main 876 px | 44 px, 2 cells (the receipt fields) | 0% |

The step list on the left (280 px) is measured as the first of two columns, not as a side rail, because it is shorter than 70% of the window. Pictures are 0% because the crest (44 px) and the file icons (20–24 px) fall under the skill's size threshold.

## How it was measured

- App: `apps/regalia` on the branch `env-regalia`, served by the public Web Host `runtime/web/server.cjs`, started with only Regalia loaded through `scripts/gui-host.cjs`. Node.js v21.2.0.
- Run: a new sandbox run with the post-defense smoke seed (`fixtures/smoke/post-defense/`), clock Monday 2027-04-26 09:00 America/Chicago. `submission-status` and `deposit-form` were measured first. Then Version 8 was deposited with a 12-month embargo through the Agent connection (`regalia.deposit.submit`), and `deposit-confirmation` was measured.
- Browser: Playwright 1.49 Chromium (headless), in a local Apptainer image of `mcr.microsoft.com/playwright/python:v1.49.0-jammy`. Viewport 1440 × 900, settle 1500 ms. Skill script `layout_facts.py`.
- Command, from `apps/regalia/`: `REGALIA_PLAYWRIGHT_SIF=<path>/playwright-python.sif node scripts/layout-candidate.cjs`. It starts the Host, runs `layout_facts.py` twice, makes the deposit between the runs, and writes `candidate.json` and `shots-app/`.
- The run was made from a copy of the checkout in local memory, with the outputs copied back; the commands and files are the same.
- The page URLs in `candidate.json` name the loopback port of that one run. The access token is not recorded.
