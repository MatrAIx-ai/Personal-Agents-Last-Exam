# Harbor regression after wiring the Infra audit

The original three-session Harbor 0.27.0 reference scored 100/100 and the no-op scored 0/100. Both completed with zero trial errors and neither triggered F1 or F2. The task used its `no-network` environment and the exact Benchline `bc4195a` checkout. The [reference](oracle-verified.json) and [no-op](nop-verified.json) receipts identify the jobs and all three verifier snapshots. The [raw jobs](harbor-jobs.tar.gz) contain configuration, full trial results, collected state and verifier outputs.

The [build record](build.json) and [input manifest](tested-manifest.json) identify the task that ran. The input manifest predates the addition of these run records. These controls exercise the original Harbor scoring path. The adjacent [PALE-Infra evidence](../README.md) exercises `tool_calls` in the native audit path.

Extract the archive and run the LifePack's `authoring/check-harbor.cjs` with `jobs/oracle oracle` and `jobs/nop nop` to check the raw outcomes. Both controls ran without a model.
