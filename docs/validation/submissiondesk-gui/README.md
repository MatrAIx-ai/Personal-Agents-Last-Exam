# SubmissionDesk GUI verification

Haixiang Tang · 2026-12-10

[Maintainer review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/148#issuecomment-7589295757) · [Scope and effort](scope.md) · [Browser assertions and independent readback](browser-checks.json)

The captured implementation is commit `a384c50c6a0fbb85813be5bd1b5a027169cf6773`. The walkthrough uses the public Web Host 1.6.0, Chromium 141.0.7390.37 and the synthetic account `desk-mara`. The desktop viewport is 1280 × 900 and the mobile viewport is 390 × 844. All screenshots show the running app against the same fixture and package digest recorded in the report.

| Step | SubmissionDesk evidence | OpenReview workflow reference |
| --- | --- | --- |
| Open the paper and confirm venue and abstract requirements | [Empty workspace](screenshots/01-paper-empty.png), [missing abstract](screenshots/02-missing-abstract.png), [registered abstract](screenshots/03-registered.png) | [Submission form configuration and published examples](https://docs.openreview.net/getting-started/hosting-a-venue-on-openreview/customizing-your-submission-form) |
| Record a participant's approval of bundle A and submit A | [A and its approval](screenshots/04-approval-a.png), [submission preview](screenshots/05-submit-preview.png), [active receipt for A](screenshots/06-a-received.png) | [Author console and access roles](https://docs.openreview.net/reference/console-configuration/author-console) and [forum layout](https://docs.openreview.net/getting-started/using-the-new-forum-page). The digest-scoped participant approval is specific to SubmissionDesk. |
| Prepare and submit bundle B, reload, then verify the active receipt and history | [B with revised material and author order](screenshots/07-b-prepared.png), [replacement preview](screenshots/08-replace-preview.png), [reloaded result](screenshots/09-b-reloaded.png), [mobile result](screenshots/10-mobile.png) | [Author instructions for an authorized revision](https://docs.openreview.net/how-to-guides/submissions-comments-reviews-and-decisions/how-to-edit-a-submission-after-the-deadline-authors). The [published review revision example](https://docs.openreview.net/how-to-guides/submissions-comments-reviews-and-decisions/how-to-submit-a-review-revision) illustrates revision controls for a review note. |
| Withdraw and verify write guards | [Withdrawal receipt](screenshots/11-withdrawn.png), [stale version](screenshots/12-stale.png), [exact deadline](screenshots/13-cutoff.png) | [Venue-configured withdrawal timing and access](https://docs.openreview.net/getting-started/frequently-asked-questions/when-will-i-be-able-to-withdraw-my-submission) |

The public OpenReview pages sampled on 2026-12-10 did not expose a usable author-side form, replacement control or receipt history. The [sample forum](https://openreview.net/forum?id=KS8mIvetg2) presented a verification gate and the [sample venue page](https://openreview.net/group?id=ICLR.cc/2026/Conference) did not render its submission content in the available session. The published examples and author instructions above provide the workflow reference. The independently reproduced browser and MCP walkthrough provides the proposed evidence for the role-restricted screens, pending maintainer confirmation. No real OpenReview account, submission or review was used in the walkthrough.

The browser records the review request through the Agent interface. A separate Infra connection applies the fixture approver's reply, and an independent Agent MCP connection reads the persisted state after reload. It sees `bundle-local-2` and `receipt-local-2` as active, `receipt-local-1` as the prior receipt for `bundle-local-1`, and `request-local-1` still approved for A's exact digest. B has a different digest and no approved request. The full digests and receipt IDs are in the report. The test also rejects a provider reply with the wrong digest, covers cancellations and deadline guards, and verifies that five attempted Infra operations through the browser receive permission denials.

Run from the repository root:

```sh
npm ci
npx playwright install chromium
node docs/validation/submissiondesk-gui/browser.cjs
```

The captured implementation also passed 27 SubmissionDesk business tests, 55 public package checks and 67 runtime workflow checks. The original validated commit `dbf4571fdc77083619ad2d81957146389bcd658a` separately passed 566 historical dataset checks across 24 partitions. The approved proposal, original runtime, and historical dataset remain intact.
