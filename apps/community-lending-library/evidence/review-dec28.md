# Dec 28 implementation re-review

Review: [Chenngzz, reviewed 772298a9da4f0e393a164e80361b095ea566d0ad](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#issuecomment-8143117769). The four implementation/test commits culminate at `e75c5def10d22ebdda7f81d41338a3e1fd6fe118`. The approved scope, fixtures, Core plugin, business tools, photo assets and data are unchanged.

## Fixes

* Preview dismissal/replacement arms the existing generation-scoped physical pointer guard before the DOM removal. Dismiss focuses its opener without scrolling. The guard remains scoped to the prior physical position; fresh pointer positions and deliberate keyboard events continue to work.
* Catalog navigation records the originating route, typed but unsubmitted input and scroll position independently. Browser Back, the in-app Back to catalog button, and the generated credits link restore those values. Scroll/input history writes are coalesced; the navigation itself flushes them. A new catalog page starts at the top. Credits return uses a marked link and tab-local storage, not the unavailable Referrer header.
* A successful mutation receipt and unsuccessful subsequent view read are distinct: the status identifies the committed action and asks only to refresh the view. An unknown write shows the receipt warning next to the button, scrolls it into view, and retains the same request ID and expected version for retry.
* Search/available-only restore their controls' focus; successful loan actions restore focus to the matching record, and preview discard returns focus to its opener. Mutation redraws restore local scroll positions.
* A definite stale-version rejection can retry only after reading the applicable current terms and comparing them with the coherent original snapshot. Changed terms/relevant entity or unavailable reads stay stale. Unknown writes use the original idempotency key, never a new action.

## Reproduction

These use the actual official Web Host, a separate Core/Agent client, and Chromium, not a DOM stub. From the app directory:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/official/runtime
export PALE_PLAYWRIGHT_MODULE=/absolute/path/to/playwright
export CHROMIUM_PATH=/absolute/path/to/chromium
PALE_LENDING_DEC28_ONLY=1 node tests/browser.cjs
PALE_LENDING_RAPID_ONLY=1 node tests/browser.cjs
PALE_LENDING_RAPID_CASES=no-rapid-cases node tests/browser.cjs
npm test
node tests/core.cjs
node tests/history-core.cjs
node tests/history-coverage.cjs
node tests/host.cjs
node examples/run.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/lending-verify.json
```

Targeted Dec 28 checks on Chrome 143.0.7499.4, Node 24.24.0: both 390×844 and 1280×850 catalog paths (40th item, exact scroll, draft, photo credits, keyboard focus, coalesced 220-event history burst); three Chromium touchscreen-emulated same-coordinate repeat timings (60, 250, 450 ms); stale hold after unrelated Core queue event; lost successful hold receipt at each of two viewports, visible inline warning and same idempotency payload on retry; renewal record focus; and committed cancel followed by a failed list read (10/10). Independent state verifies exactly one committed mutation or no mutation, as appropriate.
 
On the same implementation bytes the official verifier passed 40/40 on Node v18.20.8, v22.20.0 and v24.24.0 (identical package SHA-256 `ee88e01226d3778f411654dbf8a238efff25f1da9574a852b24152c4a114c6f2` before this evidence file), plus both Core/history-core stages in each version. Business tests 9/9, local photo SHA/credits checks, host verification and the example passed. History coverage was run in the same command batch, but its detailed terminal output was lost in the cloud reset and is not counted in the verified total.

The first concurrent legacy rapid run was 21/24; the cloud workspace was reset before failure details could be recovered. The exact published implementation was independently fetched and rerun with the official runtime and browser in the new cloud workspace. The attached rerun logs are from that clean checkout. 

The clean rerun completed all **24/24** legacy rapid physical/native-control/keyboard cases (14 mutation and 10 navigation/native/keyboard cases), with no failures. See [exact rapid timing logs](review-dec28-rapid.txt).

The clean published implementation also completed **61/61** ordered Chromium states, including all 26 draft-search/navigation checks, 44 catalog photo/record readbacks, all five views, same-route reload, Back/Forward, authentication-scoped deep links and calendar history, hold/cap, desk rejection/retry, return/cancel, relevant stale renewal refusal, overdue and maintenance. No JS errors. See [full legacy browser log](review-dec28-browser.txt). The earlier 21/24 concurrent result was not used as a pass; the independent clean runs above are the reported results.
