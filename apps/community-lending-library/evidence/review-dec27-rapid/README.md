# Rapid physical click/touch after redraw (Dec 27 follow-up)

Reviewed exact head: `56cb74a387491b9c34e398b1cf006a2131b45ddd`.
[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#issuecomment-8118535017).

The prior idempotency/sending guard protects only the old action node. Once
Core commits the first operation, rendering a new page and resetting scroll
can put a different record or the opposite action underneath the same physical
pointer position. The revised shared capture guard tracks the initiating
pointer through the asynchronous action and corresponding render generation.
A repeat pointer at the same viewport position (including a 20px radius for
touch jitter) is ignored during that redraw and for 750ms after mounting the
new DOM. Capture occurs before individual controls and their native activation
(`pointerdown`, `mousedown`, and `click`), including label/select controls.
It does not impose a blanket pointer cooldown: deliberate clicks at other
positions, keyboard/assistive activation, and later same-position clicks still
work. Initial rendering and browser history back/forward do not inherit an
unrelated pointer. The same-generation action idempotency guard remains in
place. The wider 750ms window leaves margin for a slow 400ms physical repeat
and browser scheduling while restricting only the prior physical location.

The test uses the real Web Host, official Runtime 1.6.0 pin
`ee1be4bf7f991443a531f49180a6b27f900ba746`, Core API 1.2.0, Node 24.24.0,
Playwright 1.62.1 and Chrome for Testing headless shell 151.0.7922.34 with
`chromiumSandbox:true`. It seeds the original evaluation data, creates the
second waitlist entry or two holds through Core, operates the actual GUI by
mouse or touchscreen, and uses an independent Core/Agent query to verify that
exactly the intended action was committed. The second physical activation
uses the same viewport coordinates (mobile touch adds 3px in each axis).
For the mobile hold cases the test aligns the scroll position of the intended
second record so that the repeat intersects the first record's checkout
button after scroll reset.

The requested 250ms/400ms is measured relative to the browser-side status
redraw timestamp, when the original node has already disappeared. Core
round-trip latency can make the first-to-second interval longer; this is
intentional to test the new-node click-through rather than merely the old
node's sending flag. The console records both actual browser event timestamps
and whether their default action was prevented. The host-side "postdraw" field
in PASS lines measures from Playwright's wait returning, not the browser
mount; the `RAPID TIMING` records are authoritative for event timing.

## Replay

From this app directory:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/runtime
export PALE_PLAYWRIGHT_MODULE=/absolute/path/to/playwright
export CHROMIUM_PATH=/absolute/path/to/chrome-headless-shell
PALE_LENDING_RAPID_ONLY=1 node tests/browser.cjs
PALE_LENDING_SCREEN_DIR=/tmp/lending-rapid node tests/browser.cjs
npm test
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/lending-verify.json
```

Ordinary regression controls use distinct deliberate single clicks and retain
the original search/filter/pagination behavior. The new rapid-repeat tests
explicitly operate both at the same physical position after redraw and later
deliberate controls. Neither real accounts nor external writes are involved.
No data, fixtures, photos, backend, tools or permissions have changed.

## Confirmed results

The exact reviewed head fails all 8 two-waitlist removal cases, both join-then-
leave cases, and all 4 Next/Previous cases. The aligned mobile four hold
checkout/cancellation cases also fail on the old head by adding an extra Core
revision. The old unaligned List click was a benign non-control hit in this
browser viewport; the added aligned case exercises a real STEAM Kits button.
All counts are based on actual browser observations, not simulated clicks.

The final application has passed the full prior 61-state Chromium suite with
26/26 draft search/pagination controls, 44 independent Core/photo checks and
all existing cold views, hold/cancel, return/checkout, renewal/race and history
workflows, with no JS errors. Before the final timing instrumentation,
the physical suite passed 23/24; one Previous-page 400ms case changed category.
A precise rerun on the identical app passed both Previous-page scenarios with
actual browser delays of 309 ms and 542 ms after redraw and both second physical
events default-prevented. The previous failed run is retained in the logs;
it is not silently excluded from the record.

An explicit new search edit, accepted different-position pointer action, or
keyboard action clears the prior repeat guard. A suppressed pointer's
corresponding click is blocked even if its event detail is zero, while real
keyboard Enter remains available. The updated focused suite also tests a
deliberate keyboard Enter on the new record inside the physical guard window.
Native label and aligned List/STEAM repeat targets are tested explicitly;
the native-select alignment may land on non-control at this viewport, which
is reported as observed rather than asserted to hit a select.

See [verification.txt](verification.txt), including full original browser logs,
physical event traces, and [mobile checkout](rapid-hold-checkout-390-250.png),
[mobile cancellation](rapid-hold-cancel-390-250.png), [next page](rapid-next-page-390-250.png),
[aligned List](rapid-list-aligned-390-250.png), [label](rapid-native-label-390-250.png)
and [keyboard](rapid-keyboard-1280-250.png) captured by the actual browser.
The queue/keyboard screenshot after deliberate later action shows that later
action, not the intermediate duplicate-suppression state; independent Core
assertions in the logs demonstrate the exact intermediate state.

## Clean final timing-instrumented run

A further complete 24-case run on the unchanged final app exited 0. Each of
the 23 physical-repeat cases independently asserted both second pointerdown
and click were actually prevented, both event and initial redraw timestamps
were preserved, and the repeat fell within the guard window. Actual browser
postdraw delays were 257–739ms. The keyboard Enter case
was intentionally not prevented and committed the expected second action.
The Previous-page 400ms case also passed again, at a measured 414ms after
redraw, so the two precise retries independently passed. The earlier unclean
run remains in the evidence with its timing limitation explicitly disclosed.

Node 18.20.8, 22.22.0 and 24.24.0 each passed fresh official verifier checks
40/40 and stages 2/2 using the final app. Node 24.24.0 additionally passed
9/9 business tests and all 44 item photo checks. Browser runs were performed
on Node24; prior Node18/22 browser results are historical, not fresh.
