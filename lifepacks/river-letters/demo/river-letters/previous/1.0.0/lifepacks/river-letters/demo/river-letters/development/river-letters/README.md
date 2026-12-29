# River Letters 0.1.0

[Proposal](../../proposals/task/river-letters.md) · [Pilots and limitations](demo/river-letters/evidence/failure-analysis.md) · [Regraded results](demo/river-letters/evidence/results.json) · [Record inventory](tasks/river-letters/context/user/history.json)

Nell Kelm asks for a link. An earlier promise activates three decisions on the same sheet. The task uses a single private conversation, a Files workspace and read-only Notes. All material is fictional. Pre-approval development snapshot. The proposal URL and final author metadata will be bound after review.

## Local checks

Use a checkout of [PALE revision 02a6c570](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5) with the proposal and package in place. Run from the repository root with fresh destinations. The host checks used Python 3.9.6 and Node 24.3.0. No credentials or models are needed for the commands below.

```sh
pkg=lifepacks/river-letters
task="$pkg/tasks/river-letters"
host="$pkg/demo/river-letters/reproduce"
tools=scripts/lifepack
node "$tools/manifest.cjs" "$pkg" --check
python3 -B "$host/audit.py"
node "$tools/to-harbor.cjs" "$task" --out build/plain
node "$tools/to-harbor.cjs" "$task" --out build/hinted --hinted
node "$tools/local-run.cjs" build/plain --check
node "$tools/local-run.cjs" build/hinted --agent oracle
mkdir -p build/swap/tasks
cp "$pkg/manifest.json" build/swap/manifest.json
python3 -B "$host/counter.py" "$task" build/swap/tasks/river-letters
node "$tools/manifest.cjs" build/swap
node "$tools/to-harbor.cjs" build/swap/tasks/river-letters --out build/flip
node "$tools/local-run.cjs" build/flip --agent oracle
```

For an optional new development pilot, the following calls consume model quota through an authenticated Codex CLI. Use a fresh destination per attempt. The client receives only the current request and local desk tools. The CLI's final response is delivered to the simulated private PALE chat.

```sh
python3 -B "$host/runner/run.py" build/plain trials/plain --model gpt-6-astra --effort low --timeout 240
python3 -B "$host/runner/run.py" build/hinted trials/hinted --model gpt-6-astra --effort low --timeout 240
```

The validation batch after approval must pin its own inputs and settings. Docker isolation and Harbor execution are outstanding.
