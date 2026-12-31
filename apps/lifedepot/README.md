# Life Depot

Life Depot is a fictional home-improvement store with four branches, an online shop, and tool and truck rental. A household can search products, check stock by aisle and bay, order for pickup, shipping or delivery, return items, rent machines and keep project lists.

App ID `lifedepot`, version 1.0.0, Core API 1.2.0. No order, payment or delivery is real. The approved scope is in the [proposal](../../proposals/environment/home-improvement-store.md).

## Run it

Node.js 18 or newer. Run these from the repository root:

```sh
node apps/lifedepot/scripts/serve.cjs okafor     # open the store on a household: okafor, raman, kowalski or minimal
node apps/lifedepot/examples/run.cjs             # order, event and return without a Host
node apps/lifedepot/examples/messages.cjs        # order notices delivered to the real Mail and Messages Apps
```

`serve.cjs` prints an access link. The App has its own registry, [lifedepot.registry.json](../../lifedepot.registry.json), which also lists Mail and Messages. To start the shared Web Host on the small smoke fixture:

```sh
node runtime/web/server.cjs --app lifedepot --registry lifedepot.registry.json --run demo --profile sandbox
```

## Test it

```sh
npm --prefix apps/lifedepot test                 # business rules and data generation
npm --prefix apps/lifedepot run check            # generated files are current; data has no problems
node apps/lifedepot/tests/web/workflows.cjs      # every workflow in Chrome (PALE_BROWSER=bundled uses Playwright's own browser)
npm run app:verify -- --app apps/lifedepot       # public runtime checks
```

Results, screenshots and open gaps are in the [evidence index](evidence/README.md).

## Clarifications to the approved plan

**Who bought it.** A household shares one account. Each online order and in-store receipt names its buyer in `placed_by`, and each rental in `reserved_by`. Returns name the person who started them in `started_by`.

**What a backorder touches.** `lifedepot.item.backordered` affects open lines that the distribution center fills: ship-to-home and delivery. The customer can cancel them at no cost. Pickup lines come from store stock and do not change; an event that finds only pickup lines is recorded as a no-op. A backordered line moves on in one of these ways:

| Line | Event |
| --- | --- |
| Ship to home | `shipment.shipped` |
| Delivery | `delivery_window.changed` sets a new window |
| Pickup (only if the seed starts it as backordered) | `order.ready` |

**Which order an event picks.** With `latest_open`, an event applies to the newest order that can make that step. A newer order that has already passed the step, or cannot reach it yet, is skipped.

**How a refund is paid.** The customer chooses the original payment method or store credit when starting the return. An approved return is refunded that way.

**Online returns.** Starting a return online does not extend the window. The item has to reach the chosen store by `drop_off_by`, the last day of its return window, or the return lapses. Most items have 90 days; outdoor products and most appliances have 30.

**Handing over a rental.** The customer cannot hand over a machine. `rental.picked_up` and `rental.returned` do that. The tool `lifedepot.rentals.return` only tells the store that the machine is on its way.

## Rules worth knowing

- **Rental price:** whole weeks, then whole days. What is left costs the four-hour rate up to 4 hours, and a full day above that. Extending by 6 hours therefore adds a day.
- **Late fees** apply only to a machine that was picked up and checked in after its grace period. A reservation nobody collects becomes `no_show`, and the deposit is released.
- **Fees:** tax 6.25%, delivery $79, shipping $5.99 or free from $35. Ready pickup orders are held for 5 days.
- **Quotes:** a checkout preview lasts 30 minutes. If a price, the stock or the cart changes, `checkout.place` answers `quote_changed` and orders nothing.
- **Two version checks:** an optional record version that is out of date gives `conflict`. An out-of-date account version (`expected_version`) gives `stale_version` from Core. Read again and retry in both cases.
- **Opening hours and pickup times** use the store's own time zone. Stores report `local_time`.
- The store shown at the top of the page is a choice for that browser tab. It does not change the account's home store.

## For scenario writers

- **Load a household** from `examples/evaluation/<account>/` (`seed.json`, `binding.json`, `clock.json`) with `env.load_seed` and [fixtures/policies.json](fixtures/policies.json). Their clock starts on 2027-01-01 at 09:00 store time.
- **Start on another date** by generating a seed with `scripts/simulate.cjs`. It replays only what happened strictly before the date you give, so nothing later leaks into the history.
- **Events that cannot apply are recorded, not rejected.** The entry in `events` carries the outcome and the reason. A return needs `return.received` before `return.inspected`; sent alone, the inspection does nothing (`return_not_received`).
- **`stock.changed`** accepts a store ID or `DC`, the distribution center that fills shipping and delivery.
- **Order notices** come from [src/publisher.cjs](src/publisher.cjs) and go out through the Router:
  - The Router opens the receiving Apps under its own `--run` name, so use the same run for all of them.
  - Mail needs no preparation beyond the publisher entry in the [messaging configuration](examples/messaging-config.json).
  - Messages rejects the notice (`receiver_rejected`) unless its binding includes the store account and the account's owner takes part in the conversation. [examples/messages.cjs](examples/messages.cjs) shows both.
  - A failed delivery never changes the order.

## Data

| Part | Source |
| --- | --- |
| 90 appliances, bulbs and similar products | Real models and specifications from ENERGY STAR; synthetic prices |
| 139 other products | Invented brands and synthetic prices |
| Monthly price movement, 2025-01 to 2026-12 | Real U.S. consumer price indexes applied to the synthetic levels |
| Stores | Real towns and U.S. Geological Survey maps; invented stores, addresses, hours and stock |
| Three households | Synthetic, replayed through the App's own tools and events |
| Photos | One openly licensed photo per product family, credited on the store's Credits page |

Every product, store and customer record says whether it is `synthetic` or `mixed`. Reviews and ratings appear only on invented brands. Sources, coverage and counts are in [evidence/data](evidence/data/README.md), and the reason prices are synthetic is in [price-sources.md](evidence/data/price-sources.md).

## Known limits

- Price levels are synthetic: no retailer or manufacturer price was collected.
- The catalogue has 229 products in 124 families, below the 300 families first planned.
- The layout comparison with the reference site has not been run. See [evidence/layout](evidence/layout/README.md).
- Installation, repair, gift cards, bulk pricing and exchanges are out of scope, as in the proposal.

## Change it

`tools.json`, `schemas/`, `contribution/`, the fixtures and the evaluation households are generated. Edit `scripts/build-contracts.cjs`, `scripts/catalogue/` or `scripts/households/`, then run `npm run build`.

| Path | Contents |
| --- | --- |
| `src/` | Business rules, events, validation and order notices |
| `gui/` | The storefront: plain JavaScript, no build step |
| `scripts/` | Catalogue, household timelines, generators and data checks |
| `examples/` | Runnable examples and the evaluation households |
| `tests/` | Business, data and browser tests |
| `evidence/` | Review evidence |
