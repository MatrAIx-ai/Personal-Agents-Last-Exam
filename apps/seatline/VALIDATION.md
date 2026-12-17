# Seatline validation

Run these commands from the candidate checkout. Use the [package instructions](README.md#run-the-app) to run them after copying the App.

```sh
python3 -B apps/seatline/scripts/build-package.py
node apps/seatline/scripts/scenes.cjs
node runtime/build-contracts.cjs --check
npm --prefix apps/seatline test
npm --prefix apps/seatline run test:runtime
node runtime/cli.cjs verify --app apps/seatline --output .artifacts/seatline-public.json
npm --prefix apps/seatline run connected
npm --prefix apps/seatline run test:browser
```

The App-only checks use the actual handlers. The PALE suite also checks public MCP, role restrictions, commit/replay, a contested seat, expired close operations, send and return matching, inventory and organizer events, refusals and refund payout. See [business checks](tests/business.test.cjs) and [Core checks](tests/runtime.test.cjs).

The [browser script](tests/browser.cjs) checks a fresh run via Web Host. It reads the same order and refund through a separate Agent MCP client after reload. Trusted cancellation, delivery, refund and recipient decisions use a separate Infra MCP client. The [evidence index](evidence/README.md) identifies the browser, viewport, candidate version and observed states.

The connected example runs the public Messaging router and real Mail and Calendar Apps. It checks receipt and retry handling, recipient decisions, delivery notices, Calendar read/write/readback, reconciliation after a lost acknowledgement and the effect of Seatline reset on the connected Apps. The evidence records local commit, receiver delivery and business confirmation as separate outcomes.

All runs use disposable accounts over a public event snapshot. Each report describes the checks it actually ran.
