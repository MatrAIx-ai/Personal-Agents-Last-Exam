# Tests

| File | Needs | What it checks |
| --- | --- | --- |
| `business.test.cjs` | Node only | 13 tests: corpus counts and provenance; virtual-time gating of fronts, search, articles and writes; headline-only records; update before/after (body withheld before the captured version); correction before/after (note only with the corrected version); explicit history; save, follow, preferences; subscription transitions (trial, cancel, resume, auto-renew, expiry, subscribe, renewal at cycle close, a cycle closes once); declined payment; stale version and request_id idempotency; renewal reminder with Mail copy and failed delivery that keeps the reminder; not-implemented tools |
| `browser.test.cjs` | PALE checkout, Playwright with Chromium | 20 checks with real clicks on the Web Host, each write verified in App state over a separate Infra MCP connection: navigation, search form, save, mark as read, follow, reload restore, stale conflict and refresh, auto-renew off, cancel with confirmation, resume, preferences, back, phone width, no page errors |
| `harness.cjs` | | App-only transaction simulator (schemas, versions, request_id, rollback) |
| `schema-validator.cjs` | | JSON Schema subset used by the harness |
| `cases.json` | | Read and write used by `app:verify` |

```sh
node --test apps/america-daily/tests/*.test.cjs
```
