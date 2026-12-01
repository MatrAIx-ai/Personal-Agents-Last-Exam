# Ribbonwell page

`index.html` and `src/app.js` are Ribbonwell's business page. The shared `runtime/web/server.cjs` serves them and forwards only the Agent MCP tools the run's policy allows; the page has no management route. `src/view.js` is the plain reviewer renderer.

```sh
node runtime/web/server.cjs --app ribbonwell --registry apps/ribbonwell/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only policy. Seeds, events, clock and reset stay on the separate Infra MCP connection.

Views:

- **Home.** What is coming up in the next four months (birthdays and exchange dates), then each group with its members and their lists.
- **Wish lists.** The lists by group. Each item is a card: name, variant, price, shop, how much it is wanted, the owner's note and a badge. On the member's own list the badge says claims are hidden and no claim is shown; on other lists it reads Reserved, Purchased or how many are left, with who is giving. Buttons: Add item, Set occasion, Edit, Remove, Put back, Reserve (only while something is left).
- **My shopping.** The member's claims in four groups (to buy, bought, lapsed holds, released), each with who it is for, the price, the shop, the hold date, the exchange it is a gift for and what the owner changed since. Buttons: Edit, Mark purchased or Back to reserved, Release.
- **Gift exchanges.** By group: status, dates, budget, who takes part, who must not draw each other, the member's own giftee and, for the organizer, in words why a draw is or is not ready. Buttons: New exchange (dollars, date pickers, exclusions chosen by name), Join or Leave, Edit exchange, Draw names.
- **Notifications.** The in-App log, newest first.

How it behaves: the controller uses its own small transport over the Host's `/session`, `/api/tools` and `/api/call`, because Ribbonwell's records are not one collection keyed by `id`. Each write opens a form that keeps the version read when it opened; if anything changed since, the form shows the conflict and saves nothing. An unchanged retry reuses its request ID, so a lost response cannot repeat an effect. Buttons appear only for tools the policy allows. All text is rendered as text. The page keeps no business data of its own: Refresh reads the App again. Layout uses the Host's shared stylesheet.

Times are shown in one zone, America/New_York, which the status line names; a date and time typed in a form gets that zone's offset for that day. People, exchanges and changed fields are shown by name, never by ID.

`tests/web.browser.cjs` checks all of this in Chromium against a separate Infra connection; with `--evidence` it also writes the screenshots indexed in `evidence/README.md`.
