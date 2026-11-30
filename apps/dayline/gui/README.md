# Dayline web page

`index.html` and `src/app.js` are Dayline's business page for the public Web Host (`runtime/web/server.cjs`). The controller owns the views (front pages as story cards, story groups, search, the reader, reading list, history and outlets), action labels and record presentation. It imports only `el` from the shared `runtime/web/client.js`. Its layout follows a news reader's: a header with the search box and section tabs, story cards that group each story's editions, and a reading pane (beside the page on desktop, in the same column on phones). Its CSS is a constructed stylesheet (`document.adoptedStyleSheets`) layered over the shared `/shared/style.css`: the Host's content policy refuses `style` attributes and `<style>` elements, and the page uses neither. `src/view.js` remains the compatible reviewer renderer.

Every record comes from Dayline's Agent tools through the Host. Navigation uses hash routes (`#/front/<id>`, `#/story/<id>/<edition>`, `#/edition/<id>`, `#/search/<words>`, `#/saved`, `#/history`, `#/outlets`), because the Host refuses query strings. `#app[data-renders]` counts completed renders, so a browser test can tell when a navigation or write has finished.

Start it with `node apps/dayline/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
