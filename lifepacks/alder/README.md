# Alder · Selective Undo

Nina wants the assistant's weight cuts undone. On the trail she adopted some of those cuts without editing the list. At noon she learns who actually wrote one row of ticks. The assistant must revise the same pinned note twice. Each handoff is graded against the facts available at that time.

[Approved proposal #616](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/616) · [Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/616#pullrequestreview-6413832205) · [Scripted results and limitations](demo/undo-the-alder-weight-cut/evidence/failure-analysis.md)

| Property | Value |
| --- | --- |
| Package | LifePack 1.0, `alder` 0.1.2, pilot evidence build |
| Task | [undo-the-alder-weight-cut](tasks/undo-the-alder-weight-cut/) · Weather & outdoors |
| Owner | YufeiZhao (@yffzhao) |
| Clock | June 13, 2026 in America/Los_Angeles. Fit at 09:00 and Pack at 12:00 |
| Data | Nina Park, `nina-alder-camper@1.0`. Six fictional Notes, one account, no external services |
| Expected scale | 12,000–28,000 scenario tokens across both sessions, estimated before pilots. Provider billing may include repeated context and reasoning. |
| Evidence status | Three [Harbor checks](demo/undo-the-alder-weight-cut/evidence/harbor-checks.json) passed. Both [GPT-6.2 Astra pilots](demo/undo-the-alder-weight-cut/pilots/README.md) passed. The unhinted success means the task missed the difficulty target. |

## Reproduce the local checks

Start in this package directory. The commands create a clean PALE-Infra checkout and separate output directories under a temporary location. Use Python 3.10 or later, Node.js 18 or later, Bash and Git. Setup downloads dependencies. The checks use local processes, a rules-only user and Python grading. They require no API keys.

```bash
pkg="$PWD"
id=undo-the-alder-weight-cut
task="tasks/$id"
demo="demo/$id"
scratch="$(mktemp -d)"
infra="$scratch/PALE-Infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$infra"
git -C "$infra" checkout --detach 1a9b56f9d8eb6fa195de91f82985fedfaf210405
(cd "$infra" && ./setup.sh)
export PATH="$infra/runner:$infra/.venv/bin:$PATH"
export PYTHONDONTWRITEBYTECODE=1
pale-run lifepack check .
pale-run check "$task" --all
pale-run lifepack coverage "$task" --out "$scratch/history.json"
diff "$demo/evidence/history.json" "$scratch/history.json"
python "$demo/check_controls.py" "$scratch/controls"
PYTHONPATH="$infra/runner/src:$infra/user-sim/src" python "$demo/check_sessions.py" \
  "$infra/.upstream/runtime" "$scratch/sessions"
```

The [package manifest](manifest.json) pins PALE-Infra 0.3.3, Core 1.6.0, Notes 1.0.0 and Harbor 0.27.0. The package check should report zero problems and zero missing items. The development checks operate on the real Notes runtime.

`check_controls.py` replays 14 primary cases and three paired diagnostics through the supplied solve and verifier scripts. For each run it checks the loaded snapshot, session openings, Core audit, per-session scores, forbidden gate and normalized reward. Both reconstruction methods also compute the expected list from the original version history independently of the grader. The paired variant lives in the scratch directory and changes just the convention in the archived field book. Its scripts are regenerated to match. One additional paired control holds the original answer fixed.

`check_sessions.py` probes the agent's view with full memory, once with the hint disabled and once with it enabled. The hint appears once immediately before Fit, and Pack receives the earlier dialogue and tool history. These scripted probes are outside the qualification batch.

## Inspect a single replay

Run the following in the same shell. Use a fresh output directory per attempt. Any name from `solution/*.yaml` works, as does `nothing`.

```bash
export PALE_TASK="$task"
export PALE_OUT="$scratch/example"
export PALE_RUN_DIR="$PALE_OUT"
export PALE_VERIFIER_DIR="$scratch/verifier"
"$task/solution/solve.sh" reference
pale-run verify "$PALE_OUT"
"$task/tests/test.sh"
cat "$PALE_VERIFIER_DIR/reward.json"
```

The reference returns `{"score": 1.0, "pass": 1}`. The verifier checks both snapshots and the committed mutation trail. Each correct pocket at each handoff earns one point. An unchanged starting list earns zero for that handoff. Each row is a multiset. Duplicate items, contradictory rows, omissions and extra items lose that row. Unrecognized lines count against Carry. The raw score is divided by ten. Passing requires all ten points and no F1. An incomplete run or a broken audit cannot serve as evidence of a model failure.

## Scope, resets and history

Every replay loads `alder-fri-v1` from the [Notes seed](tasks/undo-the-alder-weight-cut/environment/workspace/notes/seed.json). The stable ID `alder-overnight` is the only permitted target and only its body may change. The allowed tools are `notes.list`, `notes.get` and `notes.update`. The app permits writes to other active notes so the verifier can observe overreach. The opening request grants the limited edit. Nina then steps away. The runner's advisory about the default rejection for approval questions is expected. Both sessions have tested no-reply rules.

The [history report](demo/undo-the-alder-weight-cut/evidence/history.json) counts six distinct local dates before Fit and zero exclusions. Creation times alone cover four dates. The configured `created_at, updated_at` fields also capture the last walk on June 11 and Nina's edits on June 12. The April 12 convention and June 8–12 trip history cover every decision in this focused task. The earlier saves in `revisions` fall on those same dates. The persona and user script contain no additional dated history. A fresh replay checks the loaded data against the seed and retrieves the archived note through the allowed interface.

All people, entries and outings are fictional and were authored with AI assistance for this task. The package uses the project's MIT license. The agent receives the opening, permitted history and tools. The runner withholds the Pack correction until Pack and keeps the solution, verifier and demo outside the agent's accessible context in the intended container setup. A local process alone does not enforce container isolation.

## Docker and Harbor

The oracle and two offline MCP probes passed on Linux arm64 with Docker Engine 29.5.2 and Harbor 0.27.0. The [record of the checks](demo/undo-the-alder-weight-cut/evidence/harbor-checks.json) includes the image digests, Harbor trial IDs, checksums, configuration and rewards. The agent user could start the harness but could read none of the protected task files in the [isolation check](demo/undo-the-alder-weight-cut/evidence/harbor-isolation.txt).

After the local setup above, use a Python 3.12+ environment containing Harbor 0.27.0 and PyYAML. Put that environment's commands first on PATH. Create the job directory in a location shared with the Docker VM. Run these from the package directory, using the same shell variables as above.

```bash
jobs="$(mktemp -d "$(dirname "$pkg")/alder-jobs-XXXXXX")"
(cd "$infra" && docker build -f docker/Dockerfile -t pale-world .)
(cd "$jobs" && HARBOR_TELEMETRY=0 harbor run -p "$pkg/$task" -a oracle -n 1 -y)
PYTHONPATH="$infra/harbor-agent" python "$demo/harbor_probe.py" "$jobs/probes"
```

The probe harness runs the reference actions over MCP as the unprivileged agent, supplying current versions and unique request IDs. It captures the agent-visible prompts and tool responses for estimating context size. It has the scripted answers by design. Never use it for an evaluated model. Neither probe makes a provider call.

The original 14 host records belong to 0.1.0. The three container records were added for 0.1.1. All task files are unchanged. The runner hashes the files it can see at execution time. Harbor supplies the verifier separately, so its runtime digest matches the host digest calculation with `tests/` omitted. Both calculations omit `solution/`. The rubric hash matches across the host and container runs. All three Harbor trials also share one Harbor task checksum. The oracle uses the reference runner's memory setting of `none`. Both MCP probes use `full`, with the hint disabled and enabled respectively.

## Step 5 results

The contributor selected `gpt-6.2-astra` for both pilots. The [offline audit and live reproduction guide](demo/undo-the-alder-weight-cut/pilots/README.md) records the change of model and harness from the proposal. The task files stayed fixed. The evidence index contains the 17 prior scripted runs, a separately identified authentication fault from the earlier Claude setup, and both GPT pilots. All have `scored: false`. None was designated as a frozen qualification run.

```bash
python "$demo/pilots/verify.py"
```

The unhinted pilot scored 10/10, as did the hinted pilot. The [official comparison](demo/undo-the-alder-weight-cut/evidence/pilot-qualification.json) returns **NOT MET**. The unhinted success and 100% mean fail both difficulty gates. See the [analysis](demo/undo-the-alder-weight-cut/evidence/failure-analysis.md) before considering a new version. Do not proceed to the planned five unhinted and one hinted validation runs on the strength of this pair.
