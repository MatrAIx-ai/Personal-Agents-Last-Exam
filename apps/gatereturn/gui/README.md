# GateReturn web pages

**Audience:** the traveler on one bound GateReturn account (Maya Chen in the fixtures), or an Agent or user simulator acting for them. There is no desk, admin or reviewer console: desk and carrier events, seeding, reset and clock changes stay on the separate Infra MCP connection.

**Host:** the public business Web Host, `runtime/web/server.cjs` (upstream main `a53babc` or later: the pages use its `root`, `spa` and `icon` options). `contribution/gui.json` declares `pale.web` v1 with page `gui/index.html`, controller `gui/src/app.js`, `root: gui` (so `/style.css`, `/src/*.js` and `/media/*` are served from this folder) and `spa: true` (every extensionless path returns the page, so reload, back/forward and direct links work). The Host binds to loopback, requires the per-start access link, adds CSRF to writes and forwards only Agent-visible business tools.

```sh
node runtime/web/server.cjs --registry apps/gatereturn/registry.json --app gatereturn --run gate-demo --profile sandbox
```

Open the printed access link. A new run starts from `fixtures/minimal.json` at 2027-02-02 08:00 (UTC−08:00): the scenario inventory plus Maya's three past reports from the generated history (an umbrella collected by Alex Rivera in April 2025, Bose headphones left on a flight and shipped home in November 2025, a backpack she withdrew in August 2026). Apply desk events through Infra MCP to move a report along (see the [App README](../README.md#writing-and-replaying-scenario-events)).

## Pages

Each workflow has its own route, reachable from the navigation. Layout follows the original pages named in the proposal; scores are in [`../evidence/layout/`](../evidence/layout/README.md).

| Route | Page | Laid out like | Workflow |
| --- | --- | --- | --- |
| `/` | Airport Lost and Found: hero photo, File a report, desk hours and contacts with desk photos, FAQs, related links; right rail with contact card, your reports, SEA terminal map and the drop boxes of the desk page edition in force | SEA Airport Lost and Found page | W1 entry |
| `/report` | Report Lost Items: dark band with round logo and notices; card with your contact information (from the account), about the item (item name, category from the public SEA category list, brand, model, color, material, serial-number help, description), where you lost it (date, flight, times, "Where Lost" from the public SEA place list with the desk that handles it, details, preferred return method), photos, acknowledgement, Submit | SEA "Report Lost Items" form (Odin) | W1 main page |
| `/airline` | Airline Cabin Property entry: report an item left on board, checked baggage, FAQs, manage my reports | Delta lost-and-found landing (NetTracer) | W1 (airline) |
| `/airline/report` | Lost Report in stacked cards: item information, contact information, additional information (date, times, flight, seat, return preference), submit | Delta "Lost Report" form | W1 (airline) |
| `/desks` | Who handles what: airplane, terminal and checkpoints, checked baggage, ground transport, not sure; hours, closed days and the next closures, fees, cutoffs; holding periods; FAQ | SFO Lost & Found page | W1 |
| `/reports` | My reports with Active / Closed / All tabs and paging: photo, item, reference, desk, place, status, last update, next-step button | Delta "Manage my report" (sign-in; not captured) | W4 main page |
| `/reports/<reference>` | Report status: photo, progress (Reported → Returned), next step, details with Update and Withdraw, returns and receipts, full history | — | W1–W4 |
| `/reports/<reference>/edit` | Update a report; an unchanged form is refused, a stale form keeps what you typed | — | W1 |
| `/reports/<reference>/transfer` | Transfer after a referral, offering only places the new desk serves (airline layout) | Delta form | W1 |
| `/reports/<reference>/matches` | Possible matches (kind, colour, found date, area only) and the private proof form for the category | Sent by email after a match (not capturable) | W2 main page |
| `/reports/<reference>/return` | Get your item back: pick up, send an authorized person, or ship to a saved address, with fees, dispatch and arrival, unusable choices with the reason; current return with Change and Cancel | Shipping checkout link sent by email (not capturable) | W3 main page |
| `/notices` | Notices newest first, ten per page, filter by report (`?report=`), scheduled updates marked | Email updates (not capturable) | W4 |
| `/help` | Contact, privacy policy, terms, photo credits | — | — |

## Data and pictures

- Every value on the pages comes from the App through the Agent tools: `desks.list` (desks with the SEA page edition in force: office, phone, hours, closed days, next closures, drop boxes; places; categories with the real makes and models offered as Brand and Model suggestions; the virtual clock `as_of`), `account.get` (name, phone, home address, collectors, saved addresses), `reports.list`/`reports.get` and `notices.list`. Dates and times are desk time; people appear by name; references look like `GR-260422-5420`; a report naming a flight SEA listed on the loss date shows that flight's airline, route and scheduled time, plus gate and carousel when the Port of Seattle listed them (BTS on-time rows have neither); notices are plain text; no internal version numbers are shown.
- Pictures: the GateReturn logo, the airline mark and the icons are interface drawings for this App (`media/*.svg`). The terminal map (`media/map-sea-terminals.png`) is a real map of the SEA terminals and concourses from Wikimedia Commons (CC0, drawn from OpenStreetMap data). Photos in `media/photos/` and `media/items/` come from Wikimedia Commons under CC0, public domain, CC BY or CC BY-SA, cropped and resized; `media/credits.json` lists title, author, licence and source for each, and the Help page shows them. Item photos are chosen by kind, colour and brand, so different items show different photos; a photo that shows a maker's name, logo or distinctive product (the AirPods Max photos) is used only for that maker's items, and other items get a photo with no visible brand. Possible matches show only an icon and a colour swatch: the desk does not show found items before ownership is confirmed.
- The raw collected material (MHTML snapshots and text of the original pages, full-size downloaded photos) stays outside the repository.

## Interaction rules

- **One state:** no browser-side business store. Every page reads the App on load; the page re-reads when the window regains focus and every four seconds while visible, so Infra events (desk replies, dispatch, delivery) show up without reloading. A page with unsent input is not re-rendered.
- **Preview, then confirm:** every write is `*.preview`, then a review dialog with the server's terms, then `*.confirm` with the preview ID within its ten-minute hold. Nothing is sent before the traveler confirms.
- **Review and Back:** a preview is itself a committed write (it stores the review), so it moves the Core version. If the traveler goes Back, the form adopts the version its own preview returned, so submitting again opens a new review instead of reporting a change.
- **Stale forms:** a form keeps the Core version it observed when it opened. A write against a newer version is refused ("Something changed in GateReturn …") and saves nothing; "Refresh now" adopts the new version, keeps what was typed and, on the update form, takes the server's new values for the fields the traveler did not touch.
- **Retries:** a write whose reply is lost (an HTTP failure, a dropped connection or a cut-off reply) is resent once with the same request ID and arguments; Core answers a repeated request ID with the result it already committed, so it cannot commit twice. If the resend is lost too, the page says GateReturn did not answer (not "saved", not "nothing was saved") and the next attempt or read resends the same request.
- **Controls:** every link leads to a GateReturn page; disabled controls say why (photo upload is not offered; the language picker of the original form is shown but GateReturn is offered in English only; serial numbers are asked for privately at the proof step; categories GateReturn does not handle say "call the desk"; Submit waits for the acknowledgement, as on the original form).
- **Safety:** all text is inserted as text nodes; styles come from `style.css` (the Host's CSP forbids inline styles and remote resources).

Evidence: [GUI evidence index](../evidence/README.md), [layout comparison](../evidence/layout/README.md), browser walkthrough [`tests/browser.cjs`](../tests/browser.cjs).
