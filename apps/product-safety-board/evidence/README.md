# Evidence index (stage 1)

Verified on 2026-12-28 in the PR checkout (Node v22), commands from the repository root:

| Command | Result |
| --- | --- |
| `node --test apps/product-safety-board/tests/*.test.cjs` | 22 tests, 22 pass, 0 fail (12 business, 10 oracle) |
| `npm run app:verify -- --app apps/product-safety-board` | `passed: true`, 66 checks passed; stages business passed, event-example passed, incoming-events not_applicable (no event implemented yet) |
| `node apps/product-safety-board/scripts/build-contracts.cjs --check` | Contracts are up to date. |
| `node apps/product-safety-board/scripts/coverage.cjs` | 996 records; OK: coverage.json matches records |
| `node apps/product-safety-board/examples/run.cjs` | search by product finds psb-rcl-27112, saved list grows by one |

Not yet verified (later stages): matching and claims, Mail demonstrations for each notification kind
(including duplicate and missing recipient), scenario events, Web Host GUI and Playwright browser test,
layout comparison report (`layout/`).
