# Uber: ten-city simulation pilots

A runnable PALE App (`0.8.0`, Core API `1.2.0`) with a passenger web interface, shared Agent MCP business tools and **four repeatable offline ride scenarios**, supporting [proposal #476](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476).

The [approved plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476#issuecomment-8273578889) covers ten bounded city pilots. Start with the [v1 delivery guide](V1_DELIVERY.md) for setup, test results, reproducible evidence and remaining work. See the [evidence index](evidence/README.md) for detailed reports.

A [versioned synthetic history dataset](data/history/README.md) now supplies 336 trips, 336 quotes, and 312 receipts across all 24 months of 2025–2026. It supports import, reset, cutoff selection, and GUI/MCP queries. Dated OSM places and roads anchor the public data; see the [history delivery status](evidence/HISTORICAL_DATA.md). Authored documentation and review notes are in English; original multilingual OSM name tags are preserved as source evidence.

## Web reference alignment

The 0.8.0 interface uses public Uber rider-web captures collected on December 14, 2026 (America/Chicago). Home, place suggestions, the ride-options layout and mobile behavior are compared in the [page and interaction matrix](evidence/references/README.md). The application starts with a bound synthetic account. Authenticated original trip, cancellation and receipt pages remain unobserved; this is not complete or pixel-identical Uber parity.

Select a ride option to create its persisted quote. Editing an endpoint disables the old quote until you explicitly search again; browser navigation restores the endpoints belonging to each quote. Browser Back/Forward and reload retain quote/trip/receipt navigation. Open **View receipt** to download a self-contained HTML receipt or print/save it as PDF through the browser. No receipt is emailed. Map controls support zoom, pan and fit.

## Select a city

Each run belongs to one city. Use `--city chicago|new-york|los-angeles|san-francisco|seattle|boston|washington-dc|miami|dallas|atlanta`; Chicago remains the default. See the coverage table for all ten service areas. They support the same four scenarios, city-specific maps, and local calendar dates. [City coverage, source provenance, and rebuild instructions](data/cities/README.md).

```sh
node apps/uber/scripts/serve.cjs --city new-york --history builtin
node apps/uber/scripts/serve.cjs --city los-angeles --history builtin
node apps/uber/scripts/serve.cjs --city san-francisco --history builtin
node apps/uber/scripts/serve.cjs --city seattle --history builtin
node apps/uber/scripts/serve.cjs --city boston --history builtin
node apps/uber/scripts/serve.cjs --city washington-dc --history builtin
node apps/uber/scripts/serve.cjs --city miami --history builtin
node apps/uber/scripts/serve.cjs --city dallas --history builtin
node apps/uber/scripts/serve.cjs --city atlanta --history builtin
```

Open the separately printed access link for each process. Run IDs default to `uber-CITY-v9`, so the cities do not share state. An existing run cannot be reopened as another city. City selection is an operator launch option; there is no in-page switch that replaces a rider's history. Airports, arbitrary addresses, and intercity trips are outside these pilots.

## Open the passenger interface

From the repository root, with Node.js 18+:

```sh
node apps/uber/scripts/serve.cjs
```

Open the access link printed by the launcher. It starts the shared loopback Web Host, loads **68 Chicago locations and 4,556 directed routes** for a new run, and starts a separate trusted Infra driver. The passenger can search locations, view the mapped route and fare breakdown, request a ride, see its progress, confirm cancellation fees, and reopen history/receipts after a refresh. No credentials, map service, live traffic API or Docker is required.

Choose a scenario and a fresh run ID to start from an empty history:

```sh
node apps/uber/scripts/serve.cjs --scenario completed --run ride-completed
node apps/uber/scripts/serve.cjs --scenario free-cancellation --run ride-free
node apps/uber/scripts/serve.cjs --scenario paid-cancellation --run ride-paid
node apps/uber/scripts/serve.cjs --scenario unavailable-retry --run ride-retry
```

The driver advances one stage every three real seconds using fixed virtual timestamps. In cancellation scenarios it stops before arrival at the free/paid boundary and waits for the passenger to cancel. In the unavailable scenario, the first request fails and supply returns; click Try again for a new quote and trip. `--scenario manual` leaves all events to an external Infra client. `--step-ms 3000`, `--port 8780`, `--locations smoke`, and `--state-dir PATH` are optional.

The default Chicago run is `uber-chicago-v9`; state persists under `.artifacts/uber/web/`. Restarting a run created by this version retains its data and location fixture. Use a new run ID to change fixtures or scenarios. State from versions before 0.8.0 is not migrated: keep those files as historical evidence and start a fresh run with 0.8.0. The default uses the 2026-12-14 access revision. The listener binds to loopback; remote checkouts require your own local port forwarding.

## Open a rider account with history

```sh
node apps/uber/scripts/serve.cjs --history builtin --run uber-history-v1
```

Select **Activity** to search by month, status, place, trip ID, or receipt ID. The full dataset starts the simulation clock at January 1, 2027 in the selected city. For earlier evaluations, supply `--as-of UTC_ISO` with a fresh run ID; only complete records ending strictly before that time are loaded. [Import/reset commands, MCP examples, provenance, and coverage](data/history/README.md).

## Pricing

All ten cities offer UberX (`standard`), Comfort, UberXL, and Black with synthetic availability and pricing. The Standard base uses a $3 base, $1.50/km, $0.25/minute and $7 minimum. Each line rounds independently to cents, and the accepted quote's breakdown is preserved in the receipt. Comfort, UberXL and Black add an adjustment to reach 1.3×, 1.6× and 2.2× the rounded Standard total. These fixed multipliers are simulator rules. Cancellation is free through 120 virtual seconds after matching, then $5 before departure. An unavailable request is uncharged. **These are authored test rules, not Uber policies.** See [pricing and settlement](PRICING.md).

| Scenario | Result | Smoke-route simulated receipt |
| --- | --- | --- |
| Normal completion | requested → matched → arriving → arrived → in_progress → completed | USD 12.23 |
| Free cancellation | Cancel exactly 120 seconds after matching | USD 0.00 |
| Paid cancellation | Cancel after 120 seconds, explicitly confirming the fee | USD 5.00 |
| No cars, then retry | unavailable → fresh quote/new trip → completed | One USD 12.23 receipt |

## Verify

```sh
# Standalone business checks and four examples.
node --test apps/uber/tests/business.test.cjs
node apps/uber/examples/run.cjs

# Actual Agent/Infra MCP processes, reset/replay and persisted-state checks.
node apps/uber/scripts/run-scenarios.cjs

# Browser checks: install the repository's pinned development dependencies once.
npm ci
npx playwright install chromium
node apps/uber/tests/browser.cjs
node apps/uber/tests/browser.cjs --pilot

# City coverage, timezone, isolation, browser and MCP checks.
node apps/uber/tests/cities.test.cjs
node apps/uber/tests/cities-integration.cjs

# Page controls, ride products, browser navigation, receipt download and print.
node apps/uber/tests/web-pages.cjs

# Ten cities × four scenarios, each reset and replayed (80 browser executions).
node apps/uber/tests/city-scenarios.cjs

# Independent package/host compatibility checks.
npm run app:verify -- --app apps/uber --output .artifacts/uber/app-verification.json
```

The MCP report is `.artifacts/uber/scenarios.json`. Browser reports and ordered screenshots are under `.artifacts/uber/browser/`. Browser verification covers actual button interactions, MCP state/receipt inspection, lost-response recovery, stale cancellation consent, reload persistence and mobile layout. The pilot run also checks a third destination and rejects unselected search text without silently substituting a default. See [scenario definitions](SCENARIOS.md) and [web interface architecture](WEB.md).

## Geographic data and limitations

The new city pilots use separately frozen BBBike and Geofabrik OSM extracts and independently computed local OSRM routes. The source manifests, exclusions, and per-city route checks are under [data/cities](data/cities/README.md). None of the new city venue identities or legal curb positions has been manually verified.

The Chicago two-place smoke fixture uses Nobu Hotel and National Museum of Mexican Art: 4,967.8 m / 426.1 s forward and 5,112.1 m / 402.0 s reverse. The current pilot uses 68 of the original 75 places after quarantining seven unresolved identities/access points, and covers every directed pair. See [the current access revision](data/chicago-pilot/revisions/2026-12-14/REVIEW.md). See [source provenance](fixtures/provenance.json), [data plan](data/chicago-pilot/README.md), [access review sheet](data/chicago-pilot/locations.access.review.csv), and [routing results](data/chicago-pilot/ROUTING.md).

Source endpoints retain `bookable: false`. Runtime endpoints have a separate explicit `simulation_enabled: true`, retaining `source_bookable: false` and `endpoint_status: provisional`. This does not verify an entrance, legal curb stop, walking connection or official Uber pickup. Entrance/curb review remains open; enlarging the simulation does not resolve it.

The GUI overlays frozen route graphics on local USGS Topo images. Each map has geographic bounds, an export URL and a checksum in topo.json. See [map and vehicle credits](gui/credits.txt). Rebuild from the retained local source XML with `python3 apps/uber/scripts/build-web-data.py --pilot`; see routing documentation for collecting the source. Generated graphics and the pilot fixture are included, so reproducing the UI does not require the raw download.

Code is MIT. Geographic data and derived road graphics and metrics are © OpenStreetMap contributors under ODbL 1.0. See [OpenStreetMap copyright](https://www.openstreetmap.org/copyright). Dispatch, pickup estimates, drivers and payments are synthetic. The 2025–2026 history uses dated public geography and synthetic trips. Dataset quality, product fidelity and implementation acceptance remain subject to review. See [scope limits](evidence/SCOPE.md).

## Reservations and guest riders

Use **Pickup now** to choose a city-local date/time, or **For me → Order ride for someone else** to enter a synthetic rider name and international phone number. Reservations and guest riders work together across all ten city pilots and four products. Review the pickup, rider, fare and cancellation policy before confirming. Activity and receipts retain the same details.

See [reservation and guest behavior](BOOKING.md) for MCP examples, time and fee rules, scope, and verification. The demo driver advances virtual time automatically to dispatch; this is not a wall-clock reservation service.

## Rider requirements and driver cancellation

Use **Ride requirements** to set passengers, maximum fare, product preference and an estimated arrival deadline. The backend enforces all supplied constraints. Driver cancellation produces a zero-charge terminal receipt and supports explicit retry. See [rules and tests](REQUIREMENTS.md) and [responses to reviewer feedback](evidence/REVIEW_REQUESTS.md).
