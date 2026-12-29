# December 29 Back guard review

Reviewed exact head: `fab02435bae45f78d470adca7f8a3d6d3d2aa70e`, [Chenngzz's remaining small fix](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/7#issuecomment-8176477282).

The previous one-shot pointer guard could swallow a later, deliberate Back press indefinitely when the pointer never moved. The capture now compares the actual click event's monotonic timestamp against a deadline 1,000 ms after the first Back click. The original coordinate tolerance and one-shot consumption remain unchanged. Moving away or using the keyboard also ends the guard; presses at or beyond the deadline are normal navigation. No Core, data, asset, evaluation, or workflow changes.

## Observed browser evidence

- [Reviewed-head baseline](back-timeout-baseline.log): all four delayed, physical second clicks (nominal 1.1 s and 5 s; 1280×900 and 390×844) did nothing, despite landing on the restored order's own Back button. Every observed independent state revision and business record stayed unchanged. The original baseline run logged elapsed time immediately before issuing the second click; the final test additionally records both actual click event timestamps.
- [Fixed browser run](back-timeout-fixed.log): short repeated clicks at the same coordinates are suppressed, while deliberate presses after the deadline, a moved-pointer click, and an immediate keyboard Back all navigate correctly. The two viewport sizes each start from the actual evaluation profile at 2026-12-18T09:00Z; preview setup from the unscrolled order uses keyboard activation to ensure the same two visible Back coordinates, and the tested first and second pointer presses are actual browser mouse events. Independent Infra snapshots before and after navigation verify unchanged state and version. No physical touch device or different browser engine was tested.
- [Business, Core, HTTP and example](business-core-http-example.log): 12/12 business tests and all standalone commands passed.
- [Official standalone verifier](verifier-pre-evidence.json): 34/34 checks passed on Node 24.24.0. This report was generated after the source patch but before adding all final browser/evidence files; it is not a final package checksum.

## Reproduce

From the App directory with PALE runtime revision `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` (runtime 1.6.0 / Core 1.2.0), Playwright 1.56.1, Chromium 143.0.7499.0 and Node 24.24.0:

```sh
export PALE_RUNTIME_ROOT=/path/to/pale/runtime
export PLAYWRIGHT_MODULE=/path/to/playwright
export CHROMIUM_PATH=/path/to/chromium
node tests/browser-back-timeout.cjs
node --test tests/business.test.cjs
node tests/core.cjs
node tests/web-http.cjs
node examples/run.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
```

The cloud headless browser used `CHROMIUM_NO_SANDBOX=1`. To reproduce the defect, copy only the driver into the exact reviewed checkout and run `BASELINE=1 node tests/browser-back-timeout.cjs`; it records expected failures without altering the App source. No actual merchant or payment operations.
