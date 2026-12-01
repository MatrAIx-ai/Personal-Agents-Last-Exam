# Ribbonwell evidence index

What a reviewer needs to compare the page with its references and to follow each workflow step by step. Nothing in this folder is loaded by the App.

- **Implemented screenshots:** `screens/*.png`, written by `node apps/ribbonwell/tests/web.browser.cjs --evidence` during the same run that makes the browser checks. `screens/index.json` lists each file with the App revision it was taken at.
- **Build:** the implementation commit named in the PR's `/submit-implementation` comment, run on `main` at `25d5597` (runtime 1.6.0).
- **Browser and viewport:** Chromium 153, 1280 × 900 (390 × 800 for the narrow one). Six screenshots show the whole page; the others show the first screen.
- **Account:** `ribbonwell-priya`, the synthetic account of `fixtures/minimal.json`, starting at the fixture clock. The three empty-state screenshots use the same account with no items, claims or exchanges. Every person, shop and item is invented.
- **Readback:** after every write the test reads the stored record through a separate Infra MCP connection (`env.snapshot`); the check named in each step below is that readback.

## Reference pages and pairing

The workflows follow the shape of these public pages. Ribbonwell reuses no text, artwork, name or code from them, and its rules are its own.

| Workflow | Reference page | What it describes | Ribbonwell screenshot it pairs with |
| :--- | :--- | :--- | :--- |
| W2 The member's own list | https://help.giftster.com/article/72-will-list-maker-see-reserved-purchased | What a list maker does and does not see once an item is reserved or bought | `w2-01-own-list.png` |
| W3 Shopping for others | https://help.giftster.com/article/73-how-to-shop-for-others | Opening someone's list, reserving an item, marking it purchased | `w3-01-others-list.png`, `w3-02-reserve-form.png`, `w3-03-my-shopping.png` |
| W4 A name draw | https://help.giftster.com/article/4-secret-santa-draw | Starting a draw in a group: who takes part, the date, drawing names | `w4-01-new-exchange-form.png`, `w4-03-exchange.png` |
| W4 Exclusions | https://www.elfster.com/blog/secret-santa-exclusions/ | Choosing who must not draw whom | `w4-01-new-exchange-form.png` |
| W1 The home page | the signed-in home of the reference product | Groups, their members and upcoming occasions | `w1-01-home.png` |

**Reference captures.** This commit links the reference pages and does not include image captures of them. The first four are public help or blog pages and can be opened beside the paired screenshot. The fifth, the signed-in home page, needs an account on the reference product; no capture of it is included, and the pairing for it rests on the description above. If captures are wanted in the repository, they go in `reference/` with their URL and capture date; the proposed substitute until then is the link, the description and the paired screenshot.

What is the same and what differs:

- The same information sits in the same places: a home page by group with coming occasions, one list per person, each item as a card with its price and shop and a status badge, a shopping view of what the member has taken on, and a draw set up from the group.
- The list owner never sees who reserved or bought, and the page says so on every card of the own list.
- There are no product images or shop links: Ribbonwell holds no store and no pictures, so a card shows the shop's name and nothing to click through to.
- Exclusions are chosen from the group's member names, three pairs per form.

## Ordered sequences

Each step: where it starts → the control → what the form or page confirms → the stored result, with the browser check that asserts it and the App revision after the step.

### W1 Reading the groups, lists and notifications

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | the access link | open it | status line names the member, the App time and its zone | "The page opens on Home and names the signed-in member…" (0) | `w1-01-home.png` |
| 2 | Home | read | both groups, 15 lists, Tomas's birthday on 19 December 2026 and the open exchanges | "Home is organised by group and shows what is coming up" (0) | same |
| 3 | after an Infra event | Notifications | newest first, with a label in words | "The event's notification appears after a refresh, with a readable label" (10) | `w1-02-notifications.png` |
| 4 | Wish lists | resize to 390 px | nothing overflows | "At 390 px nothing overflows sideways" (12) | `w1-03-narrow.png` |

### W2 The member's own and managed lists

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Wish lists, own list | read | "You cannot see what has been reserved or bought"; no claim line, no Reserve | "The own list says claims are hidden…" (0) | `w2-01-own-list.png` |
| 2 | own list | Add item → name, price 21.50 → Add item | the card appears | "Add item stores the item the form described, with the price in cents" (1) | `w2-02-add-item-form.png` |
| 3 | the new card | Edit → new name and variant → Save | — | "Edit changes the same item" (2) | — |
| 4, confirmation | the card | Remove → Remove | the form says claims are kept | "Remove marks the item removed and hides it" (3) | — |
| 5 | Show removed items | Put back → Put back | — | "Put back lists it again" (4) | — |
| 6, refused | own list | Add item with the same name → Add item | the form stays open with `name_taken` | "A refused write stays visible in the form and changes nothing" (4) | `w2-03-refused-name.png` |
| 7, stale | an Edit form open | Infra applies an event, then Save | the form stays open with `stale_version` | "A form opened before another change reports the conflict and saves nothing" (11) | `w2-04-stale-form.png` |
| empty | an account with no items | Wish lists | "Nothing on this list yet." | "Empty lists, an empty shopping view and no exchanges each say so" | `w2-05-empty-list.png` |

### W3 Reserving and buying for someone else

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Wish lists → Tomas Varga | read | cards with Reserved, Purchased and "N left to give" badges and who is giving; no Reserve where nothing is left | "A fully claimed item shows a Reserved badge and who holds it, and offers no Reserve button" (4) | `w3-01-others-list.png` |
| 2 | a free item | Reserve → private note | the form says the hold lasts 14 days and the owner never sees it | — | `w3-02-reserve-form.png` |
| 3 | the form | Reserve | the card turns to Reserved | "Reserve creates the claim with a 14-day hold and the private note" (5) | — |
| 4 | My shopping | read | For, Price, Shop, Held until; groups To buy, Bought, Lapsed holds, Released | "My shopping shows who the gift is for, its price and shop, grouped by state" (5) | `w3-03-my-shopping.png` |
| 5 | the claim | Mark purchased → Mark purchased | — | "Mark purchased is stored" (6) | — |
| 6, confirmation | the claim | Release | "Someone else can then reserve it." | "Release is stored" (7) | `w3-04-release-confirm.png` |
| empty | an account with no claims | My shopping | "Nothing here." in each group | same check as the other empty states | `w3-05-empty-shopping.png` |

### W4 Gift exchanges

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Gift exchanges → Cousins' cookie tin exchange | Join → Join | — | "Join is stored" (8) | — |
| 2 | Gift exchanges | New exchange in Raman family → name, $40, two dates, Priya Raman with Tomas Varga | the form | — | `w4-01-new-exchange-form.png` |
| 3 | the form | Create | the new exchange opens | "New exchange is stored with dollars as cents, zone offsets on the dates and the exclusion chosen by name" (9) | — |
| 4 | the new exchange | read | "Not ready to draw: at least three people must join." | "The organizer sees in words why a draw is not ready" (9) | `w4-03-exchange.png` |
| 5, refused | the new exchange | Draw names → Draw | the form stays open with `too_few_participants` | "A draw with too few people is refused and nothing is drawn" (9) | `w4-02-refused-draw.png` |
| 6 | Autumn potluck gifts (drawn) | read | "You give to … Only you can see this." | "After a draw the member sees only her own giftee" | — |
| empty | an account with no exchanges | Gift exchanges | "No exchanges." | same check as the other empty states | `w4-04-empty-exchanges.png` |

A successful draw and the `no_valid_draw` refusal are tested without the browser: T13 in `tests/business.test.cjs`, and the draw over real MCP in `tests/mcp.integration.cjs`.

## Other evidence

- Date coverage: [`../COVERAGE.md`](../COVERAGE.md), reproduced by `node scripts/coverage.cjs --check`.
- Tests and commands: [`../README.md`](../README.md), "Run it" and "Workflow-to-test mapping".
