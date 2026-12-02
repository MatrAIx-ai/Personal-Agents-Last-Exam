# Rainshadow web pages

`index.html` and `src/app.js` are Rainshadow's business pages: the App's own navigation, forms and presentation of places, forecasts, alert threads, watches, notices and settings. The shared public `runtime/web/client.js` provides the session, tool discovery and form primitives; `runtime/web/server.cjs` serves the page and forwards only the Agent's permitted tools. `src/view.js` is the compatible reviewer renderer. The declaration is `../contribution/gui.json` (`pale.web` extension).

From the repository root:

```sh
node apps/rainshadow/examples/web.cjs --runtime runtime                     # sandbox profile
node apps/rainshadow/examples/web.cjs --runtime runtime --profile scenario  # the restricted, Task-like policy
```

Open the access link it prints. The starter copies the package into a temporary registry and starts the Host on a fresh copy of the fixture; Ctrl+C removes the copy. Seeds, events and the clock stay on the separate Infra MCP interface: the pages have no such controls, and the Host refuses a management request from the page session.

What the page holds itself is only UI state: the section, the selected item, the chosen forecast source and issuance, the notice filters and unfinished form text. Every value shown is read through the tools; Refresh reads everything again. Times are shown in the zone of the place they belong to (or the account's zone for notices); the browser's own clock and zone are never used.

How it reads: the pages follow the layout of the reference products' pages. On a computer a banner and a menu bar run across the top. A place page puts the forecast source and the hazards in effect first, with when and where they apply, then current conditions and the days as tiles with an icon, the high and low and the chances of precipitation, then two columns: the detailed forecast, the next 24 hours as a chart and links to the place's other pages, beside the other saved places, "About this forecast", air quality on the U.S. AQI scale and the watches here. A place also has an hourly weather graph page (48 hours, the elements chosen with check boxes, Back and Forward 2 days) and an air-quality forecast page (today's index on a dial, then the days in their category colours). Charts and icons are drawn on `<canvas>` (the declaration keeps SVG disabled), with the tables folded under them. Records are named by their content (a watch by its label and window, an issuance by when it was issued), never by ID. On a phone each section is a list, a tap opens one record with a way back, a place's days are a row of tiles that scrolls sideways, and the main action stays at the bottom of the screen. `../evidence/layout/` measures these layouts against the reference products' live pages.

Writes keep the version observed when a form opened, so a concurrent change shows as a conflict; an unchanged resubmission reuses its request ID after a lost response; edits send only changed fields. Styles are an App-owned constructable stylesheet, because the Host's content policy allows no inline styles.

`../tests/web.browser.cjs` checks these pages in a real browser against the same run through MCP (see the package README).
