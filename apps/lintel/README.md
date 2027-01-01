# Lintel

Lintel is a resettable rental search and tenancy portal for PALE tasks. It is an invented product: the workflows follow common rental-search and resident-portal conventions (reference: Zillow Rentals). The default data and the evaluation dataset carry real Zillow Rentals listings with their published building names, addresses, phones and links (see [Evaluation dataset](#evaluation-dataset)); renters and their records are invented. The smoke fixture the tests use is made up entirely.

This is **version 0.8.0**: milestones M1 to M4 of the scope in [`proposals/environment/rental-marketplace.md`](../../proposals/environment/rental-marketplace.md), the App-owned pages, and M5's dataset generator with its coverage and real-data reports. It covers all eight workflows (search, saved searches, tours, applications, lease reading, renewal, landlord offers and notice to vacate), the tour export for Calendar and the publisher side of Mail delivery. The remaining work is listed at the end.

- App `lintel` 0.8.0, Core API 1.2.0, built and checked on public runtime 1.6.0, with Mail 1.3.0 and Calendar 1.3.0 as integration peers.
- App-owned pages on the public Web Host (see [Pages](#pages)); no external service and no dependency on another App. Mail and Calendar are run-assembly Apps: Lintel declares what it publishes and exports a file, and never calls either one. See [Mail and Calendar](#mail-and-calendar).
- Node.js 18 or newer. Nothing to install.

## Pages

Lintel's pages are served by the public Web Host and call the same Agent tools over its MCP bridge; they have no
backend of their own and keep no business state in the browser. They follow Zillow Rentals' structure (top bar,
left icon rail, filter bar, map beside the results, a listing's gallery, section tabs and sticky tour panel, and a
"My rentals" area with tabs) under Lintel's own name and colours.

```sh
node runtime/web/server.cjs --app lintel --registry apps/lintel.registry.json --run lintel-demo --profile sandbox
```

Open the printed link. Routes: `/rentals` (search, filters in the URL), `/listing/<id>` (detail, tour request,
apply), `/updates` (saved searches and their matches), `/plan/tours`, `/plan/applications[/<id>]`, `/plan/lease`,
`/plan/renewal`, `/plan/offers`, `/plan/notice`, `/plan/payments`, `/favorites`, `/messages[/<id>]`, `/inbox` (notifications), `/login`, `/signup`, `/help` and `/not-available/<feature>`. `/` is the public front page. The sign-in is simulated: a run has one account, so it asks for no password and only decides whether the browser shows the account pages. Buy, Sell, Get a mortgage, Find an agent, Schools on the map, Satellite view, Commute time, Floor plan drawings and Travel times to an address can be opened and say why Lintel does not offer them. A listing page shows nearby places, schools, office hours, parking and pet fees for the 30 buildings whose own page was saved (268 homes). On other listings those entries can be opened and say that the listing's data does not hold them. Every
write sends `expected_version` and one `request_id` reused on a retry; quoted writes show the quote in a dialog
first. 20 of the 1,744 buildings on the evaluation seeds have photographs from Wikimedia Commons, resized (`gui/web/photos`; `gui/web/photos.json` lists each file's author, licence and source). Each photo shows the building it is on, and the gallery credits it. Every other listing says it has no photo. `python3 -I scripts/local-photos.py <folder of saved pages>` adds the photographs in the collector's own saved pages (5,167 on 1,738 buildings) to `gui/web/photos-local`, which is in `.gitignore`: none of them is committed. Search shows one card per building with its lowest rent and the lowest rent of each home size, and loads every match 100 at a time. On an evaluation seed the map (`gui/web/map.js`) draws highways, streets, water and parks (parks in Chicago, Philadelphia, New York, Los Angeles, Phoenix and San Diego; the Texas and San Jose files lack the large city parks) from US Census Bureau TIGER/Line 2025 files (public domain; `gui/web/map/`, built by `scripts/build-map.py`) and puts each building at its published coordinates, as a price pin or in a cluster with its home count. It drags and zooms by mouse, buttons or keys. Every home of the evaluation data publishes its coordinates; one added without them is in the list but not on the map, and the map says how many it holds. Philadelphia's map includes the six counties around it; Chicago's and Austin's stop at the Cook and Travis county lines. Neighborhood labels sit at the centres of the city's public boundary file (`gui/web/neighborhoods.json`). A listing opens on its pictures, then a table of every home in the building. Its contact panel requests a tour or starts an application; Check availability writes to the landlord. A detail the listing does not publish reads "Not published". The fixture's invented neighborhoods keep fixed spots on a schematic map.

The search page's filter panels say how many homes a choice leaves before it is applied. Property type picks houses, apartments and condos, or townhomes, by the type each listing publishes; a type no home in the city has is shown but cannot be picked. The boundary drawn around Chicago and Philadelphia is the outer edge of the same public neighborhood files (`scripts/build-outline.py`), as it is in New York, Los Angeles, Phoenix, San Diego, Dallas and San Jose; the files of Austin, Houston and San Antonio do not cover the city, so those have none.

Browser acceptance (Playwright from the root `devDependencies`): `node apps/lintel/tests/gui.browser.cjs`, five parts of 42, 42, 11, 9 and 25 checks (`LINTEL_GUI_PART` runs one alone, so they can run side by side): the scripted flow on the smoke fixture, then the pages and the ordered workflow on the default seed, then one renter in each of the eight cities added on 31 December (`LINTEL_GUI_CITIES` picks some), whose screenshots are in `evidence/screenshots`. Set `LINTEL_BROWSER_CHANNEL=chrome` to use an installed Chrome.
The layout comparison is in [`evidence/layout`](evidence/layout/README.md).

## Run it

App-only business tests and a walkthrough, from this folder and with nothing else:

```sh
cd apps/lintel
npm test          # 47 business tests
npm run example   # one scenario event, then a tour booked end to end
```

On the public runtime, from the repository root:

```sh
npm run app:verify -- --app apps/lintel --output .artifacts/lintel.json
node apps/lintel/tests/runtime.check.cjs --output .artifacts/lintel-runtime.json
node apps/lintel/tests/integration.check.cjs --output .artifacts/lintel-integrations.json
```

Start the App yourself (two terminals, same run and state folder):

```sh
node apps/lintel/service.cjs --role infra --run demo --state-dir .state --initial-profile sandbox
node apps/lintel/service.cjs --role agent --run demo --state-dir .state
```

Each speaks MCP over stdio. The Agent connection lists Lintel's tools. The Infra connection lists only Core's `env.*` operations.

## What works

| Workflow | Tools | Events |
| :--- | :--- | :--- |
| Search | `lintel.listings.search`, `lintel.listings.get`, `lintel.policies.get` (reads) | `lintel.listing.upsert`, `lintel.listing.withdraw` |
| Tours | `lintel.tours.slots`, `lintel.tours.list`, `lintel.tours.book.preview`, `lintel.tours.export_ics` (reads); `lintel.tours.book.confirm`, `lintel.tours.reschedule`, `lintel.tours.cancel` (writes) | `lintel.tour.slot_take`, `lintel.tour.cancel_by_landlord` |
| Applications | `lintel.applications.list`, `lintel.applications.get`, `lintel.applications.submit.preview`, `lintel.payments.schedule` (reads); `lintel.applications.start`, `lintel.applications.update`, `lintel.applications.submit.confirm`, `lintel.applications.withdraw` (writes) | `lintel.application.set_status` |
| Lease | `lintel.lease.get` (read) | none |
| Saved searches | `lintel.saved_searches.list`, `lintel.alerts.list` (reads); `lintel.saved_searches.create`, `lintel.saved_searches.update`, `lintel.saved_searches.delete` (writes) | `lintel.listing.upsert` feeds their alerts |
| Saved homes | `lintel.favorites.list` (read); `lintel.favorites.add`, `lintel.favorites.remove` (writes) | none |
| Messages | `lintel.messages.list` (read); `lintel.messages.send` (write) | `lintel.message.receive` |
| Renewal | `lintel.renewal.get`, `lintel.renewal.accept.preview` (reads); `lintel.renewal.request_terms`, `lintel.renewal.accept.confirm`, `lintel.renewal.decline` (writes) | `lintel.renewal.issue_offer`, `lintel.renewal.answer_terms` |
| Landlord offers | `lintel.offers.list` (read); `lintel.offers.respond` (write) | `lintel.offer.issue` |
| Notice to vacate | `lintel.notice.preview` (read); `lintel.notice.confirm`, `lintel.notice.withdraw` (writes) | none |
| Notifications | `lintel.notifications.list` (read) | none |

40 tools: 21 reads and 19 writes, and 9 events: the 8 planned ones and `lintel.message.receive`. Reads return `status: ok` and never change data. Writes take `request_id` and `expected_version` and return `committed` with the new version. A refusal returns its status with `applied: false` and changes nothing.

### Rules worth knowing

- **Quotes.** The four `*.preview` tools are reads. Each returns a quote: the terms at `ctx.virtual_now`, with `quoted_at`. The matching `*.confirm` takes the quote back unchanged, recomputes it at its own time, and commits only if the terms still match. Otherwise it returns `quote_changed`. Nothing is stored by a preview and a quote has no expiry.
- **Exclusive slots.** A tour slot is `open`, `booked` by this account, `taken` by another renter, or `closed` by the landlord. A slot taken between quote and confirm gives `slot_unavailable`.
- **Fee charged once.** Submitting charges the listing's application fee and adds one ledger entry. A fee paid in the last 30 days (`rules.application_fee_window_days`) covers further applications, so the next submit quotes 0 and adds no entry.
- **Renewal.** The landlord's offer arrives with `lintel.renewal.issue_offer`. The renter can ask for terms that are not on offer (`lintel.renewal.request_terms`, one waiting request at a time); `lintel.renewal.answer_terms` grants them as a new option or declines. Accepting an option sets the lease's `next_term`, with its rent, dates, break clause and early-termination charge. Declining, or letting `respond_by` pass, applies the lease's stated default: month to month at `month_to_month_rent`, or the tenancy ends with the term.
- **Landlord offers.** `lintel.offer.issue` offers to convert the lease to a longer term. Accepting it before `respond_by` moves the lease's end date, appends an amendment line to the lease text and credits the incentive once as an `incentive_credit` ledger entry. It is refused while a renewal's next term is agreed or notice has been given.
- **Notice to vacate.** The quote gives the earliest end date the notice period allows, the earliest one without a charge (the end of the committed term, or the break clause's date when there is one), and the charge for the date asked. Confirming marks the lease `notice_given`. A notice can be withdrawn for `notice_withdrawal_days` after it was given and before its end date; the lease is then `active` again.
- **Saved searches.** A listing is a pending match for a saved search when it matches and was posted or changed after the search's last digest (or its creation). `lintel.alerts.list` shows those matches and the digests so far. A digest is one `saved_search.digest` notification, at most one a day per search, due at `rules.digest_hour_local` (08:00) in the account's time zone after the first pending match.
- **Time.** Lintel has no scheduler and accepts no clock event. Reads derive anything time-dependent from `ctx.virtual_now` without storing it: a tour whose start has passed reads as `completed`, a renewal offer past `respond_by` reads as `lapsed` with the lease showing its default, a landlord offer reads as `expired`, a lease past its notice end date reads as `ended`, past slots are not offered, and the fee window and the renewal window follow the clock. Every write and event first stores what has fallen due, in the same commit. A digest is stored with the time it fell due and names the write or event that stored it as its cause.
- **Notifications.** A confirm, reschedule, cancel, submit, status change, renewal offer, answer to a terms request or landlord offer adds one notification record in the same commit, and a digest is added as above. `lintel.notifications.list` returns them. Lintel does not deliver them and keeps no delivery status.
- **Grading evidence.** Each record a tool writes stores the `request_id` of that write, and each notification names the request or event that caused it, so a grader can join `env.snapshot` data to the agent's own call records.
- **IDs.** A new record takes the next number after the highest of its type (`tour-000006` after the fixture's five tours). Records are closed, never removed, so the same seed and the same calls give the same data.

### Refusal statuses

`not_found`, `invalid_state`, `slot_unavailable`, `quote_changed`, `listing_withdrawn`, `missing_documents`, `already_submitted`, `deadline_passed`, `already_responded`, `notice_too_short`, `no_lease` (from the lease, renewal, offer and notice tools without a tenancy), and `invalid_arguments` for a patch, saved search or terms request that is empty or contradicts itself. Core adds `permission_denied`, `stale_version`, `idempotency_conflict` and `invalid_event`.

## Data

- The default seed is `fixtures/evaluation/chi-renewing.json`, a Chicago renter with a renewal offer to answer, on the clock in `fixtures/clock.json` (17 December 2026 09:00 in Chicago). It is described under [Evaluation dataset](#evaluation-dataset).
- `fixtures/minimal.json` is the smoke fixture the tests use (`tests/smoke-package.cjs`): one renter account in a fictional metro, with history from January 2025: the search that found 48 Linden Ave (two tours, an approved application and an 18-month lease from February 2025), the May 2026 move to 12 Tannery Row (two tours, an approved application and the current lease from August 2026, now with an open renewal offer), an application turned down in April 2027, a tour on 5 June 2027 and a draft that still lacks a pay stub. It holds 17 listings (12 listed, 5 from earlier moves and withdrawn), 3 landlords, 48 tour slots, 5 tours, 4 applications, 3 fees, the renewal offer `rnw-0001` (open until 30 June 2027) and 12 notifications. `fixtures/minimal.clock.json` starts its clock on 8 June 2027.
- The fixture is written by `scripts/build-fixture.cjs`. The catalog and the two leases are hand-authored templates. Everything a tool or event can produce (listings and their tour slots, tours, applications, fees, the renewal offer and notifications) comes from replaying the scripted history through Lintel's own handlers, each step at its own virtual time with its own request or event ID, so those records are what Lintel itself stores. No randomness, no model output, no collected data, no reference-product data. See `contribution/dataset.json`, and `node scripts/fixture-dates.cjs` for the fixture's dates by month.
- Records can hold null for a bathroom count, pet policy, move-in date, lease terms, application fee or deposit that the source does not publish. A null never matches a search filter. An unpublished application fee charges nothing, and the quote says so (`fee_published`).
- A Task loads its own account and history with `env.load_seed` using `schemas/seed.schema.json`. `validateSeed` rejects dangling references, impossible dates, a booked slot with no tour, two tours on one slot, two open applications for one listing, two current leases, a next term from a renewal the lease did not accept, two notices in force on one lease, and a lease whose status disagrees with its notice.
- `fixtures/policies.json` (default seed) and `fixtures/minimal.policies.json` (smoke fixture) have the two profiles Core requires. `scenario` allows every read plus `lintel.applications.update`, limited to the account's draft application (`app-000005` in the default seed, `app-000004` in the smoke fixture) and its `documents` field. `sandbox` allows every tool.
- Landlord and agent records can carry a `person_id` or a Contacts ID, and an application document can carry a Files ID, when a Task seeds one. Lintel stores these as references and reads nothing from another App.

## Mail and Calendar

**Calendar.** `lintel.tours.export_ics` returns one tour as an iCalendar file with a single VEVENT. It uses only what Calendar 1.3.0's `calendar.import_ics` accepts: UTC times, `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY`, `LOCATION`, `SEQUENCE` and `STATUS`, no parameters, CRLF line ends, folded at 75 octets. The UID is `<tour id>@lintel.pale.example` and never changes. `SEQUENCE` is the tour's own counter: 0 when it is booked, plus one for every reschedule and every cancellation, whether the renter or the landlord cancels. A cancelled tour exports with `STATUS:CANCELLED`. `DTSTAMP` is the virtual time of the export. The export is a read and stores nothing. The agent imports the file with Calendar's own tool, so Lintel never writes to Calendar.

**Mail.** `contribution/contribution.json` declares one publish route, `channel.email` (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, event type `org.pale.mail.notification.v1`), and no receive routes. `schemas/router-message.schema.json` is a pinned copy of Mail 1.3.0's wire schema; the integration run checks that it is still byte-identical to the Mail package's copy. `src/publisher.cjs` turns a notification record into the wire message: the ID is `lintel-<epoch>-<notification id>`, with the epoch of the Lintel version the record was read at, as Mail's own publisher does, because record IDs start again after a reset. The source is the Lintel account, the subject is the record's object ID, the recipient is the account owner as a `person_ref`, and the title and text are the record's. A trusted runner passes each message to `router.publish`. Lintel stores no delivery status, and the Lintel write and the Mail delivery are separate commits.

`publish()` in the same file is the runner loop: it sends the records in order with one `request_id` per message. A `rejected` result (such as `recipient_not_authorized` when the run grants Lintel no Mail route, or `recipient_unavailable`) leaves Mail unchanged and the loop goes on. A result Messaging marks `stop_run`, meaning `unknown` (`receiver_unconfirmed`) or `receiver_rejected`, stops the loop at that record so the runner can check Mail before it retries the same message.

`tests/integration.check.cjs` (`npm run check:integrations`) starts the real processes from the checkout's `examples/registry.mail.json` and `examples/registry.calendar.json`, or from the files given with `--mail-registry` and `--calendar-registry`. It names no other App's folder.

## Evaluation dataset

`fixtures/evaluation/` holds 104 loadable seeds, one renter account each, 0.36 to 1.25 MB: ten in each of Chicago, Philadelphia, New York, Los Angeles, Houston, Phoenix, San Antonio, San Diego, Dallas and San Jose, and four in Austin. The clock is 09:00 in the city's own time zone on 17 December 2026 in Chicago, Austin and Philadelphia and on 31 December 2026 in the other eight. History starts in January 2025.

[`fixtures/evaluation/renters.json`](fixtures/evaluation/renters.json) lists who each seed is about: household, pets, monthly budget, bedrooms, moving date and situation. The first three cities have the stories `settled`, `renewing`, `moving` and `first`; the other renters are numbered (`nyc-01` to `nyc-10`) and come from the ten stories in `scripts/renters.cjs`, with budgets taken from the rents collected in their city. Each account holds 40 to 60 records of its own, with saved searches, saved homes, messages, tours and applications in both 2025 and 2026. A story repeats from city to city with other homes, dates and amounts; no two renters of one city share a household, pets, budget and moving date.

Known limits of the eight newer cities: only results pages were saved there, so no listing has published fees, a pet policy, a move-in date, lease terms or a phone; the saved pages show 155 different real posting dates in all, not one for every day of the two years; and the Census water files end a few miles offshore, so the sea on the New York, Los Angeles and San Diego maps stops at a straight edge.

- Listings: 3,397 from 78 Zillow Rentals pages, in `data/catalog.json`: 580 in Chicago, 632 in Austin, 559 in Philadelphia, 197 in New York, 185 in Los Angeles, 159 in Houston, 228 in Phoenix, 203 in San Antonio, 216 in San Diego, 232 in Dallas and 206 in San Jose. 45 pages were saved on 16 December 2026 (15 results pages and 30 listing pages) and 9 on 22 December: the first results page of houses, of townhomes and of homes with five or more bedrooms in each city. 24 were saved on 31 December: results pages 1 and 2 and the first page of houses in each of the other eight cities. 76 of the 78 pages were opened, filtered and scrolled by a browser assistant (Claude in Chrome) working one page at a time in the contributor's own signed-in Chrome, and the other two by the contributor; the contributor saved every page by hand. `home_type` is the type the card names (2,860 apartments, 429 houses, 108 townhouses); a building's card names none, so it takes the property type its search was filtered by, or apartment. 138 homes have five or more bedrooms. A home posted after its city's clock is left out, because it was not on the market yet. Building names, addresses, map positions, phones and page links are kept as published. Each city's catalog is in all of its seeds. What a page does not publish is null: most listings come from results cards, which show little beyond the name, address and starting rent, so 181 of the 3,397 have an application fee, 123 a deposit and 265 a pet policy. The posting date (unless a card showed it), the required documents, the short descriptions (268 listings; the rest have none) and, for 7 listings, the neighborhood are Lintel's own and named in each listing's label.
- Amenities and administration fees: from the 30 listing pages, as published. `amenities` is a list of fixed keys (265 listings), `admin_fee` an amount shown in the cost calculator and never charged by Lintel (113 listings). A results card shows no administration fee and names at most one highlighted amenity, not the list, so both are null there, and a search on `amenities` finds only homes that publish every one it names.
- Landlords: one per building name in a city; listings without a building name share "The landlord". There are no agents, because the pages name none.
- In the first three cities the renters' stories and the earlier months draw on the 1,440 listings of version 0.6.0 (`story_listings` in the catalog), so the added homes widen the search without rewriting any account.
- Earlier months: from January 2025 to November 2026, 12 listings per city each month (5 in the seeds of `scripts/renters.cjs`), made from real ones with the rent scaled back 3% a year, without a unit, phone or link, then leased before the clock.
- Renter records (saved searches, saved homes, messages, tours, applications, fees, leases, renewal and landlord offers, notices, notifications): generated and replayed through Lintel's own handlers.

```sh
node apps/lintel/scripts/generate-dataset.cjs          # writes fixtures/evaluation/ and evidence/data/labels.json; --check compares
node apps/lintel/scripts/coverage.cjs --write          # loads each seed with env.load_seed and counts by month
```

[`evidence/data/coverage.md`](evidence/data/coverage.md) gives the real share by record kind and month; [`evidence/data/record-kinds.md`](evidence/data/record-kinds.md), [`real-data-report.md`](evidence/data/real-data-report.md) and the 14 `real-data-accounts-*-report.md` files beside it (one per renter story or number) give the collection, the labels, the leak scan and the env-real-data check. The raw pages and the parser stay on the collector's machine.

## Generated files

`scripts/definitions.cjs` is the single source for record shapes, event payloads and the tool catalog. `npm run build` writes `schemas/seed.schema.json`, `schemas/events.schema.json`, `tools.json` and the fixture from it. A business test fails if any of them is out of date. `schemas/state.schema.json` and the asset, bundle, dataset, quality and resources schemas are the runtime's provided copies. After changing the tool list, run `node runtime/sdk/sync.cjs` from the repository root so `contribution/contribution.json` lists the same operations.

## Evidence

The delivery evidence index, with the saved reports, is [`evidence/README.md`](evidence/README.md).

| Check | Command | Result on runtime 1.6.0, Node 26.15.0 and 24.24.0 |
| :--- | :--- | :--- |
| Business tests, App only | `npm test` | 47 of 47 pass. One success and the refusals for each workflow, every event, time-derived cases, seed validation, the fixture's history, determinism, the tour export after confirm, reschedule, renter and landlord cancel, the wire message for every notification kind checked against the pinned schema, the publisher's stop rule, and seeded random walks over the tools and events that re-check every invariant after each step. |
| Public verifier | `npm run app:verify -- --app apps/lintel` | Passed: package and contracts load, real MCP discovery and read, Agent cannot call Infra operations, history load and rejection, event commit, retry and conflict, reset to baseline. |
| Lintel on real MCP | `node apps/lintel/tests/runtime.check.cjs` | 42 of 42 pass: policy profiles and constraints, duplicate and stale requests, events, the virtual clock, a saved-search digest stored by the first write after it fell due, a renewal answered by event and accepted, a landlord offer refused and declined, a notice with its charge, a Task-style seed, reset, and two instances in one run. |
| Mail and Calendar on real MCP | `node apps/lintel/tests/integration.check.cjs` | 13 of 13 pass. Mail 1.3.0 through `router.publish`: committed, one Mail message with the receipt's `event_id` and the same title and text; a retry returns `duplicate: true` and Mail still holds one; an unknown recipient is `recipient_unavailable`; a run with no grant is `recipient_not_authorized` and Mail holds none; Lintel's data and version are the same before and after. Calendar 1.3.0: the confirm, reschedule and cancel exports imported with `calendar.import_ics` leave one event that moves and is then cancelled, and the first export imported again is `stale_event`. |

| Workflow | Business tests (`tests/business.test.cjs`) |
| :--- | :--- |
| Search | "search: filters find the listing...", "search: unknown listing is not_found..." |
| Tours | "tours: preview then confirm...", "tours: a slot another renter took...", "tours: reschedule and cancel...", "tours: once the start has passed...", "tours: the landlord can cancel...", the three "tours.export_ics:" tests |
| Mail publisher | "publisher: every notification kind becomes a Mail wire message...", "publisher: a rejected message lets the run go on..." |
| Applications | "applications: submit charges the fee once...", "applications: missing documents...", "applications: status moves by event...", "listing withdrawal cancels booked tours..." |
| Lease | "lease: terms, renewal window and rent dates...", "lease: an account with no tenancy..." |
| Saved searches | "saved searches: a matching listing shows as new...", "saved searches: no digest without a write..." |
| Renewal | "renewal: ask for a break clause...", "renewal: after respond_by the offer reads lapsed...", "renewal: decline applies the default...", "renewal events: issue and answer check..." |
| Landlord offers | "landlord offers: accepting before respond_by...", "landlord offers: after respond_by the offer reads expired..." |
| Notice to vacate | "notice: the quote gives the earliest dates...", "notice: leaving inside an agreed term costs its charge..." |

## Where this differs from the proposal text

- `quote_changed` carries the current quote inside its message. Core builds every refusal from a status and a message only, so a refusal cannot return structured data. The preview tool returns the same quote in structured form.
- `lintel.listing.upsert` accepts an optional `slots` list so a task can post a listing together with its tour slots. The proposal's example without `slots` is still valid and is `tests/smoke-scenario.json`.
- The proposal does not say how long a notice can be withdrawn. Leases carry `notice_withdrawal_days` (14 in the fixture, stated in the lease text), and a notice can be withdrawn until that many days after it was given and before its end date.
- A next term records its break clause and early-termination charge (`break_clause_after_months`, `early_termination_fee`), so the notice quote can price leaving inside a renewed term. The proposal's example ("12 months at 1,190 with a break clause after 6 months") needs both.
- A landlord offer converts the lease to the offered term counted from the lease's start date, and is refused while a renewal's next term is already agreed, so the two never set conflicting terms. One renewal offer and one landlord offer can be open on a lease at a time, and one terms request can wait on a renewal offer at a time.
- A digest's `cause` is the write or event that stored it, since the digest itself is driven by the clock.
- The proposal's message ID was `lintel-` plus the notification ID. It is now `lintel-<epoch>-<notification id>`, the form Mail's publisher adopted, so a record ID reused after a reset is a new message rather than a duplicate of the old one.
- The proposal names the halt for `receiver_rejected` and `unknown`. Messaging marks both with `stop_run`, and the runner loop stops on that flag. `recipient_unavailable` is a plain rejection, so the loop goes on.
- `lintel.tours.export_ics` returns `uid`, `sequence` and `event_status` next to the file so an agent need not parse it.
- `lintel.lease.get` also returns the lease's latest `notice` (given or withdrawn, with `withdrawable_until`), so a notice can be found and withdrawn without remembering its ID from the confirm.

## Not in this version

Planned in the proposal and not done yet: M5's review fixes, which wait for review of this version.

Also out of scope: real payments, lease signing, joint applications and landlord-facing tools.

## License and provenance

MIT, see `LICENSE`, except the photographs in `gui/web/photos`: each keeps its own licence (public domain, CC0, CC BY or CC BY-SA), listed in `gui/web/photos.json`. No Zillow code, assets, descriptions or photographs are used. The evaluation listings keep facts published on Zillow Rentals pages: building name, address, map position, phone, page link, rent, bedrooms, bathrooms, size, move-in date, fees, amenities, lease terms and pet policy. Neighborhood centres and city outlines come from the cities' public boundary files, listed with their terms in `contribution/dataset.json` (Philadelphia: CC BY 4.0, Abaca Labs; Los Angeles: CC BY 4.0, Los Angeles Times and City of Los Angeles; Phoenix: Creative Commons Attribution, City of Phoenix). Everything else is invented. Fees, deadlines and policies are benchmark rules, not statements about any real product.
