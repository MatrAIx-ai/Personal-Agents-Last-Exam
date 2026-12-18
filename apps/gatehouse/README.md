# Gatehouse

Gatehouse is a standalone synthetic account-security App for the public PALE
runtime. It supports sign-in activity review, targeted session revocation,
mail-forwarding rule review and management, connected-app grant review and
revocation, and recovery-option summaries. It is not a threat detector or a
real identity provider.

The Agent MCP interface and the local Web interface use the same persisted
App state. Mutations require the public Core version and request ID, and the
seeded Gatehouse action policy independently limits each write to an exact
operation/target pair. Provider observations enter through Infra events and
remain distinguishable from Agent actions in the activity feed.

## Run and validate

From the repository root with Node.js 18 or newer:

```sh
node --test apps/gatehouse/tests/business.test.cjs
node apps/gatehouse/examples/run.cjs
npm run app:verify -- --app apps/gatehouse --output .artifacts/gatehouse.json
npm run verify:mcp --prefix apps/gatehouse
npm run history:generate --prefix apps/gatehouse
npm run verify:history --prefix apps/gatehouse
node runtime/web/server.cjs --app gatehouse --run gatehouse-demo --profile sandbox
```

The Web Host is loopback-only and is a local reference interface, not a
production authentication deployment. Browser operations are limited to the
same Agent-authorized tools exposed over MCP; seed, event, reset and snapshot
operations remain Infra-only.

The compact smoke fixture is intentionally separate from the reproducible
2025-01-01 through 2026-12-31 synthetic history. See
`contribution/history-report.json` and `examples/generate-history.cjs` for
dataset coverage and generation. `verify:history` loads the separate baseline
through Infra MCP, applies the dated event stream, verifies every month through
Agent MCP with pagination, then checks reset and deterministic replay.
