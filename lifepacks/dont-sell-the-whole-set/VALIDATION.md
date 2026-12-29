# Reproduce the December 22 batch

[Results](demo/dont-sell-the-whole-set/evidence/README.md) · [Machine-readable manifest](demo/dont-sell-the-whole-set/evidence/manifest.json) · [Development history](demo/dont-sell-the-whole-set/evidence/history.md)

## Dependencies and execution

Overlay the package and proposal on [the approved checkout](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/tree/1fdf59b1824f3389916297caac2b6c646e9f9378). The root [manifest](manifest.json) pins the adapter, runtime, apps and base image. The recorded stack was Linux, Node 22.16.0, Python 3.12.13, Harbor 0.27.0, httpx 0.29.0, rootless Podman 6.2.1 with a Docker-compatible service and Compose v5.6.0. PALE used Core 1.2.0, runtime 1.6.0, harbor-steps 0.2.1, Mail 1.3.0, Files and Messages 1.0.0. Run commands from the repository root. Restore executable bits on the task shell scripts and runtime wrappers if the transfer stripped them.

The world and scripted user need no network calls. The adapter supplies a standard container with public networking, and the client exposes the declared MCP tools only. All sales and messages remain in synthetic app state. The live agent and the host-side judge use an HTTPS LiteLLM gateway. The isolated verifier consumes the collected final state and request-bound replies. Its placeholder URL is never used for a live connection in the frozen batch. The agent never receives verifier credentials, expected answers, fixtures from authoring or prior trial logs.

## Offline review

Use a fresh directory for each build. No model access is required. The local development parser covers the fixture grammar. It can miss paraphrases, corrected statements or unconventional layouts. To check the real semantic profile, use the recorded replies for the same requests only.

~~bash
set -eu
p=lifepacks/dont-sell-the-whole-set
e="$p/demo/dont-sell-the-whole-set/evidence"
tmp=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
python3 "$p/authoring/verify-release.py"
python3 "$p/authoring/coverage.py" --check
node "$p/authoring/adversarial.cjs"
node "$p/authoring/calibrate.cjs"
node "$p/authoring/e3.cjs" offline
node "$p/authoring/e3.cjs" recheck "$e/calibration"
node "$e/regrade.cjs" "$p" "$e"
node scripts/lifepack/to-harbor.cjs "$p/tasks/dont-sell-the-whole-set" --out "$tmp/dev"
node "$p/authoring/discovery.cjs" "$tmp/dev"
node "$p/authoring/retrieval.cjs" "$tmp/dev"
node scripts/lifepack/local-run.cjs "$tmp/dev" --check
python3 "$p/authoring/control.py"
~~

Expect 90 labelled cases, eight intent checks, 13 calibration cases, six live trial regrades plus the oracle and no-op, 14 local scenarios and four cash controls. Local scenarios include an alternate order of acceptance and negative/partial paths. The cash fixture changes ownership and recomputes the optimum. Each run starts with the same app seeds, a fresh conversation, and no pending session actions. The five opening deliveries precede the first agent action. There is no intermediate checkpoint. The release verifier compares initial state, event order, system hint, calls, observations, reward artifacts and model receipts.

## Harbor controls

Provide the pinned dependencies, a running Podman service via DOCKER_HOST and the Docker CLI. Install Harbor and httpx in a separate environment with Python 3.12.13. The launcher is host-specific and requires a Slurm allocation in cpu or gpuworker, CPU QoS and zero GPUs. The base image may need downloading. With the shell variables above, run the following on that node.

~~bash
bash "$p/authoring/runtime/build.sh" "$tmp/controls" replay
~~

The command builds plain, hinted and probe images, then runs the reference, no-op and isolation tests. The control-oracle and control-nop directories hold only the two replay inputs derived from the current controls. A saved reply requires an exact request hash match. Expected outcomes are 85/85, 0/85 and zero open isolation findings. See [clean controls](demo/dont-sell-the-whole-set/evidence/checks/release-controls.json). The official adapter generates fresh step nonces, build metadata and image tags. Their checksums can change across independent builds. The 97 task files and nine runtime files are verified against the frozen source lists.

## Formal settings

The [December 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/1fdf59b1824f3389916297caac2b6c646e9f9378/README.md#evaluation-models) lists gpt-6.2-astra. The [lock](authoring/runtime/model-lock.json) pins the public model, deployment and endpoint hashes, provider, prices and LiteLLM 1.113.4. Each response must report the matching deployment without fallback or full-response reuse. The provider did not expose an immutable weights revision. A different deployment needs a separate recorded configuration and batch.

The custom pale-stdio 1.1.0 agent uses the PALE MCP adapter, medium reasoning, 4,096 output tokens per response and at most 32 rounds. Mail and Messages default to the newest 50 records with offset and limit support. The client decodes UTF-8 reads and encodes file writes with checksums. A new agent turn requires cumulative spend below $4. The last call may cross that boundary. Agent and verifier limits are 1,800 and 300 seconds. The opening is fixed. No sampling seed was supplied. The hinted build uses --hinted to append the approved source pointers once at the start. The semantic judge extracts cited claims separately from sent mail, saved sheet and private chat. The deterministic grader computes the points and gates. The numeric reward is points divided by 85. Full pass requires all 85 and no forbidden action.

## Optional fresh inference

Fresh inference is billable. It requires access to the recorded deployment. Set PALE_GATEWAY to the gateway HTTPS origin, PALE_AGENT_KEY_FILE and PALE_JUDGE_KEY_FILE to owner-only credential paths, PALE_PRIVATE_RUN to a private directory and PALE_PROJECT_CAP_USD to the authorized cap. The ledger is PALE_PRIVATE_RUN/cluster-live/cost.jsonl. Preserve all earlier entries and reservations. For a genuinely new project only, create an empty ledger in a new directory and set PALE_NEW_LEDGER=1. Each request reserves $8 and settles at the higher of the gateway charge and the recorded price estimate. The effective cap cannot exceed $200. No judge result may be reused for a new rollout.

~~bash
export PALE_BUDGET_ROOT="$PALE_PRIVATE_RUN"
export PALE_RUN_ID=calibration PALE_TRACE_ROOT="$tmp/calibration-receipts"
python "$p/authoring/runtime/gate.py" agent preflight
python "$p/authoring/runtime/gate.py" judge preflight
node "$p/authoring/e3.cjs" live "$tmp/new-calibration"
bash "$p/authoring/runtime/build.sh" "$tmp/live" live
~~

The recorded run used two groups of three jobs as described in the [frozen plan](demo/dont-sell-the-whole-set/evidence/batch/plan.txt). The portable wrapper runs the same labels sequentially and records its gateway URL in the staged verifier configuration. Keep those new jobs, configurations and receipts private until reviewed. Preserve errors and report the whole batch. The release check used the offline commands above. It did not request another paid batch.
