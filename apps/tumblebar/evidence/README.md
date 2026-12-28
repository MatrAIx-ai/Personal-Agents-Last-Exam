# Tumblebar Gym · December 28 review follow-up

Local OSC validation on 2026-12-28. Tumblebar 1.0.0, Core API 1.2.0, public runtime 1.6.0 from upstream `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. Approved head `c4cdcd2026b0cf8bb4afd2b32fcd8aebd45f7c30`, proposal blob `e45566a553f7b5f11fad85267c2b6592ab52949b`. The [36-step walkthrough and sixteen additional captures](screens/) use the GUI at `46035af6`. The walkthrough and matched views use driver revision `60745a6a`, synthetic run `circuit` and account Avery except for the labeled Sage check. Later changes add evidence and documentation. Generate the final package hash with the public verifier on the review revision.

## Reproduction

From the public checkout root on Node 18.20.8 or 22.24.0, run the following. Only the browser portion needs the root dev dependencies. Commands use disposable test state and synthetic profiles.

```sh
npm test --prefix apps/tumblebar
npm run example --prefix apps/tumblebar
node --test apps/tumblebar/tests/business.test.cjs apps/tumblebar/tests/mcp.test.cjs apps/tumblebar/tests/history.test.cjs
node apps/tumblebar/scripts/history.cjs --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/tumblebar
node runtime/build-contracts.cjs --check
node runtime/cli.cjs verify --app apps/tumblebar --output .artifacts/gym-verifier.json
PALE_REGISTRY="$PWD/apps/tumblebar/registry.json" node runtime/tests/run.cjs
```

On Node 22, run the shared Host with real Chromium. See [local setup](../README.md) for interactive play.

```sh
npm ci
npx playwright install chromium --only-shell
node apps/tumblebar/tests/browser.cjs .artifacts/gym-browser
node apps/tumblebar/tests/gestures.cjs .artifacts/gym-inputs
node apps/tumblebar/tests/browser.cjs .artifacts/gym-pairs --comparison
```

To check with the trusted base runtime in a separate temporary location, use the CI entry point.

```sh
base=43bb3f3ab2cf2c48863205ce97470c325d1ab6ca
trusted=$(mktemp -d)
git archive "$base" runtime | tar -x -C "$trusted"
node "$trusted/runtime/ci/verify-submissions.cjs" . .artifacts/gym-base "$base"
```

## Results and inspectable evidence

| Check | Observed local result |
| --- | --- |
| [Standalone business and photo checks](../tests/business.test.cjs) | 19 passed |
| [MCP lifecycle and concurrency](../tests/mcp.test.cjs) | 5 passed, including distinct connections, competing writes, denied requests and a separate Notes instance unchanged by reset |
| [Historical replay and MCP retrieval](../tests/history.test.cjs) | 2 passed. All 943 sessions and three bindings round-tripped. [Monthly report](data/months.json) and [method](data/README.md) |
| Combined suite | 26/26 on each Node version. Public contract drift check passed. Private-account manifest checker passed |
| Public App verifier | 37 checks including standalone example and business stages. Run with the command above to emit the package digest and detailed report |
| Public runtime regression suite | 22/22 stages on each Node version with the local registry. An initial shared registry attempt failed the hard-coded seven-App assertion. The shared registry is unchanged in this delivery |
| [Web Host browser test](../tests/browser.cjs) | 36 captures, Playwright 1.56.1, Chromium 141.0.7390.37, en-US, 1360 × 980 and 390 × 844. No unhandled page errors. Direct browser management request returned 403 |
| [Request-level browser trace](browser.json) | 28 write attempts, 27 distinct request IDs, 23 commits and four denials. One repeat after a deliberately lost response reused its original request ID with one deduction. Only implementation captures are included. Live state and Host access information stay private |

The browser driver saves ordered PNGs and a fresh `steps.json` in its output directory. The checked-in trace retains only synthetic write arguments, decisions, receipt fields, versions and file names. UUIDs vary by run. It joins every write by request ID to the real Core audit and checks that each allowed write has an App receipt at the matching version. A denied write must have none. Screen-control tool records from a model runner remain untested.

| Workflow | Reproduced steps in the browser trace | Additional assertions |
| --- | --- | --- |
| W1 | 01 rest, 02 inspect, 23 narrow viewport, 35 credits and 36 read-only | Reads leave business state unchanged. The supplied profile determines which operations are visible |
| W2 | 03 drag merge and reload, 04 lock, 20–21 keyboard, 27–29 move, swap and top-level rejection | Two writers observing a common version produce one commit and one stale rejection |
| W3 | 05 drop, 12–15 empty offer and close or buy, 30–32 capacity, 33–34 lost reply and retry | First free cell, stable cursor, no charge on refusal and no duplicated purchase |
| W4 | 06–07 coin, 08–11 Skip and unlock across separate loads, 24–26 double touch and keyboard collection | Insufficient funds and wrong-button rollback. Spending and stamina bubble flags are in the receipts |
| W5 | 16–17 before and after the virtual refill | A separate MCP test checks one second before and exactly at the boundary. A business test crosses local midnight and requires a new price confirmation |
| W6 | 18–19 stale drag and phone session, 22 event change | Both serialization orders, skipped and partial events, late key, event replay, historical retrieval, two visits and app-only reset |

## Follow-up checks

The [input regressions](../tests/gestures.cjs) use the real Web Host and Core, Chromium touch emulation and keyboard and mouse events. The extra captures use the same browser and locale as the ordered walkthrough. They are outside its 28-attempt count.

| Review | Result |
| --- | --- |
| 1 | With two stamina and a selection on [390 × 844](screens/mobile-repeat.png), five same-point crate taps 400 ms apart leave 30 diamonds. At 1280 × 720, double-clicking the lock at R2C6 and repeating after the delay preserve the lock and all diamonds. Two Enter presses, key repeats across focus changes and a pointer held through the delay send no payment request. A deliberate new keyboard choice spends once. The original failures left 25, 23 and 10 respectively. |
| 2 | [Manual reference pairs and state mapping](layout/README.md). Implementation screenshots are available in [screens](screens/). |
| 3 | [All 52 locally licensed photos](screens/equipment.png) on a synthetic inspection board at 1360 × 980. Rows 1–6 show levels 1–8 of each chain. The reward row and crate complete the set. [Terms and provenance](../assets/credits.json) apply to the photos visible in these screenshots. |
| 4–5 | On the [390 × 844 starting board](screens/mobile-start.png), four taps 700 ms apart produce four drops at a fixed crate position. A left swipe from R3C4 on the [dense board](screens/mobile-round.png) leaves state unchanged. A deliberate touch move reaches R7C9. Width checks span 320–1280 px. |
| 6 | [Sage at capacity](screens/full-drink.png), 1280 × 720 viewport, full-page capture. A double tap at R1C4 at 2027-01-01T05:00:00Z produces an at-cap denial with no state change. [Historical comparison](data/README.md#comparing-the-december-27-review-baseline) documents the corrected 943 sessions and 532 dates. |
| 7 | Refreshing the zero-stamina offer at 2026-05-16T16:40:00Z shows 12/12 with no dialog. A crate tap then succeeds. Pure reads and phone play also respect expiry at the first refill. |
| 8–9 | Notices use titles, activity identifies the player or assistant and readable device names, and UI messages omit internal versions. The declared local [favicon](../gui/public/favicon.ico) returned HTTP 200 with the icon MIME type. |

## December 28 re-review

| [Review point](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/355#issuecomment-8143184836) | Reproduction and result |
| --- | --- |
| 1. Original comparison | [Eleven manual pairs](layout/README.md) cover W1–W5 following approval of a web proxy and public video stills. The reviewer agreed to W6 N/A. |
| 2. Rope visibility | Row 3 at [1280 px](screens/equipment-1280.png) and [390 px](screens/equipment-390.png). Levels 3 and 8 have new photos with the loop near the ground. Level 7 keeps the upper arc in the tile. Each level keeps its text label. |
| 3. Connection loss | [Refresh while offline](screens/offline-refresh.png) offers Refresh. [Supply crate while offline](screens/offline-crate.png) offers Retry request. The failed requests leave state unchanged. Reconnecting and retrying the crate records one event and costs one stamina. Steps 33–34 separately cover losing the reply after a commit. |
| 4. Refused move | With the minimal seed at 1280 × 900, drag R6C8 to R6C7. The [denial](screens/move-denied.png) leaves state unchanged. All three captures for points 3–4 show the first viewport. The driver checks the entire message box is in view at zero scroll. |
| Touch drag | [Tap to select, then drag R3C6 to R3C7](screens/touch-merge.png) merges once. A swipe starting on an unselected item leaves the board unchanged. Chromium emulated touch input. Physical handset behavior remains untested. |

## Latest re-review

| [Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/355#issuecomment-8148224216) | Evidence |
| --- | --- |
| 1. Reference screens | [11 side-by-side pairs for W1–W5](layout/README.md) use the approved web game and two time-linked Merge Mansion stills. The comparison driver repeats steps 1–17 at 760 × 660, switching to 360 × 778 for the portrait bubble states. Layout score N/A by agreement for the canvas and native captures. W6 N/A for the custom ledger. |
| 2. Short windows | On the minimal seed, drag R6C8 onto R6C7. The entire denial fits at zero scroll at [1280 × 720](screens/move-denied-1280x720.png), [1366 × 650](screens/move-denied-1366x650.png), [360 × 640](screens/move-denied-360x640.png), [320 × 568](screens/move-denied-320x568.png) and [1280 × 900](screens/move-denied.png). The [input test](../tests/gestures.cjs) checks the message bounds and verifies that state is unchanged. |
| 3. Offline attribution | [Open Photo credits offline](screens/offline-credits.png). The message explains how to retry. Reconnect, close and reopen. The test requires all 52 credits, removal of the error message and no extra event. |
| 4. Collection date | Level 3 of the rope chain was collected on December 28. The [catalog test](../tests/business.test.cjs) checks the collection date against the dataset description for all 52 entries. |

## Remaining review

The photo catalog is machine checked. Human review of media, time sampling and reference pricing remains pending. The App uses simulated purchases and synthetic session timings. No live account or private history was collected. The shared registry change needs Infra coordination. Runner screen attribution for #340, hosted CI, independent human review and acceptance remain open. No other App service, remote authentication or production deployment is claimed.
