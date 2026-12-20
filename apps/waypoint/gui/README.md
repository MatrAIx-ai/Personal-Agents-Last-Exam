# Waypoint Rewards Web App

`site/` is Waypoint Rewards' own site: `index.html`, `app.js` (the routes and pages), `bridge.js` (the connection to the Host), `waypoint.css` and `img/` (the logo and the partner marks, interface icons drawn for this App). The public Web Host (`runtime/web/server.cjs`) serves these files as they are, signs the browser in with the access link and forwards only the Agent's permitted MCP tools; nothing under `runtime/` is changed. `src/view.js` is the escaped reviewer renderer.

From the repository root:

```sh
node apps/waypoint/examples/gui-demo.cjs --port 4572
```

Open the access link it prints. It loads an account from the evaluation dataset through Core (see [`../examples/gui-demo.json`](../examples/gui-demo.json)), applies two transfer bonuses and points combined from the other household member as Infra, and makes one transfer over the Agent's MCP tools, so the pages show that account's history with a transfer on its way. `node runtime/web/server.cjs --app waypoint --registry registry.points.json --run web-demo --profile sandbox` serves the same pages on the small shipped fixture; `--profile scenario` on a fresh run is the read-only view, where transferring and combining are not offered.

Audience: the member (or an Agent acting for the member) on their own Waypoint account.

## How the pages work

- **One state.** Each page reads through the Agent's MCP tools: `waypoint.balance`, `waypoint.partners`, `waypoint.bonuses` and `waypoint.transfers.list`. The two writes are `waypoint.transfer` and `waypoint.combine`. A write carries the version the page last read and a request ID; if something else changed the account first, the page reads again and sends the same request once more, so the answer shown is the business one. A write whose answer never arrives may still have been applied, so it is kept as it was sent (same version, same request ID, in the tab's session storage) until Core answers: the page says it got no answer, and asking again sends that request again, which Core answers with its first result instead of applying it twice.
- **Addresses.** Every page has its own address (see the table in the [App README](../README.md#gui)) and the Host returns the site for any of them, so a reload, Back, Forward and a direct link open the same page in the same state. The amount, the tick on the review page, filters and page numbers are in the address; nothing is kept in browser storage.
- **Two steps before points leave.** A transfer or combine cannot be reversed, so the amount page only shows what would happen, and the review page sends it after the member ticks that they understand. The summary uses the partner's ratio and the bonus available now, with the program's own rounding; the result shown after sending is what the tool returned.
- **Times.** Dates and times are read from each record's own offset and shown with it, never converted to the viewer's time zone.
- **Changes from outside.** The pages ask for the partner and bonus lists every few seconds and when the window comes back into view, read everything again when the version or a bonus changed, and redraw when nothing is being typed. A delivered or returned transfer, a bonus starting or ending and points combined in by the other member therefore appear without a reload.
- **Refusals.** An amount the partner would not take is refused beside the field before anything is sent. A refusal from the program (for example the balance was spent elsewhere a moment before) is shown in its words, and the page then shows the current state.
- **Checks.** [`../tests/browser.cjs`](../tests/browser.cjs) clicks through every page and control in a real browser on the dataset account, reads each result back over MCP, and fails on any script error or failed request.
