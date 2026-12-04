# Tarnloop page

`index.html`, `src/app.js` and `style.css` are Tarnloop's business page. The shared `runtime/web/server.cjs` serves them and forwards only the Agent MCP tools the run's policy allows; the page has no management route. `src/view.js` is the plain reviewer renderer.

```sh
node runtime/web/server.cjs --app tarnloop --registry apps/tarnloop/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only policy. Seeds, events, clock and reset stay on the separate Infra MCP connection.

Pages, each with its own address after `#` (reload, back, forward and a pasted address work; an unknown address opens the log):

- **Training log** (`#/log`). A table with one row per activity of the chosen month (it opens on the month of the App's clock): sport, date, title, time, distance, climb, who sees it. Keywords search titles and route names; sport and month narrow the list. A row opens the activity.
- **Activity** (`#/activities/<id>`). The athlete's portrait, the title, the numbers large (distance, moving time, pace, elevation, heart rate), the route map when a route was recorded, then the **What others see** panel: who can see it, what that audience gets, each withheld field with its reason in words, the leaderboards it counts on, and every copy a companion holds. Buttons: Edit details, Change who sees it, Companions, Delete (the form shows what would be removed and how each joined challenge would change), Add comment, Remove comment.
- **People** (`#/people/<tab>`). The profile on top, then tabs: Requests, Followers, Tags, Earlier requests, Others you know, each person with a portrait; boxes on the right. Buttons: Answer request (the form says which clubs are shared and how earlier requests ended), Remove follower, Accept tag, Decline tag or Take back.
- **Challenges** (`#/challenges`). One card with a banner per challenge under "Your challenges", "Open to join" and "Ended", with buttons to show one sport. Each card has progress and the leaderboard total; a note above says why they can differ. Buttons: Join (the form says what other participants will see), Leave.
- **Privacy settings** (`#/privacy`). A menu on the left and two settings per row: new activities, hidden by default, follow requests, followers, hidden zones and one box per zone. Buttons: Change defaults, Change what is hidden, Change approval, Add zone, Remove zone. After a save the status line says how many activities now reach more people and how many fewer.
- **Notifications.** The bell in the top bar opens the latest six; "See all" opens the page (`#/notifications`) with the newest 25 and "Show older".

The top bar is on every page: the three main pages, Add activity, Refresh, the bell, and the account with Privacy settings.

Pictures: `public/pics/` holds a portrait per athlete, a map per route, a banner per challenge and a tile per sport, and `public/favicon.svg` is the page icon. They are SVG drawings written by `scripts/build-pictures.cjs` from the fixture (`--check` compares them), served by the Host as files (`pale.web.root` and `pale.web.icon` in `contribution/gui.json`). `public/pics/index.json` lists them, so a person or challenge that arrives by an event gets the neutral picture without a failed request.

How it behaves: times are shown in the account's time zone, which the status line names; a date and time typed in a form gets that zone's offset for that day. People, places and sports are shown by name. Each write opens a form that keeps the version read when it opened; if anything changed since, the form shows the conflict and saves nothing. An unchanged retry reuses its request ID, so a lost response cannot repeat an effect. A refused write stays in the form with its code. Buttons appear only for tools the policy allows. All text is rendered as text. The page keeps no business data of its own: Refresh reads the App again, so a change made by an event or by the clock shows after a refresh. Layout is in `style.css`, declared as the page's stylesheet in `contribution/gui.json` and loaded after the Host's shared one. [`../evidence/layout/`](../evidence/layout/README.md) has the measured comparison with the original.

`tests/web.browser.cjs` checks all of this in Chromium against a separate Infra connection; with `--evidence` it also writes the screenshots indexed in `evidence/README.md`.
