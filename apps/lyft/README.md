# Lyft rider simulator

This local offline simulation uses the PALE runtime, an independent `lyft` registry and the `lyft-rider` synthetic account. It does not contact Lyft, send messages, take payments or dispatch real drivers. No Uber installation or account is required.

## Example

From the repository root, run `node apps/lyft/scripts/serve.cjs --city chicago --history builtin`. Open the access URL printed by the launcher. Use a fresh run ID when changing the seed or scenario.

The launcher opens the rider page. To view the public entry simulation, choose **R → Preview rider sign-in** and use the prefilled fictional number. Select an origin and destination, choose **See rides**, select an option, then review pickup before committing. In **Ride history**, search by name, exact trip ID or exact receipt ID. Use **Export** to select receipts across pages and download a printable HTML report. Trip details also offer individual receipt downloads and a **Tip driver** action on eligible rides.

The [evidence index](evidence/README.md) maps the local checks to review requirements. The [rider workflow audit](AUDIT.md) lists the public references, verified behavior and remaining gaps.

Each server instance represents one service area. Valid city arguments are `chicago`, `new-york`, `los-angeles`, `san-francisco`, `seattle`, `boston`, `washington-dc`, `miami`, `dallas` and `atlanta`. For example, these commands launch separate runs.

```sh
node apps/lyft/scripts/serve.cjs --city boston --run lyft-boston --scenario driver-cancellation
node apps/lyft/scripts/serve.cjs --city seattle --run lyft-seattle --scenario unavailable-retry
```

The default scenario is `completed`. The two scenarios above affect the first new ride and allow an explicit retry. `free-cancellation` and `paid-cancellation` pause dispatch at the respective fee boundaries. `manual` leaves time and dispatch to Infra. A demo step takes three seconds of wall time by default. Use `--step-ms 5000` to slow down the demo. The simulator advances virtual time in discrete steps. Automatic demos hold a scheduled ride for at least one minute of wall time before dispatch, restarting the hold after a time edit. Use `manual` for an unrestricted review window. Direct scenario replay skips the wall-time hold.

The default run ID includes city, location mode, history mode, scenario and the current baseline suffix `v4` and any explicit history cutoff. Older runs retain their stored permissions. To access the original Chicago session, pass `--run lyft-chicago-pilot-builtin-completed-v1` with the same city and history arguments. An existing run keeps its own state on restart. Reset restores the imported baseline. The following example uses a separate explicit run ID.

```sh
node apps/lyft/scripts/history.cjs import --city miami --run lyft-miami
node apps/lyft/scripts/serve.cjs --city miami --run lyft-miami
# Stop the server before resetting this demo.
node apps/lyft/scripts/history.cjs reset --run lyft-miami
```

History import also accepts a UTC `--as-of` cutoff. The launcher requires `--history builtin` with a cutoff and checks the initial clock when resuming. A new cutoff gets its own default run ID. A conflicting explicit run ID is rejected. Existing quotes or trips require an explicit replacement when importing history. Only complete chains ending strictly before the cutoff are included. The default full history contains 336 trips and 312 receipts per city over 2025–2026. Generator 1.1.0 derives separate deterministic streams from the city and seed. Each city has 10–16 active dates a month, totaling 312 dates, plus 24 same-day retries. Each coverage report maps local dates to trip IDs using the city timezone and trip creation time. There is no receipt for a failed dispatch. For a particular city, the full-history clock starts at local midnight on January 1, 2027.

## Reference coverage

The public [ride entry](https://ride.lyft.com/) redirected to the [phone entry page](https://www.lyft.com/ride-with-lyft) during the local review. This demo uses a read-only sample number, a local vehicle image and a simulated account. It skips verification and collection of personal login information. The signed-in screens are independent approximations based on public workflows. A signed-in Lyft account and live trip were unavailable for direct layout comparison.

The [request flow](https://help.lyft.com/hc/en-us/all/articles/115013079988-How-to-request-a-ride) informs destination search, guest selection, ride choice and final pickup confirmation. The [ride type guide](https://help.lyft.com/hc/en-us/all/articles/115012927427-Lyft-ride-types-overview) describes the trade-off between pickup speed and fare. Local supply can affect individual options. The [scheduling guide](https://help.lyft.com/hc/en-us/all/articles/115013078668-Scheduled-rides-for-riders) and [cancellation guide](https://help.lyft.com/hc/en-us/rider/articles/115012922687-Cancellation-policy-for-passenger) inform the time windows below. Regional eligibility, airport services, unplanned stops, no-show fees, automatic tips, rewards, promotions and payment networks are outside this version.

## Deterministic simulation rules

| Ride | Seats | Fare relative to Standard | Pickup after match | Schedule |
| --- | ---: | ---: | ---: | --- |
| Wait & Save | 4 | 84% | 11 min | No |
| Standard | 4 | 100% | 5 min | Yes |
| Priority Pickup | 4 | 118% | 2 min | No |
| Extra Comfort | 4 | 135% | 6 min | Yes |
| XL | 6 | 165% | 8 min | Yes |
| Black | 4 | 220% | 7 min | Yes |

These parameters are authored for evaluation. Lyft's [public pricing overview](https://help.lyft.com/hc/en-us/all/articles/115013080308-How-to-estimate-the-cost-of-a-Lyft-ride) does not provide live rates for this simulator.

- Standard starts at 260 cents plus 135 cents per kilometer and 24 cents per minute. Round each component independently and apply a 750-cent minimum before the product multiplier. Wait & Save records a negative discount line. A quote lasts 180 virtual seconds. Revalidate deadline and supply before accepting the fixed fare.
- An immediate ride allows 30 seconds for matching, the quoted pickup interval and 30 seconds to board before driving. A scheduled ride accepts pickup times 30 minutes to 90 days ahead, in the selected city’s timezone. Ambiguous or nonexistent local dates are rejected. Only one unfinished ride is allowed, including a ride for another person.
- Use **Schedule** on the ride options screen to refresh prices for a later pickup. Use **Edit pickup time** on the scheduled trip at least one hour before the existing pickup. Editing preserves the rider, fare and product and rechecks the deadline. Dispatch and history use the revised time. A restricted product may be replaced during comparison, with a notice and a separate confirmation before booking.
- A completed trip accepts one simulated post-payment tip of at least one cent up to the lesser of $50 and twice the fare, within 30 virtual days. The quoted fare stays fixed. The receipt total and filtered history include the tip.
- The simulated cancellation fee is $5 after 30 seconds from the driver accepting, or after 30 seconds from requesting Wait & Save. Scheduled rides use a one-hour cutoff before pickup. Preview the fee and confirm the exact amount before cancellation. A driver cancellation creates a zero-charge receipt. The rider decides whether to retry.
- The UI labels unverified stops as provisional. [Geography sources](data/history/reference-anchors.json), [Chicago data notes](data/chicago-pilot/ROUTING.md), [asset credits](gui/credits.txt) and [license](LICENSE) document reuse. Only frozen geography and general runtime logic were adapted from the local Uber project. All Lyft histories are freshly generated through the Lyft handlers.

## Live rider simulation

1. Use the target icon in an address field to open the offline map. Click or drag toward a colored point, check its name, then select **Use place**. The dropdown provides the same choices by keyboard. Points snap to the nearest supported location and never create an arbitrary road endpoint.
2. Choose **Add a stop** before booking to build a pickup, one intermediate stop and a dropoff. The two directed road legs share a single minimum fare. The demo waits 90 seconds at the stop. The first 30 seconds are free and the remaining minute adds $0.30 at completion. The review shows the expected total before booking. Budget checks include waiting.
3. Compare products. The simulated market adds 20% on weekdays during 07:00–08:59 and 16:00–18:59 in the service area's timezone. Each individually unavailable product adds 5 percentage points, capped at 25 points. Apply the combined percentage after the product multiplier and round to cents. Reservations use their planned pickup time. Each quote freezes these inputs. Confirmation still checks availability. An accepted time edit keeps the agreed fare.
4. After matching, the map shows the approach along the inbound route whose travel time most closely matches the pickup estimate. The passenger route uses the stored directed polylines. The marker interpolates between virtual-clock samples. Demo steps of at least 1000 ms include intermediate samples. Faster test runs may jump between transitions. Manual runs require Infra to advance time.
5. During **Enjoy the ride**, select **Change destination**. Review the new arrival time, total distance and total charge. Confirm to revise the active trip. The simulator preserves the driven path and any planned stop. It searches the remaining path for a shared vertex with a known directed path to the new dropoff. With no earlier connection it continues through the prior endpoint. Remaining travel time is an estimate based on route speed. The original market and product remain fixed. Expired previews require renewed confirmation. Receipts and history use the final dropoff and agreed price.
6. Use **Rate your driver** after completion. One explicit 1–5 star rating with optional feedback replaces the automatic five-star default. Feedback stays on the simulated trip and is omitted from receipts. Tips are independent.

These choices simulate the public [ride pricing](https://help.lyft.com/hc/en-us/rider/articles/115012925707), [stop fee](https://help.lyft.com/hc/en-us/all/articles/6194237437-Fees-at-stops) and [driver rating](https://help.lyft.com/hc/en-us/all/articles/115013079948-Driver-and-passenger-rating) workflows. The constants and road interpolation are authored simulation rules.

## Agent and Infra

Use the app-local [registry](registry.json) and [tool contracts](tools.json). Agent reads include `lyft.locations.list`, `lyft.cities.list`, `lyft.rides.options`, `lyft.view.get`, `lyft.rides.list`, `lyft.rides.get`, `lyft.receipts.get` and `lyft.rides.cancel_preview`. The comparison endpoint leaves state unchanged. The sandbox profile enables `lyft.quotes.create`, `lyft.rides.request` (optional single-line `pickup_note`), `lyft.rides.cancel`, `lyft.rides.reschedule` (trip `id`, UTC `scheduled_pickup_at`) and `lyft.receipts.tip` (receipt `id`, integer `tip_cents`). Writes require a request ID and expected version.

Both `lyft.rides.options` and `lyft.quotes.create` accept an optional `stop_id`. The latter records both directed `leg_ids` for a stopped ride. `lyft.view.get` exposes the active driver's simulated position, path, phase and remaining seconds in `tracking` when matched. Read `lyft.rides.destination_preview` with trip `id` and `destination_id`. Send `lyft.rides.change_destination` with the same fields, the preview's `total_cents` as `accepted_total_cents`, and the preview version. `lyft.rides.rate` takes trip `id`, `stars` and optional `feedback`. Both writes require the sandbox profile.

Only Infra may control time, seeds, supply, dispatch or reset. A `lyft.supply.set` event with payload `{"available":false,"ride_type":"priority"}` suspends Priority Pickup. Omitting the product controls overall supply. Send `lyft.ride.transition` with either a trip ID or `"selector":"current_unfinished"`. The selector resolves the current account's ride at execution time. No match returns `no_unfinished_trip` without applying an event to a future ride.

## Local verification

Run from the repository root with the repository dependencies and Chromium installed. Browser reports go into the ignored `.artifacts/lyft/` directory.

```sh
node apps/lyft/tests/business.test.cjs
node apps/lyft/examples/run.cjs
node apps/lyft/scripts/histories.cjs --check
node runtime/cli.cjs verify --app apps/lyft --output .artifacts/lyft/verification.json
node apps/lyft/tests/history-integration.cjs
node apps/lyft/tests/rider.cjs
node apps/lyft/tests/journey-integration.cjs
node apps/lyft/tests/motion.cjs
node apps/lyft/tests/requirements-integration.cjs
node apps/lyft/tests/booking-integration.cjs
node apps/lyft/tests/city-scenarios.cjs
```

Run `node apps/lyft/scripts/histories.cjs` without the check flag only to regenerate all ten history bundles after changing a rule or its inputs.
