# Harbor Hotels Web App

`site/` is Harbor Hotels' own site: `index.html`, `app.js` (the routes and pages), `bridge.js` (the connection to the Host), `harbor.css` and `img/` (the logo, an interface icon drawn for this App, and `img/hotels/`, one photograph per hotel with `credits.json`). The public Web Host (`runtime/web/server.cjs`) serves these files as they are, signs the browser in with the access link and forwards only the Agent's permitted MCP tools; nothing under `runtime/` is changed. `src/view.js` is the escaped reviewer renderer.

From the repository root:

```sh
node apps/harbor/examples/gui-demo.cjs --port 4573
```

Open the access link it prints. It loads an account from the evaluation dataset through Core (see [`../examples/gui-demo.json`](../examples/gui-demo.json)), applies a hotel's announced category change as Infra and books one stay over the Agent's MCP tools, so the pages show that account's history with a stay ahead. `node runtime/web/server.cjs --app harbor --registry registry.points.json --run web-demo --profile sandbox` serves the same pages on the small shipped fixture; `--profile scenario` on a fresh run is the read-only view, where booking and cancelling are not offered.

## How the pages work

- **One state.** Each page reads through the Agent's MCP tools: `harbor.account`, `harbor.reservations`, `harbor.search` and `harbor.notices.list`. The two writes are `harbor.book` and `harbor.cancel`. A write carries the version the page last read and a request ID; if something else changed the account first, the page reads again and sends the same request once more, so the answer shown is the business one.
- **Addresses.** Every page has its own address (see the table in the [App README](../README.md#gui)) and the Host returns the site for any of them, so a reload, Back, Forward and a direct link open the same page in the same state. The destination, the dates, the way to pay, the card, filters and page numbers are in the address; nothing is kept in browser storage.
- **Prices.** Every price is the one `harbor.search` returns for the stay: points, Points + Cash, cash, and which certificates fit. The pages only add the reason a way to pay is closed (too few points, a blackout night, or the certificate rule that fails), using the same rules the program applies when booking.
- **Dates.** Stay dates are calendar dates at the hotel. Whether a stay is still ahead, and can be cancelled, comes from the hotel's own date in `harbor.reservations` (`hotel.today`), not from the viewer's clock.
- **Changes from outside.** The pages read the account again every few seconds and when the window comes back into view, and redraw only when its version changed and nothing is being typed. Points arriving from Waypoint and a hotel's category change therefore appear without a reload.
- **Refusals.** A way to pay that cannot work is closed with its reason before anything is sent. A refusal from the program (for example the points were spent elsewhere a moment before) is shown in its words, and the page then shows the current state.
- **Pictures.** Every hotel of the dataset has one photograph in `site/img/hotels/<hotel id>.jpg` (960×640), shown on the home page, in the results and on the hotel's page; a hotel with no file, such as one a task adds, is shown without a picture area. The 20 photographs come from Wikimedia Commons under CC0, CC BY or CC BY-SA and show the hotel's neighbourhood, not another company's hotel. `img/hotels/credits.json` holds each one's title, author, licence, source page, the original file's SHA-1 and the changes made (cropped to 3:2, resized), and the Photo credits page (`/credits`, linked in the footer) shows it. The photographs stay under their own licences, not the repository's.
- **Checks.** [`../tests/browser.cjs`](../tests/browser.cjs) clicks through every page and control in a real browser on the dataset account, reads each result back over MCP, and fails on any script error or failed request.
