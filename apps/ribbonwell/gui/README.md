# Ribbonwell page

`index.html`, `src/app.js` and `style.css` are Ribbonwell's business page. The shared `runtime/web/server.cjs` serves them and forwards only the Agent MCP tools the run's policy allows; the page has no management route. `src/view.js` is the plain reviewer renderer.

```sh
node runtime/web/server.cjs --app ribbonwell --registry apps/ribbonwell/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only policy. Seeds, events, clock and reset stay on the separate Infra MCP connection.

Layout is in `style.css`, declared as the page's stylesheet in `contribution/gui.json` and loaded after the Host's shared one. The page is shaped like the family wish-list site it follows: a tall bar across the top with the sections, a search box for members, Refresh and the account; a left column that lists people, groups or exchanges; and the page itself as a banner, a toolbar and rows. [`../evidence/layout/`](../evidence/layout/README.md) has the measured comparison with the original.

Pages, each with its own address (reload, back, forward and a pasted link return the same page):

| Address | Page |
| :--- | :--- |
| `#/home` | **Groups.** Each group with its members, their lists and occasions; first, what is coming up in the next four months (birthdays and exchange dates). |
| `#/lists/<list>` | **A wish list.** One row per item: stars for how much it is wanted, name, variant, shop (by name, as plain text; the page shows no product address and links to no outside page), note, price, a badge and the buttons. On the member's own list the badge says claims are hidden and no claim is shown; on other lists it reads Reserved, Purchased or how many are left, with who is giving. A row the member holds is tinted. Controls: Add item, Set occasion, Show removed items, sort by, Edit, Remove, Put back, Reserve (only while something is left). |
| `#/claims` | **My shopping.** The member's claims in four bands (to buy, bought, lapsed holds, released), each with who it is for, the price, the shop, the hold date, the exchange it is a gift for and what the owner changed since. Buttons: Edit, Mark purchased or Back to reserved, Release. |
| `#/exchanges/<exchange>` | **A gift exchange.** Status, dates, budget, who takes part, who must not draw each other, the member's own giftee and, for the organizer, in words why a draw is or is not ready. Buttons: Join or Leave, Edit exchange, Draw names (off, pointing to the reason, while the draw cannot run). |
| `#/exchanges/new/<group>` | **Start a gift exchange.** A page form in two numbered steps: the exchange (dollars, date pickers) and the exclusions, chosen by name. A join-by date that is not later than now is refused before anything is sent. |
| `#/notifications` | **Notifications.** The in-App log, newest first. |

Controls of the bar: the four sections and the bell; "find a member by name", which opens that person's list or says that nobody matches; Refresh; and the account name, which opens a panel from the right with the App time and links to the member's own pages.

Pictures are drawn by the page and not loaded: line icons, an initials avatar in one of eight colors for each person, and stars. The App ships no image files.

How it behaves: the controller uses its own small transport over the Host's `/session`, `/api/tools` and `/api/call`, because Ribbonwell's records are not one collection keyed by `id`. Each edit keeps the version the page was read at; if anything changed since, the form shows the conflict and saves nothing. A form that adds a new record (Add item, New exchange, Reserve, Join) is sent with the version read when Save is pressed, and after a refusal for a change in between the next Save is a new request. An unchanged retry reuses its request ID and version, so a lost response cannot repeat an effect. A sentence about one field stands under that field; a result or a problem is also shown at the foot of the window, a problem with Try again. A second press on the same spot moments after the first does nothing when a dialog or the page changed in between. Back, forward, Refresh and a save keep the scroll position; a page opened anew starts at its top and its heading gets the keyboard. Buttons appear only for tools the policy allows. All text is rendered as text. The page keeps no business data of its own: Refresh reads the App again. Layout uses the Host's shared stylesheet.

Times are shown in one zone, America/New_York, which the status line names; a date and time typed in a form gets that zone's offset for that day. People, exchanges and changed fields are shown by name, never by ID.

`tests/web.browser.cjs` checks all of this in Chromium against a separate Infra connection; with `--evidence` it also writes the screenshots indexed in `evidence/README.md`.
