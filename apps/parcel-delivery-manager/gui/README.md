# Parcel Delivery Manager Web App

The pages of Northline Parcel, the fictional carrier of this App. `site/` holds the document (`index.html`), its stylesheet (`site.css`) and its pictures (`art/`); `src/app.js` is the controller. The shared public Web Host (`runtime/web/server.cjs`, runtime 1.6.0) serves these files and forwards only the Agent MCP tools the current policy permits. Nothing comes from the Host's shared shell or from another origin, and there is no App-owned server or bridge and no reviewer-only renderer.

## Start

From the repository root (Node.js 18+, no install):

```sh
node runtime/web/server.cjs --app parcel-delivery-manager --registry apps/parcel-delivery-manager/web.registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. `web.registry.json` lists only this package, so the root `apps.registry.json` is not changed. A new run starts from `fixtures/` at the clock in `fixtures/clock.json`. Starting against existing state never resets it. Use a fresh run with `--profile scenario` for read-only access. Loading a Task's history, injecting carrier events and advancing the clock stay on the separate Infra MCP connection; the page has no such route. To act as a collector or another person, Infra loads that account's ledger into its own run.

## Pages

Every view is a page with an address of its own. A direct visit, a reload and the browser's back and forward show the same page in the same state; filters, the search words, the chosen pickup point and the open form are part of the address.

| View in the approved proposal | Page and address | Tools |
| --- | --- | --- |
| Parcel inbox | **My deliveries**, `/`. Tabs for all active parcels, the ones that need action, the ones waiting for the carrier and the closed ones (`?show=`), and a search box (`?q=`); a tracking number typed in full opens its parcel. Rows are grouped by what is happening (needs your attention, arriving today, on the way, going back, delivered and collected, returned) and each leads with its date and stage | `shipments.list` |
| Parcel details and timeline | **Tracking page**, `/track/<id>`. The date that matters next in large with one sentence on where the parcel is, a status icon, a progress bar of the four stages, then the delivery details, the tracking history and what can be changed | `shipments.get` |
| Delivery options and pickup-point directory | **Manage delivery** on the tracking page; **Pickup points**, `/locations`: a map of the town from edge to edge of the page with a numbered pin for each point, a list of numbered cards, nearest first, over its left side, and a bar of filters over its top (`?kind=`, `?stepfree=`, `?open=`, `?from=`, `?point=`) | `options.get`, `addresses.list`, `points.list` |
| Change review and history | Each change is a page: `/track/<id>/change/date`, `/address`, `/hold`, `/pickup-point`, `/home-delivery`, with a form, a review step and the result; a pending request with Withdraw on the tracking page; **Change requests**, `/requests` | `change.preview`, `change.submit`, `change.cancel`, `changes.list` |
| Collection authorization and pass | **Collection** on the tracking page: the person's own pass, Authorize, Replace, Revoke; the authorization form, `/track/<id>/authorize`; **Collectors**, `/collectors` | `pass.get`, `collectors.list`, `grant.preview`, `grant.create`, `grant.revoke`, `grants.list` |
| Notices | **Notices**, `/notices` | `notices.list` |

An address for a parcel the person cannot see, or for nothing at all, says so and leads back. The address of a change that is no longer possible says why and offers no form.

## Page structure

- **The frame.** A band with the product's name, Refresh and the person's name; the carrier's logo and the five sections; the line "Up to date as of …" with the run clock; the page; a footer. The section that has parcels needing attention carries their count.
- **The date first.** A tracking page opens with a calendar tile (the month, the day, the weekday) and a headline: the estimated delivery day, the day and time to collect by, the deadline for choosing after a failed attempt, or the day the parcel was delivered, collected or returned. "Today", "tomorrow" and "yesterday" are worked out from the run clock the App reports (`as_of`) in the carrier's zone.
- **Stage progress.** Under it, a progress bar and four stages with the time each was reached: label created, in transit, out for delivery, delivered; or, for a pickup, ready for pickup and collected. A failed attempt or a return replaces the usual ending. A small icon beside the date shows the status.
- **Tracking history.** A table, newest first: a heading for each day, then a row per event with its time, what happened and the carrier's sentence.
- **Lists by arrival.** Rows show the date and the stage, not the last update. A delivered row says where the parcel was left or who signed.
- **Search.** The words are looked for under the chosen tab. When nothing there matches but another of the person's parcels does, the page says so and lists that parcel; it says no parcel matches only when none does.
- **A closed pickup point.** A parcel waiting at a point that is closed is not presented as ready to collect: its row, the top of its page and its pass say that the point is closed, that the parcel cannot be collected there while it is, and that the pickup deadline has not moved. The same is shown to an authorized collector.
- **Words, not codes.** A reason is a sentence and a person is named. The codes and IDs programs use (`reason_code`, authorization and request IDs) stay in the MCP results and are not printed on a page.
- **Pickup points.** Laid out as a carrier's location finder is. Under the heading, a map fills the page from edge to edge, with a numbered pin for each point and a house for the address distances are measured from. Over the map's left side is a panel 450 px wide: the address distances are measured from, the number of points shown, and the cards, nearest first, which scroll inside the panel. A card has its number, name, distance, address, counter or locker, step-free or not, open now or not, and hours. Over the map's top is the bar of filters. The town is in the part of the map the panel does not cover, so no pin is under the list or the filters, and a legend on the map says what its marks mean. A card and its pin choose each other. Distances are straight-line, measured by the App in metres (`distance_m`); the page shows them in miles to two places ("0.54 mi"), as the reference finder does. The map is one stored picture of a real map (`site/art/town.png`: U.S. Geological Survey, USGS Topo of The National Map, in the public domain), and the credit the Survey asks for is under it on every page that shows it. `site/art/town.json` says how a coordinate maps onto the picture, and the page places its pins from the coordinates the App returns; `scripts/build-town-map.cjs` holds the request that produced the picture and checks that every pickup point of every ledger lies on it. Nothing is loaded from the map service at run time. The map has no search by place, no zoom and no directions. Where a parcel's pickup point is chosen, on the change page, the cards are in a column beside the same map.
- **Choosing dates and times.** Dates are picked from a list of the days the App allows, worded like every other date on the page ("Fri, Mar 6, 2026"). The end of an authorization is picked from full hours in the pickup point's zone, up to the latest the App allows. Nothing is typed, so no date appears in a browser's own format.
- **Styling and pictures.** The stylesheet and the logo are this package's own. The icon beside a parcel's date (one for each of eight statuses) and the icons of the two kinds of pickup point are Lucide icons (ISC), stored unmodified with their licence notice. The map is a stored picture of a real map, described above. The typeface is the system's; no font, picture or other file is loaded from elsewhere. `PROVENANCE.md` lists each file with its source and licence.

## Behaviour

- **Same state as MCP.** The page keeps no business store. Every list and detail is read from the App.
- **It follows the ledger.** Every three seconds, and when the window gets the focus, the page asks the App again and draws itself again if anything changed, so a change made through MCP or a carrier event shows with nothing clicked. Refresh asks at once. A form that is open is left as it is while the ledger changes; it is checked when it is sent. A change made in the page is visible to MCP at once.
- **Review before every write.** A change or authorization is first checked by the App (`*.preview`). The review step then shows the current and requested state, and only its confirm button sends the request. A refused request stays in the form with the App's reason. Withdrawing a request and revoking an authorization ask first, in a dialog. The App's version moves with every change in the account and with the clock, so a request reviewed a moment ago can be refused as stale without anything about its parcel having changed: the page then checks the request again and sends it; if the parcel can no longer take it, the form shows the App's reason for that; and if the parcel did change, the review is shown again before anything is sent.
- **Versions and retries.** A write carries the version seen when the form was opened, so a stale form shows the conflict instead of overwriting. An unchanged request reuses its request ID after a lost response, so a retry has one effect.
- **Unavailable actions are text, not controls.** An option the policy, plan or a deadline rules out is listed with its reason. Under a read-only policy no write control is shown, and the address of a form says the account cannot change parcels.
- **Every control does something.** Each link, tab, filter, button, card and pin opens an address, changes the page, asks before acting or reads the App again. The acceptance run presses every one of them on every page.
- **Time.** Times are shown in the carrier's time zone, and in the pickup point's own zone for anything about collection, always with the zone's name ("Wed, Mar 4, 2026, 10:00 AM Detroit time"). Dates put the month before the day and times use the twelve-hour clock, opening hours included ("Mon–Sat 8:00 AM–6:00 PM"). The zone comes from the App, never from the browser, so the page reads the same wherever it is opened; the acceptance run puts the browser in another zone to check this. Delivery and hold dates are calendar days in the carrier's zone. Whether a pass is valid or a deadline has passed comes from the App (`valid_now`, `passed`), never from the browser clock. After a deadline passes by the clock and before its event arrives, the parcel keeps its status, is marked "Deadline passed" and offers no change.
- **Collectors** see only the parcel they may collect: pickup point, hours, deadline and their own pass. The addresses of anything else look like an unknown parcel.
- **Narrow screens.** Below 1,100 px the Pickup points page is one column: the filters, the cards, then the town's part of the map with every pin inside it. Below 860 px the other columns stack too, the tracking history stacks each row, and the sections become a strip that scrolls sideways and keeps the current one in view. Nothing runs off the side at 1,000 px or at 390 px.
- **Text size.** Body text is 15 px; nothing a person has to read is under 12 px.
- **Untrusted text** from App data and from the address is rendered as text. The Host's content security policy allows no inline script or style, and the pages have neither.

## Verify

```sh
node apps/parcel-delivery-manager/tests/web/acceptance.cjs .artifacts/parcel-web
```

Needs Playwright with Chromium (`npm ci && npx playwright install chromium` at the repository root) and Node.js 20 or newer, which Playwright requires; the repository's browser CI uses Node 22. The App's other tests run on Node 18 and 22. It drives the real pages for a recipient, a pickup run, a failed-delivery-to-return run, a read-only profile, a collector, catalog seeds and the two-year dataset, and checks each write through independent Agent and Infra MCP connections. It also visits every address directly, after a reload and through back and forward, presses every control, and fails on any script error, content-security violation or picture that did not arrive. It writes `report.json` and screenshots to the given directory.

```sh
node apps/parcel-delivery-manager/tests/web/evidence.cjs
```

regenerates [`../evidence/`](../evidence/README.md): for each workflow, the ordered steps from the starting state through the actual controls to the outcome, including edit, cancel, invalid, refused and conflicting cases. Each step is one annotated screenshot with the address the page was at, what was expected, what the page showed and what an independent MCP connection read. The reference pictures in `../evidence/reference/` are of two kinds, and `references.json` there records each with its address, date, capturer and masking. The carriers' service pages were captured by the author by hand, because those pages refuse an automated browser. The screens of the products in use are the pictures the carriers publish in the listings of their apps, with tracking numbers covered, and one page measured live, the location finder. A screen that needs a sign-in or a real parcel is recorded N/A with the reason and the alternative proposed for the reviewer to agree, as the GUI standard asks; nothing imitates it. `scripts/probe-references.cjs` records what an automated session gets at each address and needs outbound network access.

```sh
node apps/parcel-delivery-manager/tests/web/layout.cjs
python3 apps/parcel-delivery-manager/tests/web/layout-reference.py OUT.json --shots DIR
```

measure the two sides of the layout comparison with the repository's `gui-layout-compare` skill: the first this App's page, the second the public reference page, the FedEx location finder, live. [`../evidence/layout/`](../evidence/layout/README.md) has the measurements, the score, the report with both pictures and the full commands. Both need Python 3.9 or newer with Playwright; the second needs outbound network access.

These are browser acceptance and review evidence, not a model-agent evaluation; the Host is loopback-only and is not a production deployment.

## Not included

No file upload or download (the App has no attachments), no search by place, zoom or directions on the map, no delivery time slots, no server push (the page asks again every three seconds), and no in-page switch between people. Native desktop or mobile packaging is out of scope.
