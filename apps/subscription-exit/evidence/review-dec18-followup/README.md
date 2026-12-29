# Show available saved-media credits only

[Reviewer follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20#issuecomment-7829501182) · tested parent `45bdcc8e0655624b96b9db93d221a417f526eaef`.

Tracks with absent or partial credits show only the available fields. Podcasts without credits keep the Podcast label. Directly seeded incomplete credits and populated credits were tested on both viewports.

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
```
