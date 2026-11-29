# Notify Web App

`index.html` and `src/app.js` own this App's interface. The shared `runtime/web/client.js` provides forms and the connection; `runtime/web/server.cjs` serves the page and forwards only permitted Agent MCP tools. `src/view.js` is the escaped reviewer renderer.

From the repository root:

```sh
node runtime/web/server.cjs --app notify --registry registry.notify.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only view.

## Product interface

- **Upcoming, Fired, Cancelled**: reminders by status, grouped under the phone's date, with their time, whether they need action, and the Calendar event they are anchored to; the selected one shows its details.
- **Lock screen**: a notification card for every feed item, newest first, with the sending App, arrival time, title, text, whether it arrived silently or was dismissed, and Mark read (or Read). A banner shows whether the phone is quiet now (focus or silence), and the heading counts unread items.
- **Actions**: New reminder (a fixed time, or all four calendar fields), Edit and Cancel while a reminder is upcoming. Edit leaves the time empty, so changing only the text keeps the exact fire time and any Calendar anchor; a new time is entered to the minute.

Focus windows, silence and dismissal are user actions applied as Infra events. The Host connects as the Agent, so the page shows them but cannot change them. Only committed data comes from MCP; navigation and unfinished form text are transient UI state.

Notify's styles are in `src/app.js` as a constructed stylesheet, because the Host serves only `index.html` and `app.js` under a `style-src 'self'` policy. The same file names the sidebar footer after the phone's time zone and words the cancel confirmation; the shared Host is unchanged.
