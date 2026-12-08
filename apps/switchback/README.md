# Switchback

Switchback is a resettable campground reservation App, built for the approved proposal in [#25](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/25) ([`proposals/environment/switchback.md`](../../proposals/environment/switchback.md)). Its workflows follow Recreation.gov's public pages; the $10 change fee is modelled on its [rules page](https://www.recreation.gov/rules-reservation-policies). The 15-minute cart hold, release schedule, refund ladders, cutoffs and alert effects are Switchback's own rules; `contribution/dataset.json` lists each rule with its source and access date. A booking can check out cleanly and still be wrong for the people going, and the end state shows which happened.

This is **M2 with the delivery evidence** of `docs/submission-evidence.md` (#260): workflows 1-4 through MCP tools and eleven pages on the public business Web Host, per-facility policy records, three reset fixtures with default scenario schedules, reset, business tests, checks (a) to (e) and (g), and a publisher script that delivers notices to real Mail. Check (f), the independent reproduction, is still open (see [Remaining work](#remaining-work)). The larger fixtures now rest on real records, so the earlier human read-through (2026-11-29) no longer covers them: `dataset.json` is back to review status `pending` until Rohan reads them again.

**Evidence:** [`evidence/README.md`](evidence/README.md) is the delivery evidence index: Recreation.gov reference screenshots, the ordered GUI sequences for every workflow with their error, cancel and stale paths ([`evidence/sequences.md`](evidence/sequences.md)), the Mail dependency row, and the dataset coverage report ([`evidence/coverage.md`](evidence/coverage.md)).

## Run it

Node.js 18+. The business tests need no packages; the browser test needs the repository's Playwright dev dependency.

```sh
# From this directory: business tests (with checks (a) and (b) and the fixture checks) and the example event
npm test
npm run example

# From the repository root: real Core with separate Agent and Infra MCP connections
node runtime/cli.cjs verify --app apps/switchback
node runtime/cli.cjs verify --app apps/switchback --with examples/apps/mail
node apps/switchback/tests/platform-checks.cjs   # (c), (g), retries and stale versions
node apps/switchback/tests/schedule-checks.cjs   # (d) and (e)
node apps/switchback/examples/publish-to-mail.cjs

# Dataset coverage (also checked by npm test)
node apps/switchback/scripts/coverage-report.cjs --check

# Pages
node apps/switchback/examples/web-demo.cjs --fixture minimal
node runtime/web/server.cjs --app switchback --registry apps/switchback/registry.json   # the Host on its own
npm ci && npx playwright install chromium && node apps/switchback/tests/browser.cjs
node apps/switchback/tests/clickthrough.cjs   # every route and control, reload, back/forward

# Evidence screenshots (rewrite evidence/screens and evidence/sequences.md; reference pages need network)
node apps/switchback/evidence/capture.cjs
node apps/switchback/evidence/capture-reference.cjs
```

## Workflows

All times are facility time at a fixed UTC offset, and follow the environment clock (`ctx.virtual_now`). Switchback has no scheduler or clock event. Hold expiry, rung changes, no-show release, refund posting and alert activity are computed from stored due times at each read and write. Reads never store anything. The next write or event commits what fell due, and creates any notice that falls due then.

| # | Workflow | Tools | Errors |
| :--- | :--- | :--- | :--- |
| 1 | Search and site detail. Sites list electric hookup and amperage, maximum vehicle length, ADA access, walk-in distance, occupancy and pets. Filters are off by default, and an unknown attribute never matches a filter. Night states are `unreleased`, `open`, `held`, `booked` and `closed`; nights release 180 days ahead at 07:00. Each campground also carries a landscape kind (`scene`), a review rating with its count, a map point and the straight-line distance in miles from the account's home (`null` when the seed has none). | `facilities.search`, `facilities.get`, `sites.search`, `sites.get`, `policy.get` | `not_found`, `invalid_dates`, `stay_too_long` |
| 2 | Reservation lifecycle: 15-minute hold, preview, confirm, receipt. The preview pre-fills the default saved equipment, the companions marked for the party and the default card. The booking form checks only equipment length, party size and pets. | `cart.hold`, `cart.release`, `reservations.preview`, `reservations.confirm`, `account.get`, `wallet.list`, `wallet.set_default`, `equipment.save`, `companions.save` | `night_in_past`, `not_yet_released`, `site_taken`, `site_closed`, `hold_expired`, `equipment_exceeds_site`, `occupancy_exceeded`, `pets_not_allowed`, `preview_stale`, `preview_consumed`, `payment_declined`, `invalid_state` (releasing a hold twice), `invalid_arguments` (a new companion without a name) |
| 3 | Modify, cancel and no-show. The refund ladder is the facility's policy record. A change holds the new nights, re-runs workflow 2's checks and releases the original nights at confirm, which cannot be undone. Without check-in the site is released at 21:00 on arrival day, or 12:00 the next day after a late-arrival notice. | `reservations.list`, `reservations.get`, `reservations.modify.preview`, `reservations.modify.confirm`, `reservations.cancel.preview`, `reservations.cancel.confirm`, `reservations.late_arrival` | `night_in_past`, `outside_change_window`, `different_facility`, `already_cancelled`, `already_checked_in`, `invalid_state`, `notice_too_late`, `preview_stale` |
| 4 | Conditions and alerts. An active alert marks a stay affected without changing its state or ladder. An active electrical outage removes its sites from the electric filter. A closure cancels the whole stay with a full refund. | `alerts.list`, plus the scenario events below | `invalid_event` |

Every tool name carries the `switchback.` prefix. Writes take `expected_version` and `request_id`. Core returns `stale_version` for a stale version and `idempotency_conflict` for a reused request ID with different arguments. A retried write with the same request ID returns the original receipt.

### Refund policy records

Each facility points to a policy record in the seed. A rung ends at a time on a given day before arrival and sets the cancellation refund (a fixed fee, the first night and/or a percentage kept) and whether a change is allowed and at what fee. The manifest fixture has two records:

- `pol-standard` (the proposal's default ladder): rungs change at 00:00 on the 14th and 4th day before arrival and at 15:00 on arrival day. A cancel refunds everything; all but $10; all but $10 and the first night; nothing. Changes cost $10 in the first two rungs.
- `pol-flex-3day`: free changes and cancellations until 18:00 three days before arrival, then 50%. These are Task #113's terms.

The two larger fixtures carry the real terms of their campgrounds in the same schema (sources under [Data](#data)): `pol-standard` there is the published individual-site terms ($10 kept on any cancellation; from the day before arrival also the first night; $10 to change dates, no change once the stay has begun), `pol-park-noshow` adds the park campgrounds' $20 no-show fee, and `pol-three-day` asks for cancellations three days ahead.

### Scenario events

Infra applies these with `env.apply_event`. An event naming an unknown record, or not applicable in the current state, is rejected with `invalid_event` and changes nothing.

| Operation | Effect |
| :--- | :--- |
| `switchback.inventory.claimed` | A competing booker takes each listed night that is `open`; held or booked nights are skipped. |
| `switchback.alert.posted` | New alert. Affected holders get a notice. |
| `switchback.alert.updated` | Replaces kind, sites, window or text. Affected marks and the electric filter are recomputed; holders whose status changed get a notice. |
| `switchback.alert.cancelled` | Ends the alert at the event time and lifts its effects. Expiry needs no event. |
| `switchback.closure.ordered` | Closes nights; cancels each covered stay (`closure_cancelled`), including one already checked in, with a full refund posting three days later, and a notice. |
| `switchback.reservation.checked_in` | `confirmed` to `checked_in` from arrival day on. |

[`examples/scenario.json`](examples/scenario.json) is a valid closure event; [`examples/run.cjs`](examples/run.cjs) applies it to the fixture.

## Notices and Mail

Confirmations, changes, cancellations, closures, alerts, no-show releases and posted refunds create a notice in the account's `notices`, in the same commit as the business change. Each notice holds a full CloudEvents message for Mail 1.3.0's `channel.email` receive contract (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, type `org.pale.mail.notification.v1`), with the notice ID as the CloudEvents `id`. Every commit validates these messages against a pinned copy of Mail's wire schema ([`schemas/router-message.schema.json`](schemas/router-message.schema.json)). The publish direction is declared in `contribution/contribution.json`. Switchback does not record delivery.

No host-side publisher exists on main, so the package ships one: [`examples/publish-to-mail.cjs`](examples/publish-to-mail.cjs). The proposal's `app:verify --with examples/apps/mail` command also passes (see below), but it only adds Mail to the assembly and does not start Messaging.

**Required public dependencies of the publisher.** Besides this package it needs, from the public checkout: the pinned runtime (`runtime/`, including `runtime/messaging/`), Mail 1.3.0 (`examples/apps/mail/`) and the repository-level Mail registry [`examples/registry.mail.json`](../../examples/registry.mail.json), which both the script and the Messaging config ([`examples/messaging/config.json`](examples/messaging/config.json), field `registry`) name. A copy holding only this package, the runtime and Mail fails until that registry file is present. The App itself (tools, pages, checks) needs none of them.

- **What it does:** applies the example closure event through real Core, starts Messaging with `runtime/messaging/service.cjs --publisher switchback` and the trusted config in [`examples/messaging/config.json`](examples/messaging/config.json), calls `router.publish` for each stored notice, and reads each one back with Mail's own `mail.get` using `receipt.event_id`.
- **When it runs:** after the write or event that creates the notices and before the next `env.advance_time`, because Messaging delivers at the receiver's current virtual time.
- **Which notices are new:** it offers every stored notice in creation order, with the notice ID as both `request_id` and CloudEvents `id`. Messaging keeps the receipts, so a notice it already delivered returns `duplicate: true` with its original `event_id` and Mail does not change.
- **Outcomes it shows:** a committed delivery read back from Mail; a retry that is deduplicated; a rejection before delivery, staged with a config that has no grant for the recipient ([`config-no-grant.json`](examples/messaging/config-no-grant.json)), which returns `recipient_not_authorized` and leaves both Mail and Switchback unchanged (in the reference router a refusal by Mail itself halts the run, so the rejected case uses a missing grant); an **incompatible contract** (next bullet); and an **unknown acknowledgement**: Mail commits the message but the reply to Messaging is lost. That case is staged the way `runtime/messaging/tests/test_time_trace.cjs` stages it, without changing `runtime/`: the script runs the reference router in-process and makes its receiver call throw after Mail's `env.apply_event` returns. Messaging answers `unknown` (`receiver_unconfirmed`, `stop_run: true`, the attempted `event_id`, no commit time) and halts the run, so the next publish is refused with `run_halted`. The publisher stops offering notices and reconciles from Mail's own records instead of retrying: Mail's Infra `env.event_status` shows the event committed once and `mail.get` returns the message, while Switchback still holds its notice and business result. As the proposal says, such a run is stopped for reconciliation and not scored.
- **Incompatible contract.** Before it delivers, the router compares the publisher's declared contract with the receiver's: schema ID, event type, payload schema and the hash of the wire schema. The script stages a publisher whose copy of the wire schema differs from Mail's in one constraint (the body's `maxLength`, 40000 against Mail's 20000) and starts a real router process on it. The same valid notice is refused with `rejected` / `incompatible_contract`: nothing reaches Mail, the run is not halted and Switchback keeps its notice. A control run stages the same package with an identical schema copy and delivers, so the changed constraint is the only cause. The router accepts publisher packages only inside the checkout, so the two staged packages (Switchback's `contribution.json`, unchanged, plus the schema copy) are written under `.artifacts/switchback/incompatible-contract/` for the run and removed afterwards; this package and `runtime/` are not changed.
- **Evidence output:** `--evidence FILE` writes the result as JSON: App and Mail versions, the `router.publish` request (notice ID as `request_id` and CloudEvents `id`), each receipt and the Mail message read back. Recipient or business confirmation is not applicable: the notices go to the account holder's own Mail account.

`node runtime/cli.cjs verify --app apps/switchback --with examples/apps/mail` (or `npm run app:verify -- --app apps/switchback --with examples/apps/mail`) runs the public verifier with Mail 1.3.0 added to the assembly, as the proposal names it. It checks that Switchback loads and runs next to Mail; it does not start Messaging or deliver anything. The publisher script above is the delivery proof.

## Pages

Eleven pages, declared with the optional `pale.web` extension in [`contribution/gui.json`](contribution/gui.json) (`gui_ref` in `contribution.json`) and served by the public business Web Host (`runtime/web/server.cjs`). The Host serves the page [`gui/web/index.html`](gui/web/index.html), the controller [`gui/src/app.js`](gui/src/app.js), the stylesheet [`gui/web/style.css`](gui/web/style.css), the icon and the photos under [`gui/web/`](gui/web) (`root`), and with `spa: true` it answers every page path with the same page, so each route below is a real address that survives a reload, a direct visit and back/forward (History API, no URL fragment). The routes follow the reference product's addresses:

| Page | Route | Tools it shows |
| :--- | :--- | :--- |
| Home | `/` | `facilities.search`, `facilities.get`, `reservations.list` |
| Search | `/search?q=&arrival=&departure=&campground=&electric=&vehicle=&ada=&walkin=&party=&pets=&free=&sort=&order=&page=` | `facilities.search` (with `query`), `facilities.get`, `sites.search` with every filter, `account.get` |
| Campground, with alerts | `/camping/campgrounds/<id>?tab=&start=` | `facilities.get`, `alerts.list`, `sites.search` (ten nights), `policy.get` |
| Campsite | `/camping/campsites/<id>?arrival=&departure=&month=` | `sites.get`, `facilities.get`; hold with `cart.hold` |
| Cart and checkout | `/cart?hold=&site=&arrival=&departure=&until=` | `account.get`, `reservations.preview`, `reservations.confirm`, `cart.release` |
| Receipt | `/account/reservations/<number>/receipt` | `reservations.get`, `wallet.list` |
| Reservations | `/account/reservations?state=` | `reservations.list` (the state filter is the tool's) |
| Reservation detail | `/account/reservations/<number>` | `reservations.get`; modify, cancel and late-arrival panels with their previews and confirms |
| Account and wallet | `/account/profile` | `account.get`, `wallet.list`, `wallet.set_default`, `equipment.save`, `companions.save` |
| Rules and reservation policies | `/rules-reservation-policies/<campground>` | `policy.get` |
| Photo credits | `/photo-credits` | none (reads `photos/credits.json`) |
| Help Center | `/help` | `policy.get` |

Each page renders what its tools return. The controller has no business rules and no browser store. The address holds the page state (the search form, sorts and result page, the campground tab and start date, the calendar month, and a cart hold's ID, site, dates and expiry, so a reload of the cart keeps the checkout); memory holds only whether the filter panel is open, the preview and form choices of the checkout in progress, and the outcome of the last action. "Today" for the availability list and calendar is the first night the tools no longer mark as past, found with one-night `sites.get` reads; no tool or data change was needed. Writes carry the version the page last read and a request ID that a retry reuses. Checkout starts from the saved defaults by leaving those fields out, so the tool's own pre-fill applies and the stale card and trailer show on the preview, with no warning (the routine path is meant to check out cleanly).

The pages follow the reference product's layout (measured with `gui-layout-compare`, [`evidence/layout/`](evidence/layout); compared screen by screen in [`evidence/README.md`](evidence/README.md)), without its branding, logos or photos:

- **Shell.** A thin top band with the product line, a white header with the Switchback mark on the left and, on the right as on the reference, a search box, Help (a small Help Center page, as the reference's Help opens its Help Center: four topics that lead to the App's pages, then the common questions, each answered with the rule `policy.get` returns, said to the camper), the account holder's name (the account page) and a menu button that opens the navigation (Find camping, My reservations, Account and wallet, Rules and reservation policies, Help Center, Photo credits); the page; and a dark footer with link columns. No side rail. The status line that repeats each outcome in words is for screen readers only.
- **Home.** A photo banner with the search card: a tab row (Explore All, Nearest First, Lowest Price, Top Rated; the tab sets the order of the results), one search field and a SEARCH button, as on the reference, and, inside the card, photo tiles of the nearest campgrounds (one column per tile up to four, so the grid has no empty slot; the name on a band over the photo, as the reference's category tiles); the upcoming trips as cards; two photo panels for the rules and for the alerts and closures on record; then "Explore campgrounds near <home>" in two columns, as the reference's "Explore Destinations & Activities": a 460 px list of campground rows (photo, region and distance, rating, starting price) beside the location drawing.
- **Search results.** As the reference's result page: a control bar on top carries the query, the two dates, a Filters button and Search, and stays at the top of the window while the page scrolls. The campground choice, the six attribute filters and "free every night" sit in the panel the Filters button opens, and the button counts the attribute filters set. Below, a 592 px column of campground rows: photo on the left with a line over it ("Enter dates for availability", or how many matching sites are free once dates are searched), then the kind, the name, region and distance from home, accessible sites, and a foot with the star rating, its review count and the nightly price range in whole dollars ("$22 – $42"). The count reads "1 - 3 results of 3" against the real total, with a Sort by menu (name, closest, lowest price, highest rated). Search sites is disabled, with the reason beside it, while the form shows the search already on the page. A page holds five campgrounds, so the two larger fixtures page with Previous and Next. Site results for the dates (count, the filters in force as removable chips, their own sort and the availability matrix) come between the bar and the rows.
- **Where the reference has its map.** The right-hand column holds a drawing of where the listed campgrounds lie relative to home, from their coordinates, captioned "Not a map: Switchback has no maps, roads or directions." It has no pan, zoom, pins or directions: the approved proposal's scope excludes maps.
- **Not offered, by scope.** No save (favourite) action: the proposal fixes the Agent operations at 22 named tools and the account's saved records at cards, equipment and companions, and saving a campground is neither, so a button would have nothing to call.
- **Campground.** Alerts and closure notices first, a three-photo gallery across the window (the campground's three photos, the main one in the middle, as the reference's gallery), then kind, name, region, distance, rating and the Reservation Rules link, and the description. Tabs as on the reference: Campsite List (a bar with the date range and a site search; Sort and Filters on the left and the five-day paging on the right; the month over the date columns; every site by ten nights from the campground's today; two clicks on open nights pick a stay and offer the campsite page for it; the letter key is a closed panel under the table) in a 750 px column beside the location drawing, where the reference has its campground map; Site Details (an at-a-glance line and the site table); Rules & Cancellations (a section list on the left, the rules as a Rule name / Description / When? table, each rule said to the camper with the figures of the enforced rule, then changes and cancellations with the refund and change table), as the reference's tab; and Alerts.
- **Campsite.** The CAMPING chip, "Site: B10, Loop: B", the part-of line (campground and region) and six attribute cards named as the reference's ("Pets Allowed", "RV or Trailer (Max length 40 ft.)", "50 Amp Electric Hookup") on the left, and on the right, where the reference has its photo carousel, the campground's three photos one at a time with dots and Previous/Next, captioned as photos of the campground. A side navigation (Site Availability, Campground Location, Site Details, Allowable Equipment, Need to Know) beside the sections in the reference's order: a two-month calendar whose nights come from `sites.get` (click an arrival, then a departure) and a date form whose Show nights is disabled, with the reason, until the dates differ from those shown; the location drawing where the reference has its campground map; the site details grid; the equipment the site takes (its recorded vehicle length, and whether checkout checks it); Need to Know (what checkout checks and does not, from the site and the campground's rules); and a booking bar at the bottom of the window with the campground, the site, the night states, the price for the stay and the one primary action (Hold, or Enter dates, which takes the focus to the arrival date and marks the date form).
- **Cart, receipt, reservations, account.** Checkout and the receipt show the booking steps (Hold, Details, Review, Confirmation) with an order summary beside the form. Reservations are rows with the campground photo, grouped into Upcoming and Past and cancelled, with state tabs. These are sign-in pages on the reference, so they have no live layout pair (see [`evidence/layout/README.md`](evidence/layout/README.md)).
- **Rules.** One centred column titled "Rules & Reservation Policies" with a campground picker and a table of contents; each policy is headed for the camper by the campgrounds it applies to ("Reservation Policy for Cedar Flat, Lakeshore and Pine Hollow"), in Title Case, in its heading and its table-of-contents entry, not by the record's name; per policy, fees and definitions as label and text rows, then the enforced rules as rows of the same kind (rule name, then the rule said to the camper, "You may reserve a night up to 180 days ahead", with the figures `policy.get` returns), then the refund and change table.
- **Readable records.** Campground and site names lead. No page and no Mail notice prints a stored ID: a reservation, a payment and a closure notice show their number (the digits of the stored ID, so `res-0024` reads "Reservation number 0024"), and holds, alerts, cards and the account show no identifier at all. Dates read as "Fri, Jun 18, 2027" and times as "Fri, Jun 18, 2027, 9:00 PM" in the campground's local time (its fixed offset), with no offset printed, as on the reference. Availability uses the reference's legend letters (A available, R reserved, H in someone's cart, X closed, NR not yet released, P already past).
- **Previews as sentences.** Booking, change and cancellation previews read as labelled sentences and a refund table, each with a way back (Back to details, Discard change, Keep reservation). Discarding a change releases its hold.
- **Outcomes that stay.** A receipt (reservation, amount, payment reference) or an error stays on the page where the user acted until the next action: errors sit next to the form or button that caused them, and the status line repeats them in words. A `stale_version` error offers a Refresh that re-reads the page and keeps the checkout in progress.
- **Confirmations.** Releasing a hold, removing a companion and filing a late-arrival notice ask first in a dialog. Booking, changing and cancelling confirm only from a preview.
- **No control that is certain to fail.** Holding nights that are reserved, closed, past or not yet released, confirming with an expired card, and changing a stay in a period that does not allow changes are disabled or replaced with the reason. So are form buttons that would change nothing: Add equipment and Add companion until the form is filled, Search sites and Show nights while the form shows what is already on the page, Preview change and Preview cancellation while that preview is open. The site page's photo Previous and Next turn the photo and its caption ("Photo 2 of 3"), wrapping at the ends. Write controls the run's permission profile does not list are hidden, with a note (the `browse` profile hides the confirms and Make default; the read-only `scenario` profile hides every write), and the Host refuses a direct request for them.
- **Missing records.** An unknown ID or address shows a Not found page that replaces the previous content and title.
- **Text size.** App text is 12px or more and body text 14px.

**Pictures.** Each campground in every fixture has three photographs of real public campgrounds, used as stand-ins (the names on the pages are invented), plus the home banner and the two home panels: 51 files under [`gui/web/photos/`](gui/web/photos), each from a different source photo and each a US federal government work in the public domain (Forest Service, National Park Service, Bureau of Land Management) taken from Wikimedia Commons, centre-cropped and re-encoded as WebP, all under 120 KB. [`gui/web/photos/credits.json`](gui/web/photos/credits.json) records each file's source page, the file fetched, author or agency, licence and the changes made, and the licence as read through the Commons API (`LicenseShortName`, the public-domain template on the file page, and the date checked); the Photo credits page shows them. Every photo was looked at full size: no brand names, logos, uniforms, insignia, readable plates or recognisable people as the subject. The location drawing is drawn in the browser on a canvas from the records' coordinates. The 15 icons are 24x24 PNG files drawn from simple shapes by [`gui/icons.cjs`](gui/icons.cjs), self-made and dedicated to the public domain (CC0 1.0); the GUI content policy disables SVG in pages, so the PNG bytes are embedded in `app.js` and turned into `blob:` URLs in the browser. `node gui/icons.cjs --check` and a business test confirm that the embedded icons decode to the pixels the drawing code produces; another business test checks that every campground of every fixture has its three credited photos under 120 KB, that every shipped photo is credited with its Commons licence check, and that no source photo is used twice.

### Start the pages

```sh
node apps/switchback/examples/web-demo.cjs --fixture minimal          # or high-country, desert-rivers
node apps/switchback/examples/web-demo.cjs --fixture high-country --until 2026-06-20T12:00:00-06:00
```

Open the access link the script prints. The clock needs care. Core starts a new instance at the registry's `initial_time`, and the shared `apps.registry.json` uses 2026-11-18 for every App, while the minimal fixture's clock is 2027-05-20 (and the other fixtures have their own). At 2026-11-18 the June 2027 nights are unreleased and the seeded upcoming stays read as months away. So the script starts the Host, then acts as the trusted Infra caller: it loads the chosen fixture with `env.load_seed` at that fixture's clock, which also makes that clock the reset point. It loads only when the run is not already at that fixture's baseline (or with `--reload`), so restarting keeps earlier changes. `--until` applies the fixture's default schedule up to that instant and advances the clock. When `apps.registry.json` has no Switchback entry the script uses a disposable registry whose `initial_time` is `fixtures/clock.json`.

**Starting the Host directly.** The Host takes its Apps from a registry file, and the shared `apps.registry.json` does not list Switchback yet (see [Remaining work](#remaining-work)). So `node runtime/web/server.cjs --app switchback` on its own exits with `App not enabled in assembly`. Name the package's own registry, [`registry.json`](registry.json), which lists only Switchback and starts a new run at the minimal fixture's clock:

```sh
node runtime/web/server.cjs --app switchback --registry apps/switchback/registry.json
```

That serves the manifest seed (`fixtures/minimal.json`) at 2027-05-20 09:00 -07:00 and prints the access link. It needs nothing but this package and `runtime/`. The other two fixtures and `--until` need `web-demo.cjs`, because only Infra can load a seed or move the clock. Once the shared registry has the entry the command works without `--registry`, but a new run then starts at the shared 2026-11-18, when the June 2027 nights are unreleased, until Infra moves the clock. A test keeps `registry.json` equal to the manifest version and `fixtures/clock.json`.

The Host's own permissions apply: it offers only the `sandbox` and `scenario` profiles; Infra can reset a run to `browse` or `full`. The browser test, [`tests/browser.cjs`](tests/browser.cjs), drives all four workflows through the pages and compares them with the same tools and Infra snapshots (90 checks: the access link landing on Home with the token gone from the address, home cards and trips, the home search card, the search bar above the results and staying at the top while the page scrolls, the location drawing marked as not a map, the Filters button and its count, the search kept in the address, campground rows (photo, rating, distance, sort, availability for the dates), the count against the real total and paging on the six-campground fixture, no save control, search results with count, filter chips and sort, the availability matrix, the campground's ten-night campsite list and tabs, picking a stay in it, the campsite calendar, photos, location drawing and equipment, night states, the booking bar, disabled holds with reasons, a stale page refused with `stale_version` and its Refresh, the cart surviving a reload, stale defaults on the preview, Back, Discard and Keep, an expired card, booking with the receipt kept visible, change fee, cancel refund, the late-arrival dialog, an alert invisible until Infra applies it, the booking steps and order summary, reservations grouped into Upcoming and Past, wallet, equipment and companion writes with the removal dialog, policy text and the campground picker, Not found, 12px text on all eleven pages, no stored ID printed on any page, the `browse` and read-only profiles and a direct forbidden write, icons, 390 px layout, no console or content-policy errors). The click-through check, [`tests/clickthrough.cjs`](tests/clickthrough.cjs), visits every route and page state directly and after a reload, clicks every distinct control on each (on a freshly reset run each time) and checks it responded, walks back and forward through the whole history, and fails on any console error, page error, failed request or HTTP error. Screenshots go to `.artifacts/web/switchback/`. The curated, annotated sequences in `evidence/` come from [`evidence/capture.cjs`](evidence/capture.cjs), which checks each step the same way and takes each screenshot as the full page at the width of the reference captures (1280 px).

**A run inside 2025-2026.** The minimal fixture's clock (2027-05-20) follows the proposal's examples, which are set in June 2027. `--fixture desert-rivers` (clock 2026-10-02) and `--fixture high-country` (clock 2026-06-12) start the pages inside the dataset window; sequence S12 in the evidence books a stay at the desert-rivers clock.

## Time

Agent reads and writes never move the clock. Time moves only when Infra calls `env.advance_time` or applies an event at its `at` time. A hold that should lapse, a refund rung that should pass or a no-show release therefore happens within a task only if the task's scenario schedules a clock advance or an event past that deadline.

Each campground keeps one UTC offset all year, its local offset in its main season; daylight saving changes are not modeled. The high-country campgrounds use summer time: -06:00 in Montana and Wyoming, -07:00 in the Pacific-time Wallowa Mountains and Idaho County. The desert campgrounds use winter time: -07:00 in Arizona and New Mexico, -08:00 on the California bank of the Colorado River. The minimal fixture's Idaho campgrounds use -07:00.

## Permissions

`fixtures/policies.json` has four profiles. `scenario` allows only reads and `sandbox` allows every tool, matching the reference Apps. `browse` leaves out the three confirms and `wallet.set_default`, and `full` allows them. Switchback keeps no approval state; a task harness picks the profile.

## Data

Three reset fixtures, written by [`fixtures/generate.cjs`](fixtures/generate.cjs) from fixed seeds (the same seeds give the same bytes; `node fixtures/generate.cjs --check` and a test confirm it). All use one account (Dana Okafor) and the identity binding in `fixtures/binding.json`. See [`contribution/dataset.json`](contribution/dataset.json).

| Fixture | Clock | Facilities | Sites | Reservations | Seeded claims | Schedule events |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [`minimal.json`](fixtures/minimal.json) (manifest seed) | 2027-05-20 09:00 -07:00 | 3 | 12 | 27 | 0 | 35 |
| [`high-country.json`](fixtures/high-country.json) | 2026-06-12 08:00 -06:00 | 7 (-06:00) | 341 | 13 | 874 | 38 |
| [`desert-rivers.json`](fixtures/desert-rivers.json) | 2026-10-02 07:30 -07:00 | 6 (-06:00 and -07:00) | 345 | 14 | 1,086 | 38 |

**Real records.** The catalogue of the two larger fixtures comes from public sources, collected on 2026-12-08 without an account or API key and within each site's robots rules:

- the Recreation Information Database full export (`https://ridb.recreation.gov/downloads/RIDBFullExport_V1_CSV.zip`, the open data behind Recreation.gov; US federal data, free reuse with attribution, SHA-256 `ba68706c…4153091`): every campsite of 13 campgrounds with its type, loop, accessibility, electric hookup, maximum vehicle length, maximum people, pets, site access and hike-in distance; check-in and check-out times; the cancellation terms;
- Forest Service, National Park Service and Army Corps of Engineers pages, live and from the Wayback Machine for 2025 and early 2026: fees by site type, seasons (2025, 2026 and the published 2027 openings), reservation seasons, stay limits, and the alerts and closures of the window (fire restrictions, a water shut-off, a water outage, an area closure, winter loop closures).

`node scripts/extract-real-data.cjs --raw <dir>` turns the raw files, which stay outside the repository, into [`fixtures/real/extract.json`](fixtures/real/extract.json); [`fixtures/real/provenance.json`](fixtures/real/provenance.json) lists every source with its collection time, SHA-256 and licence: the RIDB export by its download URL, each agency page by its site and Wayback snapshot time only, so the repository holds no link to a real listing (the full addresses stay in the local raw manifest). The extract is anonymised: campground names, regions and ratings are invented (the earlier ones are kept), loops become letters, site labels keep only the site number, map points are rounded to 0.1 degree, and no real ID, link, business or person is kept; place names inside alert and rule text are rewritten. Attributes, fees, dates, seasons and rule terms are kept as published. Each site keeps the ID its position had in the earlier catalogue, so IDs such as `gl-A07` stay stable. [`fixtures/provenance/<fixture>.json`](fixtures/provenance) labels every facility, site, policy, closure and alert `real`, `mixed` or `synthetic` with its source; the mixed ones say what was inferred (for instance "late May to early September" read as the Friday before Memorial Day through Labor Day, a 2027 opening assumed from the same rule, an alert end that falls between two snapshots) or set (a handful of sites marked "pets not allowed" or "unknown" so the proposal's filters have something to exclude, because no sampled site says so). [`evidence/coverage.md`](evidence/coverage.md) gives the counts by record kind, month and source.

**Synthetic records.** The account's own records stay synthetic, as the reviewer asked: holder, wallet, equipment, companions, reservations and payments, made consistent with the real catalogue (stays only on open nights at sites that fit the saved trailer, at the real nightly fee, cancellations keeping the real $10 fee). Other bookers' claims and the scenario schedules are synthetic too. `minimal.json`, the manifest seed, stays synthetic in full: it is the proposal's worked example, the tasks and checks pin its values, and its clock (2027-05-20) lies after the window. The generator and its fixed text were written with AI assistance; the records come only from the script and the extract.

`minimal.json` is the M1 fixture plus five stays from the quiet-month pass below: two policy records, three cards, 27 reservations from 2025-01-02 to the two upcoming stays. Cedar Flat and Pine Hollow are open all year, so the winter stays in the history are real (loops B and C are plowed). The account's home is Boise, ID, where card distances are measured from. The saved defaults are stale on purpose. The default card belongs to Dana's mother, one card is expired, the default equipment is an old 18 ft trailer, and one site has an unknown vehicle length.

The two larger fixtures follow the proposal's scale: 6-7 facilities with two policy records each, 341 and 345 sites covering all six attributes with some unknown values, three cards under two cardholders (one expired, the default is Carol's), 2-3 equipment records, 5-6 companions, history from early January 2025 and four upcoming stays. The account's home is Bozeman, MT in `high-country` and Phoenix, AZ in `desert-rivers`. The real seasons close nights: the mountain campgrounds close for the winter on their published dates, one stays open all year but takes reservations only from April 15 to October 15, the desert lake campgrounds take reservations only from November 1 to March 15 (first come, first served otherwise, so not bookable here), and the reservoir campground on the mesa opens April 15 and closes October 15. Closed nights read `closed` and a hold there is refused with `site_closed`. Each facility keeps one fixed UTC offset, the one in force at its fixture's clock. Other bookers' claims fill part of the open nights in the 180-day released window (busy weekends, quiet weekdays); nights beyond it are unreleased by rule, so no inventory is seeded there. Infra loads them with `env.load_seed` at the clock above; the manifest seed stays `minimal.json`.

Seeded history is on or after 2025-01-01; task clocks and every scheduled event are on or after 2026-01-01. A test checks every date in every fixture, schedule and claim-times file.

### Coverage of 2025-01 to 2026-12

[`evidence/coverage.md`](evidence/coverage.md) (and [`coverage.json`](evidence/coverage.json)), written by [`scripts/coverage-report.cjs`](scripts/coverage-report.cjs), counts each fixture's represented dates (bookings, check-ins, cancellations, stay nights, payments, alerts, closures, other bookers' claims, saved-record edits) in `America/Phoenix`, with per-fixture SHA-256, distinct-date counts, a month-by-month table and the gaps. `npm test` fails if the committed report differs from a fresh run, and `tests/platform-checks.cjs` checks that the counted records load through `env.load_seed` and come back from the Agent tools.

- `minimal` is the full-window source: its clock is after the window, so every month of 2025 and 2026 is past activity.
- `high-country` and `desert-rivers` have clocks inside the window. Their history runs from January 2025 to the clock; after it they hold only future bookings, up to the end of the 180-day released window (high-country's ends 2026-12-08 by rule).
- The main history loop skips about a third of its 30-day steps, and the real seasons close many more, which leaves some months empty. `fillQuietMonths` in the generator adds one stay of the same account for each such month (a stay at a campground open that month, otherwise a booking made that month for a later trip), with its own random stream. The added reservations are listed in the report and in `dataset.json`.
- The report also counts real, mixed and synthetic records by record kind, by month and by source.

### Schedules and hidden values

Each fixture has a default scenario schedule in [`fixtures/schedules/`](fixtures/schedules) with 30-50 events (competing claims, alerts posted, updated and cancelled, closures, a check-in). Applied in order, they check a stay in, cancel one by closure with a refund that posts later, release a no-show, and mark and unmark stays affected. Claim instants were drawn once from OS entropy (`crypto.randomInt`) into [`fixtures/evaluator/`](fixtures/evaluator) and are never regenerated; the generator merges them into the schedule. These files are evaluator and Infra input: no tool, page or business source reads them, and a test enforces that.

The evaluator files were not touched when the catalogue became real. Every claim keeps its ID and its instant. A claim whose earlier site and nights are still open in the real seasons stays where it was (16 of 24 in high-country, 8 of 24 in desert-rivers, where the lake campgrounds take no reservations in October); the others move, by a fixed random stream, to open nights that start at least two days after the claim's instant, so every instant still falls inside its claim's window. Claim instants keep the offsets they were drawn in.

Fixture checks, in `tests/fixture-checks.cjs` (run by `npm test` and so by the verifier): each fixture passes the seed schema and `validateSeed`; IDs are unique in every collection; charges equal stay totals and refunds match their history rows to the cent; no site night is held by two stays or claims; every search filter matches some open sites and excludes others, and an unknown attribute never matches; each schedule has 30-50 events in time order that all apply.

## Checks

| Check | Where | Result |
| :--- | :--- | :--- |
| Business rules and every named error; each enforced rule mapped to its policy text and the preview or page it affects | `tests/business.test.cjs` | `npm test` |
| (a) Anchor runs: the reference passes every check; do-nothing fails exactly the checks that need a write; each wrong run fails exactly its declared checks | `tests/business.test.cjs`, `tests/scenarios.cjs`, `tests/checks.cjs` | `npm test` |
| (b) Mutation: 26 single-field mutants of the five reference end states; each fails its own check and only its listed derived checks; checks no mutant fails are reported (none) | `tests/mutation-checks.cjs` | `npm test` |
| Fixtures and schedules, as listed under Data | `tests/fixture-checks.cjs` | `npm test` |
| Dataset coverage: the committed `evidence/coverage.*` match a fresh run of `scripts/coverage-report.cjs`; no fixture has an empty month before its clock | `tests/fixture-checks.cjs` | `npm test` |
| Coverage loading: each fixture loaded with `env.load_seed` returns every counted reservation, payment and alert, with its counted date, through the Agent tools | `tests/platform-checks.cjs` | real Core |
| (c) Reset: 20 resets after the minimal fixture's anchor runs (audit exported first), and 20 per larger fixture after schedule events and Agent writes; each restores the loaded hash and clock with no outgoing notice left | `tests/platform-checks.cjs` | real Core |
| (d) Replay: each of the three schedules applied once with the clock jumping event to event and one `env.advance_time` jump to the end, once in six-hour `env.advance_time` steps with Agent reads between; same state hash, notices and Agent view | `tests/schedule-checks.cjs` | real Core |
| (e) Hidden values: an observer reads the Agent tools every 12 hours; no output shows an alert, update, cancellation, closure, check-in or claimed night before its event; copies differing only in the claim-times file (all claims redrawn, or one late claim redrawn) give identical traces until the first differing claim; the page files hold no scheduled value | `tests/schedule-checks.cjs` | tool handlers |
| (g) Permissions: `browse` leaves the three confirms and `wallet.set_default` out of discovery and refuses each with `permission_denied`, hash and version unchanged; `full` lists them and each commits | `tests/platform-checks.cjs` | real Core |
| Retries, stale versions and consumed previews | `tests/platform-checks.cjs` | real Core |
| Pages against the tools, in Chromium (90 checks) | `tests/browser.cjs` | Web Host |
| Every route, control, reload and back/forward, in Chromium | `tests/clickthrough.cjs` | Web Host |
| Ordered GUI sequences for every workflow, full-page screenshots, each step checked against the tools or a snapshot; a record a step names is the one the page shows or the one record the action added | `evidence/capture.cjs` | Web Host |
| Public verifier (MCP discovery, schemas, history load, event, reset, isolation, restart), alone and with Mail in the assembly | `node runtime/cli.cjs verify` | real Core |
| Delivery to real Mail through Messaging: committed and read back, retried, rejected for a missing grant, unknown acknowledgement halting the run and reconciled from Mail, a publisher with a drifted wire schema refused with `incompatible_contract` | `examples/publish-to-mail.cjs` | Messaging |
| (f) Independent reproduction by a second person | | M3 |

(e) runs the tool handlers directly rather than through Core, so the 2,500 reads per trace take seconds; the first probe of each trace compares both paths. Core adds only the status and version fields to those outputs.

## Deviations from the approved proposal

- **Real data (changed work against the approval baseline).** The proposal says "No crawling, real facility data or photos" (`proposals/environment/switchback.md:80`; the proposal itself is unchanged). The reviewer then asked for real data as the bulk of the dataset ([#25 comment 7518859942](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/25#issuecomment-7518859942) and [comment 7523816916](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/25#issuecomment-7523816916)): every record kind a public source publishes, with businesses and people anonymised. **What changed:** the catalogues of `high-country` and `desert-rivers` (facilities, sites and their attributes, fees, seasons and reservation seasons, cancellation terms, alerts and closures) now come from the Recreation Information Database export and federal agency pages, anonymised as described under [Data](#data). **What stays synthetic:** the account's own records (holder, wallet, equipment, companions, reservations, payments), other bookers' claims, the scenario schedules, campground names, regions and ratings, the dates no source covers (labelled `mixed`), and the whole `minimal.json` manifest seed. Business rules, tools, output shapes and the evaluator files are unchanged. The photos were already real public-domain photographs.

## Remaining work

- Check (f), an independent reproduction from a clean checkout by someone who did not implement the flows: M3.
- A new human read-through of the real-derived fixtures (`dataset.json` review status `pending`).
- The `apps.registry.json` entry: adding Switchback trips `runtime/tests/clock.test.cjs:64` (`m.configs.size === 7`), which is outside this package. The one-entry change is ready and waits on the maintainers' answer in #25.

## Dependencies

Public runtime 1.6.0, Core API 1.2.0, contribution revision 0.4.0. `required_apps` is empty: the package runs with only its own files and the runtime. Mail 1.3.0 is an optional publish target. Calendar is not part of this delivery: Switchback never calls it and publishes nothing to it. A task may give the Agent Calendar alongside Switchback, as the approved proposal allows, but that belongs to the task's assembly, not to this App.

| Dependency | Needed for | Required? |
| :--- | :--- | :--- |
| Public runtime 1.6.0 (`runtime/`) | everything except `npm test` | required |
| Mail 1.3.0 (`examples/apps/mail/`) | the Mail publisher and `verify --with examples/apps/mail` | optional (workflows 1-4 complete without it) |
| `examples/registry.mail.json` (repository level) | the Mail publisher and `evidence/capture.cjs` (sequence S9) | required public dependency of those two scripts |
| Playwright with Chromium (repository dev dependency) | `tests/browser.cjs`, `tests/clickthrough.cjs`, `evidence/capture*.cjs` | required for the browser checks only |
| Python 3 with Pillow | shrinking evidence PNGs in `evidence/capture*.cjs` | optional (without it the PNGs are left uncompressed) |
