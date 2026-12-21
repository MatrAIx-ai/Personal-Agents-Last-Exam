# Coverline · review follow-up

[Visual walkthrough](index.html) · [Browser results](browser.json) · [Frame manifest](index.json) · [Layout and exclusions](../../../../apps/coverline/evidence/layout/README.md) · [Layout HTML](../../../../apps/coverline/evidence/layout/report/index.html)

Local changes over `ed460a9c0f41b5a63063c1aa021f9df46fbaf0d0`. Evidence collected December 17 UTC (December 16 Pacific) using Node 22.22.0, Chromium 141.0.7390.37 and Playwright 1.56.1. The [verifier](public.json) identifies the tested package as `2d271eb5f2d89416a33f67c0054afdebf262a0d3308261076b80cce67d9e3523`. The base identifies the reviewed code before these changes.

## Reviewer requests and results

1. **Results.** Provider and term price lead each offer. Cost, deductibles, coverage, exclusions and missing benefits are separately visible. Compare the mobile results to [The Zebra's example](../visual-reference.html). Its 320 × 665 marketing image includes the phone frame. The local browser viewport is 390 × 844. A matched personal quote session is unavailable. The comparison is qualitative and N/A for scoring.
2. **Save and reload.** Select two offers, compare, save and reopen after reload. A second Agent reads the same saved record and export. The comparison contains both original versions and four byte-verified original documents. See [browser replay](../../../../apps/coverline/tests/browser.cjs).
3. **Replacement and expiry.** A sourced mileage reply produces a revision. The earlier offer leaves the active picker. The same comparison still shows the original price, terms and status at save time alongside current status. At expiry there are no eligible checkboxes. The independently downloaded export is unchanged after each transition. [Runtime tests](../../../../apps/coverline/tests/runtime.test.cjs) enforce eligibility beyond the GUI. [Boundary replay](../../../../apps/coverline/tests/browser-boundaries.cjs) checks stale decisions, withdrawal, multiple questions and consent.
4. **Earlier scope.** The [two-provider coverage report and proposed additional scenes](../dataset.md) still describe the seed. This revision exercises changed and expired quotes. It does not claim a full evaluation corpus or independent acceptance.

## Reproduce

Start the default scene from the checkout root. Open the access URL printed by the server. Use a fresh run for the screenshots. The automated replay sets up the specific revisions or alternate histories it needs.

```sh
node apps/coverline/examples/serve-demo.cjs
```

In a separate shell, use the repository's browser dependencies. The test scripts launch their own isolated Host. The connected example needs the checkout's companion Apps.

```sh
node runtime/cli.cjs verify --app apps/coverline
cd apps/coverline
node --test tests/*.test.cjs
node tests/browser.cjs
node tests/browser-boundaries.cjs
node examples/run-connected.cjs
```

[Business and runtime tests](tests.tap) passed 22 checks. The [candidate verifier](public.json) and [unmodified upstream verifier](main.json) each passed 47 checks on this package. The upstream copy uses Runtime 1.6.0 from 02a6c570. [Connected checks](connected.json) exercise companion Apps. [Additional browser checks](additional.json) (8) · [Workflow observations and selected MCP reads](readback.json) (large file payloads excluded).

## Ordered frames

| Step | Interaction | CSS viewport |
| --- | --- | --- |
| 1 | [Quotes](frames/quotes.png) | 1440 × 1000 |
| 2 | [Empty comparisons](frames/empty-comparisons.png) | 1440 × 1000 |
| 3 | [Quote results mobile](frames/quote-results-mobile.png) | 390 × 844 |
| 4 | [Quotes selected](frames/quotes-selected.png) | 1440 × 1000 |
| 5 | [Compare](frames/compare.png) | 1440 × 1000 |
| 6 | [Compare mobile](frames/compare-mobile.png) | 390 × 844 |
| 7 | [Saved](frames/saved.png) | 1440 × 1000 |
| 8 | [Comparison after reload](frames/comparison-after-reload.png) | 1440 × 1000 |
| 9 | [Review answer](frames/review-answer.png) | 1440 × 1000 |
| 10 | [Revised quote](frames/revised-quote.png) | 1440 × 1000 |
| 11 | [Saved after revision](frames/saved-after-revision.png) | 1440 × 1000 |
| 12 | [Consent required](frames/consent-required.png) | 1440 × 1000 |
| 13 | [Mobile](frames/mobile.png) | 390 × 844 |
| 14 | [Expired](frames/expired.png) | 390 × 844 |
| 15 | [Saved after expiry](frames/saved-after-expiry.png) | 390 × 844 |
