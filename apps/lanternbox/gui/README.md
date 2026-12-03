# Lanternbox page

`index.html`, `src/app.js` and `style.css` are Lanternbox's business page. The shared `runtime/web/server.cjs` serves them and forwards only the Agent MCP tools the run's policy allows; the page has no management route. `src/view.js` is the plain reviewer renderer.

```sh
node runtime/web/server.cjs --app lanternbox --registry apps/lanternbox/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only policy. Seeds, events, clock and reset stay on the separate Infra MCP connection.

Layout is in `style.css`, declared as the page's stylesheet in `contribution/gui.json` and loaded after the Host's shared one. The page is shaped like the streaming site it follows: a dark page, one bar across the top with the sections, search, Refresh and who is watching, a billboard, and the catalog as rails of posters. [`../evidence/layout/`](../evidence/layout/README.md) has the measured comparison with the original.

Pages, each with its own address (reload, back, forward and a pasted link return the same page):

| Address | Page |
| :--- | :--- |
| `#/browse` | **Home.** A billboard for the first title, then the catalog as one rail per genre, with arrows. The search box and the filters for kind and availability are kept in the address (`?q=`, `kind=`, `availability=`). “Viewing as” chooses the profile: the catalog then leaves out what that profile may not see. |
| `#/title/<title>` | **A title.** The billboard with Add to watchlist or Remove from watchlist, the facts, that profile's progress and next episode, and each season as a rail of episode cards. For a film and for each episode: Mark watched, Set position (minutes:seconds) and Back to start. The catalog follows as "More to Watch". |
| `#/profiles/<profile>` | **Profiles.** A tile per profile and New profile; under them the chosen profile with its settings, what is stored for it, its watchlist, what it has in progress and its viewing history. Buttons: Edit profile, Delete profile (the form states how many viewings, progress rows and list entries go with it), Remove on a list entry, Hide or Unhide on a viewing. |
| `#/account` | **Plan and billing.** Status, plan, `paid_through`, pending change and next charge; the three plans with whether a move is possible now and why not; devices; recent charges. Buttons: Move to a plan, Cancel plan, Undo pending change, Sign out. |
| `#/notifications` | **Notifications.** The in-App log, newest first. |

Pictures are drawn by the page and not loaded: a poster for every title and a still for every episode, made as inline SVG from the title's own name and genre, and a face tile for every profile. The App ships no image files and uses no real artwork.

How it behaves: the controller uses its own small transport over the Host's `/session`, `/api/tools` and `/api/call`, because Lanternbox's records are not one collection keyed by `id`. Each write opens a form that keeps the version read when it opened; if anything changed since, the form shows the conflict and saves nothing. An unchanged retry reuses its request ID, so a lost response cannot repeat an effect. A refused write stays in the form with its code. Buttons appear only for tools the policy allows. All text is rendered as text. The page keeps no business data of its own: Refresh reads the App again, so a change made by an event or by the clock shows after a refresh. Where the page is comes from the address; the only thing kept for the session is who is watching.

What a person reads: times in New York time ("Nov 14, 2026, 8:55 PM"), a position as minutes:seconds, a charge as "Paid" or "Failed (card declined)" with the plan's name, a notice by its label, and the reason a plan move is not possible in words. The stored values keep their own formats.

`tests/web.browser.cjs` checks all of this in Chromium against a separate Infra connection. With `--evidence` the same run writes the screenshots indexed in [`../evidence/README.md`](../evidence/README.md).
