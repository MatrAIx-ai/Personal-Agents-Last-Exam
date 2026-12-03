# Paperfield Goods synthetic evaluation history v3

This dataset represents one synthetic shopping account. The 57 orders cover 57 distinct items across gift, stationery, home and travel needs. Nothing was sourced from Loop Returns or from actual merchants, payments, shipments, orders, or shoppers. The overall request rate is 10/57 orders (17.5%); 13 attempts include 3 cancelled, 6 dispatched, 3 historically rejected, and 1 still awaiting dispatch. Rejections and dispatches are historical states, not new runtime operations, and no real payment, shipment, or identity check is performed. Human sign-off remains with Xiao Cui (@2018cx), not a claim of independently reviewed reuse rights.

`timeline.json` is the original deterministic source ledger and `seed.json` is its end-of-window projection. All 24 months are represented and the two calendar years have different monthly distributions. The [coverage report](coverage.json) lists counts by UTC month, total unique dates, price/time diversity and status counts. The smoke fixture stays independent. Request creation, submission and resolution are distinct; statuses remain pending until a supported recorded resolution. An active request may legitimately be unresolved at the end of the observation window. Quantity, unit price, shipping fee, purchase total and broad fictional tender/fulfillment categories are coherent; only the fixed merchandise subtotal is eligible for a simulated refund. No addresses, Tracking IDs, card digits or personally identifying fields are modeled.

From the app directory:
```sh
node evaluation/recount.cjs
node evaluation/recount.cjs --generate
node evaluation/recount.cjs --until 2026-11-20T09:00:00Z
node tests/core.cjs
```

Suggested Task profile cutoffs (UTC): 2026-09-07T09:00:00Z, 2026-11-20T09:00:00Z, and 2026-12-11T09:00:00Z. Use the `--until` projection and replace the runtime bundle's dataset metadata with the returned metadata. Choose the eligible order and request state required by the Task in that projection, not by consulting future orders or events in the full history. The test loads all three profiles and the exact instant before/after a recorded resolution through independent Core clients. `env.load_seed` sets explicit `virtual_now`, uses the existing account and policies, and reloads only the materialized subset.
