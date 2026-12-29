# NYC 311 Watch — December 29 preview re-review

Reviewed parent: `77aab9b1162abec1e6bf11cedfc53e5ad6c556e9`. [Reviewer findings](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-8176508920).

The app now captures repeat pointer clicks across the entire app (including header, breadcrumbs and footer) during the preview transition, rather than guarding only the preview form controls. The first pointer press is recorded using its actual coordinates. This includes touch-start coordinates so a browser's touch-target adjustment cannot turn the same physical tap into an unrelated navigation. A second pointer press within 24 CSS pixels of that point is suppressed until 2.5 seconds after the preview finishes rendering. The guard is active during loading and cleared on leaving the preview. Clicks elsewhere and keyboard or assistive activation remain available immediately. The existing physical separation of overlapping form buttons is retained. Business logic, task data, scoring, and the approved scope are unchanged.

## Reproduction

Run the new script against the exact reviewed parent for the baseline (copy only the new regression script into that checkout); run it normally against this revision for the full checks.

```sh
# baseline, real touch replay on the two reviewed phone sizes
BASELINE_ONLY=1 node apps/nyc311-watch/tests/review-dec29-preview-browser.cjs
# current revision, actual PALE host: five desktop/phone sizes
node apps/nyc311-watch/tests/review-dec29-preview-browser.cjs
node runtime/cli.cjs verify --app apps/nyc311-watch
node --test apps/nyc311-watch/tests/business.test.cjs
node apps/nyc311-watch/tests/core.cjs
```

The Playwright regression uses the existing evaluation-v1 data, case R202611-15, the official PALE Runtime 1.6.0/Core 1.2.0 host, independent Core reads, and genuine Chromium pointer/touch events. It tests both naturally scrolled and bottom-scrolled pages; different positions within Preview watch; 120, 900 and 1500 ms repeats; keyboard navigation, distinct-coordinate pointer navigation, expiry and direct-link navigation. No watches or other state may change during these cases. The cloud executable was Chromium 143.0.7499.0 with Node 24.24.0, using headless mode with `PALE_NO_SANDBOX=1 PALE_LOW_MEMORY=1` due to this nested Linux cloud environment. The touch cases are browser emulation, not a physical phone. The normal script uses an installed Playwright and Chromium, or the `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` overrides.

## Observed measurements

On the reviewed parent, all 12 bottom-scroll repetitions reproduced the navigation defect (six at each viewport). At 390×844 the second tap hit Service Requests or Service Request Status; at 360×640 it hit Look Up Service Requests. All three delays reproduced, including 1500 ms, and no Core write occurred. The browser logged zero page errors.

On the final revision, the two reviewed phone sizes passed all 24 repeated taps (12 bottom-scroll and 12 natural-scroll cases), eight independent navigation controls, no page errors, and the independent Core state remained exactly unchanged. The tests for an expiring guard waited 2800 ms: the formerly overlapping coordinates then navigated normally. Results were generated with native Chromium touchscreen taps rather than synthetic DOM clicks. Reproduction command for this batch:

```sh
PALE_PREVIEW_VIEWPORTS=390,360 node apps/nyc311-watch/tests/review-dec29-preview-browser.cjs
```

At 1280×900, the same final implementation passed all 12 desktop mouse repetitions plus the three applicable independent navigation controls (no original coordinates overlapped a clickable navigation target on this viewport, so same-position expiry was tested on the two phones). This gives 36/36 repeated-gesture checks and 11/11 control checks across the three tested sizes, zero page errors, and no Core writes. The additional 320×640 and 414×896 sizes are included in the default regression but have not yet been run on this final build.

The official verifier passed all 38 checks and both stages, and the separate business tests passed 8/8. The independent Core/MCP history suite passed the 444 records over 24 months, exact previous reviewer anchor, March/June/September/November historical event samples, as-of loading, clock rollback, scope, watched transition, replay, acknowledgement and reset. Physical devices, Safari, Firefox and Node 18/22 have not been verified in this run.
