# Dec 29 account frame and security re-review

Review: [Chenngzz, reviewed b802adaee40e64d369d022bd2d58481fc5c792fe](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20#issuecomment-8178708369).

## Changes

- The common Echo Arbor page frame on all routes now includes a default avatar and Profile link back to account overview. The five account overview rows have distinct, original line icons; a grouped local footer supplies seven real account, subscription and activity navigation links. No third-party brand images or external links were added. Icons are decorative and aria-hidden; the link labels and focus outlines remain functional. The compact responsive frame follows the requested cues from the original, already attached reference captures at [overview](../evidence/reference/spotify-free-overview-2026-12-03.png) and [manage](../evidence/reference/spotify-free-manage-2026-12-03.png); unsupported Spotify functions are not added.
- Account security now displays the actual bound name, signed-in session status and the official Web Host's access-link login method. The approved account binding does not provide an email address, so the field explicitly reads “Not available in this account view.” No email, passwords, credentials, private data, or additional edit functionality was invented. The view is explicitly read-only.
- The approved app scope, data, schemas, Core, tool contract, state transitions and prior click protection remain unchanged.

## Local verification

Runtime 1.6.0 / Core 1.2.0, official upstream `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`, Chromium 143.0.7499.0 and Node 24.24.0. The isolated cloud test used the no-sandbox Chromium launch override (not physical mobile hardware or Safari/Firefox).

- The final frame-specific browser test passed **8/8**: paid active, scheduled cancellation, post-cancellation free and never-subscribed Free fixtures × desktop 1280×900 and mobile 390×844. It verifies avatar/Profile, each of five icons, three footer groups and all seven real links on each view, no horizontal overflow, decoded images, no network requests to other origins, and no console errors; account security is compared with independent Core data and tested after reload, reads/navigation leave state and revision unchanged. The initial four paid cases passed; a first attempt to load the historical Free fixture at the default January clock was correctly rejected by Core; the test now uses a valid post-February-boundary clock.
- The full earlier slow-repeat suite passed **45/45** at 320/360/390/414/1280 px (700, 900, 1100 ms and three positions across the button) with actual version/data equality after the extra click and a deliberate Keep action committing exactly once. The previous re-review suite passed **34/34** at both desktop and mobile: read failure/retry, route retention, account scroll/back, offline/lost writes and offer boundaries. [Actual combined test logs](frame-review-browser.txt).
- Business tests **13/13**; Core suite passed including eight evaluation loads and 40 CLI runtime-cutoff loads. Official verifier **34/34**, both applicable stages passed (incoming-events not applicable), package SHA-256 `3c5b6b397fabd01a4218b3cccd6ee2e1e43d36fc0adea253c631a115f2224879` before adding final evidence. [Verifier JSON](frame-review-verify.json).
- Actual screenshots of the never-subscribed Free account: [desktop overview](frame-overview-1280.png), [mobile overview](frame-overview-390.png), [desktop security](frame-security-1280.png), [mobile security](frame-security-390.png). These are new local candidate captures, visually checked. The earlier signed-in reference screenshots provide qualitative visual context; we did not claim a newly scored authenticated comparison.

## Reproduce

```sh
export PALE_RUNTIME_ROOT=/path/to/official/runtime
export CHROMIUM_PATH=/path/to/chromium
export PLAYWRIGHT_MODULE=/path/to/playwright
node tests/frame-review-browser.cjs
node tests/reason-repeat-browser.cjs
node tests/latest-review-browser.cjs
node --test tests/business.test.cjs
node tests/core.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
```

The test captures screenshots when PALE_SCREENSHOTS points to an existing output directory.
