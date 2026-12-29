# December 28 follow-up: slow repeat press from Plan benefits to Feedback

Reviewed head: `b688ddfbff00ba3e39896ebc2b3c4319efda1a0a`.

The first Continue could put the feedback page's Keep current plan under the same finger after the existing transition guard expires. At 390×844, with the minimal fixture and the Benefits page scrolled to the bottom, the unmodified reviewed build reproduced the abandonment after both 700 and 900 ms, leaving Manage subscription.

The feedback page now places Keep current plan in its own right-aligned row, separated from the left navigation controls. On wider layouts the first Continue uses a centered action row, avoiding a separate same-coordinate Continue advance found by the broader coordinate test. The 550 ms transition guard, keyboard controls, backend and approved scope remain unchanged.

The new test uses the real local Web Host, independent Infra snapshots of Core state/version, and same-coordinate mouse presses across 320, 360, 390, 414 and 1280 px. It varies the first press between 20%, 50%, and 80% of the button's width, and tests 700/900/1100 ms repeat intervals. It asserts that the second page stays open with unchanged Core data/version, then deliberately clicks Keep current plan and verifies one abandoned preview, no action receipt and one version increment.

- Reviewed build: 2/2 reproductions at 390×844 (700 and 900 ms).
- Final exact combined run: **45/45** coordinate cases at 320/360/390/414/1280 px; see [fixed run](reason-repeat-fixed.txt), and [old-head reproductions](reason-repeat-baseline.txt).
- Existing prior re-review suite: 34/34 ([run log](reason-repeat-prior-suite.txt)) on the initial right-aligned feedback change; the later wide-layout-only positioning adjustment was additionally checked with the 9 desktop tests.
- Final official runtime verifier: 34/34 checks plus business and event-example stages; standalone business tests 13/13.
- Runtime 1.6.0 / Core API 1.2.0 at upstream `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`; Chromium 143.0.7499.0 and Node 24.24.0. This local headless rerun uses the documented no-sandbox launch override in the isolated cloud test environment because the previous provisioned browser executable was unavailable; it is not physical mobile hardware or Safari/Firefox testing.

Reproduce from the App directory:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/official/runtime
export CHROMIUM_PATH=/absolute/path/to/chromium
export PLAYWRIGHT_MODULE=/absolute/path/to/playwright
node tests/reason-repeat-browser.cjs
node tests/latest-review-browser.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
npm test
```

For the controlled baseline, run the new test against app.js at the reviewed commit with `PALE_BASELINE=1`. The two old-head failures are required and the fixed run permits none. The test launches Chromium with its sandbox enabled by default; `PALE_NO_SANDBOX=1` is only for an isolated host requiring that override.

No Core, seeded data, business contract, scoring, proposal, model trial, or reference-site comparison has been changed or regenerated.
