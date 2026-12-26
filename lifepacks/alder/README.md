# Alder · Selective Undo

Nina Park wants an earlier weight cut undone without losing the decisions she made on later test walks. Her fitting and her final pack both use the same note. A correction at noon changes whose decisions count for three pockets. Only the first handoff determines what the fitter saw.

[Proposal #616](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/616) · [Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/616#pullrequestreview-6413832205) · [Implementation changes, outcomes and limitations](demo/undo-the-alder-weight-cut/evidence/failure-analysis.md) · [Opus comparison](demo/undo-the-alder-weight-cut/evidence/opus-comparison.md) · [Two-model qualification](demo/undo-the-alder-weight-cut/evidence/qualification-both.json)

| Property | Value |
| --- | --- |
| Package | LifePack 1.0 · alder 0.3.1 · Weather & outdoors |
| Task | [Undo the Alder weight cut](tasks/undo-the-alder-weight-cut/) |
| Author | YufeiZhao (@yffzhao) |
| User | Nina Park, nina-alder-camper@1.0. Seven fictional Notes in one account. All data are synthetic. AI assisted design and implementation. |
| Handoffs | 2026-06-13 in America/Los_Angeles. Fit at 09:00 and Pack at 12:00 |
| Dependencies | [Manifest](manifest.json) pins PALE-Infra 0.3.3, Core 1.6.0, Notes 1.0.0 and Harbor 0.27.0 |
| Agent | GPT-6.2 Astra via the local Codex CLI adapter and Claude Opus 5.5 via PALE’s native Claude Code integration. Only three Notes tools are exposed through PALE's MCP bridge. |
| Evaluation | Five fresh unhinted runs and one hinted run per model. Two development pilots and one unsupported-client error are unscored. Harbor ran a scripted Oracle. |

## Audit without model access

Start in this package directory. Use Bash, Git, Python 3.11 or later and Node.js 22. Setup fetches dependencies. Skip checkout and setup if the pinned PALE-Infra environment is available.

```bash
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
pale-run lifepack check --delivery .
pale-run check "$task" --all
pale-run lifepack coverage "$task" --out "$scratch/history.json"
diff "$demo/evidence/coverage.json" "$scratch/history.json"
python "$demo/pilots/verify.py"
python "$demo/opus/verify.py"
python "$demo/check_controls.py" "$scratch/controls"
PYTHONPATH="$infra/runner/src:$infra/user-sim/src" python "$demo/check_sessions.py" \
  "$infra/.upstream/runtime" "$scratch/sessions"
```

The audit regrades the records in temporary directories and reconstructs the official comparison from all scored entries. The controls derive the answers independently by applying dated changes in order and by finding the latest valid decision for each pocket. Both procedures check the return scans against the actual inventories. The paired histories alter the field convention or the trip assignments. Check both without using an answer from the other history.

The included Harbor record was made with the PALE world image and Harbor 0.27.0. To run another scripted Oracle with the Docker daemon available, build the pinned image using `docker build -f "$infra/docker/Dockerfile" -t pale-world "$infra"` and run `harbor run -p "$task" -a oracle -o "$scratch/jobs" -n 1 -y` in the Harbor environment. The task's world excludes tests and solutions. This accounts for the separate runtime hash in [the Harbor receipt](demo/undo-the-alder-weight-cut/evidence/harbor.json).

## Run a new GPT batch using subscription quota

For Opus reproduction and the additional client budget guard, see the [comparison protocol](demo/undo-the-alder-weight-cut/evidence/opus-comparison.md).

Use the matching Codex CLI build, signed in through ChatGPT. The adapter checks the account type and reported model, disallows fallback and does not pass API keys to the client. The CLI provides a model ID without an immutable backend build. The harness uses a fresh ephemeral thread on each turn and supplies PALE's full conversation and observations. Its only dynamic tools are the permitted Notes operations. The runner seed controls the simulation. Model sampling is not seeded by this CLI.

From the same directory after setup, choose fresh paths. These commands will consume quota. Keep the original evidence intact.

```bash
export PALE_ALDER_PACKAGE="$PWD"
target="$scratch/new/$id/gpt-6.2-astra"
mkdir -p "$target"
for trial in 1 2 3 4 5 6; do
    mode=plain
    name="plain-0$trial"
    if [ "$trial" = 6 ]; then
        mode=hinted
        name=hinted-01
    fi
    export PALE_PILOT_OUT="$scratch/new-$name"
    "$demo/pilots/run-validation.sh" "$mode" "$((61610+trial))" || break
    cp -R "$PALE_PILOT_OUT/record" "$target/$name"
done
pale-run qualify "$scratch/new" --out "$scratch/new-qualification.json"
```

Preserve every attempted run, including any interrupted run. The [freeze file](demo/undo-the-alder-weight-cut/evidence/freeze.json) records the precise seeds, settings and file digests. The original staging paths beginning with `alder/` map to the package, and those beginning with `validation/` map to the demo's `pilots/` directory. See [the evidence index](demo/undo-the-alder-weight-cut/evidence/manifest.json) for per-run usage, UTC execution times, simulated times and trace locations. Subscription consumption has no per-run monetary receipt. Costs remain null.
