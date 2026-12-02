# Belltower web pages

`index.html` and `src/app.js` are Belltower's business pages: the App's own navigation, forms and presentation of items and their revisions, follow rules, clippings, notifications, the reading record and settings. The shared public `runtime/web/client.js` provides the session, tool discovery and form primitives; `runtime/web/server.cjs` serves the page and forwards only the Agent's permitted tools. `src/view.js` is the compatible reviewer renderer. The declaration is `../contribution/gui.json` (`pale.web` extension).

From the repository root:

```sh
node apps/belltower/examples/web.cjs --runtime runtime                     # sandbox profile
node apps/belltower/examples/web.cjs --runtime runtime --profile scenario  # the restricted, Task-like policy
```

Open the access link it prints. The starter copies the package into a temporary registry and starts the Host on a fresh copy of the fixture; Ctrl+C removes the copy. Seeds, events and the clock stay on the separate Infra MCP interface: the pages have no such controls, and the Host refuses a management request from the page session.

What the page holds itself is only UI state: the section, the selected item and the revision on view, the news, clipping and notification filters, and unfinished form text. Every value shown is read through the tools; Refresh reads everything again. Times are shown in the account's zone; the browser's own clock and zone are never used. Opening an item never marks it as read: only the Mark as read button calls `reading.mark`, with the revision on the page.

How it reads: the pages follow the layout of a public news site such as GOV.UK's. On a computer the name and the sections run in a bar across the top; News is a list page, the filters beside the results, and an item opens as a page of its own with a way back to News. The news is grouped by day, and each item says in words where the reader stands with it (Unread, Updated since you read it, or Read, also marked by a dot) and whether its text is the original or revised (Revised · corrected, updated or retracted, with the revision number). An item opens like an article: what it is, the headline, who published it and where, when it was published and last changed; a correction or retraction notice with the publisher's note comes first, with "See what changed" (the earlier and the current text word by word, removed words struck through and added ones underlined) and "Read the earlier version"; the version history lists every revision, which one is shown and which ones were read. On a phone (760 px wide or less) a section opens on its list alone; a tap opens that record alone with a way back, and its actions stay at the bottom of the screen. Every page has an address (`#/news/<item>`, `#/clippings/<clipping>` and so on), so a reload, Back and Forward and a link return to the same page; the filters and the revision on view are kept for a reload of the tab. No record ID or internal code is shown on the page.

Writes keep the version observed when a form opened, so a concurrent change shows as a conflict; an unchanged resubmission reuses its request ID after a lost response; edits send only changed fields. Styles are an App-owned constructable stylesheet, because the Host's content policy allows no inline styles.

`../tests/web.browser.cjs` checks these pages in a real browser against the same run through MCP (see the package README).
