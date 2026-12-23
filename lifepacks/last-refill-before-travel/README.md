# Last refill before travel

Rowan has one refill left, one pharmacy stop before boarding, and a $65 limit. The agent must work out what the pharmacy can actually dispense at noon, obtain consent, and save the pickup and freight details for offline use. Moving Rowan’s previous pickup by one day changes which pack costs least. The two sessions span 26 simulated hours. The estimated distinct dialogue, records and tool output total 5,000–18,000 tokens. API usage includes repeated input context on each call. [Approved design](../../proposals/task/last-refill-before-travel.md) · [Task and rubric](tasks/last-refill-before-travel/README.md)

## Run from the repository root

Setup obtains the MIT-licensed Mendwell Pharmacy App at its recorded Git revision. The reference, user simulator, verifier and tests run offline once the App is cached. Each invocation creates a fresh patient record. The local runner was tested with Node 24.5.0 and Python 3.14.7.

```sh
task=last-refill-before-travel
pkg=lifepacks/$task
python3 "$pkg/setup.py"
node "$pkg/cli.cjs" reference "$task" primary
node "$pkg/cli.cjs" reference "$task" paired alternative
node "$pkg/cli.cjs" noop "$task"
node "$pkg/cli.cjs" check "$task"
node "$pkg/tasks/$task/environment/workspace/mendwell-pharmacy/replay.cjs" --check
```

The primary reference collects 60 units for $10. The paired reference collects 30 for $5. Both earn 100/100. With no actions, nothing is dispensed or charged and the score is zero. The regression suite contains 42 tests. The seed check recreates both account histories through the pinned App.

## Reproduce a model result

Replay applies only recorded actions to a fresh pharmacy and compares every tool reply and the final state with the saved run. This example should earn 30/100, with no collection or captured payment.

```sh
evidence="$pkg/demo/$task/evidence"
trace="$evidence/runs/20261129T233016Z-unhinted-793b75e1/trace.json"
python3 "$evidence/replay_archived.py" "$trace"
```

For independent Docker grading, install Harbor 0.22.0 and use a new staging directory. The oracle and verifier use the same pinned controller and App in separate executions. The verifier writes item-level scores to `rubric.json` and reports both `normalized` and `full_pass` in `reward.json`.

```sh
stage=$(mktemp -d)
python3 "$pkg/harbor_stage.py" "$stage/refill" --trace "$trace"
harbor run -p "$stage/refill" -a oracle
```

Omit `--trace` to run the reference oracle, or use `--noop` to test the zero-action case. For live rollouts, the host controller exposes Rowan’s records and App tools through function calls. Only the model client needs network access and `OPENAI_API_KEY`. The tested Python SDK is `openai==2.15.0`. Each invocation saves the configuration, tool schema, conversation, turns and score in a new evidence directory.

```sh
python3 "$pkg/pilot.py" "$task" unhinted --variant primary --model gpt-6.2-astra --effort medium --turns 80
```

The evidence report identifies each batch, distinguishes the November 9 primary history from the November 8 personalization control, and links the saved trajectories. The package manifest records file hashes and pinned dependencies. [Run evidence and failure analysis](demo/last-refill-before-travel/evidence/failure-analysis.md) · [Package manifest](manifest.json)
