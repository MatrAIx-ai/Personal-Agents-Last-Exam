# Ridgelog web page

`index.html` and `src/app.js` are Ridgelog's business page for the public Web Host (`runtime/web/server.cjs`). The controller owns the views, action labels, forms and record presentation. It imports only `el` from the shared `runtime/web/client.js`.

Each page follows the product a hiker would use for that job, with Ridgelog's own name, mark and colours:
- **Explore and the trail page:** a one-row header, a drawn band of an illustration, the elevation profile and a route sketch under the tabs, stats with "Along the trail" beside them, segments, Getting there and permits, an alerts chip with its dialog, and Conditions (alerts, then three cards) and Reports tabs (AllTrails).
- **Current conditions:** the area's band, alert locations with a schematic map, and alerts grouped by type with their versions (NPS).
- **Permits and the lottery:** the permit page with its Available Permits panel and calendar, Fees & Cancellations, the reservation page, My permits with Modify and Cancel, and the lottery's Important Dates (Recreation.gov).
- **Lists, planned hikes and notices:** Ridgelog's own pages for these.

**Drawn pictures.** Ridgelog's tools return no photographs and no coordinates, so the pictures are drawn on `<canvas>` from the records, the same on every load: the illustration's near ridge is the trail's elevation profile, and the maps lay segments out from the junctions they join and their lengths (not to scale). Canvas text holds names, miles and feet only.

Every time is formatted in the account's zone, America/Los_Angeles (`ACCOUNT_ZONE` in `src/app.js`, from `data/evaluation/dataset.json`), never in the record's own offset or the browser's zone. Its CSS is a constructed stylesheet (`document.adoptedStyleSheets`) layered over the shared `/shared/style.css`. The Host's content policy refuses `style` attributes and `<style>` elements, and the page uses neither. `src/view.js` remains the compatible reviewer renderer.

Every record comes from Ridgelog's Agent tools through the Host; the page never calls Infra and keeps no records between renders. A render reads only the places its page names (`resolve` in `src/app.js`: a trail per named segment of another trail, found with `trails.search` by segment; trailhead and zone names from one `areas.get`), and sends each read once (`read`).

**Routes.** Navigation uses hash routes, because the Host refuses query strings:
- `#/explore/<words>`
- `#/trail/<id>/<tab>`
- `#/alerts/<area>`
- `#/report/new/<trail>` and `#/report/<id>/edit`
- `#/lists`
- `#/plans`, `#/plan/new/<trail>` and `#/plan/<id>/edit`
- `#/permit-type/<id>/<tab>/<month>`
- `#/book/<permit>`
- `#/permits` and `#/permit/<id>/modify|cancel`
- `#/lottery`
- `#/notices`

**Render signals.** `#app[data-renders]` counts completed renders and `aria-busy` marks work in progress, so a browser test can tell when a navigation or write has finished. A refused write does not re-render: `#status[data-code]` carries Ridgelog's code. While a page is read, the section is already highlighted (the navigation is drawn from the page's own list), the status line says "Loading…", and `#page` holds `[data-loading]` when moving to another page or carries `data-stale` while the same page is re-read; a page that cannot be read shows `[data-load-error]` with Retry. A view stages its page, and the page is shown only if no newer navigation has started meanwhile.

Start it with `node apps/ridgelog/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
