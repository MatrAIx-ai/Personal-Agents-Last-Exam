# First runnable version · validation index

Local OSC validation on 2026-12-27. Tumblebar 1.0.0, Core API 1.2.0, public runtime 1.6.0 from upstream `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. Approved head `c4cdcd2026b0cf8bb4afd2b32fcd8aebd45f7c30`, proposal blob `e45566a553f7b5f11fad85267c2b6592ab52949b`. The browser trace identifies its precise test commit. Later changes added a two-visit regression, the trace and documentation. Generate the final package hash with the public verifier on the review revision.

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
node runtime/tests/run.cjs
```

On Node 22, run the shared Host with real Chromium. See [local setup](../README.md) for interactive play.

```sh
npm ci
npx playwright install chromium --only-shell
node apps/tumblebar/tests/browser.cjs .artifacts/gym-browser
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
| [Standalone business and photo checks](../tests/business.test.cjs) | 17 passed |
| [MCP lifecycle and concurrency](../tests/mcp.test.cjs) | 5 passed, including distinct connections, competing writes, denied requests and a separate Notes instance unchanged by reset |
| [Historical replay and MCP retrieval](../tests/history.test.cjs) | 2 passed. All 948 sessions and three bindings round-tripped. [Monthly report](data/months.json) and [method](data/README.md) |
| Combined suite | 24/24 on each Node version. Public contract drift check passed. Private-account manifest checker passed |
| Public App verifier | 37 checks including standalone example and business stages. Run with the command above to emit the package digest and detailed report |
| Public runtime regression suite | 22/22 stages on each Node version with the local registry. An initial shared registry attempt failed the hard-coded seven-App assertion. The shared registry is unchanged in this delivery |
| [Web Host browser test](../tests/browser.cjs) | 36 captures, Playwright 1.56.1, Chromium 141.0.7390.37, en-US, 1360 × 980 and 390 × 844. No unhandled page errors. Direct browser management request returned 403 |
| [Request-level browser trace](browser.json) | 28 write attempts, 27 distinct request IDs, 23 commits and four denials. One repeat after a deliberately lost response reused its original request ID with one deduction. Browser captures and live state stay outside Git |

The browser driver saves ordered PNGs and a fresh `steps.json` in its output directory. The checked-in trace retains only synthetic write arguments, decisions, receipt fields, versions and file names. UUIDs vary by run. It joins every write by request ID to the real Core audit and checks that each allowed write has an App receipt at the matching version. A denied write must have none. Screen-control tool records from a model runner remain untested.

| Workflow | Reproduced steps in the browser trace | Additional assertions |
| --- | --- | --- |
| W1 | 01 rest, 02 inspect, 23 narrow viewport, 35 credits and 36 read-only | Reads leave business state unchanged. The supplied profile determines which operations are visible |
| W2 | 03 drag merge and reload, 04 lock, 20–21 keyboard, 27–29 move, swap and top-level rejection | Two writers observing a common version produce one commit and one stale rejection |
| W3 | 05 drop, 12–15 empty offer and close or buy, 30–32 capacity, 33–34 lost reply and retry | First free cell, stable cursor, no charge on refusal and no duplicated purchase |
| W4 | 06–07 coin, 08–11 Skip and unlock across separate loads, 24–26 double touch and keyboard collection | Insufficient funds and wrong-button rollback. Spending and stamina bubble flags are in the receipts |
| W5 | 16–17 before and after the virtual refill | A separate MCP test checks one second before and exactly at the boundary. A business test crosses local midnight and requires a new price confirmation |
| W6 | 18–19 stale drag and phone session, 22 event change | Both serialization orders, skipped and partial events, late key, event replay, historical retrieval, two visits and app-only reset |

## Open evidence

The original mobile game's authenticated board and interactive reference states were unavailable on this OSC host. No original product screenshot or timed device observation was obtained. Reference coverage for W1–W5 is **incomplete**, with zero scored pairs. The expected comparisons are the board and notice, selection and merged destination, producer drop and exhausted offer, collectible and locked offer, and the energy counter before and after refill. No layout comparison was run and there is no mean or pass against 0.5. Help pages only support the [rule notes](data/README.md). W6 is a custom device ledger without an identified counterpart. Seek reviewer agreement on that exception and any alternative for inaccessible screens. The 36 implementation captures cannot substitute for those comparisons.

The photo catalog is machine checked. Human review of media, time sampling and reference pricing remains pending. The App uses simulated purchases and synthetic session timings. No live account or private history was collected. The shared registry change needs Infra coordination. Runner screen attribution for #340, hosted CI, independent human review and acceptance remain open. No other App service, remote authentication or production deployment is claimed.
