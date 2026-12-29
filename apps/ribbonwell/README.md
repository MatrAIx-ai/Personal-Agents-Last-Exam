# Ribbonwell

A wish-list and gift-exchange account (synthetic people, real products) seen from one member of a family group and a friends group. Everybody except a list's owner can see who has reserved or bought an item; the owner sees nothing. Nothing is bought inside the App: a purchase is a recorded state, what other members do arrives as task-supplied events, and the two time-based states follow the environment clock.

Approved plan: [`proposals/environment/ribbonwell.md`](../../proposals/environment/ribbonwell.md) (PR #225). Runtime: public runtime 1.6.0, Core API 1.2.0, contribution revision 0.4.0 (minimum revision below). No other App, no messaging, no external service, no package install.

## Run it

From the repository root (Node.js 18+):

```sh
cd apps/ribbonwell && npm test && npm run example        # App-only business tests T01–T16 and the walkthrough
npm run app:verify -- --app apps/ribbonwell --output .artifacts/ribbonwell.json   # public verifier, real MCP
node apps/ribbonwell/tests/mcp.integration.cjs           # real-MCP checks the verifier does not exercise
node apps/ribbonwell/tests/web.browser.cjs               # Chromium acceptance of the page (needs `npm ci` and Playwright's Chromium)
node apps/ribbonwell/scripts/build-schemas.cjs --check   # tools.json and schemas match their one description
node apps/ribbonwell/scripts/build-fixtures.cjs --check  # the seed and the schedule are reproduced byte for byte
node apps/ribbonwell/scripts/coverage.cjs --check        # COVERAGE.md is the count of the delivered files
node runtime/web/server.cjs --app ribbonwell --registry apps/ribbonwell/registry.json --run demo --profile sandbox   # open the printed link
```

`registry.json` is a package-local registry for the Web Host and the integration tests, so nothing outside `apps/ribbonwell/` changes. `tests/business.test.cjs` and `examples/run.cjs` need only this folder.

**Minimum runtime revision.** The verifier, `tests/mcp.integration.cjs` and `tests/web.browser.cjs` need public runtime 1.6.0, which is on `main` from `f47bf88` (18 November 2026). They were run on `main` at `25d5597`. This branch started from `534bed4` (runtime 1.5.0, before `runtime/web/` and the shared clock), so on the branch's own base those three fail; check the package out over `f47bf88` or any later `main`. The App-only commands (`npm test`, `npm run example`, the three `--check` scripts) run on any revision.

## What the Agent can do

24 tools, all named `ribbonwell.<name>`. Every tool names the object it acts on as `id`, and every change to an existing object goes through `patch`, because a task policy can restrict exactly those two things.

| Workflow | Tools |
| :--- | :--- |
| W1 What this member may see (read) | `account.get`, `groups.list`, `groups.get`, `lists.list`, `lists.get`, `items.get`, `items.search`, `claims.list`, `exchanges.list`, `exchanges.get`, `notifications.list` |
| W2 Own and managed lists | `lists.update`, `items.add`, `items.update`, `items.remove`, `items.restore` |
| W3 Reserving and buying for others | `claims.reserve`, `claims.update`, `claims.release` |
| W4 Gift exchanges | `exchanges.create`, `exchanges.update`, `exchanges.join`, `exchanges.leave`, `exchanges.draw` |

App errors: `not_found`, `not_list_editor`, `name_taken`, `invalid_quantity`, `own_list`, `removed_item`, `insufficient_quantity`, `already_claimed`, `not_my_giftee`, `joining_closed`, `already_joined`, `exchange_full`, `not_participant`, `not_organizer`, `too_few_participants`, `no_valid_draw`, `invalid_exclusion`, `invalid_window`, `incomplete_occasion`, `invalid_state`. Every refusal leaves data and version unchanged. A `not_found` message names the read tool that lists valid IDs, and a time refusal states the current time.

Policies (`fixtures/policies.json`): `scenario` allows the 11 reads; `sandbox` allows all 24 tools. A task supplies its own; `tests/mcp.integration.cjs` shows a task forbidding exactly the `status` key of `claims.update` and limiting `items.add` to one list.

## Rules worth knowing

- **Who the Agent acts for.** The bound member is the member whose `person_id` equals the `owner_person_id` of the `ribbonwell` account in the run's `binding.json`. `validateSeed` requires that account to exist for the seed's top-level `account_id` and exactly one member to carry that `person_id`. Identity is matched by `person_id`, never by name.
- **Owner blindness.** Reads of the member's own list carry `claims_hidden: true` and no claim field; own-list writes return the same result and the same errors with and without claims; no notification is ever written about a claim on the member's own list. Those claims still exist in state, where only a grader reads them.
- **Time.** Ribbonwell has no timers and no clock event, and Agent reads and writes never move the clock. Infra moves it with an event or `env.advance_time`, which runs no handler but raises the App revision, so a write prepared earlier returns `stale_version`. Two things depend on the clock and neither is stored: a claim reads `lapsed` when its stored status is `reserved` and the time is at or past `reserved_until`; an exchange reads `open`, `closed`, `drawn`, `past` or `expired` from `join_by`, `exchange_date`, `drawn_at` and the clock. `env.snapshot` returns stored state, so a grader recomputes those two from the snapshot's `virtual_now`; `src/derive.cjs` is the pure module the handlers themselves use (`claimStatus`, `remaining`, `exchangeStatus`). One clock jump and many small steps leave identical data.
- **The draw.** `exchanges.draw` searches, in a fixed order, all assignments in which every participant gives once and receives once, nobody gives to themselves and no giver and receiver form an excluded pair. Givers are taken in the order of SHA-256(`draw_salt`, exchange, giver) and each giver's receivers in the order of SHA-256(`draw_salt`, exchange, giver, receiver); the first complete assignment is stored. `no_valid_draw` means that no such assignment exists. Seeds and `exchange.drawn` events are validated by the same rule, so an assignment made of several rings is valid. `draw_salt` is returned by no read.
- **Join-by and exchange dates.** `exchanges.create` and `exchanges.update` refuse a join-by date at or before now (`invalid_window`), so an exchange cannot be created with joining already closed, and `exchanges.update` refuses an exchange date at or before now. An update that sends back a stored date unchanged is not refused for it.
- **Names.** Item names, exchange names and occasion names are trimmed; one made only of spaces is refused with `invalid_arguments` by the tools, rejected in events and refused by `validateSeed`.
- **Changed-field markers.** A change to an item or its removal is marked on every unreleased claim on it except the claim of the member who made the change, so My shopping reports only changes by someone else. A marker records what changed, not who changed it.
- **Removed items.** A removed item cannot be reserved: `claims.reserve`, a new hold through `claims.update` and a larger quantity on an existing claim return `removed_item`. A claim on it can keep or lower its quantity.
- **Occasions.** A list has both an occasion name and a date, or neither. `lists.update` refuses a patch that would leave only one (`incomplete_occasion`), and `validateSeed` refuses such a list.
- **Holds.** A reservation holds for exactly 14 × 24 hours and keeps the UTC offset of the clock it was computed from. A claim that becomes active again or grows is checked against what is left without it.
- **IDs.** Records created during a run get `itm-r<n>`, `clm-r<n>`, `exc-r<n>` and `ntf-r<n>`, counted per kind in commit order from 1 after a load or reset. Events give their own IDs.

## Events

Six events through `env.apply_event`: `ribbonwell.item.added`, `ribbonwell.item.changed`, `ribbonwell.claim.recorded`, `ribbonwell.exchange.opened`, `ribbonwell.exchange.member_changed`, `ribbonwell.exchange.drawn`. `examples/scenario.json` is one valid event; the tests hold one of each. An event names an item by `item_id` or by `item_match` (`list_id` and `name`), and an exchange by `exchange_id` or `exchange_match` (`group_id` and `name`), so a task can address a record the Agent creates during the run. A match compares names after trimming and case-folding and considers listed items only. Every rejection is `invalid_event` with a message, leaves state and clock unchanged, and is read with `env.event_status`: a duplicate ID, an unknown member, list, item or exchange, no match, an actor outside the group, the bound member as actor, an edit by someone who neither owns nor manages the list, a claim by the list owner or beyond what is left, a join when the exchange is not open or is full, and an invalid set of assignments.

Notifications are an in-App log (`notifications.list`) written for what events do, never for the Agent's own writes and never for time alone: `item.added`, `claim.item_changed`, `exchange.invited`, `exchange.member_changed`, `exchange.drawn`.

## Records for graders

- **App state in the snapshot** holds what no Agent read returns (claims on the member's own list, every assignment, `draw_salt`) and `activity` rows: `seq`, `at`, `actor` (`agent` or `event`), `action`, `object_id`, `list_id`, `exchange_id`, `request_id` or `event_id`, `replaced` (old values of the changed keys) and, for a removal, `unreleased_claims`. There is one row for every committed Agent write and every applied event, and none for a read, a refusal, a replay or the passing of time.
- **Core audit rows** give the tool, the decision with its reason, and the versions before and after. They hold no arguments and no request ID, and a replay writes no audit row.
- **The Agent execution trace** gives arguments and results.

So: which lists, items or exchanges the Agent read comes from the trace only. A committed write is matched to the trace by the activity row's `request_id` and to its audit row by the committed version. Rejected calls are counted from the deny audit rows and their reasons. Replays appear only in the trace, as results carrying `duplicate: true`. Take the snapshot before a reset: reset restores the most recently loaded seed and its clock and clears the audit and receipts.

## Data

`fixtures/minimal.json` is generated by `scripts/build-fixtures.cjs`, which replays a fixed, seeded history through the App's own handlers (tools for the bound member, events for everyone else): 1 account, 13 members in 2 groups (9 family, 6 friends, 2 in both), 15 lists (2 managed for children), 130 items (6 removed), 76 claims in every stored status (6 on the bound member's own family list), 4 exchanges (past, expired, drawn, open), 121 notifications and 294 activity rows, dated from 2025-01-04 to 2026-11-15. `fixtures/clock.json` sets 2026-11-18T09:00:00-08:00. All people are invented. Every item is a real product of a real United States retailer: its name, variant, price, shop and link come from `data/sources/retailers/listings.json` (see "Real and synthetic" below). A task loads its own history with `env.load_seed`; the seed schema accepts every record type above, with dates from 2025-01-01 up to the loaded clock.

**The window 2025-01-01 to 2026-12-31.** The seed is the history before the clock: lists open in January 2025, items and their notifications run from late January 2025, and claims from February 2025, in every month up to the clock. What happens after the clock is `fixtures/schedules/late-2026.json`: 61 events from 19 November to 31 December 2026 (16 items added, 20 holds of which 15 are bought, four people joining the cookie tin exchange and its draw, five owner changes). Those records are in no seed. Each exists once its event is applied with `env.apply_event`, so nothing dated after the clock can be read before its time; the MCP test checks this. The generator builds the schedule by applying it to the finished seed, so every event is valid when the ones before it have run. A task may apply all of it, part of it, or its own events instead.

[`COVERAGE.md`](COVERAGE.md) is the count over these delivered files: SHA-256 of each file, the counting time zone (`America/New_York`), the date field of each record type, counts and distinct dates per record type and per month, gaps, and what is left out. `node scripts/coverage.cjs` writes it and `--check` compares it. It also reports the real share by record kind and by month.

**Real and synthetic.** The products are real; the household is not.

| Record kind | Label | Source |
| :--- | :--- | :--- |
| Item: name, variant, price, shop, link | real (146 of 146: 130 in the seed, 16 in the schedule) | Public product feeds of 20 United States retailers, retrieved 11 December 2026. 247 listings kept in `data/sources/retailers/listings.json` with each retailer's published and updated dates and the SHA-256 of every raw response. Each product is used once. |
| Item: which list, note, priority, quantity, dates | synthetic | Which member wants what is private. An item is never dated before its listing was published. |
| Members, groups, lists, claims, exchanges, notifications, activity | synthetic | Private to a household by nature; no public source has them. |

Limits, stated plainly: the feeds give no price history, so every price is the one listed on 11 December 2026, including for items added in 2025. Of the 146 listings used, 36 were published in 2025 and 33 in 2026; the rest are older products still on sale. The raw responses are not in the repository. `node scripts/select-listings.cjs <folder of raw responses> <retrieval time>` rebuilds `listings.json` from them. No product photo or description is copied. `contribution/dataset.json` records this source as `collected`, `review_required`.

## The page

`gui/index.html`, `gui/src/app.js` and `gui/style.css` are the business page, declared in `contribution/gui.json` (`pale.web`) and served by the shared Web Host over the Agent MCP bridge. Six pages, each with its own address: Groups (with what is coming up), a wish list, My shopping, a gift exchange, starting an exchange, and Notifications. The page follows the layout of the original platform; the measured comparison is [layout 0.89 -> pass](evidence/layout/report/index.html), five pairs, with files and commands in [`evidence/layout/README.md`](evidence/layout/README.md). [`evidence/README.md`](evidence/README.md) indexes the screenshots and the ordered sequences of each workflow. See [`gui/README.md`](gui/README.md).

## Plan and implementation

Review items from PR #225, as handled:

1. **Bound member.** Derived from the account's `owner_person_id` as described above; `member_id` is not a shared value and does not appear in the binding. Tested in T16 and over MCP.
2. **Evaluator records.** Described above as the reviewer corrected them; checked over MCP (no arguments or request IDs in audit rows, no audit row for a replay, the activity row's `request_id`).
3. **The draw.** Searches all valid assignments; the five-person example (one participant may only exchange with one other) is in T13 and succeeds with a pair and a ring of three.

Implementation review, as handled:

1. **Coverage report and count script.** `scripts/coverage.cjs` and `COVERAGE.md`, described under Data.
2. **Distribution.** Claims and notifications now start in the first weeks of 2025 instead of 20 November 2025, March and April 2025 are filled, and 18 November to 31 December 2026 is delivered as scheduled events that stay hidden until applied.
3. **Reproducing at the head.** The minimum runtime revision is stated under Run it.
4. **Shops.** Each item's shop is drawn from the shops of its kind (`KIND` and `SHOPS` in the generator); a test named the four pairs the reviewer found. Replaced in the third review: the shop is now the real retailer of the product.

Re-review of 29 December, as handled (page only; no tool, rule or record changed):

1. **The message on a phone.** The message at the foot of the window is placed 16 px from each side and is as wide as its text, up to 640 px, so on a phone it spans the screen (`gui/style.css`). Browser 125 checks (two new: at 390 × 844 and 360 × 740 the lost-connection message is about as wide as the screen and wholly in view; both fail with the previous style). `w6-03-connection-lost-360.png` is new and `w6-01-connection-lost.png` is retaken.

Re-review of 28 December, as handled (page only; no tool, rule or record changed):

1. **Required dates.** A required date with only part filled in is refused with "Enter both a date and a time for “Join by”." and no longer offers to leave it empty. Every sentence about one field now stands right under that field, so it is in view with it.
2. **A new record after a lost answer.** When a new record (Add item, New exchange, Reserve, Join) is refused because something changed, nothing was written, so the next Save is a new request with the current version. A request whose answer was lost keeps its ID and version, so a write that did happen is not made twice. Add item keeps what was typed when the form is closed, until it is saved.
3. **Impossible years.** A date with a year of five digits is refused in words that name the field ("Enter a valid date and time for “Date”, with a four-digit year."); no program error is shown.
4. **Double tap.** A second press on the same spot within 800 ms does nothing when a dialog opened or closed, or the page was drawn, in between, unless it lands on the same control again (a checkbox ticked twice). A double tap therefore cannot confirm Release or Mark purchased. Enter, Space and a deliberate press still work.
5. **Back keeps the place.** Back and forward return to the scroll position on every page, and Refresh and a save keep it. A page opened anew starts at its top, or on a phone at its content, as before.
6. **Messages in view.** A result ("Saved.") and a problem ("The connection was lost …", with Try again) are also shown at the foot of the window, wherever the page is scrolled.
7. **Member search.** The box is 270 px wide where the bar has room, with tighter spacing from 1181 to 1320 px, and has a row of its own under the sections from 901 to 1180 px; nothing scrolls sideways (`gui/style.css`).
8. **Clock changes.** A typed time gets the offset in force at that local time, so March 14, 2027, 4:00 AM is stored and shown as 4:00 AM, and saving again leaves it as it was.
9. **Keyboard.** After saving an item, a sort and "Show removed items" the keyboard stays on that control; a page opened anew gives it to its heading. `gui/README.md` describes the versions as they are now.
10. **Checks.** Browser 123 checks (23 new, one or more per point). With the previous page and style every new check fails or cannot complete (several fail only after an earlier step of the same run fails). Business tests 27, unchanged. `w6-01-connection-lost.png` and `w6-02-search-1280.png` are new; the other screenshots are retaken, since the search box is wider. The layout report is not re-measured (see `evidence/layout/README.md`).

Re-review of 27 December, as handled (page only; no tool, rule or record changed):

1. **One refresh at a time.** A refresh asked for while one is running is done once, right after it, so the page drawn is the one asked for last: pressing Wish lists while My shopping is loading ends on the wish list.
2. **Groups listed once.** The groups are read into a local list and stored only when complete, and two refreshes no longer run at the same time, so a fast double click cannot add them twice.
3. **The chosen record in view on a phone.** Below 900 px, where the side column comes first, opening a wish list, an exchange or another page (other than Groups) scrolls to its content instead of the top of the page.
4. **A date without its time is refused.** A field the browser cannot read (a date with no time, a number with letters) is refused in words, for example "Enter both a date and a time for “Hold until”, or leave it empty.", and nothing is sent.
5. **New records after an unrelated change.** Forms that add a new record (Add item, New exchange, Reserve, Join) are sent with the version read when Save is pressed, so an unrelated change no longer refuses them; a retry of the same values reuses its request ID and version, so a lost answer still gives one write. Every edit form keeps the version the page was read at. The New exchange page keeps what was typed through Refresh until it is saved.
6. **"Show removed items" on your own lists only.** The box is on lists you can edit, and it now applies only there; another member's list shows its listed items only.
7. **Checks.** Browser 100 checks (eleven new, one or more per point). With the previous page the first new check fails (the page drawn while My shopping loads), and so does the phone check. The double-click check passes on the previous page too: the test harness did not reproduce the doubled groups, so it guards the result rather than the cause. `w3-07-shopping-narrow.png` is new; `w1-06-width-800.png` and `w4-07-exchange-narrow.png` are retaken, since a narrow page now opens at its content.

Re-review of 26 December, as handled:

1. **An edit from an older page.** Every form now sends the version the page was read at, not one read when the form opens. A form whose values came from a page read before another change (an event, a change over MCP) is refused with "This changed since the form opened. Nothing was saved. Close the form, refresh and try again.", so it cannot put the older price, quantity or note back. After Refresh the form shows the newer values (`gui/src/app.js`, `buildForm`). This covers the item, claim and occasion forms and every other form.
2. **Member rows at narrow widths.** Below 900 px the line under a member's name, and the next line, sit in the name's column, not under the avatar, so "7 items on the list · you manage this list" and "Raman family" keep their normal width (`gui/style.css`). This applies on Home and in search results.
3. **Order of items added at one clock time.** Rows with the same creation time are ordered by the number in their ID (`itm-r2` before `itm-r10`), so `lists.get`, the list page and `claims.list` keep the order in which they were added (`src/operations.cjs`).
4. **Checks.** Business tests 27 (T21 added: twelve items added at one time keep their order; it fails on the previous code). Browser 89 checks (seven new: an item edit and a claim edit from an older page are refused and the newer values stay; after Refresh the form shows the newer note; member rows on Home and in search results at 390 and 800 px). With the previous page the first new check fails, and with the previous style the first row check fails. `w1-07-members-narrow.png` is new.

Re-review of 25 December, as handled (page only; no tool, rule or record changed):

1. **Exclusions kept on edit.** Edit exchange shows one row per stored exclusion and one empty row to add another (at least three rows, at most the 45 the tools allow), so a fourth and later exclusion is shown and kept.
2. **Only what changed is sent.** Edit exchange sends `exchanges.update` with only the fields that changed. An untouched join-by or exchange date is left out, so it keeps its seconds and an edit after joining closes is not refused for it. Exclusions are sent only when the set of pairs changed. Saving with nothing changed is refused in the form ("Nothing was changed.") and writes nothing.
3. **Checks.** Browser 82 checks (five new: all four exclusions are shown with a row to add one; an unchanged save is refused; a budget-only edit keeps all four exclusions and the join-by time to the second, and writes only the budget; after the clock passes a join-by time with seconds, a budget-only edit saves). With the old page the first new check fails. Business tests 26. The page layout and screenshots did not change.

Re-review of 21 December, as handled:

1. **A held claim on a removed item cannot grow.** `claims.update` refuses a quantity above the current one on an item taken off its list with `removed_item` ("… you cannot claim more of it. You can keep or lower your 2."), as `claims.reserve` refuses any reservation of it. Keeping or lowering the quantity still works. In My shopping, the Edit form for such a claim accepts 1 up to the current quantity and says why.
2. **Checks.** Business tests 26 (T20 added), browser 77 checks. The page layout and screenshots did not change.

Re-review of 20 December, as handled:

1. **Who changed it.** A claim records what changed, not who changed it, and a managed list can be changed by its manager. My shopping therefore names nobody: "Since you claimed it, the price was changed."
2. **No new hold on a removed item.** `claims.update` refuses a new hold (`status: "reserved"`) or a new hold end on an item taken off its list with `removed_item`, as `claims.reserve` does. My shopping offers no hold date and no "Back to reserved" for such a claim; the note, quantity, purchase and release still work.
3. **Exchange date in the past.** `exchanges.update` refuses an exchange date at or before now with `invalid_window` ("The exchange date must be later than now. It is now …"); sending back the stored date unchanged is allowed. The page's form checks the same.
4. **Checks.** Business tests 25 (T19 added), browser 76 checks; the screenshots are remade.

Re-review of 19 December, as handled:

1. **Own changes.** When the bound member edits or removes an item she has claimed (for example on Leela's list, which she manages), her own claim is not marked, so My shopping no longer says "Leela Raman-Varga changed the price". Claims of other members are still marked.
2. **Blank names.** `items.add`, `items.update`, `lists.update` (occasion name), `exchanges.create` and `exchanges.update` trim names and refuse one made only of spaces with `invalid_arguments` ("The item name cannot be empty."). The `item.added`, `item.changed` and `exchange.opened` events reject it, and `validateSeed` refuses a blank item, exchange or occasion name.
3. **Checks.** Business tests 24 (T18 added), browser 74 checks.

Re-review of 17 December, as handled:

1. **Tab icon.** `gui/favicon.svg` is declared as `icon` in the `pale.web` data and linked from the page, so the Host serves it at `/favicon.svg` and the browser no longer asks for a missing icon.
2. **Counts and empty search.** One record reads "1 item", "1 wish list" and "1 person". An empty or unreadable search address (`#/find`, `#/find/%20`, a bad encoding) shows "All wish lists" instead of empty quotes.
3. **Lapsed hold.** While the member's own hold on an item has lapsed, Reserve is not offered; the row says "Your hold has lapsed" and points to My shopping, where the claim can be edited. A lapsed claim reads "Sam's hold on it has lapsed."
4. **Plain refusals.** `already_claimed`, `already_joined`, `not_participant` and `not_my_giftee` have plain page wording, with no tool name. The "Gift for an exchange" choice lists only drawn exchanges in which the list owner is the member's giftee.
5. **Removed item in My shopping.** When the only change is the removal, the row reads "Since you claimed it, it was taken off the list."
6. **Half an occasion.** See Occasions above; the page no longer can show "null".
7. **Receipt notes.** Notes about a receipt are given only to bought claims. Other claims take a neighboring note from the same draw, so the rest of the seed is unchanged; 4 notes changed.
8. **Account panel.** While closed it is `inert` and hidden, so its links leave the tab order.
9. **Docs.** The README no longer says forms check links, and the count of notifications is 121. The join refusal for a closed exchange reads "Joining is closed: the join-by date has passed."
10. **Checks.** Business tests 23 (T17 added), browser 73 checks; all screenshots are remade and `w3-06-lapsed-hold.png` is new. The layout report is not re-measured; `evidence/layout/README.md` says so.

Re-review of 15 December, as handled:

1. **Join-by date in the past.** `exchanges.create`, and `exchanges.update` when it changes the date, refuse a join-by date at or before now with `invalid_window` ("The join-by date must be later than now. It is now …"). The page's form checks the same before sending. T11 tests a past date, a date exactly at the clock, one minute after it, and an update that keeps the stored date after it has passed.
2. **Malformed address.** A part of the address that cannot be decoded (for example `#/lists/%E0%A4%A`) matches no record, so the page shows "Wish list not found" (or "Gift exchange not found") instead of a raw error.
3. **Notes that fit their items.** Each item note is written for its product (45 notes, 45 different texts). The four notes that come with a larger quantity say so ("We could use one more."). The bound member's claim notes name the person and the shop of the claimed item. One spelling throughout: "color".
4. **Draw names.** While the page already knows the draw cannot run, the button is off and points to the reason shown above it ("Not ready to draw: at least three people must join.").
5. **Small leftovers.** A field error goes away as soon as the value is right again. The leftover link code is removed. The page for starting an exchange has the tab title "Start a gift exchange · Ribbonwell".
6. **Checks.** Business tests 22 (T11 extended), browser 66 checks; the screenshots that show notes, the item form and the draw button are remade.

Third implementation review, as handled:

1. **Real data.** Every item is a real retailer listing, as described under Data; `COVERAGE.md` reports the real share by record kind and by month. All 130 seed items have different names (it was 117 names with 13 repeats). Items gained an optional `url` field (`https://` only) in the seed, `items.add`, `items.update` and the `item.added` and `item.changed` events. Since the re-review of 14 December the page shows the shop by name only and no link (item 7).
2. **Messages.** No error code is shown on the page. Forms check required fields and numbers before sending ("Enter a name."). Server messages are in plain words with times in the page's format and zone ("It is now Wed, Nov 18, 2026, 12:00 PM Eastern Time."). The codes are unchanged for the Agent.
3. **Navigation.** A new page starts at its top. An unknown list or exchange address says "not found". A member search that matches several lists offers a choice (`#/find/<text>`).
4. **Wording and layout.** Dates are in United States format with 12-hour times; the zone is named in words. The tab title is the page and "Ribbonwell". Row labels and buttons no longer break inside a word at narrow widths.
5. **Browser checks added.** Confirming Leave, a successful draw with three people, the 800 px width, and the items above; 61 checks in `tests/web.browser.cjs`.
6. **Exchange labels (re-review of 12 December).** On an exchange page the label column is wide enough for "Must not draw each other", and at phone width a label wraps between words. Two browser checks assert that no label runs into its value, at 1280 px and at 390 px.
7. **No link to a product page (re-review of 14 December).** An item row shows the shop by name as plain text. The link to the retailer's product page is gone, and so is the "Link to the product" field of the item form. Each record's source address stays in the seed, the events and `data/sources/retailers/listings.json`; an edit through the page leaves it as it was. No page shows a product address or links outside the App. Browser checks assert this; 62 checks in `tests/web.browser.cjs`.

Second implementation review, as handled:

1. **GUI evidence.** `evidence/README.md` with 17 screenshots of this page (commit, browser, viewport, account), the original page paired with each workflow and its layout score, and ordered sequences with empty, refused, confirmation and stale states. `evidence/layout/` has the measured comparison and the report page with both pictures of each pair.
2. **The page.** Items are gift cards with the variant, price and shop in fixed places and a badge (Reserved, Purchased, N left to give, or "Claims are hidden from you"). Reserve is not offered when nothing is left. Dates, exchange names, changed fields and notification types are in words, and every time is shown in one zone. Forms take dollars, date pickers and exclusions chosen by name. Home is organised by group with what is coming up; My shopping shows the recipient, price and shop and separates lapsed and released claims.
3. **Generator patterns.** Lists were opened at irregular times from January to September 2025 and hold 3 to 16 items. Item names, variants and prices were invented then; since the third review they are the retailers' own (130 names for 130 items). 45 items carry a note (since the re-review of 15 December each is written for its product). Claims are made between 07:00 and 23:00 with no half-hour step, 7 are for more than one, 2 are gifts for an exchange, and there is a peak before the December 2025 exchange. A test guards each of these. Only the bound member's claims can carry a note, because a note is private to its claimer and events do not carry one.
4. **Branch.** Not updated here; the minimum runtime revision is stated under Run it, and the reply on the PR asks the maintainers how they want the update done.
5. **Manifests.** `contribution/dataset.json` is `ribbonwell-2025-2026` and says what `expected_counts.records` counts (the 225 objects Core addresses: lists, items, claims and exchanges) against the 640 dated seed records of `COVERAGE.md`. `contribution/gui.json` keeps `ribbonwell-reviewer` and `audience: ["reviewer"]` at the top level because the runtime refuses anything else there ("Reference GUI is reviewer-only"); the agent and user page is declared in the `pale.web` extension, as in `apps/notes`.
6. **A seed for an earlier clock.** `node scripts/build-fixtures.cjs --at 2026-06-15T09:00:00-04:00 --out june.json` stops the same history at that time and writes a seed that loads at that clock.
7. **Draw search.** It now stops a branch as soon as a later giver has nobody left; the assignment found is the same as before.

Suggestions taken: `validateSeed` accepts dates from 2025-01-01, and the fixture carries 2025 history including last December's family draw. Related work: #11 (Beam) has an in-store wishlist and game gifting inside one store; Ribbonwell is shared family lists with claims hidden from the list owner and holds no store, order or payment.

Differences from the approved plan:

- **Items carry a source address.** The plan left stores and links out. The reviewers asked for real products, so an item has an optional `url`: the address of the retailer's listing, kept in the data for review. The page shows the shop by name and neither shows nor links to that address. Nothing is fetched, priced or bought through it.
- **A browser page was added.** The plan said MCP-only; reviewers now ask Environments for a GUI.
- **Fixture clock.** The plan put the fixture at 2026-11-23; it is 2026-11-18T09:00:00-08:00, the repository registry's start time, so the package also loads under that registry. The tests move the clock to 23 November before running the plan's acceptance paths, so the planned dates (a hold until 7 December, a draw on 30 November) are the ones tested.
- **History starts in 2025**, not 2026, and the `past` exchange is the December 2025 family draw rather than one from January 2026.
- **Counts.** 76 claims and 121 notifications against “about 75” and “about 20”: item-added notifications are on for the whole history, so they run from 2025.
- **Changed-field markers.** Restoring an item clears the `removed` marker on its claims; the plan left this open.
- **`items.update` on a removed item** returns `invalid_state` (restore first); the plan named the code but not this case.
- **No time-zone field.** No rule depends on a local calendar date, so the account stores none.
- **Run-created IDs** follow the `-r<n>` rule above; the plan did not publish one.
- `exchanges.create` does not join the organizer (the plan's acceptance path joins separately), while `exchange.opened` adds the acting member as joined, as the plan states.

Not in this version, as in the plan: stores, price lookup, payments and chip-ins, shipping, photos, public registries, suggestions on someone else's list, archiving, creating or leaving groups, redrawing or cancelling an exchange, and delivery of notifications outside the App.

Known limits: holds ignore daylight-saving changes (exactly 336 hours); one account per App instance; a group has at most 12 members and an exchange at most 10 participants; text limits count UTF-16 units.

## Workflow-to-test mapping

| Workflow | App-only tests | Real MCP | Browser |
| :--- | :--- | :--- | :--- |
| W1 | T01–T03 | hidden values, policies | own list shows no claim; read-only profile |
| W2 | T04–T06 | item added by the Agent then reached by an event | add, edit, remove, restore, refused write, form checks, product link |
| W3 | T07–T10 | reserve, replay, conflict, stale version, lapse at the boundary | reserve, mark purchased, release |
| W4 | T11–T14 | an undrawn exchange expires by the clock | join, leave, create, a past join-by date refused, Draw names off while not ready, a successful draw |
| All | T15–T16, fixture test | seed floors, reset ×20, one jump against daily steps, run isolation | reload, event after refresh, stale form, lost response, no management access, 800 px and 390 px, not-found pages (also for a malformed address), search with several matches, no script errors |

Still for human review: realism of the lists, that every person is invented, and the use of retailer product names and prices.
