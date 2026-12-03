# Hopline

Hopline is a resettable, synthetic transit App for Personal Agents' Last Exam. It covers:
- trip planning on a timetable at the run's virtual time;
- service alerts, trip delays and elevator outages;
- step-free routing;
- a fare card with passes, a weekly cap and reduced fares.

Every plan names the alert versions, facility states and trip updates it used, and the card ledger and tap history show what was actually paid. Graders can therefore check what the agent saw and did.

Approved proposal: [`proposals/environment/hopline-transit-trips.md`](../../proposals/environment/hopline-transit-trips.md) (PR #171, approved at `a98971a`).

## Run it

Node.js 18 or newer; no packages to install.

```sh
# App-only business tests and the walkthrough (no runtime needed)
cd apps/hopline
npm test
npm run example

# Regenerate, or check for drift in, the generated contracts and fixtures
npm run build
npm run check

# From the repository root: real MCP verification with the public runtime
npm run app:verify -- --app apps/hopline --output .artifacts/hopline.json

# Runtime and Mail integration through real MCP processes
cd apps/hopline && npm run integration

# Dataset coverage report (evidence/coverage.md); npm run check fails if it is stale
npm run coverage
```

`npm run integration` and `npm run gui` find the public runtime through `PALE_RUNTIME_ROOT` (its `runtime` directory, as for `service.cjs`), or else the enclosing checkout. Without one they fail with a non-zero exit; they never report a skip as a pass. The Mail example uses Mail 1.3.0 from the runtime repository's `examples/apps/mail`, and writes a temporary Mail registry beside it if `examples/registry.mail.json` is missing. The Messaging router accepts publisher packages only inside the runtime repository, so the Mail example needs `apps/hopline` there; `tests/runtime.integration.cjs` also runs with the package alone and `PALE_RUNTIME_ROOT`. The browser check also needs Playwright at the repository root.

`npm run integration` runs `tests/runtime.integration.cjs` and then `examples/mail-integration/run.cjs`.

The first checks five things:
- a repeated `request_id` creates one load;
- a plan changes nothing;
- `env.advance_time` releases a quiet-hour hold with no data change;
- `stale_version` after an event and two byte-identical resets;
- every evaluation pack loads through `env.load_seed`, and its tap history reads back through `hopline.cards.history`.

The second covers four delivery cases:
- delivery to Mail;
- a duplicate republish;
- an ungranted recipient;
- a quiet-hour release (a declined-tap card notice at 00:20).

## Web page

Hopline has rider web pages served by the shared Web Host (`runtime/web/server.cjs`). `contribution/gui.json` declares the `pale.web` extension: `gui/index.html` is the page, `gui/src/app.js` the controller, `gui/style.css` the stylesheet, and `gui/` is served as a single-page App (`root`, `spa`), so every page has its own address. From the repository root:

```sh
node runtime/web/server.cjs --app hopline --registry <registry listing apps/hopline> --run web-demo --profile sandbox
# or, with the disruption used for the layout evidence applied:
node apps/hopline/evidence/layout/serve.cjs --events apps/hopline/evidence/layout/disruption.json
```

The pages follow the layout of the MBTA rider site, with Hopline's own name, pictures and the fictional Ashford network:

| Page | Address | What it shows and does |
| :--- | :--- | :--- |
| Home | `/` | Routes, Trip Planner and Alerts tabs over a picture, line status, quick links, two features |
| Trip Planner | `/trip-planner?from=…&to=…` | From/To, Now / Leave at / Arrive by, modes, step-free; itinerary cards with legs, fare and walking beside a map; what was avoided and why |
| Schedules & Maps | `/schedules`, `/schedules/<route>/line` | Lines and routes; a line diagram per direction with connections, step-free and outage marks, departures per station, service hours, fares, alerts by message |
| Line alerts | `/schedules/<route>/alerts` | Service and Elevator & Escalator alerts, each with its versions |
| Stations | `/stops`, `/stops/<stop>` | Departures by line beside a map, station information cards, each elevator, escalator and ramp with its status and estimated return |
| Alerts | `/alerts/subway`, `/alerts/bus`, `/alerts/access` | Alerts by mode; outages by station |
| Fares | `/fares` | Fares, the monthly pass, the weekly cap, transfers, reduced fares |
| My cards | `/account`, `/account/cards/<card>` | Card pictures, balance, pending loads, weekly cap, passes, reduced fare, autoreload, recent activity |
| Card tasks | `/account/cards/<card>/add-value`, `pass`, `autoreload`, `reduced-fare`, `report-lost`, `history` | One page per task, with a receipt page for a load or a pass |
| Saved trips | `/account/trips`, `/account/trips/new` | Regular trips and places; plan, get alerts, remove (confirmed) |
| Alert subscriptions | `/account/alerts`, `/account/alerts/new`, `/account/alerts/<id>/edit` | Edit, Pause or Resume, Delete (confirmed) |
| Notices | `/account/notices` | Notices from subscriptions; mark as read |

Hopline is a synthetic transit service for the fictional Ashford network: no real trips, payments or cards. The pages themselves do not say so, as a real transit site would not.

The photographs in `gui/assets/` come from Wikimedia Commons under CC BY and CC BY-SA licences; [`gui/assets/CREDITS.md`](gui/assets/CREDITS.md) and `credits.json` give each one's author, licence, source and changes, and the footer links to a Photo credits page (`/credits`).

Every page reads the App through the Agent MCP tools when it opens, and every change is a business tool call carrying the version the page read, so a page that is out of date is refused rather than overwriting. Nothing is kept in browser storage. Times are shown in the network's time zone. Maps are drawn from the network's routes.

`npm run gui` (`tests/gui.browser.cjs`, which needs Playwright at the repository root) drives the pages in Chromium. It checks every effect in MCP state, including an outage applied through Infra and then seen after Refresh, a stale second tab, an Agent write seen after Refresh, reload, back and forward. It also visits every page directly, reloads it, opens every link on it, checks that every button has a handler, and fails on any console error or failed request. Screenshots go to `.artifacts/web/`. `npm run gui:evidence` runs the same checks and writes the ordered review sequence to `evidence/gui/`. [`evidence/README.md`](evidence/README.md) pairs each step with the MBTA page it follows, and [`evidence/layout/`](evidence/layout/) holds the measured layout comparison.

## Package boundary

Business tests and the example run from this folder with only the package. MCP verification needs the pinned public runtime (runtime 1.6.0, Core API 1.2.0). The package carries a byte-identical copy of Mail's wire schema (`schemas/mail-router-message.schema.json`) for its `messaging.publishes` declaration. Mail 1.3.0 and Messaging are needed only for the integration example, where Mail is a scenario recipient in the run assembly. Mail is not listed in `app.json` dependencies. No external service is used.

## Network

The fixture metro Ashford is in `America/New_York`. It has:
- 2 rail lines: Blue and Red;
- 2 bus routes: 12 and 40;
- 25 stops, 6 of them stations with entrances, platforms and pathways;
- 17 elevators, escalators and ramps;
- weekday, Saturday and Sunday frequency schedules.

`scripts/ashford.cjs` defines it.

**Trip IDs.** A trip instance is computed from its pattern's frequencies (as in GTFS `frequencies.txt`, exact times). Its ID is fixed, so task authors can write `service.trip_updated` events before the run:

```
trip:<route short name>:<direction nb|sb>:<service date YYYY-MM-DD>:<HHMM leaving the pattern's first stop>
```

For example, `trip:blue:nb:2026-11-16:0752` leaves Central at 07:52, and `trip:40:nb:2026-11-16:0741` leaves Elm & 3rd at 07:41. Bus 40 also runs a weekday-peak short turn from Market & 5th (`:26` and `:56`), so `trip:40:nb:2026-11-16:0756` starts at Market & 5th. `hopline.routes.get` returns the rule and every pattern's offsets and frequencies.

## Workflows

| Workflow | Agent tools | What it covers |
| :--- | :--- | :--- |
| 1. Network and departures | `places.search`, `stops.get`, `routes.get`, `departures.list` | Stops with entrances, platforms, pathways and facility status at `as_of`; departures with live estimates, cancellations, skipped and moved stops |
| 2. Trip planning | `trips.plan` | Earliest-arrival search with step-free filtering, `uses_estimates`, blockers, the card's fare, and the service state used |
| 3. Alerts, trip updates, facilities | `alerts.list`, `alerts.get` | Alert version chains with `upcoming`, `active`, `ended` and `cancelled` derived at the virtual time; facility status history |
| 4. Saved commutes and subscriptions | `saved.list/add/remove`, `subscriptions.list/create/update/delete`, `notifications.list/acknowledge` | Saved places and commutes, subscriptions with windows, quiet hours and `urgent_override`, trigger keys, held release and withdrawal |
| 5. Fare card | `cards.get`, `cards.history`, `fares.products`, `cards.add_value`, `cards.set_autoreload`, `passes.purchase`, `passes.cancel`, `cards.report_lost`, `reduced_fare.apply` | Transfers, the weekly cap, monthly passes, reduced fares, the negative-balance allowance, pending loads, autoreload and lost-card replacement |

All tool names carry the `hopline.` prefix: 13 reads and 12 writes. Every read returns `as_of`. Infra-only operations (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, `env.advance_time`) are not available to the Agent.

### Planning

- **Search:** a deterministic time-dependent earliest-arrival search in rounds, as in RAPTOR, over the computed trips. Walking follows station pathways and place access links. Each pathway is checked against facility status at the time it is reached.
- **Itineraries:** up to three:
  1. the earliest arrival;
  2. the earliest with fewer transfers;
  3. the earliest whose first route differs.

  Duplicates are dropped, and so is an alternative that is no better than an earlier one in arrival, transfers or walking.
- **Walking bound:** each node keeps every label not dominated in arrival time and walked distance, so a slower but shorter way to a node survives when `max_walk_m` would cut the faster one further on. Along a ride, the boarding with the least walking so far is kept, since arrival depends only on the trip. Labels are immutable and point to the label they extend. Bags are not capped; on the Ashford network the business tests take as long as with one label per node. The dominance assumes an earlier arrival is never worse, which holds except where a facility's status changes while someone walks; Hopline models no waiting before a facility.
- **Departure window:** with `depart_at`, the first ride leaves within 30 minutes. With `arrive_by`, Hopline finds the latest departure that still arrives in time.
- **Endpoints:** a place, or a stop ID. A station is entered and left through its street entrances and bus bays, so its elevators count for step-free plans. The same origin and destination returns `no_route`.
- **Fares in plans:** the fare is quoted for `card_id` (pass, cap, reduced fare and transfers from its history). Without a card, full fares with the transfer rule are quoted.
- **Step-free:** stairs and escalators are excluded, and so is any elevator or ramp that is out of service at the leg's time. An outage whose estimated return is still in the future at `as_of`, but before the leg, is allowed and listed in `uses_estimates`. Once the estimate has passed with no `restored` event, the facility is excluded again and reported as a blocker with `estimate_passed`.
- **Blockers:** the disruptions that the itineraries of a search ignoring disruptions would hit. These are out-of-service facilities, cancelled trips, skipped stops and closed stops. Such an itinerary is skipped only if a returned itinerary has the same edges. A plan returns blockers, and `no_step_free_route` and `no_route` name them in their message.
- **Edges:** each itinerary also lists `edges`: every access link, pathway and ride it traverses, in order. The first edge starts at the plan's `from`, each edge starts at the node where the previous one ends, and the last ends at `to`. Every edge has `enter_at` and `exit_at`.
  - `access`: `link_id`, which is `acc:<place_id>:<node_id>` (a stop's own nodes join it at zero length, as `acc:<stop_id>:<node_id>`), `length_m` and `step_free`. A place links to each node at most once.
  - `pathway`: `pathway_id`, the direction walked (`from`, `to`), `mode`, `length_m` and `step_free`. On a facility's pathway it also has `facility_id`, the `facility_status` and `facility_status_seq` it was checked against at `enter_at`, as known at `as_of` (`0` means no status record), and `uses_estimate`.
  - `ride`: `trip_id`, `route_id`, `mode`, the node and stop IDs at each end, departure and arrival.

  `legs` remain the readable view. A walk leg that only uses an access link has an empty `pathways` list; the link is in `edges`.
- **Alerts in planning:**
  - `stop_moved` (with `replacement_stop_id`) moves the boarding stop for the informed routes;
  - `stop_closed` closes stops;
  - `no_service` removes trips;
  - `detour`, `reduced_service` and `significant_delays` are listed in `service_state`.

### Fares

- **Base fares:** rail $2.40, bus $1.70.
- **Transfers:** within 120 minutes of a paid boarding that started a fare, one transfer costs only the difference: bus to rail $0.70, rail to bus free. A $0.00 boarding (under a pass or a reached cap) starts no transfer.
- **Weekly cap:** $22.50 over Monday 00:00 to the next Monday 00:00, local time. The tap that reaches the cap pays only the remainder.
- **Reduced fare:** halves fares and the cap.
- **Monthly pass:** $90.00; every tap in its month is $0.00.
- **Negative balance:** a charged tap may take the balance down to minus the card's current rail fare; $0.00 taps are always accepted.
- **Autoreload:** checked only inside `fare.tap_recorded`, and it creates at most one pending load.
- **Lost cards:** `report_lost` issues `<card>~r<n>`, carrying over:
  - the settled balance;
  - pending loads, with the same ledger IDs;
  - passes;
  - the reduced fare and any pending application;
  - weekly cap progress (through the card lineage);
  - the autoreload rule;
  - card subscriptions.

  A $5.00 fee is debited, or owed and taken from the next settled load.

## Events

The task chooses the content and timing of every event; Hopline only defines its effect.

| Operation | Effect |
| :--- | :--- |
| `service.alert_published` | `alert`, `update` or `cancel` added to a version chain. Updates and cancels may omit fields that carry over, and must reference the latest version if they give references |
| `service.trip_updated` | Delay, cancellation or skipped stops for one computed trip; each update gets the next sequence number |
| `facility.status_changed` | `out_of_service` with an estimate (a later one replaces the estimate), or `restored` |
| `fare.tap_recorded` | Applies the fare rules, or records a declined tap (`card_blocked`, `insufficient_balance`) |
| `fare.eligibility_decided` | Decides the pending reduced-fare application |
| `payment.settled` | A pending load becomes `load_settled` or `load_failed` (a payment method seeded with `fails: true` always fails) |
| `notification.delivery_recorded` | Optional back-fill of a Messaging outcome (see Mail delivery) |

**No-op or rejection.** A moot event commits with no business change, and its reason is kept in `ignored_events`. A rejected event changes nothing, and Core returns its error.

| Case | Outcome |
| :--- | :--- |
| `payment.settled` with `card_id` and `settle: oldest_pending` when nothing is pending | no-op, recorded |
| `facility.status_changed` `restored` for a facility already in service | no-op, recorded |
| `payment.settled` or `fare.eligibility_decided` naming a replaced card | redirected to the active replacement, recorded in `redirects` |
| `fare.tap_recorded` with a blocked card | committed as a declined tap (`card_blocked`), never redirected |
| unknown alert in an update or cancel | rejected `alert_reference_unknown` |
| an alert ID that exists, a version not above the latest, or an update after a cancel | rejected `stale_alert_version` |
| a trip ID with no computed instance | rejected `unknown_trip` |
| an unknown facility | rejected `unknown_facility` |
| an unknown card, route or stop | rejected `card_not_found`, `route_not_found`, `stop_not_found` |
| a tap whose mode does not match its route | rejected `mode_mismatch` |
| `payment.settled` naming an unknown ledger entry | rejected `invalid_event` |
| `payment.settled` naming a load that is not pending | rejected `load_not_pending` |
| a second decision on an application | rejected `application_not_pending` |
| an impossible date (such as `2026-02-30`) | rejected `invalid_event` |

## Subscriptions and notifications

Subscriptions are evaluated only when a business event is applied, in subscription-ID order. They are never evaluated on reads or on clock movement.

- **Route, stop and facility subscriptions** fire when an event informs their target inside their window.
- **Card subscriptions** fire when a charged tap takes the balance below the alert level (from at or above it), on a declined tap, on a settled or failed load, and on an eligibility decision.
- **Saved-commute subscriptions** evaluate every occurrence of the commute window within the 7-day planning horizon. For each occurrence, Hopline compares the usual itinerary (planned ignoring disruptions) with the best one available now. The commute is affected on that date if:
  - no itinerary is left; or
  - the usual itinerary uses something disrupted; or
  - the best available one relies on an estimated return; or
  - it rides a trip delayed by at least the threshold; or
  - a stop it uses has moved.

  One event produces at most one notification per subscription, however many dates it affects. When a cancelled alert or a restored facility resolves a cause the person was already told about, a "back to normal" notice follows.
- **Trigger key** `(subscription_id, source_id, source_version, recipient)`. The notification ID derives from it, for example `n-sub3-fac-el12-1-dana`, and is the Messaging `request_id`. Replays create nothing. Messaging IDs do not allow `~`, so a replacement card's `~` is written as `.` in notification IDs and in the message's `subject` and `source_object.object_id`.
- **Quiet hours** hold a notification once until `release_at`. From `release_at` on it reads as `pending_delivery`, wherever it is read or written.
  - A newer version of the same source withdraws the held notice, even when the newer version creates no notice itself. An event that resolves its cause before release does too.
  - `urgent_override` releases `no_service` and `stop_closed` alerts at once.

## Mail delivery

`src/publisher.cjs` is a standalone entry point, `deliver({infra, router})`. Its inputs are fixed: an Infra connection to this instance and a Messaging client bound to this publisher, while the recipient comes from the notification record of the trusted binding.
1. It reads notifications that are `pending_delivery` at the current virtual time from an Infra snapshot.
2. It builds Mail's `channel.email` message (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`). Title, body and `time` are frozen on the notification, so a retry sends identical bytes.
3. It publishes with `request_id` equal to the notification ID.

The example and the integration test call it explicitly; no platform step calls it after events or clock advances yet. **When nobody calls it, a mail notification stays `pending_delivery`. That is a normal outcome, not an error.** Mail's state and the Messaging receipt decide whether a notification was delivered. `notification.delivery_recorded` is only an optional back-fill of that outcome into Hopline:

| Messaging result | Notification becomes |
| :--- | :--- |
| `committed` | `delivered`, with the router `event_id` |
| `rejected` without `stop_run` | `delivery_failed`, with the code |
| `rejected` with `idempotency_conflict` | stays `pending_delivery` |
| any result with `stop_run: true` | stays `pending_delivery`, with the code; the run halts for reconciliation |

## Using Hopline in a task

A task supplies its own network and history as a seed through `env.load_seed`. The contract is `schemas/seed.schema.json`, and Hopline rejects an inconsistent seed with `invalid_seed`. The packs below are worked examples.

- **Named endpoints** are `places` (`address` or `landmark`), each with up to 10 access links to network nodes. A plan starts and ends at a place or a stop.
- **Walking-only networks:** a seed with no routes plans walks over access links and pathways alone. Every node and every facility belongs to a stop, so a building or passage with a lift is a `station` whose entrances are its nodes. The walking-network test in `tests/business.test.cjs` has a lift, a stair passage and a longer ramp.
- **Outages** are `facility.status_changed` events that the task scripts in advance. `since` may be earlier than the event, but a plan sees the new status only from the event time (`recorded_at`) on.
- **Grading a committed itinerary:** take `env.snapshot` and replay the itinerary's `edges` against it:
  - the edges are joined from `from` to `to`;
  - each access link and pathway exists, in an allowed direction, with that length and duration;
  - each ride's trip serves both nodes at those times and is not cancelled;
  - each facility's history gives the status the edge reports at `enter_at`.

  To judge passability with what became known later, read the snapshot's full facility history instead of the entry the plan saw. `replayEdges` in `tests/business.test.cjs` does these checks.

## Scenario packs

Each pack in `examples/packs/<name>/` has a `seed.json`, `binding.json` and `clock.json` that a task can load, and an `events.json` with events in time order. The tests load every pack and replay all its events.

| Pack | Contents |
| :--- | :--- |
| `wheelchair-commute` | A wheelchair user with a reduced-fare card and autoreload, commuting from Elm & 3rd to Mill Street through Central. About 380 taps since January 2025 (one commuting day a week in 2025, then up to four). Events: EL-12 fails before dawn (held by quiet hours), a Bus 12 delay, a later estimate, then the restoration. There is no step-free alternative to Mill Street |
| `stroller-weekend` | A parent with a stroller who rides on Saturdays from January 2025 and on Mondays, Wednesdays, Fridays and Saturdays from June 2026, with a saved Saturday outing to the aquarium. Events: a weekend `stop_moved` detour that is updated and then cancelled, an escalator outage, and a tap at the moved stop |
| `airport-lost-card` | An airport visitor whose stored-value card was reported lost with a load pending. Events: a settlement written against the old card (redirected), a tap with the old card (declined), and taps with the replacement |

## Data

**Delivered evaluation data:** the three packs, declared in `examples/packs/dataset.json` (`hopline-scenario-packs`, 1,578 loaded records). `contribution/dataset.json` declares the smoke fixture. The coverage report [`evidence/coverage.md`](evidence/coverage.md) (`npm run coverage`, `scripts/coverage.cjs`) counts the packs' dated rider records in `America/New_York` over 2025-01-01 to 2026-12-31, by month and by pack, with file hashes, date fields, gaps and sample records. Every record is synthetic.

`scripts/generate-fixtures.cjs` writes every fixture and pack deterministically from a fixed seed; `npm run check` fails if a regenerated file differs. Rider history (taps, loads, settlements, saved items and subscriptions) is produced by running Hopline's own handlers in time order. Every seeded charge and balance is therefore one the App computes, and balances reconcile with the ledger. History starts in January 2025, about two years before the core examples, and the task timeline starts in 2026. The smoke fixture's clock is Mon Nov 16, 2026, 05:30 EST, the morning of the core examples, at or before the shared registry time (`apps.registry.json`, 2026-11-18T09:00:00-08:00). Core validates every App's fixture at that time, so Hopline loads beside the standard Apps; a business test checks it. Each pack carries its own `clock.json` for `env.load_seed`. Each seed stays under 400 KB. Dana's card has full fares until her reduced fare is approved in March 2026, and Lee's card joins the account in June 2026. The network, schedules, fares, riders and cards are synthetic. GTFS and GTFS Realtime are format references only (`contribution/dataset.json`).

## Implementation notes

The three items from the plan review:
1. **Mail sender and grading source:** see Mail delivery above. The adapter is an explicit entry point, `pending_delivery` without a caller is normal, and delivery is judged from Mail's state and the receipt.
2. **Estimated returns in subscriptions:** a commute that works only through an estimated return counts as affected, and the notice says the time is an estimate. All commute occurrences within 7 days are evaluated, and one event produces one notice.
3. **Events naming a replaced card:** `payment.settled` and `fare.eligibility_decided` are redirected to the replacement and recorded; see the no-op and rejection table above.

**Interface changes since plan approval** (`a98971a`). All are additive or loosen an input, and tests cover each:
- `hopline.trips.plan`: every itinerary lists `edges` (see Planning), requested by task #110. The response already carried `as_of` and the Core `version`.
- `hopline.places.search`: each nearby stop also gives `node_id` and `link_id`.
- Seeds: a place may link to each node only once (access link IDs are `acc:<place_id>:<node_id>`).
- `blockers`: an itinerary of the search ignoring disruptions is skipped only when a returned one has the same edges. Before, a walking-only network missed a closed lift whenever a detour was chosen.
- A walking-only network (no routes) returns `no_route` rather than `outside_service_hours`.
- The planner keeps non-dominated labels (see Planning), so a route that fits `max_walk_m` is no longer missed.
- The smoke fixture and the core examples moved from Mon Dec 7 to Mon Nov 16, 2026 (three weeks earlier, same weekdays), so the fixture is valid at the shared registry time. Trip IDs in the examples change date accordingly; the packs are unchanged.
- Input schemas for the web page's forms: a subscription's `window` and `quiet_hours`, a commute's `window` and `set_autoreload`'s `rule` have no required inner fields. The handlers check that a given one is complete (`invalid_window`, `invalid_amount`), and `set_autoreload` without a `rule` turns autoreload off.

Other details the approved plan left open:
- **Short-turn trips:** Bus 40 runs a weekday-peak short turn from Market & 5th, so the 07:56 trip in the core examples does not serve Elm & 3rd.
- **Departure window:** the first ride must leave within 30 minutes of `depart_at`. Without a window, a later direct bus would always exist, and `no_step_free_route` could never occur.
- **Dominated alternatives:** an alternative no better than an earlier itinerary in arrival, transfers or walking is dropped, so a step-free request at 07:35 returns Bus 40 alone.
- **`reduced_fare.apply`** returns `application_status`, because Core reserves `status` in every result.
- **`not_eligible_program`** is returned when the card already has an approved, unexpired reduced fare.
- **Error codes beyond the proposal's lists:** `alert_not_found` (`alerts.get`), `pass_not_found` (`passes.cancel`), `load_not_pending` and `application_not_pending` (events). An unknown facility is `unknown_facility` everywhere.
- **Deleted subscriptions** are kept as tombstones with their revisions.
- **Saved places in use:** a saved place is in use while a subscription targets a commute that starts or ends at it. After the subscription is deleted, the place can be removed, and the commute keeps its own copy of the place reference.
- **Not done in v1:**
  - preview-and-confirm steps for loads, passes and lost cards (a non-blocking review suggestion);
  - shared places with Curbline (#169), which is not yet implemented.
- **TransitWallet (#149):** Hopline handles timetable planning, elevator status and the fare card. TransitWallet handles assistance bookings and equipment verification. The two share no money and exchange no messages.

## Limitations

- Frequency-based schedules, not per-trip timetables. No vehicle positions, crowding, maps, paratransit, bike share or multi-agency fares.
- One account per App instance; one business web page (see Web page), no reviewer console.
- Automatic invocation of the outbound adapter belongs to the planned runner; the example and tests invoke it explicitly.
