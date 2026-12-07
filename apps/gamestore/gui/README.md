# Game Store Web App

`index.html` and `src/app.js` own this App's page: the store catalog, each item's page, the family's libraries and wallets, orders and family settings. Shared public `runtime/web/client.js` provides the form and connection primitives; `runtime/web/server.cjs` serves the App and forwards only permitted Agent MCP tools. `src/view.js` is the compatible reviewer renderer.

From the repository root:

```sh
node runtime/web/server.cjs --app gamestore --run web-demo --profile sandbox
```

Open the access link printed by the Host. Use a fresh run with `--profile scenario` for a read-only page.

## What the page shows

- **Store and item pages.** The list shows title, kind and current price. An item's page shows its own rating. A bundle's page lists what it contains by title; each of those opens its own page, where its rating is.
- **Libraries and wallets.** One navigation entry per profile with the wallet balance.
- **Buy.** Calls `gamestore.purchase` for the open item, with the profile and the payment source chosen in the form. Refusals from the App (wallet too low, rating limit, card cap, approval required) are shown as returned.
- **Family settings, wallet history, orders.** The same tools the agent has.

Only committed data comes from MCP. The page holds no fixture or administrative state. Known limit: the settings form cannot clear the monthly card cap to "none"; use the tool for that.
