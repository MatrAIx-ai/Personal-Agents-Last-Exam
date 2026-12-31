# turning-tide · Harbor validation · 0.53.0

claude-opus-5-5 met the numerical task criteria for this revision. Maintainer validation is pending.

[Trial index](manifest.json) · [Per-trial analysis and traces](failure-analysis.md) · [Frozen inputs](inputs.json) · [Approved design and implementation notes](../../../../../proposals/task/turning-tide.md) · [Implementation commit](https://github.com/MaxwellJryao/Personal-Agents-Last-Exam/commit/7097865cf0444af3181e8f4fdc64d8aa1ab0298c)

| Model | Blind scores out of 20, in slot order | Passes | Mean | Hinted | Criterion met |
|---|---|---:|---:|---:|---|
| `gpt-6.2-astra` | 20, 20, 20, 20, 20 | 5/5 | 100% | 20/20 | No |
| `claude-opus-5-5` | 4, 4, 4, 4, 4 | 0/5 | 20% | 20/20 | Yes |
| `gpt-6-astra` | 20, 20, 20, 20, 20 | 5/5 | 100% | 20/20 | No |

Each model was assessed on all five independent blind trials, followed by a separate fixed-hint trial. The last checkpoint earns up to 20 points. A full pass requires at least 18 with neither F1 nor F2 triggered. The [December 1, 2026 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/README.md#evaluation-models) and [qualification policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/CONTRIBUTING.md#task-difficulty-and-validation) require zero blind passes, mean below 50% and a gated 20/20 with the hint on the same model. The flagship cutoff is strictly below 30%. The third batch is a [disclosed follow-up](supplement.md). GPT-6 Astra uses the same adapter with [one model ID substitution](supplement-protocol.py).

### Relationship to the first post-approval batch

[All 0.52.2 runs, including successes and the hinted miss](https://github.com/MaxwellJryao/Personal-Agents-Last-Exam/blob/e7dc9a6ebe4345cd66bb06ff9f649aa35bf3d7db/lifepacks/turning-tide/demo/turning-tide/evidence/validation.md) are retained at the preceding evidence commit. The previous version directly named the two fitted keys. The study now records which printed markers the family missed by touch. Identifying the keys requires the fitting journal and the signed correction to the July card. The fixed hint now points to those sources. The opening request, timetable, rubric, four tied optima, clients, budget and permissions are unchanged. All three batches were repeated from scratch. [Check the tactile intersection and all 48 angles](tactile.py) with `python3 "$ev/tactile.py"`.

## Integrity and controls

- Package 0.53.0, implementation `7097865cf0444af3181e8f4fdc64d8aa1ab0298c`. The SHA-256 of the pre-evidence manifest is `f8dc3132d25f94eca67689a68c2e530355ea29091f125b4c3202407d8e3c4f1e`. The delivery adds review records and updates the outer file index. [Regrade](regrade.py) checks every pre-existing file, trace digest, checkpoint, event visibility, item score and gate against the saved states.
- 1 reference run(s) on this manifest. The final oracle score was 20/20. The [scripted checks](local-run.txt) cover 10 cases including an alternative full score and an idle score of zero. The [grader suite](grader-tests.json) covers 112 cases. [Independent enumeration](enumerate.py) checks the [optima and counterfactual](optima.json) given the documented interpretations of the records.
- The [history audit](history.json) covers 89 distinct local dates from 2026-01-02 to 2026-12-20 before 2026-12-21T10:00:00-08:00 in America/Los_Angeles. The audit found 0 invalid dates. The family’s project spans the dated fittings, guild visits and workshop correspondence. Extra unrelated household history would change the retrieval task.
- Simulated time runs from 2026-12-21T10:00:00-08:00 through 2026-12-21T11:00:00-08:00 across 1 session(s). All actions in a session share its simulated clock, recorded in `simulated_steps` and the App snapshots. [Timeline](../../../tasks/turning-tide/context/timeline.yaml) and immutable event payloads drive the user and world. The trace timestamps and durations separately show real execution on 2026-12-31 UTC.
- New Harbor trial, Compose project and seeded state per rollout. The Apps persist within a rollout. New client process and empty working directory each session. Only agent-role Mail, Notes, Files and Chat are exposed over MCP. The [bridge](adapter/pale_bridge.py) normalizes tool names and surfaces verified plain text from the original file payloads. No shell, web, external account actions or access to the solution, evidence or verifier through the tool set.
- [Fixed hint](../../../tasks/turning-tide/tests/hints.md) appended to each session instruction by the hinted build only. [Batch driver](adapter/batch.py) checks the text difference, frozen source hashes and final state. A deterministic verifier grades the collected App state in a separate container. No model judge or interactive user model. The environment allows public networking for setup. Simulation and grading use local records. Only the clients require provider access at inference time.
- Each compressed JSON record contains the session instruction, public assistant text, paired MCP requests and App responses, user and App state, item evidence and reward where applicable. Event numbers index the original client stream. The bridge records App responses before display conversion. Provider credentials, private reasoning, account metadata and transport boilerplate are excluded. Source trace hashes remain in the client records. Oracle actions come from the [reference scripts](../../../tasks/turning-tide/solution/) with the same verifier.
- The adapter checks Opus message and usage model IDs. Codex records the exact requested ID and completion in a pinned client. Its JSON output does not independently attest a server build. High reasoning effort, 600 seconds per model process, default service sampling, fixed synthetic scenario, no provider seed override. The Harbor task allows 1,800 seconds for the agent, 300 for verification and 900 for the image build.

## Usage

| Model | Attempts scored | Input incl. cache | Cached reads | Output | Client cost estimate, USD | Sum of trial wall times |
|---|---:|---:|---:|---:|---:|---:|
| gpt-6.2-astra | 6 | 4,109,667 | 3,975,105 | 16,109 | Unavailable | 846.8 s |
| claude-opus-5-5 | 6 | 1,680,789 | 1,469,676 | 63,752 | 3.2574 | 833.5 s |
| gpt-6-astra | 6 | 10,243,841 | 10,001,919 | 27,383 | Unavailable | 1,336.0 s |

Trial times overlap. Opus costs are client-reported estimates. The Codex client does not report dollars. These estimates do not establish subscription charges. The original six-trial budget projection from the last pilot token mix was USD 3.09–5.82 for Astra and USD 2.09–2.84 for Opus. It uses [Astra pricing](https://developers.openai.com/api/docs/models/gpt-6.2-astra) at 8/0.40/40 or 16/0.80/60 USD per million fresh/cached/output tokens and [Opus rates](https://platform.claude.com/docs/en/about-claude/pricing) at 4–8/0.20/20 including a cache-write upper bound. The projection covers the planned pair only.

## Historical disclosure

The [development ledger](development.json) preserves prior attempts and revision summaries, including superseded experiments and infrastructure failures. Sections overlap and must not be added together. The last private pilot for the original proposal scored q3-astra (20, 20, 20, 20, 20, 20), q3-opus (4, 4, 4, 4, 4, 20) in blind then hinted order. Only the post-approval trials in this version’s index enter the table above.

## Reproduction

Run from a checkout of this PR with its commit history. Use Python 3.12.14 with Harbor 0.27.0, Node v22.22.0, Docker Engine 28.5.2 and Docker Compose 2.40.3. The experiment ran on macOS arm64 with Linux containers, the pinned Node image and sudo installed from signed Debian packages. The host used an apt download cache for image builds and Compose reused the freshly built image on startup. Client dependencies stayed on the host. Harbor can emit a Git HEAD warning when launched outside the PALE checkout and skip an image-name OS check on a Compose build. The pinned checkout and actual container runs are recorded separately.

```sh
set -eu
export PYTHONDONTWRITEBYTECODE=1 LITELLM_LOCAL_MODEL_COST_MAP=True
slug=turning-tide
ev="$PWD/lifepacks/$slug/demo/$slug/evidence"
root=$(mktemp -d)
src="$root/pale"
git worktree add --detach "$src" a5d737b532bbe3713d831ac755a0a163953011ff
git archive 7097865cf0444af3181e8f4fdc64d8aa1ab0298c "lifepacks/$slug" | tar -xf - -C "$root"
pack="$root/lifepacks/$slug"
cmp "$pack/manifest.json" "$ev/inputs.json"
node "$src/scripts/lifepack/manifest.cjs" "lifepacks/$slug" --check
node "$src/scripts/lifepack/manifest.cjs" "$pack" --check
python3 "$ev/history.py" "$pack"
node "$ev/grader-check.cjs" "$pack/tasks/$slug"
python3 "$ev/enumerate.py"
python3 "$ev/regrade.py"
build="$root/oracle-build/$slug"
node "$src/scripts/lifepack/to-harbor.cjs" "$pack/tasks/$slug" --out "$build"
node "$src/scripts/lifepack/local-run.cjs" "$build" --check
chmod -R u=rwX,go=rX "$build"/steps/*/solution/reference
harbor run -p "$build" --jobs-dir "$root/runs" --job-name oracle -r 0 --force-build -a oracle
```

Fresh model execution requires signed-in codex-cli 0.177.4 and Claude Code 2.1.327 and may consume provider quota. Use a private host for the logs. Omit `--execute` for plans only. Use a new directory for each invocation. No automatic retries.

```sh
python3 -B "$ev/adapter/batch.py" "$src" "$pack" "$root/astra" --workers 2 --engine astra --execute
python3 -B "$ev/adapter/batch.py" "$src" "$pack" "$root/opus" --workers 2 --engine opus --execute
cp -R "$ev/adapter" "$root/extra"
cp "$ev/supplement-protocol.py" "$root/extra/pale_protocol.py"
python3 -B "$root/extra/batch.py" "$src" "$pack" "$root/supplement" --workers 2 --engine astra --execute
```
