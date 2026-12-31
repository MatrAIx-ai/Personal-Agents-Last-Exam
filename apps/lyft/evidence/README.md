# Lyft prototype review index

## 1. Scope and review status

This draft includes the [proposal](../../../proposals/environment/lyft.md) and a working prototype for design review. Plan approval, agreement on reference alternatives and final validation are pending. The [audit](../AUDIT.md) records functional limits and public references. The review used the [submission guidance](../../../docs/submission-evidence.md) at public base `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`.

The [local results](results.json) identify the tested files by the SHA-256 digest of the executable payload, excluding this evidence directory. Both validators passed 43 checks. Each of 40 city and scenario pairs ran twice with identical final data after reset. The results include outcomes, receipt amounts in USD cents and the shared final state digest for each pair. The command below reproduces the detailed reports.

### Chicago ride with a stop and a revised destination

The [browser test](../tests/journey-integration.cjs) ran as synthetic rider `lyft-rider` in `journey-chicago` with Chromium 141.0.7390.37 at 1400×960 on the local PALE Web Host. These captures show the simulator. All amounts and feedback are synthetic.

| Action | Observed result |
| --- | --- |
| [Compare six options](journey/chicago-options.png) | The quote includes two road legs, peak pricing and a separate explanation of the simulated stop fee. |
| [Confirm pickup](journey/chicago-pickup.png) | The moving marker agrees with the position returned by MCP. |
| [Advance to the planned stop](journey/chicago-stop.png) | The vehicle waits before continuing to the destination. |
| [Preview a different dropoff](journey/chicago-preview.png) | The total changes from $28.33 to $38.80. The saved trip remains unchanged until confirmation. |
| [Rate the driver](journey/chicago-rating.png) | The four-star rating persists after submission and reload. The charge stays at the accepted total. |
| [Open the receipt](journey/chicago-receipt.png) | The receipt lists the new dropoff and stop fee, omits private feedback and agrees with the stored receipt. Reset restores the seed. |

## 2. Reproduction and data

Run from the repository root. Choose an unused output directory. This command exports the pinned public Git tree into two temporary directories, overlays only Git-visible Lyft files on the candidate and uses both validators. It excludes review evidence from the executable payload to avoid circular hashes. It runs the browser suites with separate state and records the source manifest, logs, stages and screenshots under the chosen output directory.

```sh
python3 apps/lyft/scripts/verify-clean-room.py --offline --output .artifacts/lyft/reproduction
node apps/lyft/evidence/coverage.cjs > .artifacts/lyft/current-coverage.json
diff -u apps/lyft/evidence/coverage.json .artifacts/lyft/current-coverage.json
```

Offline mode needs the locked npm downloads and Playwright Chromium already cached. Omit `--offline` to install into empty caches. Both modes share the host OS. No other ride App is needed. No external integration or real delivery is claimed. Verify the final App directory including its evidence separately with the [README commands](../README.md#local-verification).

- [Combined date calculation](coverage.json) counts the date of `trips[].created_at` in America/Chicago across the ten independent pilot accounts. The 3,360 synthetic trips cover 728 dates from January 1, 2025 through December 31, 2026. March 13 and June 20, 2026 have no trips in that common timezone. Quotes and 3,120 receipts do not increment date counts. Invalid or out-of-window input fails the calculation.
- For a single pilot use its own local calendar. [Chicago](../data/history/coverage.json) and each other city's `data/cities/<city>/history/coverage.json` map trip IDs to 312 distinct dates, with 10–16 active dates per month. Each sibling manifest hashes the seed, coverage, dataset and generation inputs. A cutoff excludes the entire chain if its terminal time is at or after the cutoff.
- [Public source records](../data/history/reference-anchors.json) identify December 2026 place and road snapshots. The November anchor question remains open. [Asset credits](../gui/credits.txt) cover USGS and Wikimedia sources. Stops remain provisional. Synthetic histories cannot support claims about real fares or observed demand.

## 3. Implementation checks

Paths below are relative to the reproduction output. Use `clean-room-report.json` for the run times, commands and environment. Use `source-manifest.json` for the exact local payload. Check `logs/business.log`, `logs/history-generation.log`, both validator reports and each suite's `artifacts/<suite>/report.json`. The following capture sequences are under `artifacts/`. The synthetic account is `lyft-rider`. Reports or the linked test code specify the city, setup, viewport and state checks.

| Workflow | Ordered GUI evidence or measurement | Independent check |
| --- | --- | --- |
| Public entry, history and exports | `rider/` in run `lyft-rider-check`, desktop 1440×980. Sign-in preview → booking → history → export. Mobile entry 375×812. | [Rider test](../tests/rider.cjs) reads the same receipt over MCP, downloads selected receipts and resets. |
| Stale selection and recovery | `rider/` options → stale-confirmation → mobile-options → confirm → matched → completed → tip → tipped. Mobile 390×844. | Supply changes while pickup confirmation is open. No ride should be created by that stale confirmation. Accepted discounts and tips must agree across GUI and MCP. |
| Constraints and rebooking | `requirements/chicago-*` in `requirements-chicago`, 1440×1000. Budget rejection → eligible XL → driver cancellation → zero receipt → retry completion. | [Requirements test](../tests/requirements-integration.cjs) checks preservation of the original request. [Business tests](../tests/business.test.cjs) verify event selection for a replacement ride. |
| Scheduled guest ride | `booking/chicago-*` in `booking-chicago`, 1440×1000. Schedule → guest → reserved → edited → receipt. | [Booking test](../tests/booking-integration.cjs) checks local time, original quote, revised pickup and deterministic replay. |
| Map, stops, fare changes and ratings | `motion/picker.png` and `journey/chicago-*` in separate runs `motion` and `journey-chicago`, 1360×900 and 1400×960. Options → pickup → stop → preview → rating → receipt. | [Automatic motion](../tests/motion.cjs) and [journey test](../tests/journey-integration.cjs) check location, consent, revised totals, private feedback and persistence. |
| Cancellation and unavailable retry | `city-scenarios/<city>-<scenario>-*.png` in the corresponding run. Follow numeric order from quote through preview or retry, then receipt and mobile history. | [Matrix test](../tests/city-scenarios.cjs) checks 40 city/scenario pairs twice against reset state. Check saved receipt amounts and replay hashes. |
| History access | `history/report.json` uses runs `import-<city>`. | [Real MCP import](../tests/history-integration.cjs) checks record IDs, cutoff exclusion, access denial, replacement and reset through separate Agent and Infra clients. |

## 4. Human review still required

Review the public phone-entry comparison separately from signed-in behavior. The local reference capture is kept outside the package. A signed-in layout score is unavailable. Agree on the reference alternative and public data anchor before acceptance. Inspect representative points, asset permissions and synthetic realism. After plan approval, attach a trimmed, redacted evidence set for the submitted commit and run remote CI. The local run does not establish maintainer approval or CI success.
