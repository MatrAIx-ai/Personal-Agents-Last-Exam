# Tarnloop page

`index.html`, `src/app.js` and `style.css` are Tarnloop's business page. The shared `runtime/web/server.cjs` serves them and forwards only the Agent MCP tools the run's policy allows; the page has no management route. `src/view.js` is the plain reviewer renderer.

```sh
node runtime/web/server.cjs --app tarnloop --registry apps/tarnloop/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only policy. Seeds, events, clock and reset stay on the separate Infra MCP connection.

Views (the plan's six; Log and Activity share one screen):

- **Training log.** The activities of one month (it opens on the month of the App's clock) with filters for sport and month. Button: Add activity.
- **Activity**, beside the log. Everything the owner sees, then the **What others see** panel: who can see it, what that audience gets, each withheld field with its reason in words, the leaderboards it counts on, and every copy a companion holds. Buttons: Edit details, Change who sees it, Companions, Delete (the form shows what would be removed and how each joined challenge would change), Add comment, Remove comment.
- **People.** Follow requests first, then tags, followers, earlier requests and others. Buttons: Answer request (the form says which clubs are shared and how earlier requests ended), Remove follower, Accept tag, Decline tag or Take back.
- **Challenges.** One card per challenge under "Your challenges", "Open to join" and "Ended", with buttons to show one sport. Each card has progress and the leaderboard total; a note above says why they can differ. Buttons: Join (the form says what other participants will see), Leave.
- **Privacy settings.** Defaults for new activities, follow approval, hidden zones. Buttons: Change defaults, Change approval, Add zone, Remove zone. After a save the status line says how many activities now reach more people and how many fewer.
- **Notifications.** The in-App log, newest first.

How it behaves: times are shown in the account's time zone, which the status line names; a date and time typed in a form gets that zone's offset for that day. People, places and sports are shown by name. Each write opens a form that keeps the version read when it opened; if anything changed since, the form shows the conflict and saves nothing. An unchanged retry reuses its request ID, so a lost response cannot repeat an effect. A refused write stays in the form with its code. Buttons appear only for tools the policy allows. All text is rendered as text. The page keeps no business data of its own: Refresh reads the App again, so a change made by an event or by the clock shows after a refresh. Layout is in `style.css`, declared as the page's stylesheet in `contribution/gui.json` and loaded after the Host's shared one: a bar across the top with the views, the page actions and the account; a centred page; the log as a list with the chosen activity beside it; challenges as a grid of cards with sport buttons above. [`../evidence/layout/`](../evidence/layout/README.md) has the measured comparison with the original.

`tests/web.browser.cjs` checks all of this in Chromium against a separate Infra connection; with `--evidence` it also writes the screenshots indexed in `evidence/README.md`.
