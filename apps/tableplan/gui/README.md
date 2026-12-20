# Customer GUI

Launched by the public Web Host using `contribution/gui.json`. Customer workflows are menu selection, private gathering/candidate editing, quote comparison and confirmation, order list/detail, amendments, cancellation and notices. `gui/src/app.js` owns the UI and styles; the shared runtime is unchanged. Each page has its own address (`#/menu`, `#/occasions`, `#/quotes`, `#/orders`, `#/orders/<id>`, `#/notices`), so reload, Back/Forward and a direct visit return the same page.

The default menu opens on six category cards. Catering menu lists the separate merchant catalogue. Nine locally served Wikimedia Commons photographs have [credits](public/credits.js) in the footer and [source records](../contribution/dataset.json). Run `node apps/tableplan/scripts/build-pictures.cjs` to verify the published bytes and attribution. Photo licences are separate from the code licence.

All calls go through the fixed Agent MCP bridge. The GUI has no Infra routes or hidden merchant controls. All untrusted text uses DOM text nodes. Page refresh retrieves persisted App state. The implementation has browser workflow checks and a measured layout comparison with the reference product; see `../evidence/README.md`.
