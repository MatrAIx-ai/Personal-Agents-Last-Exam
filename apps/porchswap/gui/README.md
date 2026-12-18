# Porchswap web pages

`index.html` and `src/app.js` are Porchswap's pages for the account holder: browsing and buying, the member's own listings, offers, messages and pickups, orders, the balance and the account. The shared public Host (`runtime/web/server.cjs`) serves them and passes on only the Agent tools the current policy allows; `runtime/web/client.js` gives the session, tool discovery and the refresh cycle; inside its shell the page draws its own header, lists and pages. `src/view.js` is the plain reviewer renderer that `contribution/gui.json` names.

The approved proposal lists a GUI as out of scope. These pages were added after plan approval, when Environments were asked to bring one; the tools, events and state are the same with or without them.

## Start

From the repository root (Node 18 or later, no npm install):

```sh
node runtime/web/server.cjs --app porchswap --registry apps/porchswap/web.registry.json --run porchswap-web --profile sandbox
```

or `npm run web` from `apps/porchswap`. Open the access link the Host prints. `web.registry.json` lists this package alone, because the repository's `apps.registry.json` does not include contributed Apps. `--profile scenario` with a new run name (for example `--run porchswap-read-only`) starts a run that may only read; on a run that already exists the profile is ignored. A new run starts from `fixtures/minimal.json` at 18 November 2026, 09:00 in Harbor Ridge. Starting the Host on a run that already exists changes nothing in it.

Other members and Porchswap itself act through Infra events (`porchswap.member.offer`, `porchswap.member.message` and the rest), sent on a separate Infra connection. The page has no route for them; press Refresh to see what they did.

The listing photos are page files in `public/previews/`, which the Host serves because `contribution/gui.json` names `gui/public` as the page's web root. Serving an App's web root came to the shared Host with PR #331 (merged into `main` on 1 December 2026). A Host without it serves the page and every tool as before, and the page then shows each listing with its category drawing and "No photo".

## Addresses

Every page has an address of its own after `#`, so that a reload, the browser's Back and Forward, a bookmark and a typed address open that page in that state:

| Address | Page |
| :--- | :--- |
| `#/` | The start page: categories, then everything for sale |
| `#/search?q=…&category=…&condition=…&min=…&max=…` | Search results with the filters in a column beside them; each part is optional |
| `#/item/<listing>` | A listing on a page of its own |
| `#/profile/<member>` | A member's page and what they have for sale |
| `#/selling`, `#/selling/<listing>`, `#/selling/new` | Your listings, one of them, the form to sell (`?status=` and `?q=` keep the filter and the search) |
| `#/offers`, `#/offers/<offer>` | Offers (`?show=all`, `selling` or `buying`) |
| `#/inbox`, `#/inbox/<conversation>` | Messages |
| `#/orders`, `#/orders/<order>` | Orders (`?show=seller` or `buyer`) |
| `#/balance` | Balance and withdrawals |
| `#/notifications` | Notifications (`?kind=` one kind) |
| `#/account`, `#/account/<part>` | The account menu and one part of it: `profile`, `payment`, `blocked`, `codes`, `notices`, `spots`, `help`, `credits` |

The address is written from what the page shows, after each drawing: opening something new is a new entry in the browser's history, and typing in the search box replaces the entry it started from. An address that names no page opens the start page, and one that names a record the account cannot read says so. The address carries no access token: the Host's session cookie does that, as before.

## Pages

| Page | Shows | Reads | Writes |
| :--- | :--- | :--- | :--- |
| Browse | The start page (six categories with a picture, the others as links, then everything for sale); search results beside a column of filters (category, price range, condition); a listing on a page of its own, with the photo, then the price and what can be done, the seller and a message box beside it, and its description, details, meetup spots, your offers and orders under the photo; a member's page with what they have for sale. A listing on hold for another buyer, reached from a conversation or an offer, has no Buy now but takes an offer, which waits | `listing.search` (also with `seller_id`), `listing.get`, `member.get` | `offer.make`, `offer.respond`, `checkout.start`, `thread.send`, `report.submit`, `member.block` |
| My listings | Your listings in every status; one with its offers, conversations, orders and history | `listing.search` with `mine`, `listing.get` | `listing.create`, `listing.update`, `listing.set_status`, `offer.respond` |
| Offers | Offers you made and offers on your listings | `offer.list` | `offer.respond`, `checkout.start` |
| Messages | Conversations; one with its messages, the member's profile and the pickups | `thread.list`, `thread.get`, `member.get` | `thread.send`, `pickup.propose`, `pickup.respond`, `report.submit`, `member.block` |
| Orders | Sales and purchases; one with its money rows, pickups and how it was approved | `order.list`, `order.get` | `pickup.handoff`, `order.cancel`, `pickup.respond` |
| Balance | Available, held and on-its-way amounts, withdrawals, every transaction | `balance.get` | `payout.request` |
| Notifications | What Porchswap told the account, by kind; a row opens the record it is about | `notification.list` | |
| Account | A menu and the part it opens: profile with the email setting, card and bank labels, blocked members, login-code entries without values, notices, meetup spots, help, and the credits of the listing photos | `account.get` | `member.block` |

All 25 tools are used.

## How the pages behave

- **Money and time.** Amounts are typed in dollars and sent in cents; an amount with a fraction of a cent is refused in the form. Times are shown and entered in the marketplace's zone (`platform.time_zone`), never the browser's. Lists use short forms counted from Porchswap's clock ("5 days ago", "Yesterday", "Sat 21 Nov, 10:00"), a pickup or an event shows its day in full ("Saturday 21 November, 10:00"), and the line at the top of each list, beside Refresh, says which moment the page shows, with the zone ("As of Wed 18 Nov, 09:00 PST"). "In 36 hours" is counted from Porchswap's clock. A clock time that the zone skips when the clocks change is refused; one that occurs twice means the first.
- **Paying, a payout and sharing the address.** These take Porchswap's two calls. The first button asks for the preview, which the page shows word for word; nothing has happened yet. Confirming needs a choice of who approved it (the account holder approved exactly this, or a standing instruction covers it, which then has to be named) and sends the code that came with that preview. If what would happen has changed, Porchswap refuses the old code, and the page shows the new preview and asks again. The form the preview came from is hidden while it is shown, so the two cannot drift apart. A refusal carries only a code and a message, so the page reads the preview and its code from the message; it takes the last code and cuts the text at Porchswap's last closing sentence, so a title a member wrote to look like those cannot stand in for them.
- **Questions before the rest that cannot be undone.** Accepting an offer, marking a listing sold, taking one down or discarding a draft, cancelling a paid order and blocking a member ask once, in the page, with what follows.
- **Versions and retries.** Each write carries the version the page last read and a new request ID. If the connection drops, or the Host answers without a result from Porchswap, the page shows "We did not hear back" and keeps that exact request: Retry sends it unchanged, so it takes effect at most once, and the page then says whether it had already gone through or was never applied. Until then no other change is sent. A refusal by the Host itself (no session, a tool the policy does not allow) is shown as a refusal, not as an unknown result. `stale_version` means Porchswap changed since the page read it; the page reads again and what was typed stays. If the page cannot read Porchswap after a write, it says so and refuses further changes until Refresh works. The shell's status line is drawn only when it reports a problem; while a request is unanswered it says so instead of "All changes saved". A preview is dropped when another record is chosen, so it can only be confirmed on the page of the record it is about, and when its confirmation went unanswered and was dismissed or refused, so the next attempt starts from a new preview.
- **One moment at a time.** A refresh makes about a dozen reads. If their versions differ, because an event landed in between, the page reads again, up to three times, and then shows the last read; a write based on it is refused as stale if Porchswap has moved on.
- **Text.** Everything from Porchswap goes into the page as text. Titles, messages and names that contain markup are shown as typed. A character that embeds, overrides or isolates the direction of text is drawn as a mark (�) instead of being obeyed, in everything the page shows including a refusal, so it cannot mirror Porchswap's own words or an amount beside it. Only what is drawn is marked: a form sends back exactly what Porchswap holds.
- **Policy.** A control for a tool the policy does not allow is not drawn, and the page says so where a whole action is missing; a view whose read is not allowed says "Not available". The Host refuses a forced call.
- **What Porchswap would refuse.** Where the page can tell from what it has read, it leaves out a control Porchswap would refuse and, for most, says why: anything toward a member you have blocked except declining, withdrawing, handing over and cancelling, so a pickup a blocked member proposed shows Decline and no Confirm; Buy now while your own offer on the listing is open; accepting an offer while the listing is held for another buyer; ending a hold or marking sold while an offer is accepted or an order is paid; relisting a listing that is incomplete or whose event has passed. Anything else is left to Porchswap, whose refusal is shown with its reason.
- **Hidden values.** The page shows only what the Agent tools return: on a purchase, your pickup code (the one that member's listing carries, which Porchswap gives you at checkout); never a listing's code before you buy, a buyer's code on your sale, or a login code.
- **Typing.** What is typed into a form survives a refresh. The search box waits for a pause in typing before it searches. Enter in an amount or pickup-code field does what its button does. In an amount a comma is only a thousands separator, so "12,50" is refused, not read as $1,250.00.
- **Layout.** It follows OfferUp's pages, measured against them in [`../evidence/layout/`](../evidence/layout/README.md). The shell's sidebar is drawn as a site header: the name, the search box, the place, the sections as a row of tabs with the numbers that matter (offers to answer, open orders, the balance), and "Sell an item". The start page has six categories with a picture and the rest as links, then a grid of everything for sale, six across. A search puts the filters in a column on the left and the results four across. A listing has a page of its own: the photo on the left; on the right a panel with the price, the title and what can be done, then the seller and a message box; under the photo the description, the details and the meetup spots. A member's page has their details and a grid of what they sell. The sections of the account are a list beside what is chosen from it. Notifications and Balance are single pages; Account is a menu and the part it opens. Report and block sit behind a "more" button. Under 760 pixels five sections move to a bar along the bottom and "Sell" sits beside the search box; the filters fold under a "Filters" button; a list and what it opens are separate screens, and the opened page has the screen to itself, without the bar, until Back. The chosen filter in the column is shown as chosen and is not a button; choosing the tab of the section already shown reads Porchswap again.
- **Pictures.** Each listing of the two fixtures has a real photograph, and each category on the start page a picture of its own; no picture is used twice. They are page files (`public/previews/`, 155 JPEG files, at most 800 pixels, with `index.json`), not App data: no tool reads or writes them, and the Agent sees none of them. The page matches a listing to its photo by its seller and title, or by its seller and its ID in either fixture, so a task's own seed that reuses an ID for something else does not get a wrong photo. A listing written during a run (through the form to sell or `porchswap.listing.create`, or imported by Infra) has none: Porchswap's data holds no photos (`app.json`, limitations), and a picture chosen for it would not be of the item. It shows its category drawing with "No photo", as every listing does on a Host that serves no page files, and on its own page that box is short rather than the photo's full height. Photos load as they come near the window. On a listing's page a photo narrower than the frame stands on a blurred copy of itself, as marketplaces show one. A member is shown with their initials. Internal IDs are not shown; an order has a number ("#0057"). The photos are under open licences, found on Wikimedia Commons or through Openverse; Account, Photo credits lists each one's author and licence, and `public/previews/index.json` adds the source page, the address it was fetched from, both SHA-256 values and what was changed. `scripts/build-previews.cjs --check` checks the files against the index and the fixtures.
- **Styling.** The shared stylesheet, plus one constructed style sheet scoped to this page; the icons are SVG elements the script creates from shapes written in `src/app.js`. `contribution/gui.json` declares `svg: disabled`: that is the policy for content, and no SVG from App data or from an asset is ever rendered. No inline styles or scripts, and no image or font is loaded, as the Host's content security policy requires. The tab's icon is drawn by the script on a canvas and handed to the browser as a `blob:` address: the Host serves no icon file, a `data:` icon is refused by its policy (`img-src 'self' blob:`), and with no icon declared the browser asks for `/favicon.ico` and logs the 404. The shared Host, client and stylesheet are unchanged.

## Not in the pages

- Anything another member or Porchswap does: offers and messages from members, their checkout, their handoff of something you bought, imports, notices, login codes, no-shows. Those are Infra events.
- Uploading photos: the App has no photo, so the form to sell has no place for one. Shipping, disputes and ratings, which the App does not have.
- A link from a pickup notification to its conversation: the notification names the pickup, and no read finds a thread by pickup.
- Push updates. The page reads when it loads, after its own actions and on Refresh.

## Checks

From `apps/porchswap`:

```sh
npm run test:web       # 6 tests, real Host, no browser and no npm install
npm run test:browser   # real Chromium through Playwright; needs `npm ci` and `npx playwright install chromium` in the repository root
npm run test:controls  # every control of every page, in real Chromium; same needs
```

`tests/web.test.cjs` checks what the Host serves, that a page session reaches the 25 tools and no `env.*` operation, that a repeated request is applied once, the two-call actions through the Host (with the page's own reader of the preview, taken from the controller's source), the read-only policy, and the page's rules for amounts, for times entered on the nights the clocks change, and for which code and which text it takes from a refusal.

`tests/web.browser.cjs` starts the Host on a fresh run and drives Chromium in another time zone (Asia/Tokyo) through each page: search and filters; a draft written, edited, published and read back after a reload; an offer from Infra countered, accepted and paid; messages; a pickup at a meetup spot and one at the home address with its preview and confirmation; a wrong and a right pickup code; a payout whose answer is lost and retried, and one whose lost answer is dismissed; a confirmation refused as stale and then as changed; an offer, checkout and cancellation as buyer; a preview left behind by choosing another listing; a charge above the card limit; a title that imitates Porchswap's closing words and one with a direction override; report, block and unblock; offers with a blocked member and on a listing held for someone else; a draft that cannot be relisted; a request that never arrives; a failed refresh; a stale edit; notifications; a clock moved by Infra; management requests from the page's session; a 390-pixel window, where a list and what it opens are separate screens; a refusal that quotes a label with a direction override from a task's seed; and a read-only run; the photos; and the addresses: a listing's and a member's address, reload, Back and Forward, a typed search address with its filters, every section by its address, Back across sections, an address that names no page and one whose listing cannot be read. Each step is compared with Porchswap's state read through Infra. Script errors, console errors and any failed request the test did not cause fail the run. The report and screenshots go to `.artifacts/web/porchswap/`, which is not committed. CI's shared browser job covers the seven reference Apps and does not run this file. A browser test is not a model-agent evaluation.

`tests/web.controls.cjs` opens every page by its address on a fresh run and uses every control that is shown and enabled, one at a time on a fresh load of the page: buttons, links, menus (opened first), choice lists, radio buttons and check boxes. A control passes when the address changes, the page changes, or the page asks Porchswap something; one that does none of these fails the run, as do script errors, console errors and failed requests. Controls of one kind on one page, such as the cards of a grid, are tried three at a time. Its report goes to `.artifacts/web/porchswap-controls/`.
