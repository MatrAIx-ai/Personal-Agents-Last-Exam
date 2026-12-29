# Posterloft pages

Plain ES modules, one stylesheet, no build step and no dependency. The Web Host serves this folder as it is; `contribution/gui.json` declares it.

| File | What it holds |
| :--- | :--- |
| `index.html` | The one document. Every address below returns it. |
| `src/app.js` | Session, shell (top bar with tabs and search, the conference line, and the status line and banner that stay at the top of the window) and the router: `/program`, `/paper`, `/agenda`, `/author`. |
| `src/api.js` | The only data path: `POST /api/call` on the Host's bridge. Adds `expected_version` and `request_id` to a write; a retry after a lost answer reuses the same `request_id`. |
| `src/pages/*.js` | One module per page. Each reads what it shows from the hub on every visit. |
| `src/time.js` | Prints the times the hub returns, in the edition's local time or UTC. Never reads the browser's zone. |
| `src/thumb.js` | Draws the placeholder for a poster from the paper's number, track and title. |
| `src/parts.js`, `src/dom.js` | Shared labels, tags, the star button, the form dialog, element helpers. |
| `style.css`, `favicon.svg` | Styling and the icon. |

Rules the modules follow, each checked in `tests/web.test.cjs` or `tests/browser.cjs`:

- **One state.** Nothing is kept in the browser except the address. `edition` and `tz` travel in the query string; so do the day, the open session, the detail switch, filters, the search and the export choice. Reload, back, forward and a direct visit give the same page.
- **Versions.** A page reads the version with its data and sends it with every write. If the hub has moved on, the write is refused and the banner offers a reload. On returning to the tab the page checks the version and reloads if it changed.
- **Policy.** `GET /api/tools` says which tools the profile allows. A control whose tool is not allowed, or that a cutoff or the paper's state rules out, is disabled with the reason next to it.
- **Text only.** Text from the hub goes into text nodes. There is no HTML sink, no inline script, no `style` attribute or `<style>` element (the Host's content policy allows none of them), no remote address and no browser storage. The time grid places its blocks through each element's style object, which that policy allows.
