# Dec 28 evening implementation re-review

Review: [Chenngzz, reviewed cb4c7968f32a163792f37726d8c8e9da5c62e8e2](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#issuecomment-8148170634).

## Fixes and verification

1. Successful mutation receipts now appear adjacent to the selected copy, item waitlist, or loan record after the redraw; the receipt is scrolled fully into view and record focus is preserved. The top status still communicates to assistive users. A pair of available evaluation items (I1 and I7) confirmed at both 390×844 and 1280×900 with visible receipt, copy focus, and exactly one independent Core mutation; joining and leaving the item waitlist at mobile size both showed a visible receipt.
2. Renewal discard now makes the preview inert and hides its contents without altering its intrinsic layout. The return action is placed above the preview and the original preview has extra physical separation. This does not lengthen the repeat timeout. The first candidate retaining only minimum dimensions was insufficient: Chromium touch target adjustment could still select Return. The final implementation passed exact same-coordinate touchscreen-emulated presses after 800, 1000, and 1200 ms with no Core changes. A genuine two-active-loan state was reached via a hold, checkout request and desk event: a 1100 ms repeat after discard preserved all Core data, and a deliberate second-row Request return then committed exactly once with a visible receipt and correct loan-row focus.
3. Before every Catalog route transition, history now flushes current scroll. A transition applying a new search/filter backs up the old route's applied query, not the pending draft; leaving the catalog for item/credits still preserves the user's draft as previously requested. Browser Back after "puzzle" restores the empty search and original 44 results, and immediate Next-page transition restores the previous scroll. Both desktop and mobile pass.
4. Category buttons, paging controls (including boundary fallback), List/Grid, Availability, Results per page and Sort results restore focus after their redraw. Successful Confirm hold focuses its exact copy; an unknown receipt focuses Retry Confirm hold without changing its idempotency payload, and a definite refused hold focuses the inline alert without mutation. These outcomes were verified through the actual Web Host and independent Core state.

The data, images, approved proposal, backend implementation and tool contracts remain unchanged. Browser tests use Chromium 143.0.7499.4, Node 24.24.0, actual evaluation data and the official runtime Web Host. Physical phone hardware was not used.

## Reproduce

From the app directory, with the official PALE runtime and Playwright/Chromium available:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/official/runtime
export PALE_PLAYWRIGHT_MODULE=/absolute/path/to/playwright
export CHROMIUM_PATH=/absolute/path/to/chromium
PALE_LENDING_EVENING_ONLY=1 node tests/browser.cjs
PALE_LENDING_EVENING_TWO_LOANS=1 node tests/browser.cjs
PALE_LENDING_DEC28_ONLY=1 node tests/browser.cjs
npm test
node tests/core.cjs
node tests/history-core.cjs
node tests/host.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/lending-verify.json
```

- Final new browser suite: 12/12, with both viewport runs and independent Core readbacks; see [exact run log](review-dec28-evening-browser.txt).
- Two-loan real checkout/desk event scenario: 1/1; see [exact run log](review-dec28-evening-two-loans.txt).
- Official runtime 1.6.0 verification on an isolated, immutable copy of the final source and tests: 40/40 checks and both stages passed (package SHA-256 before this final evidence update: 7b00dfd26d014b8dd17bfb392b388e37bf3ed7d07d4048c5c4f7f799db67409b). See [verifier output](review-dec28-evening-verify.json). Business 9/9, all 44 photos, Core/history-core, and Web Host checks passed. An earlier run writing browser logs during package verification was invalid and is not used.
