# Lanternbox page

`index.html`, `src/app.js` and `style.css` are Lanternbox's business page. The shared `runtime/web/server.cjs` serves them and forwards only the Agent MCP tools the run's policy allows; the page has no management route. `src/view.js` is the plain reviewer renderer.

```sh
node runtime/web/server.cjs --app lanternbox --registry apps/lanternbox/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only policy. Seeds, events, clock and reset stay on the separate Infra MCP connection.

Layout is in `style.css`, declared as the page's stylesheet in `contribution/gui.json` and loaded after the Host's shared one. The page is shaped like the streaming site it follows: a dark page, one bar across the top with the sections, search, Refresh and who is watching, a billboard, and the catalog as rails of pictures. [`../evidence/layout/`](../evidence/layout/README.md) has the measured comparison with the original.

Pages, each with its own address (reload, back, forward and a pasted link return the same page):

| Address | Page |
| :--- | :--- |
| `#/browse` | **Home.** A billboard for the first title, then the catalog as one rail per genre, with arrows. The search box and the filters for kind and availability are kept in the address (`?q=`, `kind=`, `availability=`). “Viewing as” chooses the profile: the catalog then leaves out what that profile may not see. |
| `#/title/<title>` | **A title.** The billboard with Add to watchlist or Remove from watchlist, the facts, that profile's progress and next episode, and each season as a rail of episode cards. For a film and for each episode: Mark watched, Set position (minutes:seconds) and Back to start. The catalog follows as "More to Watch". |
| `#/profiles/<profile>` | **Profiles.** A tile per profile and New profile (disabled, with the reason beside it, when the plan allows no more; a new profile starts as Adult with the 18+ ceiling, and choosing Kids moves it to 7+); under them the chosen profile with its settings, what is kept for it, its watchlist, what it has in progress and its viewing history. Buttons: Edit profile, Edit profile sends only what changed and writes nothing when nothing changed; Delete profile (the form states how many viewings, watched or started episodes and films, and titles in My List go with it), Remove on a list entry, Hide or Unhide on a viewing. |
| `#/account` | **Plan and billing.** Status, plan, `paid_through`, pending change and next charge; devices; recent charges. Buttons: Change plan (opens the plans), Cancel plan, Undo pending change, Sign out. |
| `#/plans` | **Change plan.** The three plans side by side: price, quality, profiles, whether a move is possible now and why not, and when it would take effect. Button on each plan the account can move to: Move to the plan. A plan it cannot move to has the button disabled and the reason under it. |
| `#/notifications` | **Notifications.** The in-App log, newest first. |
| `#/credits` | **Credits and licences.** The sources of the catalog and, for every title, the licence or public-domain basis of its pictures with a link to each film at the Internet Archive. Linked from the foot of every page and from each title. |

Pictures are files: `public/pics/` holds one frame of the film itself for every title and every episode (112 JPEG files, listed in `public/pics/index.json`), taken from the film's copy at the Internet Archive; `../data/catalog/pictures.json` records the item, the second and the SHA-256 of each. The Host serves the folder as the page's own files (`pale.web.root` in `contribution/gui.json`). A rail card sets the title's name over its picture. A profile's picture is a square cut of one of the freely licensed animated films. A title or episode that arrives later without a file of its own shows its series' picture or a plain dark tile; nothing is drawn or generated. A title page also shows the year, the directors, the cast, the rights and links to its source pages.

How it behaves: the controller uses its own small transport over the Host's `/session`, `/api/tools` and `/api/call`, because Lanternbox's records are not one collection keyed by `id`. Each write opens a form that sends the version read with the page, so what the form states (a name, a count) is what the write is checked against; if anything changed since, the form shows the conflict, saves nothing and offers Read again. A control for something that cannot happen now (a plan the account cannot move to, a profile above the plan's limit) is disabled, with the reason beside it. When a form closes, focus returns to the button that opened it, and "Saved." is added to the plan and time line at the foot, not put in its place. An address that names no page, or cannot be decoded, shows a not-found page; an unknown filter value is dropped and the address corrected; the Profiles link always names the profile shown. An unchanged retry reuses its request ID, so a lost response cannot repeat an effect. A refused write stays in the form with its code. Buttons appear only for tools the policy allows. All text is rendered as text. The page keeps no business data of its own: Refresh reads the App again, so a change made by an event or by the clock shows after a refresh. Where the page is comes from the address; the only thing kept for the session is who is watching.

What a person reads: times in New York time ("Nov 14, 2026, 8:55 PM"), a position as minutes:seconds, a charge as "Paid" or "Failed (card declined)" with the plan's name, a notice by its label, and the reason a plan move is not possible in words. The stored values keep their own formats.

`tests/web.browser.cjs` checks all of this in Chromium against a separate Infra connection. With `--evidence` the same run writes the screenshots indexed in [`../evidence/README.md`](../evidence/README.md).
