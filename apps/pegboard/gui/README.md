# Pegboard web pages

`index.html` and `src/app.js` are Pegboard's business pages: the App's own navigation, forms and presentation of the schedule, shifts and their eligibility, handoffs, time off, availability, hours, notifications and settings. The shared public `runtime/web/client.js` provides the session, tool discovery and form primitives; `runtime/web/server.cjs` serves the page and forwards only the Agent's permitted tools. `src/view.js` is the compatible reviewer renderer. The declaration is `../contribution/gui.json` (`pale.web` extension).

From the repository root:

```sh
node apps/pegboard/examples/web.cjs --runtime runtime                     # sandbox profile
node apps/pegboard/examples/web.cjs --runtime runtime --profile scenario  # the restricted, Task-like policy
```

Open the access link it prints. The starter copies the package into a temporary registry and starts the Host on a fresh copy of the fixture; Ctrl+C removes the copy. Seeds, events and the clock stay on the separate Infra MCP interface: the pages have no such controls, and the Host refuses a management request from the page session.

What the page holds itself is only UI state: the section, the week on view and which shifts it shows, the selected shift, handoff, time-off entry or notification, the notification filters and unfinished form text. Every value shown is read through the tools; Refresh reads everything again. The first week shown is that of the next shift of mine that has not ended, by the App's clock (each shift's `phase`). Shift times and days are shown in the workplace's zone, notification times in the account's; the browser's own clock and zone are never used.

How it reads: the schedule opens with my next shift and my hours against my cap, a strip of the week's seven days (which hold a shift of mine) and the shifts by day, each marked with its position's colour; a shift opens with its date, time, place and what I can do with it. A handoff shows where it stands as steps (asked, the coworker's answer, the manager's decision, changed hands) and, once closed, a banner that says who declined, denied, cancelled or let it expire, when, and that nothing changed hands, with a way to ask again while the shift is still mine. On a phone (760 px wide or less) a section opens on its list alone; a tap opens that record alone with a way back, and its actions stay at the bottom of the screen. No record ID or internal code is shown.

Writes keep the version observed when a form opened, so a concurrent change shows as a conflict; an unchanged resubmission reuses its request ID after a lost response; edits send only changed fields. Styles are an App-owned constructable stylesheet, because the Host's content policy allows no inline styles.

`../tests/web.browser.cjs` checks these pages in a real browser against the same run through MCP (see the package README).
