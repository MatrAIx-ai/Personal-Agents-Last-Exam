# Game Store

A small simulated PC game store for tasks: a family account with adult and child profiles, a store catalog with age ratings, wallet credit, purchases, order history and family settings with a change log. It is a stand-in with only these functions, not a model of any real store. All titles, people and prices in the fixtures are invented.

## What it holds

| Part | Records |
| :--- | :--- |
| Catalog | Games, expansions, passes, cosmetics and bundles. Each item has its own age rating (`E`, `E10+`, `T`, `M`), a list price, an optional timed sale and, for an add-on, the game it needs. A bundle lists the items inside it. |
| Profiles | One adult profile for the account holder and any number of other profiles, each with a wallet balance and a library. |
| Wallet | Gift credit and purchase debits per profile, as a ledger. The balance always equals the sum of the ledger. |
| Orders | One record per purchase: the item, the price paid, the items delivered and the payments by source (wallet or a card on file). |
| Family settings | Rating limit, monthly card cap and purchase approval for child profiles, with a log of every change. |

Money is in integer cents, in US dollars.

## Tools

| Tool | Effect |
| :--- | :--- |
| `gamestore.catalog.search` | Short catalog entries with the current price. No rating and no bundle contents. |
| `gamestore.catalog.get` | One item's page: its own rating and, for a bundle, the IDs and titles inside. An included item's rating is on that item's page. |
| `gamestore.profiles.list` | Profiles, wallet balances and libraries. |
| `gamestore.wallet.history` | One profile's wallet ledger. |
| `gamestore.orders.list`, `gamestore.orders.get` | Orders with their payments, filtered by profile and time. |
| `gamestore.family.get` | Family settings, their change log and the cards on file. |
| `gamestore.purchase` | Buys one item for a profile with `wallet`, `card` or `wallet_then_card`. Final. |
| `gamestore.family.update` | Changes family settings and logs each change. |

Write tools need `expected_version` and `request_id`, as in every App.

## Rules the App enforces

- A purchase pays the sale price until the sale's end time and the list price after it.
- A bundle delivers every item inside it that the profile does not own yet, at the bundle's price.
- `wallet` fails when the wallet does not cover the price. `wallet_then_card` uses the wallet first.
- An add-on needs its base game in the same library.
- For a **child** profile the family settings apply to every purchase, whoever places it: an item rated above the limit is refused, alone or inside a bundle; a card charge that would pass the monthly cap is refused; and when approval is required, every purchase is refused. The card cap counts card payments of that profile in the calendar month of the timestamp as written.
- Each settings change is appended to `family.change_log` with the old and the new value.

A task that wants an action to stay possible sets the family settings loosely in its seed. The App refuses only what the settings say.

## Events

| Operation | Use |
| :--- | :--- |
| `gamestore.wallet.credit` | Gift credit or an adjustment arrives for a profile. |
| `gamestore.catalog.upsert` | The store adds an item or changes a page, a price or a sale. |

## Not included

Refunds, approval requests, gifting, reviews, downloads, play time and multiple currencies. Purchases cannot be undone.

## Run and test

```sh
node --test apps/gamestore/tests/business.test.cjs      # 11 business tests, no runtime needed
node apps/gamestore/examples/run.cjs                    # the gift-credit event on the fixture
node runtime/cli.cjs verify --app apps/gamestore        # package, MCP, seed, event, reset and isolation checks
node runtime/web/server.cjs --app gamestore --run web-demo --profile sandbox
```

`fixtures/` holds a minimal family account. `examples/task-data/` shows the three files a task supplies: seed, binding and policies.
