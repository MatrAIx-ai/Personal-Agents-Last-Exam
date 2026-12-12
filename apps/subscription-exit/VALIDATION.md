# Subscription Exit validation
- Approved design at 118a5f0665b5c0c9d542a722b4ed73cf371be147. This App-only update leaves the proposal, runtime and repository validators unchanged.
- Public compatibility: Runtime 1.6.0 / Core API 1.2.0 at main 40393ae0b3678ed39435542f184b6b4c48c08ea4 and pinned 61b637164e4abddf81536bb48935cdb688a69ff1.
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

Checks: app-only tests and example; public package verifier; independent Agent/Infra stdio calls, isolation, idempotence, exact-time cancellation and withdrawal, eight account loads, 40 arbitrary cutoff CLI loads, plan variants and no future leakage; Chromium actual desktop/mobile workflows and ordered states with independent readbacks. This revision passed 34/34 package checks, 8/8 business tests, eight account loads and 40 cutoff loads; see the [Chromium trace](evidence/interaction-trace.json) and refreshed [populated favourites screenshot](evidence/implementation/17-sorted-favourites.png).
