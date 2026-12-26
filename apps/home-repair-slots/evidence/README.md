# Home Repair Slots: workflow evidence

PALE [#5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5), Xiao Cui (@2018cx). This index addresses [Jasonya’s December 1 follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5#issuecomment-7305293938) under [delivery evidence §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/b4c340d3981a0d0cf21ed8fef99ab320f659c07c/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence). App version: the **implementation submission HEAD containing this file**. The original proposal, rules and evaluation fixtures are unchanged. The [December 26 follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5#issuecomment-8080570393) requests a broader marketplace scope and same-state signed-in reference evidence. This index describes the existing narrow synthetic implementation, not delivery of that requested expansion. Full data provenance and the deterministic 24-month recount are in [evaluation/README.md](../evaluation/README.md).

## Reference and implementation, in workflow order

| Workflow | Taskrabbit reference | Corresponding PALE page and outcome |
| --- | --- | --- |
| 1. Compare available appointments | [Official hiring procedure](original/original-hire-help.png), a public documentation capture of the provider and appointment-selection procedure, not the live result list. | [Available appointments](layout/directory-app.jpg): compare provider, appointment window and all-inclusive estimate; the pictured Willow evaluation profile offers six fictional providers. S1/S2/S4 are the eligible slots in the separate default smoke fixture. |
| 2. Review a selection and confirm or discard | [Review and confirm](original/taskrabbit-review-and-confirm.png), full official iOS listing sample: provider, time, price and primary confirmation. | [Mobile Review reservation](compact/08-alternative-review.png) shows provider and window, the labeled total, and full-width primary action for R3/S2, which becomes B5 in the next row. [Discard](web-host/04-discard.png) leaves no booking. [Taken-slot conflict](web-host/07-invalidated.png) requires selecting an available alternative rather than confirming a stale preview. |
| 3. See the scheduled appointment | [Appointment scheduled](original/taskrabbit-appointment-scheduled.png), full official iOS listing sample. | [Mobile confirmation](compact/09-confirmed.png) names the booked provider and time. [Booking register](web-host/10-bookings-list.png) then shows rows with provider, local date/time, state and detail action for each appointment. |
| 4. Read the task and select a new date | [How Do I Reschedule a Task?](original/original-reschedule-help.png), the Help Center's workflow instructions: Tasks → task → Task Info → choose time → confirm. This shows the rule and steps, **not** the signed-in screens. | [New appointment details and confirmation](web-host/11-move-prompt.png) → [new time displayed](web-host/12-move-result.png). Keep leaves the original booking unchanged. Confirm moves B5 from S2 to S4 and independently releases S2. |
| 5. Cancel and check the outcome | [How Do I Cancel a Task?](original/original-cancel-help.png), the Help Center's task selection and confirmation sequence. This shows the rule and steps, **not** the signed-in screens. | [Cancellation confirmation](web-host/13-cancel-prompt.png) → [cancelled record](web-host/14-cancel-result.png). The history stays readable and Core reports S4 free. |
| 6. Read past details without changing them | The above Help Center pages use a scheduled task; no private past-task page is included or inferred. | [Past confirmed Willow appointment](web-host/17-past-read-only.png) remains readable. The independent Agent read reports `manageable:false`; neither details nor the direct management view exposes a write action. |

Taskrabbit's payment, promos, cancellation fees, messaging and real bookings do not exist here. This App uses an all-inclusive local quote, local confirmation and the approved Core virtual clock. No real task was booked, changed or cancelled for evidence. The two authenticated screens were not available without a real booking; the dated help captures are the workflow-documentation alternative accepted in the linked review, not visual matches.

## Browser layout measurement

[Open the three-pair browser layout report](layout/report/index.html) (mean **0.82**, three states, 0.50 threshold). The workflow table above is separate from the three measurements below.

| Measured state | Taskrabbit full-page capture | App full-page capture | Result |
| --- | --- | --- | --- |
| Service directory | [Directory](layout/directory-reference.jpg) | [Directory](layout/directory-app.jpg) | **0.85** |
| Provider estimates | [Quotes](layout/quotes-reference.jpg) | [Quotes](layout/quotes-app.jpg) | **0.81** |
| Scheduling over provider estimates | [Dialog](layout/schedule-reference.jpg) | [Dialog](layout/schedule-app.jpg) | **0.81** |

The quotes and scheduling dialog are two states of one provider layout. Both full-page captures were reviewed side by side at 1363 px CSS viewport width. The directory now follows the original section order with a repair hero, featured providers, an estimate assurance, FAQ, service guidance and footer. The default cabinet-hinge smoke fixture has two providers and eight bookings, not Taskrabbit's citywide inventory. The three measured candidate captures instead use the Willow evaluation seed, with six fictional providers and nine history bookings. These are not same-state signed-in reference comparisons. Customer ratings, review counts, work-photo portfolios, chat, background-check badges and pagination are not modeled, so the App shows fictional in-scenario availability and estimate totals instead. The original hero illustration is for the service only; provider initials identify the fictional providers. Date pills are relative to the scenario's available dates rather than the real-world calendar. [Capture metadata and reproduction](layout/README.md).

## Source, date and masking

- Booking samples: [Taskrabbit's App Store listing](https://apps.apple.com/us/app/taskrabbit-handyman-more/id374165361), retrieved November 29, 2026 UTC by dot (OpenAI assistant for Xiao Cui). The publisher's own sample screens are shown in full; their sample date and displayed payment masking are part of the originals, not contributor account data. No additional masking. Exact publication date not stated.
- Public articles: see [capture metadata](original/capture.json) for the exact Help Center URLs and UTC capture timestamps. Captured by dot (OpenAI assistant for Xiao Cui), signed out from public responses with scripts disabled. No personal data to mask. Originals are reference evidence only and are not part of the App's MIT-licensed implementation or runtime assets.
- Earlier App workflow frames above: sandboxed Chromium 158.0.8127.0 / Playwright 1.56.1, Web Host from public PALE main `a53babc328865678d04ca6d971ae7e4e0a3273ca` (runtime 1.6.0 / Core API 1.2.0). Desktop 1280×900 and compact 390×844 (Node 24.22.3), synthetic `review-browser` run with smoke account followed by separately loaded Willow evaluation. All values are synthetic; no masking. Desktop [ordered browser sequence](web-host/sequence.json) links each actual click, its preceding frame, outcome frames, and separate Infra/Agent calls, versions and virtual times. [Compact layout check](compact/11-move-prompt.png) verifies the action buttons sit below the appointment detail without stretching.

## Reproduce

Run from the App directory. `PALE_PLAYWRIGHT_MODULE` may point at a preinstalled Playwright 1.56.1 from the root lockfile. Bring an installed sandboxed Chromium and its OS libraries. App browser replay uses localhost only.

```sh
npm test
node examples/run.cjs
node ../../runtime/cli.cjs verify --app "$PWD"
node tests/core.cjs
node tests/evaluation.cjs
node evaluation/recount.cjs | cmp - evaluation/coverage.json
PALE_PLAYWRIGHT_MODULE=/path/to/node_modules/playwright CHROMIUM_PATH=/path/to/chromium \
  PALE_EVIDENCE_DIR=/tmp/repair-proof node tests/browser.cjs
# Repeat the last command with PALE_NARROW_VIEWPORT=1 and a new evidence directory.
```

- **Browser:** Both viewports execute the preview, discard, competing event/stale refusal, alternate confirmation, keep/reschedule, cancel, historical read, reset/reload and past confirmed read-only cases in real Chromium. An independent Agent read and Infra snapshot check the persisted state; external requests and page errors are forbidden by the test.
- **Business:** Seven cases include the exact appointment-start boundary: one millisecond beforehand is manageable, at start both writes fail atomically.
- **Core and data:** Separate MCP sessions verify event and write authority, readbacks, replay/reset and clock-scoped evaluation histories. Three independent household imports reproduce the unchanged coverage report byte for byte on Node 18 and 22. No dependencies or external side effects.

## Current browser regression

The current submission ZIP contains new desktop (1363 × 936) and compact (390 × 844) interaction sequences, captured with Chromium 158.0.8127.0 / Playwright 1.57.0 and separate Core sessions. The quote and availability pages use the same hash navigation and Core state as the booking workflow. Changing filters or viewing and dismissing the availability dialog does not alter Core. Continuing from the selected date creates a review preview, not a booking. Desktop and mobile Chromium exercise these paths with independent Core readbacks, including the reservation race and lifecycle.
