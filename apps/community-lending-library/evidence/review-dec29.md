# Dec 29 implementation re-review

Review: [Chenngzz, reviewed 14c25496212b9d8d3b4e93b6b8d707d8c6310ea1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#issuecomment-8176479436).

## Changes

1. **Catalog pagination** restores focus to the result toolbar at the start of the new result list, not the bottom pager. Next and Previous both start with the first result visible; browser Back still restores the previous scroll. Other search and filter controls keep their existing focus behavior.
2. **Leave waitlist** keeps a transient, non-actionable receipt slot in Your queue positions. The operation result is visible at the former button location and the previous scroll is preserved instead of jumping past Past holds. The full Core readback confirms the queue entry was removed, not left as an active item. Navigation clears the receipt-only slot.
3. **Slow repeated actions**: renewal retains the physical height/width of the action area; cancelled holds retain a receipt-only footprint in Open holds (the actual cancelled hold still belongs to Past holds). The old confirmation position remains non-actionable, so a second press cannot reach another loan's return or another item's waitlist even after the existing 750 ms guard expires. New deliberate actions on different records remain available. The snapshots capture physical dimensions from the actual rendered controls; no global/infinite pointer lock is introduced.

The original task scope, public data/assets, backend, schema, tool contracts, timing rules and business writes are unchanged.

## Validation (Node 24.24.0; Chromium 143.0.7499.0, official Runtime 1.6.0 from 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca)

Eight browser paths (four at each of 1280×900 and 390×844 touchscreen emulation) passed across the first run and the focused pagination rerun. One initial desktop pagination locator timed out under concurrent cloud browser load; the separately rerun desktop and mobile pagination cases both passed. Logs preserve that initial timeout; the local working-directory prefix is redacted. No physical touch device, Safari or Firefox was used.

- Next/Previous: first item visible, result toolbar receives focus, prior scroll restored by Back.
- Queue leave: receipt in Your queue positions, scroll moves <15 px, precise queue removal, equal state/revision on repeat.
- Renew: two active loans reached by real Core checkout and desk acceptance. Repeats at 800, 1000, and 1500 ms preserve the state, only the intended renewal commits, and a deliberate second-loan return request commits exactly once.
- Cancel: an open hold and an existing waitlist coexist. Confirm cancellation commits exactly once, repeats 800, 1000, and 1500 ms leave the queue intact, and deliberate waitlist leave works.
- Baseline control uses reviewed app.js bytes, verified against upstream raw content, and the new assertions. It fails desktop pagination/queue/cancel receipt locality and exposes another loan's actual Request return control at the previous renewal coordinate; mobile pagination also fails. Remaining baseline tests were stopped after this evidence to avoid competing with other browser suites.

Business 9/9 and 44 original photo integrity checks passed; Core/history, official Web Host (all 44 photos served) passed. Official verifier: all 40/40 checks, 2/2 stages, passed, package SHA256 6426c97b6c331c07307e6a78087b148be2bbe2e73ac47b86481e1cfdecb17387 before adding this final evidence report. Exact browser and verifier outputs are included.

## Reproduce

From the app directory with the official runtime and Playwright/Chromium installed:

```sh
export PALE_RUNTIME_ROOT=/path/to/official/runtime
export PALE_PLAYWRIGHT_MODULE=/path/to/playwright
export CHROMIUM_PATH=/path/to/chromium
PALE_LENDING_DEC29_ONLY=1 node tests/browser.cjs
PALE_LENDING_DEC29_ONLY=1 PALE_LENDING_DEC29_CASE=pagination node tests/browser.cjs
PALE_LENDING_EVENING_ONLY=1 node tests/browser.cjs
npm test
node tests/core.cjs
node tests/history-core.cjs
node tests/host.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/lending-verify.json
```

The recorded cloud Chromium executable required the local --no-sandbox wrapper; app behavior and Core access remain identical to the official Web Host. No claim of physical touch hardware or unsupported browsers.

- [Browser and negative control logs](review-dec29-browser.txt)
- [Official verification](review-dec29-verify.json)
