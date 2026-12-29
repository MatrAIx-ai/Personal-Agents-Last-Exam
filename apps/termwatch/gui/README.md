# Using the Termwatch browser

From the PALE repository root run `node apps/termwatch/scripts/demo.cjs` and open the access link. The [shared Host](../../../runtime/web/README.md) binds a single Agent connection to localhost. Its session token is removed from the address bar. The page uses local JavaScript, CSS and an original SVG favicon. Simulation content uses text nodes. The session exposes neither fixture files nor Infra tools.

| View | Try it |
| --- | --- |
| `#/changes` | Pick a city, then choose the language, field, review state or UTC dates. Through includes the entire last day. Apply or clear the filters and change the page size. |
| `#/items` | Search the header by QID, city or tracked label. The number of edits links to that city's feed. The star opens the private watch form. |
| `#/history?id=Q90` | Open a timestamp or diff. Current terms lists the last known value for each tracked term and links to its last writer. |
| `#/diff?id=2567952526` | Inspect the change, editor and mark. Move through selected item history. Choose Mark as patrolled and confirm or cancel. |
| `#/undo?id=2567952526` | Check the proposed inverse. Supply a reason, review the correction, then confirm or cancel. A stale preview requires a new review. |
| `#/watchlist` | Edit expiry or remove the watch. Choose Watch history to filter earlier settings, including expired ones. |

The example revision is in the full seed. With `--smoke` use `demo1`. The comparison stacks on a narrow screen. Right-to-left text uses bidirectional isolation. Appearance controls last for the current page session.

Previous and Next stay in place when you turn a page. The unavailable direction is dimmed at each end. Back and Forward restore your place in each list. When Current terms needs more room, scroll the table horizontally or focus it and use the arrow keys.

Saving a watch keeps the list in place and shows a dismissible message if you have scrolled. The tab keeps a separate undo reason for each revision until you cancel, save, reset the run or reload the page.

The [local language table](src/languages.js) pairs each code with its English name from [Wikidata’s term language list](https://www.wikidata.org/w/api.php?action=query&meta=wbcontentlanguages&wbclcontext=term&wbclprop=code%7Cname&uselang=en&format=json&formatversion=2), retrieved on 28 December 2026. It covers all 122 evaluation codes and the extra smoke code `de`. The browser’s locale data is a fallback for additional codes introduced by a peer. Opening a view makes no request to Wikidata.

Every modification has a separate confirmation. A newly opened confirmation starts on Cancel, disables the write button for 650 ms and ignores multi-click activations. Escape cancels before submission. After a lost reply, retrying sends the same request. You can also check the saved state instead. A confirmed undo replaces the spent preview in browser history. A restricted session reports the unavailable action.

The run clock changes only through Infra. Use Refresh after another client writes. The [ordered demonstration](../evidence/README.md) covers independent reads, cancellations, stale changes, double clicks, loss of a reply, access denial and exact expiry. No public website, login, notifications, management panel or other Apps are needed.
