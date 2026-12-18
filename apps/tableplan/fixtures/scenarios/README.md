# Reusable smoke scenarios

Run `node apps/tableplan/scripts/run-scenarios.cjs` from the repository root. The manifest lists eight independent scenarios, each loaded into a fresh real Core run through Infra MCP and exercised through Agent MCP. The runner checks 68 steps and writes `.artifacts/tableplan/scenarios.json`.

Each fixture specifies the minimal seed, customer binding/policies, virtual clock, tool/event steps, expected statuses and assertions. `$saved.field` references use results saved by earlier steps. The runner supplies observed versions and unique request IDs for writes. Rejected operations must leave business state unchanged. Account-isolation coverage creates a separate account run. These synthetic fixtures supplement the concurrent-process and lost-response tests; they do not replace them.
