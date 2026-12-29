# December 28 second implementation review

Reviewed original head: `36ad78f4a8446f7bbddd515765d9ff6a425593e6`. Reproduced all three reported classes of failure against the evaluation profile cut at `2026-12-18T09:00Z`, using the existing local Web Host and actual headless Chromium. No Core plugin, tool schema, dataset, or proposal scope change.

- **Visible refund result:** Previously #20054 cancellation left the result banner above the viewport (390×664 measured top −161 px; 360×640 top −185 px). After restoring the old scroll, reveal the new success banner while retaining the heading focus and ARIA live announcement. All four sizes (390×664, 360×640, 1280×600, 1280×900) now have the entire banner inside the viewport. Independent Infra state is cancelled.
- **Back double-click:** Capture and consume at most the next same-position physical click after Back until pointer movement, not a time-delayed enable/disable. This prevents click-through to the newly restored order from a removed Back control. On the reviewed head, scrolling #20038 to the bottom (227 px) and reopening dispatched request 2, the hit below the old Back location was the actual Arduino GIGA R1 WiFi photo credit, and both subsequent physical clicks (100 and 650 ms) navigated away. The repaired app preserved 227 px and stayed on the order for both trials even though the hit was still the photo credit. It also preserves the shallower 19 px scroll, where the old click landed on a different Back button. Sixteen total physical same-coordinate trials at the four viewport sizes pass, and each deliberately activates the photo credits (mouse) and return Back (keyboard) afterward. Independent Core version/business data unchanged.
- **Cancellation/discard after deadline:** Scope rebase checks immutable order fields and actual request record for cancellation/discard, omitting the virtual-clock-derived eligibility/deadline-passed flags only for those operations. Creation and confirmation still require unchanged eligibility. A real clock advance to 2027-01-05 now allows the still-confirmed cancellation and still-open discard once each at every width (eight writes, each exactly +1 revision). Confirmation of an expired preview remains refused on all four sizes and changes no business state or revision. Genuine changed-request and epoch checks are unchanged.

## Actual outputs and reproduction

- [32/32 new targeted physical/browser cases](evening-fixed.jsonl), complete run. [Exact desktop reviewed-head baseline](evening-baseline-desktop.jsonl): 6/8 failed, including both photo-credit click-throughs. [Small-screen reviewed-head partial run](evening-baseline-small-partial.jsonl) records offscreen results and stale cancellation/discard before an unrelated browser timeout. Only emitted JSON case observations retained from that incomplete run.
- [Previous review regression](evening-previous-regressions.log): all 12 groups passed at 1280×900 and 390×844, including true same-request refusal, scoped rebase, offline recovery, lost-commit idempotency, focus and history. An earlier parallel run timed out on one mobile case; the complete isolated rerun passed.
- [Business/Core/HTTP/example](evening-business-core.log): 12/12 business tests plus independent Core, actual Web Host and example PASS.
- [Standalone official verifier, before adding these evidence files](evening-verifier-pre-evidence.json): all 34 checks passed on Node 24.24.0. The source package checksum in that file is the pre-evidence snapshot, not the final commit including evidence.

To rerun, use public PALE runtime `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` (Core 1.2.0, runtime 1.6.0) and Playwright 1.56.1, Chromium headless (143). Set `PALE_RUNTIME_ROOT`, `PLAYWRIGHT_MODULE`, and when needed `CHROMIUM_PATH`. For this cloud environment the browser used `--no-sandbox`; real touch hardware was not used. From the App directory:

```sh
node tests/browser-review-dec28-evening.cjs
node tests/browser-review-dec28.cjs
node --test tests/business.test.cjs
node tests/core.cjs
node tests/web-http.cjs
node examples/run.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
```

The new driver can also be copied into the original reviewed checkout and run with `BASELINE=1` to capture failures without changing the original implementation. It tests independent persisted Infra state and physical click coordinates, not synthesized tool results. No real merchant transactions.
