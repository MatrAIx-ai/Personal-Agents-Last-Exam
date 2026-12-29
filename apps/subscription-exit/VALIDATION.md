# Subscription Exit validation
- Approved design at 118a5f0665b5c0c9d542a722b4ed73cf371be147. This App-only update leaves the proposal, runtime and repository validators unchanged.
- Public compatibility: Runtime 1.6.0 / Core API 1.2.0 at main ee1be4bf7f991443a531f49180a6b27f900ba746 and pinned 61b637164e4abddf81536bb48935cdb688a69ff1.
- The shipped [paired reference and implementation evidence](evidence/README.md) lists the publicly reproducible browser steps, screenshots, limitations of the authenticated reference and separate Core observations. Actual model trials are prior-head evidence, not claimed for this GUI revision.
- The current runtime's top-level GUI contract accepts reviewer only and requires local_web #example; this package sets that reference surface to implemented with the required entrypoint. The pale.web extension separately declares the Agent/user business surface. These are separate audiences in the current runtime, not inconsistent implementation statuses.
- Default scenario and evaluation provenance are recorded in [contribution/dataset.json](contribution/dataset.json) and [evaluation/COVERAGE.md](evaluation/COVERAGE.md). Public US plan amounts and factual media identities are source-backed, while private account actions, dates and receipts are fictional. The evaluation catalogue contains 58 source-linked tracks from seven albums and five public podcast shows. The reproducible per-listener selections, title counts, monthly coverage and catalogue hash are in the coverage report.

From the App directory with an official public PALE runtime:

    export PALE_RUNTIME_ROOT=/absolute/path/to/pale/runtime
    node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
    npm test
    node examples/run.cjs
    node tests/core.cjs
    node evaluation/build.cjs --check
    export PLAYWRIGHT_MODULE=/absolute/path/to/playwright
    export CHROMIUM_PATH=/absolute/path/to/chromium
    PALE_SCREENSHOTS=/tmp/subscription-exit-proof node tests/browser.cjs

## December 18 review checks

The official Runtime 1.6.0 / Core API 1.2.0 at main `02a6c570be386b9b0fb52437439313efafc66eb5` verifies 34 package checks. The 11 standalone business tests include these two new targeted regressions. Core coverage includes independent Agent and Infra MCP calls, isolation, idempotence, exact-time cancellation and withdrawal, eight account loads and 40 arbitrary cutoff loads.

1. **Renewal and next bill:** advancing the default account to February 10 exposes one February 1 order and activity at USD 12.99 and the next bill on March 1. Both pages reflect the same Core `read_status` payment record; repeated reads do not write. A previously cancelled account is not charged.
2. **After the last known billing date:** March 5 still shows paid access, consistently indicates that billing details and plan changes are unavailable, and offers no contradictory change control. It does not extrapolate a new charge.
3. **Public sign-up price:** new subscriptions use the January 15 announcement date; existing subscriptions move at their February renewal. Noor Vale's January 26 sign-up is USD 12.99 with no change notice. The eight-account evaluation and [coverage report](evaluation/COVERAGE.md) are rebuilt from the same source catalogue.
4. **Saved-list context:** track rows and MCP carry artist and album; podcast rows and MCP carry show and publisher. Task-provided legacy titles can still load without invented credits.

The [December 18 browser evidence](evidence/review-dec18/README.md) drives these scenarios at 1280 and 390 px, uses independent MCP for key observations and records each view. Earlier paired reference captures do not represent a new reference-site measurement for this revision.

The [primary Chromium trace](evidence/interaction-trace.json) covers 24 actual browser states. The [interaction regression](tests/review-browser.cjs) runs automatically at 1280×900 and 390×640 and writes a [separate trace](evidence/review-trace.json). It uses two tabs against the same Web Host and independent Core reads. For the reply-loss cases only, Playwright forwards the real write, observes the committed response and delivers an empty body to the browser, then compares the complete retry payload and both snapshots. The expected Core result is a duplicate acknowledgement with no second write. No test changes the runtime or replaces a business response with a fabricated success.

For [layout reproduction](evidence/layout/README.md), optionally set PALE_LAYOUT_JS to a JavaScript file containing the official v9 FACTS expression before launching the browser suite.

December 24 re-review: [licensed music photograph and non-offer-state regression](evidence/review-dec24-offer/README.md).

December 26 re-review: [pending seed historical cancellation and withdrawal verification](evidence/review-dec26-pending/README.md).

December 27 re-review: [transition double-click safety and browser regression](evidence/review-dec27-double-click/README.md).
