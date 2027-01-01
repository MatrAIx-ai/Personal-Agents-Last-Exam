# Uber v1 delivery guide

**Plan approved · First runnable version for validation · App 0.8.0**

On January 1, 2027 at 05:02:57 UTC, @Chenngzz approved the [complete ten-city proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/b095b87c82d610e66d340718df225cf37ebb20b2/proposals/environment/uber.md) at `b095b87c82d610e66d340718df225cf37ebb20b2`. The [PR #476 progress record](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476#issuecomment-8273578889) sets **January 15, 2027 at 05:02:57 UTC** as the first-version submission deadline. Review and merge may follow later.

## Run a ride locally

Use Node.js 18 or later. Run commands from the repository root. The launcher uses the shared PALE runtime, a synthetic rider and local maps. It requires no Uber account, API keys or payment method.

```sh
node apps/uber/scripts/serve.cjs --city chicago --scenario completed --run uber-v1-demo
```

1. Open the local access link printed by the launcher. Keep the link private.
2. Use the default pickup and dropoff. Select **Search**, review the fare and select **Confirm ride**.
3. Watch the simulated driver arrive and complete the ride. Check the receipt in the ride view and reopen it in **Activity**.
4. Stop the launcher with Ctrl+C. Reusing a run ID resumes saved state. Choose a fresh ID for a clean run.

To inspect a populated account, start a separate run with `node apps/uber/scripts/serve.cjs --city boston --history builtin --run uber-v1-history`. Open **Activity** to filter trips and inspect receipts. Each pilot has 336 synthetic trips and 312 receipts spanning January 2025 through December 2026.

## Approved workflows and evidence

| What to verify | Expected behavior | Evidence |
| --- | --- | --- |
| Place search and product comparison | Ten independent service areas contain 614 provisional places and 37,244 directed routes. UberX, Comfort, UberXL and Black respect passenger count, budget, preference and estimated arrival constraints. | [City data](data/cities/README.md) and [requirements checks](evidence/runs/ten-city/artifacts/requirements/report.json) |
| Immediate, reserved and guest bookings | Each account can have one unfinished ride. The rider, pickup time and accepted fare persist through dispatch and settlement. | [Booking rules](BOOKING.md) and [150 booking checks](evidence/runs/ten-city/artifacts/booking/report.json) |
| Completion, free cancellation, paid cancellation and no-supply retry | The rider confirms any cancellation fee. Each of 40 city and scenario combinations reproduces the same final state after reset, across 80 executions. | [Replay matrix](evidence/MATRIX.md) and [browser workflows](evidence/WORKFLOWS.md) |
| Driver cancellation and rebooking | Prewritten events resolve `current_unfinished` when executed. After the driver cancels A, an unmatched event returns `no_unfinished_trip` without changing state or time. The rider books B. Replaying A's cancellation leaves B intact, and the remaining events complete B with one paid settlement. | [Scenario results](evidence/runs/ten-city/artifacts/scenarios.json) and [MCP test](scripts/run-scenarios.cjs) |
| Fixtures, permissions and reset | Infra can load seeds, advance time, inject events and reset. The Agent cannot perform those administrative writes. Reset restores the loaded business data and virtual clock. | [Minimal fixture](fixtures/minimal.json), [Chicago pilot](fixtures/chicago-pilot.json) and [history import and reset](evidence/runs/ten-city/artifacts/history/report.json) |
| History and receipts | The rider can filter records and retrieve receipts through the browser and MCP. A cutoff excludes incomplete trip chains. | [Historical data coverage](evidence/HISTORICAL_DATA.md) and [rider page checks](evidence/runs/ten-city/artifacts/web-pages/report.json) |

## Reproduce the checks

Run the business and MCP checks first. The browser test also needs the locked npm dependencies and Playwright Chromium.

```sh
node --test apps/uber/tests/business.test.cjs
node apps/uber/scripts/run-scenarios.cjs
npm ci
npx playwright install chromium
node apps/uber/tests/launcher.cjs
```

The [clean-room instructions](evidence/CLEAN_ROOM.md) cover the full suite. The [retained run](evidence/runs/ten-city/clean-room-report.json) passed 41 stages using source `92330a6b47d724bda55ccce8146b2948d26efaba` and public base `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. The [source manifest](evidence/runs/ten-city/source-manifest.json) and [artifact manifest](evidence/runs/ten-city/artifact-manifest.json) identify that run. The [Uber CI run](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/actions/runs/52890425509) passed at the approved revision. These results predate this guide.

## Remaining work and limits

- **Delivery and review.** The [live progress record](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476#issuecomment-8273578889) tracks the submitted revision and its evidence under the [submission rules](../../docs/review/proposal-lifecycle.md). Maintainer validation and merge remain pending.
- **Geography and data.** Entrances and legal curb access remain unverified. All stops are provisional. [Dated public geography and synthetic private histories](evidence/HISTORICAL_DATA.md) remain subject to human quality review.
- **Reference coverage.** The [page comparison](evidence/references/README.md) covers public screens. Signed-in layout scoring is N/A because no authenticated account or live ride was available. Help articles support manual behavior checks only.
- **Simulation boundaries.** Prices, dispatch, arrival estimates, drivers and payments are simulated. The pilot excludes live traffic, production transactions, automatic rematching, concurrent reservations, confirmed-booking edits, arbitrary addresses, airports and intercity service.
- **External integrations.** The approved v1 has no dependency on another personal App. Calendar, Contacts, Mail, SMS, flight tracking and a driver-facing app are outside scope. See the [scope table](evidence/SCOPE.md) and [review responses](evidence/REVIEW_REQUESTS.md).
