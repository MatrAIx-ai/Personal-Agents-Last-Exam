# Separate the watch-removal buttons

[Reviewer follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7829533799) · tested parent `50b17b2572aadc04dad1f55685ac7635c3eabc6e`.

Keep watch and Confirm removal now share the standard spaced action row. The regression tests assert at least 8 px separation at 1280 and 390 px and verify that keeping and removing still work.

[Desktop](remove-desktop.png) · [Mobile](remove-mobile.png).

Official verifier: 38/38. The business, separate Core, and real Chromium tests passed. Public runtime `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`; Node 24.24.0, sandboxed Chromium 156.0.8078.79.

From the App directory, set absolute runtime, Chromium and Playwright paths:

```sh
export PALE_RUNTIME_ROOT=/path/to/upstream/runtime
export CHROMIUM_PATH=/path/to/chromium-headless-shell
export PLAYWRIGHT_MODULE=/path/to/node_modules/playwright
export PALE_PLAYWRIGHT_MODULE="$PLAYWRIGHT_MODULE"
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
node --test tests/business.test.cjs
node tests/core.cjs
node tests/browser.cjs
PALE_WIDTH=390 PALE_HEIGHT=844 node tests/browser.cjs
```
