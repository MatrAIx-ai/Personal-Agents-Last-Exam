# Hushgrove GUI

One page (`index.html`) and one controller (`src/app.js`), declared in `contribution/gui.json` with the `pale.web` extension and served by the public Web Host, `runtime/web/server.cjs`. The audience is the consumer and a computer-use agent. Start it with `node apps/hushgrove/dev/serve.cjs` from the repository root.

## What it does

- Nine pages, each with its own hash route: status (`#/status`, `#/status/<item>`), verify identity (`#/verify`), profile (`#/profile`), data brokers (`#/brokers`, `#/brokers/<id>`), review and submit (`#/submit`), access and correction (`#/requests`, `#/requests/new`), authorized parties (`#/parties`), complaints (`#/complaints`, `#/complaints/new`) and notices (`#/notices`). `#/` opens the status page. A direct visit, a reload, back and forward return the same page.
- Every page reads the Agent tools through the Host's `/api/call` each time it opens. Every action is one Agent tool call. Nothing is kept in browser storage.
- A form sends the version the page read. If anything changed since, Hushgrove refuses the write with `stale_version` and the page says so. An unchanged retry reuses its request ID, so a lost reply does not repeat a change. Every message that asks for a reload has its own Reload button, which draws the page again from fresh reads and keeps what was typed; the browser's own reload would empty the forms.
- Errors appear on the page where they happen, in words, and change nothing.
- Dates are shown in the agency's time zone. Pages show brokers by name and identifiers by value, never raw IDs or status names.
- After the deletion request is submitted, the add form and Save sharing first list the brokers that will receive the identifier and say that sending it cannot be undone. The list follows the App's own sending rule on the same reads the write is checked against, and any change to the form closes it.
- What was typed into a form, and the registry's search, filters and unsaved ticks, stay when the page is drawn again after another write and when the person comes back to the page. This includes the brokers ticked to leave out on Review and submit and the identifiers ticked to answer a broker's request for information. They are kept in the tab's memory only. A new page starts at the top, and Back returns to where a page was left.
- Every page has the agency's frame in Hushgrove's own brand: a utility bar, the masthead with a search box for the registry, the navigation and a breadcrumb.

## Files and limits

`style.css` is the App's own stylesheet, and `public/` holds the invented logo and three step icons. The Host serves them from the extension's `root`, and they are under 2 KB in all. The Content Security Policy of the Host allows only same-origin scripts, styles and images, so the page uses no inline style.

The GUI shows no Infra operation and has no reviewer console. Broker answers, registry changes, agency decisions and authorized parties' requests arrive only as Infra events. A mobile layout, translated pages and the agency's information pages are out of scope.
