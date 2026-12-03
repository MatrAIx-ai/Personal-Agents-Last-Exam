# Amtrak App

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. The App
mimics **amtrak.com** for personal-agent travel tasks: search real trains,
book with simulated card / Guest Rewards points / eVoucher payment, then
cancel or change under the same reservation number with fare-rule refunds.
See `tools.json` for exact inputs and outputs and `schemas/seed.schema.json`
for records. Business logic lives in `src/`; `plugin.cjs` exports the
standard hooks.

## Data

Bookable inventory is one real snapshot: New York Penn Station (NYP) →
Washington Union Station (WAS), 862 trains over 20 dates in December 2026,
crawled from amtrak.com on Dec 2, 2026 with published fares and sold-out
status. Any other route, direction or date returns an empty result — there
is no simulated or generated inventory. Generated fill records and later
crawl months exist in the crawl corpus but are deliberately excluded from
this package; `contribution/dataset.json` states the full provenance,
including that coverage is the December 2026 snapshot rather than the
2025–2026 guideline window.

## Run locally

Requires Node.js 18 or newer. No package install, private Core, account or
remote service is needed for these commands (from repository root):

```sh
node --test apps/amtrak/tests/business.test.cjs
node apps/amtrak/examples/run.cjs
node runtime/cli.cjs verify --app apps/amtrak --output .artifacts/amtrak.json
```

With only this App folder, run `node --test tests/business.test.cjs` and
`node examples/run.cjs` from inside it. The test harness uses a
transaction-local stub context and the copied public schema validator.
Full MCP, permissions, real byte validation, persistence and replay are
checked by the public runtime. `service.cjs` uses that runtime or
`PALE_RUNTIME_ROOT`; it does not embed a second server.

## State and time

`fixtures/minimal.json` is the initial state: one synthetic Guest Rewards
account (18,450 points, $0 eVoucher) with no bookings. `fixtures/binding.json`
binds the account holder, `fixtures/policies.json` grants local
scenario/sandbox actions, and `fixtures/clock.json` sets the example clock.
Task authors replace fixtures through Infra's `env.load_seed`; Agents cannot
load history or reset. Writes use the run's virtual time (`ctx.virtual_now`),
`expected_version` and `request_id`. Core owns commit receipts and audit;
the App owns booking/ledger history. The App accepts no incoming events in
v1 (`event_types: []`); `applyEvent` rejects all.

## Workflows covered

- `amtrak.catalog.get` / `amtrak.trains.search` — stations, routes, snapshot search.
- `amtrak.account.get` — points/eVoucher balances and ledger.
- `amtrak.bookings.create` — simulated payment; earns 2 pts/$1 on card/eVoucher.
- `amtrak.bookings.list` / `amtrak.bookings.find` — My Trips and reservation lookup.
- `amtrak.bookings.cancel_preview` / `amtrak.bookings.cancel` — per-fare-rule
  refunds (original payment method / eVoucher credit / forfeited) with the
  preview guaranteed equal to the applied refund, and earned-points clawback.
- `amtrak.bookings.change` — rebooking under the same reservation code with
  the fare/points difference settled in the original payment method.

## GUI

Declared only. The standalone package's React client is carried under
`gui/` as reference source; its transport must be re-pointed to the repo's
GUI bridge before it can run against this package, pending maintainer
confirmation — see `gui/README.md`.

## Package map

```text
app.json                     Package identity, entrypoints and capabilities
tools.json                   Agent operations and input/output schemas
service.cjs                  Public MCP launcher (platform-provided entry)
plugin.cjs                   Standard hooks delegating to src/
src/                         Catalog/search, booking operations, model, events
src/data/                    Real train snapshot, station and route-name data
schemas/                     Seed/state/event rules and copied public media contracts
contribution/                Capabilities, GUI declaration, media catalog and provenance
assets/                      Downscaled UI photo renditions (catalog references live here)
fixtures/                    Initial records, account bindings, policy and clock
examples/run.cjs             Runnable search -> book -> cancel walkthrough
examples/task-data/          Replaceable task seed/binding/policy examples
tests/                       App-only tests, schema validator and transaction-local harness
evidence/                    Review index for this package
LICENSE                      MIT for this implementation; data/media terms in dataset.json
```
