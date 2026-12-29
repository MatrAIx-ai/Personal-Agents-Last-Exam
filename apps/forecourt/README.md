# Forecourt

A local Australian EV dealer for one simulated buyer. Browse the 41-listing baseline, compare offers and manage concurrent, pre-contract VIN holds. All prices and balances are whole AUD. Nothing here contacts a dealer, moves money, signs a contract or cancels the original order.

## Run from a public PALE checkout

Node 18 or 22. The App uses the sibling public runtime. No install is needed except for browser tests.

```sh
cd apps/forecourt
npm test
npm run example
npm run web
```

Open the local link printed by the Web Host. Each invocation creates a temporary registry and a fresh isolated run, shared across browser refreshes. Stop with Ctrl+C to discard it. Use `node examples/web.cjs scenario` for read-only access. For an external checkout, set `PALE_RUNTIME_ROOT` to its absolute `runtime` directory.

For stdio MCP clients, start Infra first and use the same run and state directory for Agent. Each command is a separate persistent process. Infra can select `sandbox` on initialization and reset the profile to `scenario`. Keep Infra connections separate from the user interface.

```sh
node service.cjs --role infra --run review --initial-profile sandbox --state-dir /tmp/forecourt-review
node service.cjs --role agent --run review --state-dir /tmp/forecourt-review
```

## Try the buyer workflows

The [baseline](fixtures/minimal.json) opens at 10:11 in Sydney on 17 November 2026. Forty listings are published. F24 launches at 10:16. The [Australian specifications](gui/public/specs.json) record the source date, range, acceleration and drive for each model and grade. The figures identify a representative variant, not the equipment on a particular VIN.

1. Select seven seats and Parramatta. Set the maximum to A$65,000 and apply. Sort by lowest price, select F05 and F19 and compare. Check the dates and terms before deciding. No reservation is needed.
2. Check F03, then look at My holds. F01 and F02 have A$350 frozen in total. Release H2 on F01, leaving A$350 available. Reserve the independent F03 offer, leaving A$50 available. H1 remains confirmed. The [settlement](examples/scenario.json) confirms the replacement. The late H2 receipt has no effect.
3. For two listings of one VIN use `node data/episodes.cjs 2026-11-17 2`. Load the emitted `data` with Infra at `now`. F01 and F25 are aliases. Reserving F01 freezes A$200 and blocks F25. A 10:13 settlement confirms the booking. A noon settlement returns the funds.

## Interface and clock

- [Tool schemas](tools.json) cover list, detail, compare, account, reserve and release. List defaults to 12 results ordered by price then listing ID. Supply `sort` with `by` set to `price`, `year` or `delivery_at` and `direction` set to `asc` or `desc`. Exact filters combine with inclusive price bounds and case-insensitive search. Start at page 1 for a new filter or order.
- A quote discloses the freeze but no future vehicle details. A hold applies to a VIN across all listings. Credits are conditional and never reduce the freeze. A reserve must reach the App **before** its cutoff. A delayed receipt belongs to its original hold. Expiry wins a tie.
- Both writes require a fresh request ID and the version observed when reviewing the terms. After a lost response, retry with identical arguments to recover the exact original receipt, then read the current account. On a version conflict, refresh and reconsider. Release and replacement are separate commits.
- The host sets the clock. Reads project effective state without storing it. Writes and `forecourt.settle` persist due transitions. To inject an event use `env.apply_event` with the current version and [event body](examples/scenario.json). Never skip an unapplied scenario event. `env.reset` restores the last loaded baseline for just this run.
- [Episode generator and sources](data/README.md) cover January 2025 through December 2026. [Photo credits](gui/public/photos/credits.json) include the licence of every representative image. Photographs illustrate model and colour. Model year, market, equipment and trim may differ from the exact offer.

See the [evidence index](evidence/README.md) for reproducible checks and open review work. Original code and synthetic records use the [MIT licence](LICENSE). Third-party photos and registration data retain their individual terms.
