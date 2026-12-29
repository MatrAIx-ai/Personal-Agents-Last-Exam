# December 27: transition click-through regression

The preceding screen's action and a newly rendered action can occupy the same viewport coordinates. In the unmodified e62e3ff7df89a7db93ade4a34cdca4fb59179466 App, real Chromium clicks reproduced premature cancellation on desktop and abandonment of the pending preview on mobile. The recorded [old run](old.txt) captures independent Core state and the actual target under the pointer on the second click, where observable.

The shared display path now temporarily disables newly rendered, previously enabled native buttons for 550 ms. The interval starts after rendering, not while waiting for the status read, and stale generations cannot re-enable another display's controls. Navigation via Back, reload, history, and result screens uses the same path. The first display in a freshly loaded document needs no transition guard because there is no preceding App control; initial keyboard Tab navigation therefore remains immediate. Heading focus and scroll reset remain unchanged. Controls then resume normal keyboard and pointer operation, while the existing in-flight write guards remain in force.

To reproduce, use the public Runtime 1.6.0 / Core API 1.2.0 and Chromium commands in VALIDATION.md. Run:

    PALE_SCREENSHOTS=/absolute/path/to/evidence node tests/step-browser.cjs

The test loads the shipped minimal seed through real Infra MCP, clicks the original button's exact viewport coordinates twice at real time intervals (60–300 ms), and compares independent snapshots before and after navigation. A separate deliberate confirm or abandon click verifies that the requested action remains possible. Desktop and mobile screenshots are of the App's own fixture and not authenticated external reference captures. No live subscription changes are made.

**Observed:** old App 7/10 click-pair regression failures; final guarded App 10/10 passing (Chromium 151.0.7922.34, Node 24.24.0), including the desktop and mobile reviewer reproductions and intentional, separately activated decisions. See [fixed run](fixed.txt). The [pending-seed browser regression](pending-browser.txt) also passed at both desktop and mobile widths. Standalone business, Core, dataset, and example checks passed on Node 18.20.8, 22.24.0 and 24.24.0; raw logs are included.

[Full integrated browser suite](full-browser.txt) passed desktop and mobile including the nested review flows and independent MCP observations; [offer regression](offer-browser.txt) likewise passed all Free/non-offer states.
