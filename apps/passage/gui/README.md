# Passage Web App

`site/` is Passage's own international student office portal: `index.html`, `app.js` (the routes and pages), `bridge.js` (the connection to the Host), `passage.css` and `img/` (the school crest, the I-20 illustration and the service icons, all drawn for this App). The public Web Host (`runtime/web/server.cjs`) serves these files as they are, signs the browser in with the access link and forwards only the Agent's permitted MCP tools; nothing under `runtime/` is changed. `src/view.js` is the escaped reviewer renderer.

From the repository root:

```sh
node apps/passage/examples/gui-demo.cjs --port 4544
```

Open the access link it prints. It loads an account from the evaluation dataset through Core (see [`../examples/gui-demo.json`](../examples/gui-demo.json)), so the pages show that account's real history. `node runtime/web/server.cjs --app passage --registry registry.paperwork.json --run web-demo --profile sandbox` serves the same pages on the small shipped fixture; `--profile scenario` on a fresh run is the read-only view, where the controls that change anything are not offered.

## How the pages work

- **One state.** Each page reads through the Agent's MCP tools: `passage.documents.status` and `passage.requests.list`. The one write is `passage.travel_signature.request`, sent by the e-form's Submit. A write carries the version the page last read and a request ID; if something else changed the App first, the page reads again and sends the same request once more, so the answer shown is the business one.
- **Addresses.** Every page has its own address (see the table in the [App README](../README.md#gui)) and the Host returns the site for any of them, so a reload, Back, Forward and a direct link open the same page in the same state. Choices that a page needs to redraw itself are in the address; nothing is kept in browser storage.
- **Changes from outside.** The pages read the App again every few seconds and when the window comes back into view, and redraw only when its version changed and nothing is being typed or confirmed. Results of Infra events therefore appear without a reload.
- **Refusals.** A business refusal is shown in the App's own words beside the control that caused it, and the page then shows the current state.
- **Checks.** [`../tests/browser.cjs`](../tests/browser.cjs) clicks through every page and control in a real browser on the dataset account, reads each result back over MCP, and fails on any script error or failed request.
