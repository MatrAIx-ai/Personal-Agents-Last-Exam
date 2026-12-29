# Free overview Premium offer re-review (December 22, historical)

For the current licensed photograph and non-offer-state regression, see the [December 24 re-review](../review-dec24-offer/README.md).

Addresses [December 22 re-review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20#issuecomment-7940702070). The offer card appears above the current plan on the never-subscribed Free account overview. The local 144 × 144 PNG is an exact crop of the existing Spotify reference, with source and rights in [provenance](../../gui/premium-offer-provenance.json). The Individual public rate follows the existing January 15 announcement boundary, independent of the account's tier. The button opens read-only plan comparison with a clear note; it never starts a purchase or changes state.

- [Desktop screenshot](matched-free-offer-1363.png), [mobile screenshot](matched-free-offer-390.png). Chrome 159.0.8154.110, post-announcement January 20 2026 virtual clock, same Free, never-subscribed account state and $12.99 public rate as the existing reference captured December 3. The earlier full workflow also tests the pre-announcement $11.99 state.
- [Official unchanged v9 report](report/index.html), [raw result](offer-layout-report.json): 0.8034, above 0.50, one scored pair. This is the fresh comparison for the changed overview; the other unchanged pages retain their previous evidence and the sparse payment reference remains unscored.
- [Focused browser report](offer-focused.json): local image decoded, correct prices, responsive layout, read-only CTA, reload and unchanged independent Core state at both 1363 and 390 px, no browser errors.
- Official verifier 34/34, business 12/12, independent Core, evaluation build check all passed. The image endpoint returned 200 image/png with exact bytes.

Reproduce the focused test from the App directory with PALE_RUNTIME_ROOT, PLAYWRIGHT_MODULE, CHROMIUM_PATH, PALE_SCREENSHOTS and optional PALE_LAYOUT_JS pointing to the official layout facts expression: node tests/offer-browser.cjs. The full browser suite includes the offer CTA, mobile and reload assertions.
- Full Chrome regression passed at desktop 1280 and mobile 390, including 25 full-page frames and all pricing, workflow, stale state and read-only checks. [Browser log](browser.log) · [Full trace](browser-trace.json) · [Review trace](review-trace.json).

The verifier hashes the entire app tree, including evidence files. Its recorded Windows report was generated before saving that report. A final unchanged-tree verification is additionally performed on Linux before pushing.
