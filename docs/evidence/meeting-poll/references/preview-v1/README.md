# Participant preview: supplemental reference evidence

This follow-up adds live Doodle **participant-facing preview** evidence. It does
not replace the five N/A post-publication states or claim that a real response was
submitted on Doodle. The preview explicitly says responses cannot be submitted.
The alternative is proposed for human review, not self-approved.

The App package is unchanged from `8a9e2a8b59d879f5e88dbde1116253b751f06cd5`:
SHA-256 `e1fe13bd8e41dbb8af8de8b7185cc0ff1de3d4f131adb14843fd6aea9a25f0f9`.
Only documentation, evidence and its capture driver changed. The existing
[desktop 0.95](../../../../../apps/meeting-poll/evidence/layout/desktop/report/index.html)
and [mobile 1.00](../../../../../apps/meeting-poll/evidence/layout/mobile/report/index.html)
creation reports remain valid. Open HTML from a checkout with its adjacent images.

## Sources and reproduction

- Start at <https://doodle.com/meeting/organize/groups>, fill synthetic title and
  `reference-test@example.com`, choose Friday/Saturday 10:00–11:00 PST and click
  **Preview**. No account, publication or invitation is used.
- [Reference metadata](reference.json) records the exact preview URL, capture time,
  Chromium/Node versions, viewport, visible text and assertions. Temporary preview
  URLs are session-generated; replay the entry steps instead of relying on them.
- [Candidate metadata](candidate.json) records the exact App digest, public Host
  version, synthetic account, isolated seed, screenshots and Agent readbacks.
- Desktop is 1440 × 1000; mobile is 390 × 844; timezone is America/Los_Angeles.
  Screenshots settle for 1200 ms. Both use the same title and candidate times.
  Reference advertisements are retained. Mobile reference images
  show the viewport scrolled to the voting section (recorded in metadata), so both
  choices remain legible; they are not initial-viewport layout measurements.
- The MHTML is local only at `/tmp/meeting-poll-reference-preview.mhtml`; it is not
  committed. Screenshots contain synthetic details and public interface text.
- The isolated local seed does not modify the 192-poll evaluation corpus.

From the repository root, with Node 22.16.0, Playwright 1.56.1 and Chromium installed:

```sh
node docs/evidence/meeting-poll/references/preview-v1/capture.cjs reference
node docs/evidence/meeting-poll/references/preview-v1/capture.cjs candidate
PALE_REPORT_DIR=.artifacts/meeting-poll/preview-review node apps/meeting-poll/tests/browser.cjs
```

The recorded calendar week ends on 2026-12-05. The reference driver asserts the
rendered date and number of choices; it must fail rather than silently capture a
different week. To collect another week, navigate to the intended week and adjust
the explicitly recorded fixture dates and virtual clock together. It never clicks
**Sign up and share** or sends email. The candidate driver imports a disposable
fixture through Infra, then uses real participant GUI controls for every write.

## Scope of the comparison

The screenshots compare **unsaved availability selection** in the participant-facing
interface. Doodle is an anonymous organizer previewing that interface; Meeting Poll
is the actual local participant, Maya, in Alex's open poll. They are not identical
authorization or publication states, so **no #319 score is assigned to these pairs**.
The HTML gallery is qualitative and contains no computed pass verdict.
The already measured creation pairs are the only scored comparisons.

| Choice | Live reference | Implemented participant form |
| --- | --- | --- |
| Desktop, No | ![Doodle preview, No](reference-desktop-no.png) | ![Meeting Poll explicit No](candidate-desktop-no.png) |
| Desktop, Yes | ![Doodle preview, Yes](reference-desktop-yes.png) | ![Meeting Poll Yes](candidate-desktop-yes.png) |
| Desktop, If needed | ![Doodle preview, If need be](reference-desktop-if-needed.png) | ![Meeting Poll If needed](candidate-desktop-if-needed.png) |
| Mobile, No | ![Doodle preview mobile, No](reference-mobile-no.png) | ![Meeting Poll mobile, explicit No](candidate-mobile-no.png) |
| Mobile, Yes | ![Doodle preview mobile, Yes](reference-mobile-yes.png) | ![Meeting Poll mobile, Yes](candidate-mobile-yes.png) |
| Mobile, If needed | ![Doodle preview mobile, If need be](reference-mobile-if-needed.png) | ![Meeting Poll mobile, If needed](candidate-mobile-if-needed.png) |

[Side-by-side HTML gallery](index.html).

Intentional differences for the reviewer:

- Doodle cycles No → Yes → If need be → No with repeated clicks. Meeting Poll
  provides labelled select options, including explicit **No**, and starts at
  **Choose availability**. This preserves the approved distinction between an
  unanswered invitation and a negative reply; untouched fields cannot be submitted.
- Doodle's preview includes organizer vote totals, ads, signup and a preview banner.
  Meeting Poll uses the trusted local account and exposes only that participant's
  responses, as required by its permission contract. It does not fabricate totals
  from data unavailable to that participant.
- Doodle uses inline slot cards and Meeting Poll uses a focused response dialog.
  Both expose time, timezone and three availability choices. The local dialog uses
  explicit submit/cancel controls; the preview has only **Close preview**.
- Remote signup, ad units, payment and calendar connections are outside the approved
  scope. Their absence is intentional; it is not evidence of identical layout.

## Actual local outcomes

The supplementary candidate run checks no organizer controls, no mutation before
submit, persisted If needed / No after reload, matching Agent readback and persisted
withdrawal. See the exact receipts in [candidate.json](candidate.json).

| Outcome | Desktop | Mobile |
| --- | --- | --- |
| Unanswered, before choosing | ![Unanswered desktop](candidate-desktop-unanswered.png) | ![Unanswered mobile](candidate-mobile-unanswered.png) |
| Saved response, after reload | ![Saved desktop](candidate-desktop-saved.png) | ![Saved mobile](candidate-mobile-saved.png) |

[Withdrawal after reload](candidate-desktop-withdrawn.png). There is no corresponding
live original screenshot for these saved/withdrawn states; they remain N/A.
The [fresh full-suite regression summary](browser-regression-summary.json) contains
56 successful browser assertions and 14 reload/readback comparisons against the
same App digest. The full raw rerun is retained at the recorded local artifact path;
[gui-v5](../../reports/gui-v5/browser.json) remains the committed complete screenshot
sequence and receipts for identical App bytes. No new model benchmark is claimed.

## Proposed alternative and remaining human decision

For the inaccessible active-organizer, saved-response, final-selection,
confirmed-meeting and reopen states, retain the explicit N/A entries in the
[GUI index](../../GUI.md#post-publication-states-reference-na-implementation-demonstrated).
Use this live preview to inspect pre-submit choice behavior; use the existing ordered
local creation → response → withdrawal → finalization → reschedule → reload/MCP
sequence to reproduce delivered behavior. Historical official help remains qualitative.

The reviewer must decide whether this documented alternative is sufficient or whether
an authenticated original session is still required before GUI sign-off. Neither
these screenshots nor passing CI supplies that decision. This evidence package is
ready for human review; original authenticated end-to-end parity is **not verified**.
