# Ribbonwell evidence index

What a reviewer needs to compare the page with its references and to follow each workflow step by step. Nothing in this folder is loaded by the App.

- **Implemented screenshots:** `screens/*.png`, written by `node apps/ribbonwell/tests/web.browser.cjs --evidence` during the same run that makes the browser checks. `screens/index.json` lists each file with the App revision it was taken at.
- **Build:** the implementation commit named in the PR's `/submit-implementation` comment, run on `main` at `ee1be4b` (runtime 1.6.0).
- **Browser and viewport:** Chromium 158, 1280 × 900 (800 × 900 and 390 × 800 for the two narrow ones). 27 screenshots; nine show the whole page, the others one screen (the first, except `w3-06`, which is scrolled to the item).
- **Account:** `ribbonwell-priya`, the synthetic account of `fixtures/minimal.json`, starting at the fixture clock. The three empty-state screenshots use the same account with no items, claims or exchanges. Every person is invented; every item is a real retailer product (see `../COVERAGE.md`).
- **Readback:** after every write the test reads the stored record through a separate Infra MCP connection (`env.snapshot`); the check named in each step below is that readback.

## Reference pages, pairing and layout scores

Each workflow's main page is paired with the page of the original platform (Giftster) that it follows, in the same state and at the same viewport, 1280 × 900. Both pictures of each pair are side by side in the report page, [`layout/report/index.html`](layout/report/index.html) (open it from a checkout). How the reference was captured, the commands and the versions are in [`layout/README.md`](layout/README.md).

| Workflow | Original page (captured 2 December 2026) | Ribbonwell screenshot | Layout | Note |
| :--- | :--- | :--- | :--- | :--- |
| W1 Groups and members | https://www.giftster.com/group/ (a group, Members tab) | `w1-01-home.png` | 0.98 | Worst row: content width 889 against 1083. |
| W2 The member's own list | https://www.giftster.com/list/ (My Lists, one list) | `w2-01-own-list.png` | 0.81 | Worst row: picture share, 0 against 9%. The reference banner is a background image; Ribbonwell ships no image files. |
| W3 Someone else's list | https://www.giftster.com/gift/ (Shop For, a member's list) | `w3-01-others-list.png` | 0.79 | Worst row: picture share, as above. |
| W3 The shopping list | https://www.giftster.com/gift/shopping_list/ | `w3-03-my-shopping.png` | 1.00 | |
| W4 Starting a name draw | a group's Secret Santa tab, "Start a Secret Santa Draw" | `w4-01-new-exchange-form.png` | 0.89 | Worst row: content starts at 32 against 78. Ribbonwell's left column lists every exchange. |

Result: [layout 0.89 -> pass](layout/report/index.html), five pairs, none N/A. It was 0.90 before the links to product pages were removed: with the shop as plain text, the own list's measured content width is 1161 against the reference's 1077 (it was 1082), which moves that pair from 0.82 to 0.81.

The reference pages need a signed-in account, so each address above opens only after sign-in, and the list, group and draw pages have an identifier of the account at the end. The captures were made in an account filled with invented content; the account holder's photo, name and email address are covered in the pictures. Ribbonwell reuses no text, artwork, name or code of the original, and its rules are its own.

What is the same and what differs:

- **Same frame.** A tall bar across the top with the sections, a search box for members and the account; a left column that lists people, groups or exchanges; and the page as a banner, a toolbar and rows. The account panel slides in from the right when the name is pressed.
- **Same pages.** Groups, a wish list, the shopping list, an exchange and starting an exchange each have their own address. Reload, back, forward and a pasted link return the same page.
- **Pictures.** Line icons in the bar and the left column, an initials avatar in its own color for every person, stars for how much an item is wanted. There are no product photos, as on the reference rows in this state.
- **Different on purpose.** The list owner never sees who reserved or bought, and every row of the own list says so. Exclusions are chosen from the group's member names, three pairs per form. The shopping list and the exchanges have their own sections in the bar.

## Ordered sequences

Each step: where it starts → the control → what the form or page confirms → the stored result, with the browser check that asserts it and the App revision after the step.

### W1 Reading the groups, lists and notifications

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | the access link | open it | the page opens on Groups (`#/home`); the status line names the member and the time with its zone in words | "The page opens on Home and names the signed-in member…" (0) | `w1-01-home.png` |
| 2 | Home | read | both groups, 15 lists, Tomas's birthday on December 19, 2026 and the open exchanges | "Home is organised by group and shows what is coming up" (0) | same |
| 3 | after an Infra event | Notifications | newest first, with a label in words | "The event's notification appears after a refresh, with a readable label" (16) | `w1-02-notifications.png` |
| 4 | Wish lists | resize to 390 px | nothing overflows | "At 390 px nothing overflows sideways" (18) | `w1-03-narrow.png` |
| 5 | Tomas's list | resize to 800 px | every label and button stays on one line | "At 800 px no row label or button breaks inside a word" (18) | `w1-06-width-800.png` |
| 5a | Home and the search for "an" | resize to 390 px, then 800 px | the line under each member's name sits under the name at normal width | "At 390 px each member row on Home has its text under the name, not squeezed beside the avatar"; the same for search results and at 800 px | `w1-07-members-narrow.png` |
| 5b | My shopping, a wish list and an exchange | at 390 px, choose each from the menu or the side column | the chosen page is in view, not the side column above it | "On a phone, choosing a wish list brings it into view"; the same for an exchange and for My shopping | `w3-07-shopping-narrow.png` |

### W2 The member's own and managed lists

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Wish lists, own list | read | "You cannot see what has been reserved or bought"; no claim line, no Reserve | "The own list says claims are hidden…" (0) | `w2-01-own-list.png` |
| 2, form checks | own list | Add item → Add item with no name; then 40 as the quantity | "Enter a name.", "Enter how many, from 1 to 20."; nothing is sent; the form asks for the shop by name and has no field for a link | "An empty required field is refused by the form itself, in plain words", "A quantity out of range is refused by the form", "A field error goes away as soon as the value is right again" (0) | — |
| 2 | own list | Add item → name, price 21.50 → Add item | the card appears | "Add item stores the item the form described, with the price in cents" (1) | `w2-02-add-item-form.png` |
| 3 | the new card | Edit → new name and variant → Save | — | "Edit changes the same item" (2) | — |
| 4, confirmation | the card | Remove → Remove | the form says claims are kept | "Remove marks the item removed and hides it" (3) | — |
| 5 | Show removed items | Put back → Put back | — | "Put back lists it again" (4) | — |
| 6, refused | own list | Add item with the same name → Add item | the form stays open and says a listed item already has that name; no code is shown | "A refused write stays visible in the form and changes nothing" (4) | `w2-03-refused-name.png` |
| 7, stale | an Edit form open | Infra applies an event, then Save | the form stays open and says it changed since the form opened | "A form opened before another change reports the conflict and saves nothing" (17) | `w2-04-stale-form.png` |
| empty | an account with no items | Wish lists | "Nothing on this list yet." | "Empty lists, an empty shopping view and no exchanges each say so" | `w2-05-empty-list.png` |

### W3 Reserving and buying for someone else

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Wish lists → Tomas Varga | read | cards with Reserved, Purchased and "N left to give" badges, the shop by name, and who is giving; no Reserve where nothing is left | "A fully claimed item shows a Reserved badge and who holds it, and offers no Reserve button" (4) | `w3-01-others-list.png` |
| 2 | a free item | Reserve → private note | the form says the hold lasts 14 days and the owner never sees it | — | `w3-02-reserve-form.png` |
| 3 | the form | Reserve | the card turns to Reserved | "Reserve creates the claim with a 14-day hold and the private note" (5) | — |
| 4 | My shopping | read | For, Price, Shop, Held until; groups To buy, Bought, Lapsed holds, Released | "My shopping shows who the gift is for, its price and shop, grouped by state" (5) | `w3-03-my-shopping.png` |
| 5 | the claim | Mark purchased → Mark purchased | — | "Mark purchased is stored" (6) | — |
| 6, confirmation | the claim | Release | "Someone else can then reserve it." | "Release is stored" (7) | `w3-04-release-confirm.png` |
| lapsed hold | Wish lists → Jo Okafor, an item whose own hold has lapsed | read | "Your hold has lapsed. To hold it again, edit it under My shopping."; no Reserve button | "While her own hold has lapsed, Reserve is not offered and the row points to My shopping" | `w3-06-lapsed-hold.png` |
| empty | an account with no claims | My shopping | "Nothing here." in each group | same check as the other empty states | `w3-05-empty-shopping.png` |

### W4 Gift exchanges

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Gift exchanges → Cousins' cookie tin exchange | Join → Join | — | "Join is stored" (8) | — |
| 2 | Gift exchanges | New exchange in Raman family, which opens its own page (`#/exchanges/new/grp-family`) → name, $40, two dates, Priya Raman with Tomas Varga | the page form, in two numbered steps; the tab title is "Start a gift exchange · Ribbonwell" | "Starting an exchange has a page of its own with its own address and its own tab title" | `w4-01-new-exchange-form.png` |
| 2, refused | the form | join by 1 November 2026 (before the App clock) → Create | "The join-by date must be later than now. It is now …"; nothing is created | "A join-by date in the past is refused by the form in words, and nothing is created" (8) | — |
| 3 | the form | Create | the new exchange opens | "New exchange is stored with dollars as cents, zone offsets on the dates and the exclusion chosen by name" (9) | — |
| 4 | the new exchange | read | "Not ready to draw: at least three people must join." | "The organizer sees in words why a draw is not ready" (9) | `w4-03-exchange.png` |
| 5, not ready | the new exchange | Draw names | the button is off and points to "Not ready to draw: at least three people must join."; pressing it opens nothing | "While the draw cannot run, Draw names is off and points to the reason shown above it", "Pressing the switched-off Draw names opens nothing and draws nothing" (9) | `w4-02-refused-draw.png` |
| 6, confirmation | the new exchange | Join → Join, then Leave | "Leave “Raman family draw”?"; nothing changes until Leave is pressed | "Leave asks first and changes nothing until confirmed", "Confirming Leave removes the member" (11) | `w4-05-leave-confirm.png` |
| 7 | the new exchange | Join again; two members join through Infra events; Refresh; Draw names → Draw | "Ready to draw.", then "You give to … Only you can see this." | "A draw with three people succeeds: everyone gives once, nobody to themselves, and the member sees only her own giftee" (15) | `w4-06-drawn.png` |
| 7a | the drawn exchange | read, at 1280 px and at 390 px | no label runs into its value; "Must not draw each other" is whole | "On an exchange page no label runs into its value", "At 390 px the exchange labels still clear their values and nothing overflows" | `w4-06-drawn.png`, `w4-07-exchange-narrow.png` |
| 8 | Autumn potluck gifts (drawn) | read | "You give to … Only you can see this." | "After a draw the member sees only her own giftee" | — |
| empty | an account with no exchanges | Gift exchanges | "No exchanges." | same check as the other empty states | `w4-04-empty-exchanges.png` |

The `no_valid_draw` refusal is tested without the browser: T13 in `tests/business.test.cjs`, and the draw over real MCP in `tests/mcp.integration.cjs`.

### W5 Addresses and the controls of the bar

Each step is a browser check of `tests/web.browser.cjs`.

| Step | Start | Control | Result (browser check) |
| :--- | :--- | :--- | :--- |
| 1 | any page | paste `#/lists/lst-tomas-family` | "A direct link opens that page" |
| 2 | Tomas's list | sort by: price - low | "Sort by price reorders the rows" |
| 3 | Tomas's list → My shopping | Back, Forward, Reload | "Back, forward and reload return the same page" |
| 4 | any page | type "meera" in "find a member by name", Enter | "Find a member opens that person's list" |
| 5, no match | any page | type a name nobody has, Enter | "Find says so when nobody matches" |
| 5a, several matches | any page | type "raman", Enter, choose Dev Raman | "A search that matches several members offers each one and opens the one chosen" (`w1-04-find-choice.png`) |
| 5b, not found | any page | paste `#/lists/lst-nowhere`, then `#/exchanges/exc-nowhere`, then the malformed `#/lists/%E0%A4%A` | "An unknown list address says not found and shows no other list", "An unknown exchange address says not found", "A malformed address says not found, with no raw error" (`w1-05-not-found.png`) |
| 5c | Tomas's list, My shopping, an item's Edit form | read the shop and the tab title | "An item names its shop as plain text: the page shows no product address and links to no outside page", "No other page or form shows a product address, and an edit leaves the stored source address as it was", "The tab title is the page and the App name only" |
| 5d | a list scrolled down | My shopping | "A new page starts at its top" |
| 6 | any page | press the account name, then "My shopping list" | "The account panel opens, its links work and it closes" |
| 7 | any page | paste an unknown address | "An unknown address opens Groups" |
| 7a | a list scrolled down, offline | My shopping | "The connection was lost …" at the foot of the window, in view, with Try again; Try again then opens My shopping | "Offline, a menu link says in view that the connection was lost, with Try again" (`w6-01-connection-lost.png`) |
| 7a-2 | offline, at 390 × 844 and 360 × 740 | Refresh | the message spans the screen and is wholly in view | "At 390 px the lost-connection message is about as wide as the screen and in view" (also at 360 px) (`w6-03-connection-lost-360.png`) |
| 7b | any page, 901 to 1440 px | read the member search | its whole hint shows and nothing scrolls sideways | "From 901 to 1440 px the member search shows its whole hint and nothing scrolls sideways" (`w6-02-search-1280.png`) |
| 8 | the whole run | read the browser console | "The browser console shows no error except the two this test causes on purpose" (a dropped response and a refused management request) |

Added after the re-review of 28 December 2026, each a browser check: a required date with no time, and the sentence under its field; at 390 px the sentence of New exchange and Edit exchange in view; a five-digit year; Add item after a lost answer and a change in between, and its text kept after closing; "Saved." in view; the keyboard after saving an item, a sort, "Show removed items" and opening a page; a double tap on Release at 390 and 360 px and on Mark purchased at 360 px; Back on Groups at 1280 and 390 px and on Notifications; March 14, 2027, 4:00 AM stored and kept.

## Other evidence

- Date coverage and real share by record kind and month: [`../COVERAGE.md`](../COVERAGE.md), reproduced by `node scripts/coverage.cjs --check`.
- Tests and commands: [`../README.md`](../README.md), "Run it" and "Workflow-to-test mapping".
