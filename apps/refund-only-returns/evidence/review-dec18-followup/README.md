# Keep pending refunds visible and distinguish errors

[Reviewer follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/7#issuecomment-7829496043) · tested parent `9874b71d04f38b3bb76e62d8f13a814be002ec1f`.

1. Confirmed order #20053 shows €30.50 and the original payment destination after the deadline without closed-window copy. Dispatched refunds remain distinct.
2. Session and route errors now use a red alert separate from the green confirmation status.

Official verifier: 34/34. The business, separate Core, and real Chromium tests passed. Public runtime `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`; Node 24.24.0, sandboxed Chromium 156.0.8078.79.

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
node tests/browser-navigation.cjs
```
