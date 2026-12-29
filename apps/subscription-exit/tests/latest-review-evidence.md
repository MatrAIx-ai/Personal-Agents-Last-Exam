# December 28 Subscription Exit re-review

Reviewed head: `4840e41e99f61ba2f55ad80a78221640bb049530`. The GUI patch is `00a9d846e5318e137495ae33b9867773b265ce6c`, SHA-256 of `gui/src/app.js`: `c3acea81ee9055845b90cc50b2524b2569ef4387e61dd8544eaf2d237a8f04dd`. This App-only update does not change business operations, Core, data, or the approved proposal. Reference runtime: public PALE Runtime 1.6.0 / Core API 1.2.0 at upstream `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. Browser: sandboxed Chromium 143.0.7499.4, Node 24.24.0.

| Review finding | Change and observed check |
|---|---|
| 600–1000 ms repeat activation | Final confirm/keep controls now occupy their own right-aligned action area; the preceding Continue stays on the left. The existing 550 ms general transition guard is unchanged. Real same-coordinate repeat presses at 600, 800 and 1000 ms on the reviewed head scheduled cancellation 3/3 times at 1280×900; the fixed layout left the preview open and Core version unchanged in all six desktop/mobile slow-repeat trials. A separately operated confirm still committed exactly one receipt. All 16 coordinate trials (60–1000 ms across 1280, 1440, 1920 and 390 px, including other transitions) passed. |
| Failure to read any page | A read-specific connection notice replaces the misleading write-failure text. Reload retries the same route and retains the flow reference, instead of opening Manage subscription. Five account subroutes and one draft route passed at each viewport; Core unchanged on account reads. |
| Failed writes and keyboard | The unknown-result notice is next to the enabled Retry button, both entirely visible at 390×844 and 1280×900, with focus returned to Retry. A disconnected request and a genuinely committed response whose body was lost were tested for cancellation, withdrawal, and Keep current plan at both viewports. Twelve checks passed: identical request ID/version/arguments on retry, correct duplicate acknowledgement after reply loss, exactly one committed state change. Competing write buttons remain disabled until the unknown write is resolved. |
| Free offer expiration | A never-subscribed seed is eligible through `2026-12-31T23:59:59Z`, not at or after `2027-01-01T00:00:00Z`. All six boundary checks passed. Existing non-offer account states remain unchanged. |
| Return account scroll | Browser Back and explicit Back to account restored 446 px at 1280×900 and 383 px at 390×844 instead of returning to 0. Heading focus remains available. |

The targeted `latest-review-browser.cjs` suite passed **34/34** (17 per viewport). The existing full browser suite passed desktop/mobile with 25 frames, including independent MCP checks, two-tab stale-version conflicts, and reply-loss replays. The earlier `step-browser.cjs` (16/16), `pending-browser.cjs`, and `offer-browser.cjs` all passed. Actual public Core, evaluation build check and example passed; verifier 34/34 and business 13/13 on Node 18.20.8, 22.22.0 and 24.24.0. Node 22's first Core run hit an initialize timeout while multiple suites were running and the host injected experimental proxy warnings; the retry without `NODE_USE_ENV_PROXY` passed independently. The cloud workspace restarted immediately after these runs; the raw local logs were not retained. The scripts were recovered from the exact edits and recorded test commands, not from invented result files.

Reproduction from the App directory, with official runtime and Playwright paths:

```sh
export PALE_RUNTIME_ROOT=/path/to/pale/runtime
export PLAYWRIGHT_MODULE=/path/to/playwright
export CHROMIUM_PATH=/path/to/chromium
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
npm test
node tests/core.cjs
node evaluation/build.cjs --check
node examples/run.cjs
node tests/browser.cjs
node tests/step-browser.cjs
node tests/latest-review-browser.cjs
node tests/pending-browser.cjs
# offer-browser.cjs additionally uses official layout FACTS extraction and screenshot directory
```

These checks drive the real local Web Host and public MCP with virtual time and independent Infra snapshots. For a lost reply, Playwright forwards the actual write, reads the committed Core response, then returns an empty body to the App; the retry uses the original request. The offline case aborts that request before forwarding. No successful business outcome is spoofed. The new tests use no external account or real subscription. No new live-reference layout score or model run is claimed.
