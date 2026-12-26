# Refund-only Returns v1 validation
Scope: [PALE #7](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/7), approved plan commit `eae4dd2625981deb4776fe2ba452717fb4e41e03`. Implementation and maintenance: Xiao Cui (@2018cx). The approved proposal is unchanged; there are no sibling Apps or integrations.

The shared runtime is Core API 1.2.0 / runtime 1.6.0. The compatibility baselines are current main at `b4c340d3981a0d0cf21ed8fef99ab320f659c07c` and the pinned `61b637164e4abddf81536bb48935cdb688a69ff1`. The companion validation capture records the exact candidate, runtime, browser and Node versions and check outputs.

From the App directory:
```sh
# PALE_RUNTIME_ROOT defaults to the checkout's runtime; optionally set it to a different checkout.
node --test tests/business.test.cjs
node examples/run.cjs
node evaluation/recount.cjs
node tests/core.cjs
node tests/web-http.cjs
# Optional driver only; CHROMIUM_PATH may point to a sandbox-capable Chromium executable.
PLAYWRIGHT_MODULE=/absolute/path/to/playwright PALE_EVIDENCE_DIR=/tmp/refund-evidence node tests/browser.cjs
# The same browser suite can also exercise tablet/mobile widths (768 or 390).
PALE_BROWSER_WIDTH=390 PLAYWRIGHT_MODULE=/absolute/path/to/playwright PALE_EVIDENCE_DIR=/tmp/refund-mobile node tests/browser.cjs
PLAYWRIGHT_MODULE=/absolute/path/to/playwright PALE_NAV_EVIDENCE_DIR=/tmp/refund-navigation node tests/browser-navigation.cjs
```
From the full checkout root:
```sh
npm run app:verify -- --app apps/refund-only-returns
npm test
```

- Business example and tests cover eligibility, date boundaries, allowed cancellation after deadline, repeat attempts and opaque IDs. Strict duplicate rejection stays enabled; separate per-order attempt ordinals distinguish a same-time second cancellation/discard from the first.
- Live Core MCP verified versioned stale and fresh-expiry rejection, exact idempotent replay, per-role and per-run isolation, two reset/replays, and independent full-window and earlier Task loads, status as-of cutoff, public lookup with or without #, and reset. The cutoff is inclusive. There was no real refund or external API use.
- Live Web Host HTTP and browser mode verifies shared Core state, administrative denial, layout and input feedback, same-time reattempts, and complete scene transitions including confirmed state after a stale refresh. See [GUI evidence and reference comparison](evidence/README.md).
- Dataset: see [evaluation instructions and coverage](evaluation/README.md). The evaluation dataset is separate from smoke fixtures; for a Task at an earlier initial time, generate a loadable profile with matching metadata and no future records.

## December 12 review follow-up

The shared runtime used for this validation is upstream main `40393ae0b3678ed39435542f184b6b4c48c08ea4`. The prior pinned release remains Core API 1.2.0 / runtime 1.6.0. [The regenerated #319 report](evidence/layout/report/index.html) keeps the three scored same-stage pairs and adds the image-complete Loop selection visual alongside the current App. Desktop and mobile Chromium runs exercise all 57 evaluation order photos and independent Core state. Navigation checks exercise reload/back/forward, confirmed/cancelled readback, stale cross-tab cancellation, scoped route rejection, six smoke order photos and 21 photo hashes, with zero console or HTTP errors. Reference widths were 1363 × 936 and 740 × 600; mobile was 390 × 844.

## December 18 review follow-up

See the [eight-item evidence map](evidence/review-dec18/README.md) for the regenerated evaluation data, exact reproduction commands, and refreshed browser captures.
