# December 26: pending seed cancellation history

Addresses [Chenngzz's final small-fix re-review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20#issuecomment-8089014098) on `d8cec03a483fa479d4d36c3e7654e0a688ac5db6`.

The pending seed previously had a scheduled-cancellation status but no corresponding history row, confirmed preview or receipt. It now records one fictional cancellation on January 14, 2026 at 09:30 UTC, linked to its confirmed 09:10 preview and receipt, effective February 1. The seeded decision revision is 1; a new withdrawal advances it to 2. The original default/free seeds, evaluation corpus, production plugin and GUI are unchanged. The fixture is valid at the documented default clock, January 15.

In an explicit test bundle the count is 19 records (rather than the default 16). The original 13 monthly billing rows remain intact. Activity uses the existing receipt/event coalescing logic, so the cancellation is shown exactly once before and after a withdrawal.

## Reproduction

With the official public PALE Runtime 1.6.0 / Core API 1.2.0 and Playwright:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/pale/runtime
export PLAYWRIGHT_MODULE=/absolute/path/to/playwright
export CHROMIUM_PATH=/absolute/path/to/chromium
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
node --test tests/business.test.cjs
node tests/core.cjs
node evaluation/build.cjs --check
node tests/pending-browser.cjs
node tests/browser.cjs
```

Local tests used Node 24.24.0, Playwright 1.57.0, Chromium 159.0.8154.110 with sandbox enabled, and official runtime baseline `a5d737b532bbe3713d831ac755a0a163953011ff` (no runtime file changes in the GitHub comparison with main `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`). Business 13/13, official verifier 34/34, Core MCP and byte-reproducible evaluation checks passed.

The new focused actual-browser test passed at 1280 and 390 pixels: pending Account displays scheduled end, Activity has exactly one dated cancellation and effective date; independently initialized Agent MCP reads the original receipt; GUI withdrawal preserves the cancellation and adds exactly one withdrawal; Activity remains ordered across reloads; no extra writes or browser errors. The Core regression also confirms the pending fixture's receipt before advancing to the exact period boundary. Node 18/22 were not rerun.

Actual captured Activity views (all are local fictional App state, after reload):

| Viewport | Before withdrawal | After withdrawal |
| --- | --- | --- |
| Desktop 1280 | [Cancellation recorded](pending-before-1280.png) | [Withdrawal and prior cancellation](pending-after-1280.png) |
| Mobile 390 | [Cancellation recorded](pending-before-390.png) | [Withdrawal and prior cancellation](pending-after-390.png) |

The existing full browser suite also exited successfully: desktop and mobile, 25 state trace points, two-tab stale-prepare and stale-confirm recovery in both directions, four identical-payload replays after simulated reply loss, monthly order and activity chronology, route reload/back/forward/direct links, eight evaluation timelines, read-only policy, independent MCP reads, and no duplicate commits. To recreate the focused images, set `PALE_SCREENSHOTS` to an output directory before `node tests/pending-browser.cjs`.
