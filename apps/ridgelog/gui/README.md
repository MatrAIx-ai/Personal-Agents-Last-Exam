# Ridgelog web page

`index.html` and `src/app.js` are Ridgelog's business page for the public Web Host (`runtime/web/server.cjs`). `favicon.svg` is the page's icon, an original drawing of Ridgelog's mark, declared as `icon` in `contribution/gui.json` and served by the Host at `/favicon.svg`. The controller owns the views, action labels, forms and record presentation. It imports only `el` from the shared `runtime/web/client.js`.

Each page follows the product a hiker would use for that job, with Ridgelog's own name, mark and colours:
- **Explore and the trail page:** a one-row header, two photographs and a route sketch under the tabs, its elevation profile (a chart), stats with "Along the trail" beside them, segments, Getting there and permits, an alerts chip with its dialog, and Conditions (alerts, then three cards) and Reports tabs (AllTrails).
- **Current conditions:** the area's band, alert locations with a schematic map, and alerts grouped by type with their versions (NPS).
- **Permits and the lottery:** the permit page with its Available Permits panel and calendar, Fees & Cancellations, the reservation page, My permits with Modify and Cancel, and the lottery's Important Dates (Recreation.gov).
- **Lists, planned hikes and notices:** Ridgelog's own pages for these.

**Pictures.** Ridgelog's tools return no photographs and no coordinates. The page's pictures are real photographs from Wikimedia Commons, collected by `dev/collect-pictures.cjs` into `public/img/` (JPEG, 800×400) and served by the Host from `public` (`"root"` in `contribution/gui.json`) at `/img/…`. They are not photographs of Ridgelog's places, which are invented: each stands in for the kind of place its record describes, and its alt text says so ("Photograph standing in for …"):
- `trail/` and `view/`: two different photographs for each trail, in its gallery; `trail/` is also on its Explore card and list row;
- `place/`: one for each area and each overnight zone, for the permit pages' band of three and Current Conditions;
- `credits.json`: each file's Commons page, author, licence and collection date; the **Picture credits** page (`#/credits`, linked in the footer of every page) lists them, with each licence as a link, and every external link opens in a new tab with `rel="noopener noreferrer"`. Files under CC BY-SA must be shared alike if reused, which the page says;
- `index.json`: which files exist.

People have no picture: trip-report authors and the account holder are shown by initials. A record the files do not cover (a Task's own catalog) shows no picture, and a failed picture request hides the image instead of leaving a broken one. Three charts stay on `<canvas>` because they are made from the records, not pictures: the trail's elevation profile, its route sketch and Current Conditions' map of the segments today's alerts cover (laid out from the junctions they join and their lengths, not to scale). `dev/check-pictures.cjs` checks the files, credits and licences; `LICENSE` says the photographs keep their own licences.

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
- `#/credits` (Picture credits)

**Render signals.** `#app[data-renders]` counts completed renders and `aria-busy` marks work in progress, so a browser test can tell when a navigation or write has finished. A refused write does not re-render: `#status[data-code]` carries Ridgelog's code. While a page is read, the section is already highlighted (the navigation is drawn from the page's own list), the status line says "Loading…", and `#page` holds `[data-loading]` when moving to another page or carries `data-stale` while the same page is re-read; a page that cannot be read shows `[data-load-error]` with Retry. A view stages its page, and the page is shown only if no newer navigation has started meanwhile. While idle the page asks Ridgelog every 3 s, and on window focus, whether the run changed (one `ridgelog.notices.list` with `limit: 1`, whose version is compared with the page's); a change redraws the page in place (`refresh({background: true})`), keeping scroll, focus and open disclosures, and counts in `#app[data-redraws]` rather than `data-renders`. A failed check sets `#status[data-code=recheck_failed]`. Reads (not writes) that time out or find Ridgelog busy are sent twice more before they fail.

Start it with `node apps/ridgelog/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
