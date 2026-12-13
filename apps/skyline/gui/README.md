# Skyline Miles Web App

`site/` is Skyline Miles' own site: `index.html`, `app.js` (the routes and pages), `bridge.js` (the connection to the Host), `skyline.css` and `img/` (the logo and the airline marks, interface icons drawn for this App). The public Web Host (`runtime/web/server.cjs`) serves these files as they are, signs the browser in with the access link and forwards only the Agent's permitted MCP tools; nothing under `runtime/` is changed. `src/view.js` is the escaped reviewer renderer.

From the repository root:

```sh
node apps/skyline/examples/gui-demo.cjs --port 4571
```

Open the access link it prints. It loads an account from the evaluation dataset through Core (see [`../examples/gui-demo.json`](../examples/gui-demo.json)), books one flight over the Agent's MCP tools and applies the airline's schedule change as Infra, so the pages show that account's history with a change waiting for an answer. `node runtime/web/server.cjs --app skyline --registry registry.points.json --run web-demo --profile sandbox` serves the same pages on the small shipped fixture; `--profile scenario` on a fresh run is the read-only view, where the controls that change anything are not offered.

## How the pages work

- **One state.** Each page reads through the Agent's MCP tools on every visit: `skyline.balance`, `skyline.trips`, `skyline.search` and `skyline.notices.list`. The two writes are `skyline.book` and `skyline.manage` (seats, the free alternative, cancel). A write carries the version the page last read and a request ID; if something else changed the account first, the page reads again and sends the same request once more, so the answer shown is the business one.
- **Addresses.** Every page has its own address (see the table in the [App README](../README.md#gui)) and the Host returns the site for any of them, so a reload, Back, Forward and a direct link open the same page in the same state. The search, the chosen flights, travellers, seats and card are in the address; nothing is kept in browser storage.
- **Times.** Flight times are each airport's own clock, read from the timestamp's offset and never converted to the viewer's time zone. Which trips are upcoming, and whether a seat or a deadline is still open, comes from `as_of` in `skyline.trips`, the program's own clock.
- **Changes from outside.** The pages read the account again every few seconds and when the window comes back into view, and redraw only when its version changed and nothing is being typed. Seats sold to other customers, schedule changes and points arriving from Waypoint therefore appear without a reload.
- **Refusals.** A business refusal is shown in plain words beside the control that caused it, and the page then shows the current state. A booking sent after the seats changed is refused once; the page shows the flights as they are now and the same button books them.
- **Pictures.** The home page has a photograph behind the search form and six destinations with photographs (`site/img/places/`), as an airline's home page has. The seven photographs come from Wikimedia Commons under CC0, CC BY or CC BY-SA; `img/places/credits.json` holds each one's title, author, licence, source page, the original file's SHA-1 and the changes made, and the Photo credits page (`/credits`, linked in the footer) shows it. The photographs stay under their own licences, not the repository's. A destination card only fills the search form's destination; it shows no price.
- **Wide windows.** From 1280 px the menu is a rail on the left under the top bar, as on the original; below that it is in the top bar, and at phone width it scrolls sideways.
- **Checks.** [`../tests/browser.cjs`](../tests/browser.cjs) clicks through every page and control in a real browser on the dataset account, reads each result back over MCP, and fails on any script error or failed request.
