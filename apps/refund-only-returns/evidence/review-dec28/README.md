# December 28 review follow-up: Refund-only Returns

Response to [review on #7](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/7#issuecomment-8143111910), reviewed head `56d9c8415bd681ad6d4bff828bce34f1870a1664`. The implementation and regression files are published in [c6f11b94](https://github.com/2018cx/Personal-Agents-Last-Exam/tree/c6f11b94de7779d580fe1beff0cf3df1b87409b3/apps/refund-only-returns). No change to the Core plugin, business data, tool schema, or approved MVP scope.

## Fixes and actual test observations

| Reviewer item | Fix and independently observed regression |
|---|---|
| 1. Slower second press | The 550 ms timer is removed. Confirm and Discard now occupy a separate decision panel after the review details, outside the viewport on initial entry, with instructions to scroll down after checking the order. The original reviewed head independently reproduced 14 unintended confirmations/discards in 24 slow-click trials (the remaining 10 did not mutate; render timing varied). The repaired app passed 76/76 physical-click trials at 390, 768, 1280, 1440 and 1920 px, with intervals 60–1000 ms (36 at 650–1000 ms). No decision control was at the previous click location in those 76 trials. Each case then accepted one explicit mouse/keyboard decision; independent Infra snapshots checked persisted state. |
| 2. Unrelated revision changes | On a definitive stale-version rejection, reread the scoped order/request and retry with a fresh revision/request ID only if scoped fields, eligibility and epoch are unchanged. Different order changes and harmless clock advances passed for Prepare, Confirm and Confirm cancellation at desktop and mobile (12 writes). Genuine competing preview or deadline crossing still refuses. |
| 3. Connection recovery | Read transport failures report a connection problem, with same-route Retry or the existing Find control, not a false mutation/session message. Startup can retry; actual session denials are distinct. Five scenarios per viewport tested via aborted HTTP calls. |
| 4–5. History and focus | Save scroll and unsubmitted lookup drafts per history entry; debounce History API persistence with in-memory updates and immediate pre-navigation flushes. Both viewports restored actual scroll within 3 px after a 250-event flood. Refresh restores its keyboard focus and a refused mutation focuses the inline message. |
| 6. Small faults | Equal timestamps sort by newest attempt/insertion; lookup draft is retained across actual browser Back/Forward; validated same-origin photo credits link returns to originating route; discarded previews describe expired deadlines or an existing request. |

The new [browser-review-dec28.cjs](../../tests/browser-review-dec28.cjs) passed all 12 scenario groups at 1280×900 and 390×844. The eight lost-acknowledgement cases send the actual write to the Host, intentionally drop the committed response, then retry the identical ID/version and assert no extra revision (including one stale-rebase case per width). Both prior browser workflow suites and both prior browser-navigation suites passed, including all 21 local photo-file checks. Node 18, 22 and 24 each passed 12/12 business tests, independent Core MCP and Web Host HTTP. The browser was actual Chromium/Chrome for Testing headless shell 143.0.7499.4; the runtime was upstream main `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` (Core 1.2.0/runtime 1.6.0). Mobile tests were responsive viewport and mouse/keyboard, not a physical touch device.

These are observed test totals, not estimates. The cloud test machine restarted after the initial code publication, before the raw logs and screenshots could be uploaded. The checked-in test scripts reproduce the results; no lost artifact is presented as attached.

## Reproduce

Use a full runtime checkout at the indicated public commit. Set `PALE_RUNTIME_ROOT`, `PLAYWRIGHT_MODULE`, and if needed `CHROMIUM_PATH`. From the App directory:

```sh
node --test tests/business.test.cjs
node tests/core.cjs
node tests/web-http.cjs
node tests/browser.cjs
PALE_BROWSER_WIDTH=390 node tests/browser.cjs
node tests/browser-navigation.cjs
PALE_BROWSER_WIDTH=390 node tests/browser-navigation.cjs
node tests/browser-review-dec28.cjs
node tests/browser-double-click.cjs
# Original reviewed checkout, with the current driver copied into tests:
BASELINE=1 PALE_DOUBLE_CLICK_SLOW=1 node tests/browser-double-click.cjs
```

The previous run of the official standalone verifier reached 33 checks before the final source-digest assertion detected concurrent evidence-file writes. The verifier is rerun on the immutable package separately. No real merchant payments or external transaction execution.
