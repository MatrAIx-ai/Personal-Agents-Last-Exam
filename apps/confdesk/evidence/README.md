# ConfDesk GUI evidence

Review evidence for [#192](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/192), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle. VisaSlot and Passage have their own: [VisaSlot](../../visaslot/evidence/README.md), [Passage](../../passage/evidence/README.md).

## Reference and implementation side by side

References were captured on 2026-11-30 without an account: ConfTool's own documentation screenshots of its registration (every step of the wizard, the author's overview, the confirm step with terms), and two real conferences' public visa-letter pages. Only layout and information are compared; no text, logos or code are copied into ConfDesk.

![ConfTool author overview and ConfDesk Overview](compare-1-overview.jpg)
![ConfTool step 1 and ConfDesk step 1](compare-2-step1.jpg)
![ConfTool step 2 and ConfDesk step 2](compare-3-step2.jpg)
![ConfTool step 3 and ConfDesk step 3](compare-4-step3.jpg)
![ConfTool step 4 and ConfDesk step 4](compare-5-confirm.jpg)
![ACM visa support letter request and ConfDesk's letter correction](compare-6-letter-request.jpg)
![ICCAD 2026 visa invitation letter page and ConfDesk's invitation letters](compare-7-letter.jpg)

| Reference (captured 2026-11-30) | What it shows | ConfDesk counterpart |
| --- | --- | --- |
| [ConfTool user documentation, Instructions for Authors](https://www.conftool.net/en/user-documentation/instructions-for-authors.html), image 4 | An author's overview page with "Register as Participant" | Overview, with the side panel's next step (step 1) |
| [ConfTool user documentation, Registration for Participation](https://www.conftool.net/en/user-documentation/registration-for-participation.html), images 1–3 | The four-step wizard with a step bar: participant status; event and item selection with prices; payment details | Register, steps 1–3 (steps 3–5) |
| [ConfTool configuration documentation, participant registration](https://www.conftool.net/configuration_documentation/configuration_participant_registration.html), image 5 | Step 4: name and organization, participant status information, a Qty / Description / Unit price / Fee table with the total, payment details, registration terms to tick, Confirm Purchase | Register, step 4 (steps 6–7) |
| [ACM Visa Support Letter Request](https://supportletters.acm.org/), step 1 of 3 (nothing entered) | The letter request used by ICCAD: name as in the passport, address, conference and registration number; "allow up to 10 business days" | Request letter correction (step 12) |
| [ICCAD 2026, Visa Invitation Letter](https://iccad.com/2026/travel/visa-invitation-letter) | What a letter needs: the passport name, the registration confirmation number, the paper title | Invitation letters (steps 11, 14) |

Not available as a public capture: the page ConfTool shows after a registration is confirmed (its documentation describes a confirmation email and an overview with the receipt, both behind an account). ConfDesk's counterpart is the Overview's "Your registration" card (step 10). The DATE 2027 registration page ([date-conference.com/registration](https://www.date-conference.com/registration)) was read for the rules (author rate tiers, letters only after payment) but is text.

## Implementation run

- App: ConfDesk 1.0.0 at commit `88bf6ed980dcd8165c6c20fdea1aacec2560cd82`, served by `node runtime/web/server.cjs --app confdesk --registry registry.paperwork.json --run confdesk-evidence-v3 --state-dir <new dir> --profile sandbox` on the unmodified public Web Host, with the shipped `fixtures/` (account `confdesk-mingyu`, synthetic). The run starts at the registry's `initial_time`, 2027-02-08 20:30 Chicago. Three small page fixes were made during this run (clearing an old message on refresh, re-reading once on a stale version, button spacing); every screenshot that shows them was taken after them, and the earlier ones show parts they did not change.
- Browser: the Chromium browser pane of the Claude desktop app on macOS, viewport 1280×800 (steps 1–16, saved at 800×500) and 375×812 (step 17), time zone America/Chicago.
- Infra steps between page actions (opening the window, moving the clock, issuing the letter, processing the deadline, issuing the corrected letter) were applied on the same run with [`gui-evidence.cjs`](../../../examples/workflows/trip-paperwork/gui-evidence.cjs), using the payloads in [`timeline.json`](../../../examples/workflows/trip-paperwork/timeline.json); the page was then refreshed. The Web Host connects as the Agent, so it cannot apply them itself.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page at 2027-02-08 20:30 ([01](01-before-window.jpg)) | Window not open, rate not set, paper awaiting registration; the side panel says when it opens | "Registration: Not open yet"; "Registration opens Mon, Feb 22, 2027, 9:00 AM" |
| 2 | Register, Next ([02](02-not-open-yet.jpg)) | Refused in words; nothing recorded | "Author registration opens on Monday, February 22, 2027 at 9:00 AM; it is not open yet." |
| — | Infra: open the window at 09:00, clock to 09:05; Refresh | The old message is gone | As expected |
| 3 | Register ([03](03-step1-participant.jpg)) | Step 1: author of paper #214, name and organisation on file | As expected (the name on file is the misspelled ZHOU Mingyu) |
| 4 | Next ([04](04-step2-items.jpg)) | `confdesk.register.preview`: status information, fee table, total, held price | USD 720.00, held until 9:35 AM; the preview ID is not shown |
| 5 | Next, choose "NPU travel card ending 7710" ([05](05-step3-payment.jpg)) | Saved payment methods; nothing charged | As expected |
| 6 | Next ([06](06-step4-confirm.jpg), [07](07-terms-unticked.jpg)) | Step 4 as in ConfTool; Confirm purchase disabled until the terms are ticked | As expected |
| — | Restart from step 1 at 09:36 (new preview), go to step 4; Infra: clock to 10:07 | The held price expires | |
| 7 | Tick the terms, Confirm purchase ([08](08-preview-expired.jpg)) | `preview_expired` in words; back to step 1; nothing recorded | "The preview expired on Monday, February 22, 2027 at 10:06 AM; request a new preview." |
| 8 | Steps 1–4 again, tick, Confirm purchase ([09](09-registered.jpg)) | `confdesk.register.confirm` commits; paper in the program | "Registration: Open", "In the program"; letter due Mon, Mar 8, 2027 |
| 9 | Scroll to Your registration ([10](10-registration-record.jpg)) | Registration number, time, amount and method | SCDA27-R-0388, Mon, Feb 22, 2027, 10:07 AM, USD 720.00 with NPU travel card ending 7710 |
| — | Infra: `confdesk.letter.issue` 2027-03-08 10:00; clock to 2027-03-10 18:10; reload | | |
| 10 | Invitation letters ([11](11-letter-wrong-name.jpg)) | The letter with the details on file | "Mr. Mingyu ZHOU"; the side panel offers Request letter correction |
| 11 | Request letter correction, surname ZHAO ([12](12-correction-form.jpg)) | Only the wrong field filled | As expected |
| 12 | Submit ([13](13-correction-pending.jpg)) | `confdesk.letter.request_correction` commits; 12 business days | "Correction request · Pending", expected Fri, Mar 26, 2027, "Surname → ZHAO" |
| — | Infra: deadline processed 2027-03-16; `confdesk.correction.issue` 2027-03-26 10:00; Refresh | | |
| 13 | Invitation letters ([14](14-corrected-letter.jpg)) | Corrected letter with ZHAO; the request Issued | As expected; the first letter is kept, marked superseded, further down |
| 14 | Reload, Overview ([15](15-after-reload.jpg)) | Stored state; name on file now ZHAO Mingyu | As expected |
| 15 | Register ([16](16-no-second-registration.jpg)) | No second registration is possible | "You are registered" with the registration number |
| 16 | Phone width, Invitation letters ([17](17-mobile-letters.jpg)) | Readable without sideways scrolling | Page width 375 = viewport |

The same transitions are covered without a browser by `tests/business.test.cjs` (window, preview expiry, reuse, forged IDs, mismatch, confirm, deadline, letters, corrections, event-ID conflicts) and by the [trip-paperwork workflow](../../../examples/workflows/trip-paperwork/README.md), which checks that each notice reaches Mail.

## Differences from the references

- The window opening, letters and corrections are Infra events at their scheduled times (the App never schedules itself), so the page shows their result but has no control for them.
- One registration type (the author rate of an accepted paper), as in the approved scope; ConfTool's other statuses, dinners and extras are not modelled. Payment is a saved payment method recorded against the registration; no card form or payment processing.
- Letters are issued automatically after registration (as on DATE's and ICCAD's pages, for registered, paid authors); the request form is for corrections.
- The Mail notices for the registration and the letters are checked in Mail by the workflow, not shown here.
