# ConfDesk Web App

`index.html` and `src/app.js` own this App's interface. The shared `runtime/web/client.js` provides forms and the connection; `runtime/web/server.cjs` serves the page and forwards only permitted Agent MCP tools. `src/view.js` is the escaped reviewer renderer.

From the repository root, with a registry that includes ConfDesk (the integrator's trip-paperwork registry):

```sh
node runtime/web/server.cjs --app confdesk --registry registry.paperwork.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only view.

## Product interface

- **Overview**: conference dates and venue, whether the author registration window is open, the deadline, the author rate and what it covers, the letter and correction business-day rules and calendar, the paper and its program status, and the registration with its payment.
- **Register**: four steps as in ConfTool: participant status (the paper, name and organisation on file); event and item selection (the preview: a Qty / Description / Unit price / Fee table with the total and how long the price is held); payment details (the saved payment methods); confirm registration (name and organization, status, fee table, payment, a terms box to tick, then Confirm purchase). The preview ID goes from the preview to the confirm and is never shown.
- **Invitation letters**: the date the first letter is due, each correction request with its expected date, and every letter (current and superseded) as printed; Request letter correction (only the fields to correct).

Opening the window, the deadline and letter issuing are Infra events. The Host connects as the Agent, so the page shows their results but cannot trigger them. Only committed data comes from MCP; navigation and unfinished form text are transient UI state.
