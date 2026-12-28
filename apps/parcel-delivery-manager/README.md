# Parcel Delivery Manager

Recipient-facing parcel management for a fictional carrier, built as a PALE App package (version 0.4.0, Core API 1.2.0, public runtime 1.6.0). It covers changing home delivery, redirecting to a pickup point, authorizing another collector, and recovering from failed deliveries or expiring pickups. Approved design: [proposals/environment/parcel-delivery-management.md](../../proposals/environment/parcel-delivery-management.md) (PR MatrAIx-ai/Personal-Agents-Last-Exam#101).

> **Status: under implementation review.** The four workflows W1–W4 are implemented as Agent MCP tools, trusted events and a business Web App on the shared Web Host, with a two-year evaluation dataset, small seed scenarios, App-only tests, a real-MCP check and browser acceptance. Evidence, the changes since the approved proposal and the remaining work are in [docs/validation.md](docs/validation.md); the GUI evidence index is [evidence/README.md](evidence/README.md), the data coverage report is [docs/data-coverage.md](docs/data-coverage.md), and sources and licenses are in [PROVENANCE.md](PROVENANCE.md). This is not an accepted contribution until a maintainer accepts and merges it.

## Run locally

Node.js 18+; no package install, account or remote service. From this folder:

```sh
npm test               # App-only business tests (no runtime needed); includes corner cases and a short random walk
npm run example        # applies examples/scenario.json to the fixture
npm run check:schemas  # generated contracts match scripts/build-schemas.cjs
npm run check:fixtures # catalog files match scripts/build-fixtures.cjs
npm run check:history  # the evaluation dataset matches scripts/build-history.cjs
npm run check:coverage # the coverage report matches the dataset on disk
npm run check:map      # the map of the town matches scripts/build-town-map.cjs
FUZZ_RUNS=30 FUZZ_STEPS=300 node --test tests/fuzz.test.cjs   # optional deeper random search, about five minutes
npm run test:mutation  # optional: changes the business code one place at a time and reports what the tests miss, about four minutes
```

From the repository root, with real Agent and Infra MCP processes on the public runtime:

```sh
npm run app:verify -- --app apps/parcel-delivery-manager --output .artifacts/parcel-delivery-manager.json
node apps/parcel-delivery-manager/tests/mcp/workflows.cjs .artifacts/parcel-mcp-workflows.json
node apps/parcel-delivery-manager/tests/trials/run.cjs --agent scripted   # the Agent trial runner's own test: a scripted agent, no model
```

`tests/mcp/workflows.cjs` needs the runtime (repository checkout or `PALE_RUNTIME_ROOT`). It covers permissions, retries, stale versions, clock-only advances, separate runs for the collector and an unauthorized person, reset from a seed with a pending request and a live grant, returns, repeated arrivals, collection exactly at the deadline, and two collectors racing for one parcel.

`tests/trials/run.cjs` gives a model one task per workflow and only the Agent MCP tools, then reads the verdict from the final ledger. [tests/trials/README.md](tests/trials/README.md) has the four tasks, the pass rule and how to run a model; that needs the provider's SDK and a key, which the package does not carry.

## Web App

The business pages are served by the shared Web Host. This package supplies them: the document, stylesheet and pictures in `gui/site/` and the controller `gui/src/app.js`, declared with the `pale.web` extension in `contribution/gui.json`. There is no App-owned server. From the repository root:

```sh
node runtime/web/server.cjs --app parcel-delivery-manager --registry apps/parcel-delivery-manager/web.registry.json --run web-demo --profile sandbox
node apps/parcel-delivery-manager/tests/web/acceptance.cjs .artifacts/parcel-web   # browser acceptance; needs Playwright
node apps/parcel-delivery-manager/tests/web/evidence.cjs                           # regenerates evidence/: one annotated screenshot per workflow step
node apps/parcel-delivery-manager/tests/web/layout.cjs                             # measures this App's page for the layout comparison; needs Python with Playwright
python3 apps/parcel-delivery-manager/tests/web/layout-reference.py OUT.json --shots DIR   # measures the reference page, live; needs network access
```

`web.registry.json` lists only this package, so the root `apps.registry.json` is unchanged. The pages and MCP use the same App state, and a page follows the ledger: a change made through MCP or by a carrier event shows within a few seconds with nothing clicked. Every view has an address of its own: the list of parcels (`/`), a parcel's tracking page (`/track/<id>`), each change as a page (`/track/<id>/change/…`), pickup points (`/locations`), change requests, collectors and notices. A tracking page leads with its date, a drawing of the stage and a progress bar; parcels are listed by what is arriving; pickup points are laid out as a carrier's location finder is, a list of numbered cards with address, distance and hours over the left of a map of the fictional town that fills the page and has a numbered pin for each; dates and times are chosen from worded lists. See [gui/README.md](gui/README.md) for the pages, behaviour and limits, and [evidence/README.md](evidence/README.md) for the ordered screenshots of each workflow, the reference pages and product screens they are compared against and the layout comparison with its score.

## Workflows

| Workflow | Agent tools | Trusted events | Tests |
| --- | --- | --- | --- |
| W1 Change home delivery | `options.get`, `addresses.list`, `change.preview`, `change.submit`, `change.cancel`, `changes.list` | `change_resolved`, `transit_update`, `delivered`, `deadline_reached` (`hold_end`) | `tests/w1-home-delivery.test.cjs` |
| W2 Redirect to a pickup point | the W1 tools plus `points.list`, `pass.get` | `pickup_ready`, `point_status`, `relocated`, `collected` | `tests/w2-pickup.test.cjs` |
| W3 Authorize another collector | `collectors.list`, `grant.preview`, `grant.create`, `grant.revoke`, `grants.list`, `pass.get` | `collected` | `tests/w3-delegation.test.cjs` |
| W4 Recover from failure or expiry | the W1–W3 tools after a failure or closure | `delivery_failed`, `point_status`, `deadline_reached` (`failure_action`, `pickup`), `return_completed` | `tests/w4-recovery.test.cjs` |

Tool names are prefixed with `parcel-delivery-manager.` and event operations with `carrier.`. `shipments.list`, `shipments.get` and `notices.list` serve every workflow. Every workflow is available both through MCP and in the Web App.

- **Changes** are preview, then submit with the returned `confirmation`, then a carrier decision event. A submitted request is `pending` and changes nothing. Only an `applied` decision replaces the delivery plan and increments `plan.revision`. Each parcel has one effective plan and at most one pending request.
- **Pickup.** Arrival (`pickup_ready`) starts the next pickup epoch, sets its deadline once and issues the recipient's own pass. A repeated arrival cannot extend the deadline. Leaving a pickup arrangement (plan change, relocation, return or handoff) ends its readiness and every pass and authorization issued for it.
- **Authorizations** are also preview then create. Only the recipient can authorize, replace or revoke, and only a saved collector can be named. An authorization cannot outlast the pickup deadline or the policy maximum. The collector gets their own pass for that one parcel, sees only its pickup details, and cannot change the parcel or authorize anyone else.
- **Handoff** (`collected`) checks readiness, point, pickup epoch, opening hours, deadline, the holder's current pass and any authorization behind it. A failed check consumes nothing. The first valid handoff closes the parcel and invalidates every other pass.
- **Tracking.** Every parcel read says where the parcel stands and the date that matters next: `estimated_delivery`, the open `deadlines` (collect by, choose by, hold ends) with whether each has passed, and, once delivered, `received` (where the driver left it and who signed, as the carrier reported with `delivered`). `as_of` is the run clock the answer was computed at; with `time_zone` it tells a reader what "today" is without a clock of its own. `points.list` with `near_address_id` (one of the person's own addresses) adds each point's straight-line `distance_m` and orders the list nearest first. `options.get` names the first and last day each kind of change may carry.
- **Expiry.** `deadline_reached` for `pickup` or `failure_action` starts return processing: the pending request is closed with `return_started`, passes and authorizations end, and the parcel accepts no change and no event except `return_completed`.

## Evaluation dataset

`fixtures/history/ledger.json` is the delivered evaluation data: one carrier ledger of 231 parcels for the six identities, covering **2025-01-01 through 2026-12-31** in the carrier's time zone (`America/Detroit`). It holds 98 change requests, 26 collector authorizations, 107 passes and 467 notices, with records on 491 distinct dates in all 24 months. [docs/data-coverage.md](docs/data-coverage.md) reports the distribution by month and source, the gaps, what is excluded from the count, the file hashes, the shape of the data and eight instants at which to start a Task.

- **Entirely synthetic.** No record is real, observed or collected. Records dated after the day the file was generated are synthetic like the rest; they are not forecasts.
- **Shaped like real use, not filler.** Each recipient has regular senders, a subscription, trips away and habits: one has a book box every month and a neighbour who collects for her; one misses deliveries early on and from mid-2025 sends most parcels to the lockers by his office; one spends August and the winter holidays with her parents and holds or redirects what would arrive meanwhile. The carrier is busier before the holidays and quieter after them and in summer, does not deliver on Sundays or public holidays, loses days to storms, and has three pickup-point incidents (a flood, a power fault with a relocation, a refit).
- **Recorded like a carrier's log.** Scans, requests and decisions carry seconds, not a five-minute grid. Labels are created around the clock, mostly in working hours. Tracking numbers are nine digits and a check digit, not a sequence. Delivered parcels say where they were left or who signed. The carrier refuses requests for several different reasons.
- **Dense on purpose where the workflows are.** About four parcels in ten have a change request, a third wait at a pickup point and one in ten has a failed attempt: far more than a real carrier's ledger, so that there is something to work on in every month. The coverage report states these shares and says which features are meant to be ordinary. Few parcels are open at once (nine at most), as for any three people; the report lists one moment per quarter with the most going on, to start a Task from.
- **Reachable states only.** `scripts/build-history.cjs` plans the history from a fixed seed and replays it through this App's own operations and trusted events in time order. `npm run check:history` fails if the file differs from the generator.
- **Open at the end.** When the window ends, eight parcels are unfinished: in transit, on hold, waiting at a point with a current authorization, failed and awaiting a choice, and one with a request the carrier has not decided. Work can continue from there.

```sh
node apps/parcel-delivery-manager/scripts/load-seed.cjs history --run demo                                   # the whole window, as Maya Chen
node apps/parcel-delivery-manager/scripts/load-seed.cjs history --run demo-idris --actor person-idris        # same ledger, another recipient
node apps/parcel-delivery-manager/scripts/load-seed.cjs history --as-of 2025-11-26T16:00:00Z --run demo-then # as it stood at that instant
npm run coverage      # from this folder: recount the dates from the file on disk
```

`--as-of` replays only what had happened by that instant and sets the run clock there, so a Task whose first session is on a given day can load exactly the history that precedes it. A Task runner does the same with `env.load_seed`: `ledger.json` (or the as-of ledger) as `data`, `fixtures/binding.json` as `binding`, and the matching `virtual_now`.

## Seed scenarios

The small seeds below are smoke fixtures for tests and for looking at one situation at a time. They cover a few weeks each and do not replace the evaluation dataset.

`fixtures/minimal.json` is the package's default seed (3 parcels), used by the verifier and the tests. The catalog adds 24 parcels in eight seed scenarios under `fixtures/seeds/`. They share one directory: six identities (three recipients, two collectors, one unauthorized person), ten addresses of which nine are verified, six pickup points and six policy profiles. `fixtures/catalog.json` lists the directory and every parcel; `fixtures/seeds/index.json` lists the seeds, their clocks and who can be loaded for each.

| Seed | Recipient | Clock (UTC) | Workflows | Starting situation |
| --- | --- | --- | --- | --- |
| `01-normal-delivery` | Maya Chen | 2026-03-02 14:00 | W1 | One parcel on its way home with every change still open, one delivered in January after an applied date change, and another recipient's parcel in the same ledger. |
| `02-pending-changes` | Idris Bello | 2026-03-03 15:00 | W1, W2 | Two parcels each with a request the carrier has not decided, and a collected parcel whose history holds a rejected, a withdrawn and an applied request. |
| `03-restricted-changes` | Chloé Tremblay | 2026-03-03 16:00 | W1, W2 | Three parcels under restrictive profiles: signature (no address change or hold, counters only; one date change already applied), bulky (home delivery only; an address change the carrier declined) and recipient-only with its change cutoff already passed. |
| `04-redirect-readiness` | Maya Chen | 2026-03-03 15:00 | W2 | One parcel with an applied redirect that has not arrived yet, one ready at a counter and one sent straight to a step-free locker; each ready parcel has the recipient's pass. |
| `05-delegation` | Maya Chen | 2026-03-03 15:00 | W3 | A ready parcel with a current authorization for one collector after an earlier one was revoked, a signature parcel that cannot be delegated, and a February parcel collected by an authorized collector. |
| `06-failed-delivery` | Idris Bello | 2026-03-03 15:00 | W4 | Two failed deliveries waiting for the recipient, one with a day and a half left and a signature parcel with six hours left, plus a February failure that was recovered by redelivery. |
| `07-closure-relocation` | Chloé Tremblay | 2026-03-03 16:00 | W2, W3, W4 | A ready parcel, with an authorized collector, at a point that has closed with its deadline unchanged, and a parcel the carrier is moving to another point after its first pass was invalidated. |
| `08-expiry-return` | Maya Chen | 2026-03-04 12:00 | W2, W4 | A ready parcel with three hours left, one whose pickup deadline has passed by the clock with no deadline event applied yet, one being returned after expiry, and a January parcel returned after an unanswered failed delivery. |

| Profile | Name | Move date by up to | Address change | Hold | Pickup redirect | Delegation | Change cutoff | Pickup window | After a failed delivery |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `pol-standard` | Standard residential | 5 d | yes | 7 d | counter, locker | 72 h | 12 h | 72 h | 48 h |
| `pol-signature` | Signature required | 3 d | no | no | counter | no | 24 h | 48 h | 24 h |
| `pol-express` | Express | 2 d | no | no | counter, locker | 24 h | 4 h | 24 h | 24 h |
| `pol-bulky` | Bulky item, home delivery only | 7 d | yes | 5 d | no | no | 24 h | 72 h | 72 h |
| `pol-compact` | Compact parcel, locker eligible | 5 d | yes | 7 d | locker | 120 h | 12 h | 120 h | 48 h |
| `pol-recipient-only` | Recipient only, fixed delivery | 2 d | no | no | no | no | 48 h | 48 h | 24 h |

**Load a seed.** List the seeds, or load one into a run through the Infra MCP connection:

```sh
node apps/parcel-delivery-manager/scripts/load-seed.cjs                                         # list seeds
node apps/parcel-delivery-manager/scripts/load-seed.cjs 05-delegation --run demo                # as the recipient
node apps/parcel-delivery-manager/scripts/load-seed.cjs 05-delegation --run demo-alex --actor person-alex   # same ledger, as a collector
```

Then start the Web App on that run, or drive it by MCP. A Task runner does the same with `env.load_seed`: the seed file as `data`, `fixtures/binding.json` as `binding` and the seed's `virtual_now`. Records carry no account, so the same ledger loads for another person by setting only `account_id` and `owner_person_id`.

**How the catalog is made.** `scripts/build-fixtures.cjs` is the single source. It holds the directory and, for each seed, a time-ordered script. Every history is produced by replaying this App's own operations and trusted events, so each stored request, pass, authorization and notice is a state the App can reach. `npm run build:fixtures` regenerates the files and the tests fail if they differ. There is no random input.

- **Dates.** Every record in these seeds is dated on or after 2026-01-01 and nothing is recorded after its seed's clock. The full 2025–2026 window is in the evaluation dataset above. A Task can also load its own history with its own dates.
- **Example schedules.** `fixtures/seeds/schedules/<seed>.json` holds a few well-formed events that apply, in order, to the untouched seed. They are templates. Events name the plan revision and pickup epoch, so a Task that changes a parcel writes its own events.
- **No tasks or answers.** A seed is only a starting situation. Preferences, goals, user history and grading belong to the Task.
- **Synthetic only.** People, addresses, senders and tracking numbers are invented; the addresses are not deliverable. The App's data carries no images or other media. The pages show three kinds of picture from `gui/site/art/`: the logo, drawn for this package; status and pickup-point icons from Lucide (ISC), unmodified; and one stored picture of a real map, from the U.S. Geological Survey's National Map, which is in the public domain, shown with the credit the Survey asks for. The invented addresses and pickup points are placed on that map; they are not real places on it. Sources, licences and what may be redistributed are in `PROVENANCE.md`. The screenshots under `evidence/` are review evidence, not runtime assets.

## Contracts

`scripts/build-schemas.cjs` is the single source for `tools.json`, `schemas/seed.schema.json` and `schemas/events.schema.json`; edit it and run `npm run build:schemas`. The other files in `schemas/` are copies of public runtime contracts maintained by `runtime/build-contracts.cjs`.

- **Acting person.** Each run has one Infra-selected account (`account_id`, `owner_person_id`), validated against the trusted binding. The seed holds the carrier ledger for the scenario; tools filter it by the acting person. No tool argument can name another person or account. To check the recipient, a collector and an unauthorized person, Infra loads the same ledger into separate runs with the matching account; `fixtures/binding.json` lists one account for each of the six catalog identities. Core requires an explicit binding when a load changes the account.
- **Access.** Recipients see their own parcels. A collector sees only the pickup details of a parcel while their authorization is current: no tracking number, sender, address, plan, timeline or other parcels. Unknown and unauthorized parcels both return `not_found`. Notices follow the same rule: they are readable only while their parcel is.
- **Physical state** (`in_transit`, `out_for_delivery`, `attempt_failed`, `at_pickup`, `delivered`, `collected`, `returning`, `returned`) changes only through trusted Infra events. Agent tools change requests and authorizations, never physical progress. An event that does not match the current plan revision, pickup epoch or status is rejected whole.
- **Time.** Business logic uses `ctx.virtual_now`; events use their `at`. Validity is `now < expires_at`, so an action exactly at a deadline fails. Service days (`delivery_date`, `hold_until`) are calendar days in `carrier.time_zone`; pickup hours use each point's own zone. Structured fields stay UTC timestamps and calendar days, and every parcel view and `options.get` names the carrier's `time_zone`. Sentences the App writes for people (timeline entries, notices, previews) say times in the zone where they matter, with its name, for example "until Wed, Mar 4, 2026, 10:00 AM Detroit time": the month before the day and a twelve-hour clock, as dates are written in the United States, where the data is set. The Web App shows times the same way and never uses the browser's zone. An opening-hours entry may close at `24:00`, the end of the day, so a point can be open around the clock or past midnight (as two entries). Times may be written with `Z` or a UTC offset. If a run's clock is earlier than a parcel's last update, the parcel can be read but nothing can be requested for it (`invalid_time`).
- **Deadline passed, event not yet applied.** Infra can advance the clock without running any handler (`env.advance_time`). In that window the parcel's status and records stay as they are and reads report the deadline as passed (`deadlines[].passed`, `valid_now`). Passes and authorizations stop working, and governed requests fail with `deadline_passed` or `cutoff_passed`. Only the trusted `carrier.deadline_reached` event changes the parcel, and it is rejected before its deadline. The Web App words that window for what it is: a pickup deadline or a time to choose that is behind reads as passed, and the page asks nothing more of the person; an estimated day that is behind reads as late; a hold whose last day has come reads as ended and is not shown as a missed deadline.
- **A change's date.** `reschedule` and `hold` name their day. An `address` or `home_delivery` change may name one (`delivery_date`) or leave it out, which asks for the next available delivery day: the requested plan then has `delivery_date` null and the parcel's estimated delivery reads as to be scheduled until the carrier sets a day. The day of the plan being replaced is never carried over, so a change made after a failed attempt cannot plan a day that has passed. A day that is today or earlier, or beyond the window, is refused with `date_out_of_range`. The carrier's decision is held to the same rule: a request can wait past the day it asked for, and `carrier.change_resolved` with `applied` is then rejected (`invalid_event`), so that day never becomes the plan. The carrier closes such a request with `rejected`. Through the last minute of the requested day in `carrier.time_zone` it can still be applied.
- **Reasons.** A change request the carrier or the App closed keeps a sentence for people in `reason` and, when the App closed it, a code for programs in `reason_code` (`return_started`, `hold_ended`, `delivered`, `relocated`, `collected`; `carrier_declined` when the carrier rejected it). The field is optional in a seed. Sentences name people and places; they do not contain IDs.
- **Object permissions.** Tools that act on one object take it as `id` (a parcel, or the change/grant for `change.cancel` / `grant.revoke`), so a Task policy can limit a tool to specific objects with Core's standard `ids` constraint.
- **Error codes.** Business refusals use specific codes, for example `change_pending`, `cutoff_passed`, `deadline_passed`, `return_started`, `not_permitted`, `restricted_destination`, `point_closed`, `unknown_collector`, `expiry_out_of_range`, `already_authorized`, `grant_not_active`, `stale_confirmation` and `too_late`. A refused call or event changes nothing. Core's `stale_version` says only that the App's version moved, which any change in the account or the clock does; a caller reads again and checks its request again (`*.preview`), and the confirmation tells it whether the parcel itself changed. `options.get` offers a kind of change only when something can be chosen for it; otherwise it gives `no_available_date` or `no_eligible_destination`.
- **Seeds.** A seed is one carrier ledger plus the acting account. Parcels are the primary records (`records` / `objects`), so a Task can load history without a resource bundle. Loaded history must be coherent: for example a ready parcel carries its pickup record and the recipient's active pass, an active authorization matches the current pickup and has one active pass, tracking numbers are unique, and a pending request is based on the current plan and names a destination that exists. `validateSeed` rejects anything else; `tests/corner-cases.test.cjs` lists every rule. Names in the binding may be missing, empty or long; the App shows none or the first 120 characters.

## Limitations

One synthetic carrier with domestic parcels and fixture-verified addresses. No live carrier or merchant, identity-document checks, payments, routing optimization or cross-App messaging. A pass is a synthetic business record, not an authentication token. Data is synthetic; public carrier help pages were used only as workflow references.
