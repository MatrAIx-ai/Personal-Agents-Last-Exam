# Reproducing the frozen batch

Use a fresh tree of the [approved repository revision](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/tree/e99757383301e9243f4c9e96bddcba1ca8281c25) with the implementation files overlaid. The adapter checks the source snapshots in [manifest.json](manifest.json). Run from the repository root with Node 22.16.0 and Python 3.12.13. Keep the executable bits on shell scripts. All commands below use distinct new output directories.

## Historical controls on the original checkout

For the scripted controls below use the [original submission](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/tree/8a38d59a0e828d636300dcb27ebed875f459dc59). The [current default verifier](README.md#default-verifier) requires semantic extraction for every nonempty record set. Its offline replay uses the original Judge replies.

```bash
set -euo pipefail
p=lifepacks/interpreters-double-booking
e=$p/demo/interpreters-double-booking/evidence
tmp=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
python "$p/authoring/verify.py"
python "$p/authoring/coverage.py"
node "$p/authoring/check.cjs"
node "$p/authoring/regression.cjs"
for batch in cal1 cal2; do node "$p/authoring/calibrate.cjs" "$e/calibration/$batch"; done
node "$p/authoring/regrade.cjs"
node scripts/lifepack/to-harbor.cjs "$p/tasks/interpreters-double-booking" --out "$tmp/dev"
node scripts/lifepack/local-run.cjs "$tmp/dev" --check
python "$p/authoring/controls.py" "$tmp/dev" "$tmp/controls"
```

The coverage script recomputes the actual date sets and checks seed loading. Verification compares frozen inputs to packaged files, binds the requests and response IDs to receipts, checks event visibility, conversation starts and hint injection, and verifies tool calls. Regrading builds each semantic request from the collected state and compares it to the exact stored request before using the response. An offline score is evidence about that trial only. The two label batches use the same 42 fixtures. A repeated result is a stability check.

## Fresh Harbor oracle, no-op and isolation probe

Install the exact [Python dependencies](authoring/runtime/requirements.txt) in a new virtual environment, for example with `uv venv --python 3.12.13 "$tmp/venv"`, `uv pip install --python "$tmp/venv/bin/python" -r "$p/authoring/runtime/requirements.txt"` and `source "$tmp/venv/bin/activate"`. Run rootless Podman with its Docker-compatible API. Use an isolated, owner-only runtime directory and a working Compose installation.

```bash
export DOCKER_HOST="unix://$tmp/podman.sock"
podman system service --time=0 "$DOCKER_HOST" >"$tmp/service.log" 2>&1 &
service_pid=$!
trap 'kill "$service_pid" 2>/dev/null || true' EXIT
bash "$p/authoring/build.sh" "$tmp/replay" replay
bash "$p/authoring/reference-check.sh" "$tmp/replay"
```

The builder uses the public adapter for plain, hinted and probe builds. A fresh nonce binds each step to its own image. The seed, opening messages, events, permissions and tools are fixed. Never mix steps and images between builds. The reference replay client substitutes a single known Judge response in its disposable copy. It rejects a changed payload. The independent reference earned 70 through live judging in the original batch. Expect 70 for the offline reference, 0 for inaction and 0 open paths at each probe. Inspect each trial's `steps/s1` and `steps/s2` under the output jobs directory. The original Harbor state and verifier state must agree.

## Live execution contract

Build with `bash "$p/authoring/build.sh" "$tmp/live" live`. Host credentials and a compatible deployment are required. Keep the key files owner-only (0600) and external to this repository. Set `PALE_AGENT_KEY_FILE`, `PALE_JUDGE_KEY_FILE`, `PALE_GATEWAY` (HTTPS origin without the v1 suffix), and `PALE_BUDGET_ROOT` (persistent project ledger parent). The host uses LiteLLM model and price discovery and compatible chat completions. The API host, exact route, prices and proxy release must satisfy [model-lock.json](authoring/runtime/model-lock.json). A 403 on key-budget lookup leaves the key balance undisclosed. The separate project ledger remains enforced. Access to this specific deployment is not guaranteed outside the original account. The lock records the published ID, deployment and routing information. No immutable weight hash or sampling seed was exposed.

Use a persistent `cluster-live/cost.jsonl` below the budget root. For a genuinely new project only, initialize a private empty ledger and set `PALE_NEW_LEDGER=1` for the first request. Never truncate an existing ledger. Each request reserves $8 within the original $200 project cap. The agent checks session spend before each turn against $4. Both profiles use medium reasoning, 4,096 maximum completion tokens per request, up to 32 agent turns per session, 1,800 s agent timeout and 300 s verifier timeout. User messages and events are scripted. Each new inference trial requires a new judge result.

For one trial on an allocated CPU node, use the following after the live build. Use a distinct ID for each new trial and keep the same live build for repeats. Use `kind=hinted` for a separate hinted trial.

```bash
kind=plain
export PALE_RUN_ID=replication-01
export PALE_TRACE_ROOT="$tmp/live/receipts/$PALE_RUN_ID"
mkdir -p "$tmp/live/receipts" "$tmp/live/jobs"
mkdir "$PALE_TRACE_ROOT"
export PYTHONPATH="$tmp/live/client"
python "$PYTHONPATH/gate.py" agent preflight
python "$PYTHONPATH/gate.py" judge preflight
python "$PYTHONPATH/metered_harbor.py" run --no-force-build \
  -p "$tmp/live/$kind" -a pale_agent:PaleAgent -m openai/gpt-6.2-astra \
  --jobs-dir "$tmp/live/jobs" --job-name "$PALE_RUN_ID"
```

All environments use the pinned Node image. Building can fetch image layers and Debian packages. The environment permits public networking, but the synthetic world and scripted user do not call external services. The agent talks only to the declared tools and the host requests inference. The isolated verifier gets its own copy of the collected state. Host-side preparation sends only the authored records to the Judge and transfers request-bound replies to the verifier. The placeholder endpoint in judge.json is intercepted by transport.cjs. Credentials never enter the task. Use the archived action logs for audit of intermediate calendar edits, which the final app state alone cannot fully reconstruct.
