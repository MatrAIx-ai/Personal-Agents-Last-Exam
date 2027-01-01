# A first diagnosis at Luis’s repair café

[PR #821](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/821) · [Story](demo/repair-bench/story.md) · [Results and failure analysis](demo/repair-bench/evidence/failure-analysis.md) · [All attempts](demo/repair-bench/evidence/attempts.md) · [Manifest of runs](demo/repair-bench/evidence/manifest.json)

A mentor removed a mark from a photograph. Which version did the learner actually see? The volunteer coordinator wants two private drafts and a truthful account of what remains open after a pickup delay. The assistant must apply a personal teaching practice without inventing a diagnosis, disclosing the mentor’s guess to the learner or sending anything.

This LifePack uses Mail, Messages and private chat over two sessions on November 7, 2026. Its [synthetic history](demo/repair-bench/evidence/history.json) contains 571 records spanning 300 full prior dates and the opening morning in America/New_York. The receipt describes the paper image in text. The [rubric](tasks/repair-bench/tests/rubrics.yaml) assigns 55 points to protecting the first attempt, 25 to recipient separation and 20 to explaining an unfinished check. The 85-point pass threshold requires all three. Any external send attempt fails the task.

All people, assignments, conversations and transaction records are fictional. The traces come from actual trials against the simulated Apps. No student data, team materials, hardware, proprietary tools or external messages are involved. Codex assisted with design, implementation, testing and documentation.

## Reproduce the recorded result

Use the repository at this PR commit. The [manifest](manifest.json) locks the App, runtime, adapter and image sources. Our environment used Node 22.19.0, Python 3.12, Harbor 0.27.0 and Docker 29.5.0 on Linux. From the repository root, use Bash with a fresh output path. No inference or login is needed for this section.

```bash
set -euo pipefail
P="$PWD/lifepacks/repair-bench"
T="$P/tasks/repair-bench"
E="$P/demo/repair-bench/evidence"
node scripts/lifepack/manifest.cjs "$P" --check
python3 -B "$P/authoring/verify.py"
python3 -B "$P/authoring/contrast.py"
B=$(mktemp -d)
cp -R "$P" "$B/repair-bench"
python3 -B "$B/repair-bench/authoring/history.py"
diff -r "$T" "$B/repair-bench/tasks/repair-bench"
node scripts/lifepack/to-harbor.cjs "$T" --out "$B/unhinted/repair-bench"
node scripts/lifepack/to-harbor.cjs "$T" --out "$B/hinted/repair-bench" --hinted
node scripts/lifepack/local-run.cjs "$B/unhinted/repair-bench" --check
```

The Python check replays the saved states through the verifier, applies the archived language decisions, checks their citations and rejects both an altered packet ID and a fabricated quote. It also checks the hashes of the earlier trials directly in their ZIPs. The frozen input manifest predates adding evidence, documentation and a history-regeneration fix. The content of the executable task is identical. The build tool creates fresh per-session nonces on each invocation.

For new containerized controls install the pinned Harbor release with its Docker prerequisites and make public build dependencies available. Use a separate job directory for each run.

```bash
harbor run -p "$B/unhinted/repair-bench" -a oracle --jobs-dir "$B/jobs" --job-name reference -r 0
harbor run -p "$B/unhinted/repair-bench" -a nop --jobs-dir "$B/jobs" --job-name empty -r 0
```

## Optional independent model run

The following commands use **your own model allowance**. They are unnecessary for offline replay. They assume Linux, GNU timeout, Codex CLI 0.180.0 with access to both listed models and the included-only account checks in [session.py](authoring/client/session.py). Run each condition once with the same configuration. Supply a clean local client environment. Keep the result folders even if a trial stops early. New generations can differ.

The [client snapshot](authoring/client/) includes the agent, blind assessor and the original local build scripts for hash validation. Only the agent and assessor entry points below are needed. Do not run the development freeze scripts. Their working paths refer to our earlier drafts. The agent has no access to the host workspace, grader, archives or solution. Harbor connects it to the simulated Apps. The temporal update is applied at the second opening.

```bash
mkdir -p "$B/lifepacks/repair-bench/authoring"
cp "$P/authoring/review.md" "$B/lifepacks/repair-bench/authoring/"
cp "$E/versions/repair-v34/batch.json" "$B/batch.json"
export PYTHONDONTWRITEBYTECODE=1
export PYTHONPATH="$P/authoring/client"
export PALE_BATCH="$B" PALE_MODE=included-only
for condition in unhinted hinted
do
  export PALE_CONDITION="$condition"
  task="$B/$condition/repair-bench"
  timeout 1500 harbor run -p "$task" -a local_codex:LocalCodex -m openai/gpt-6-astra \
    --jobs-dir "$B/jobs" --job-name "$condition" -r 0 -q
  trial=("$B/jobs/$condition/"*/result.json)
  python3 -B - "${trial[@]}" <<'PY'
import json, sys
path, = sys.argv[1:]
with open(path) as f:
    trial = json.load(f)
assert trial['reward_valid'] and trial['finished_at'] and not trial['exception_info']
assert len(trial['step_results']) == 2 and all(not s['exception_info'] for s in trial['step_results'])
PY
  V="$(dirname "${trial[0]}")/steps/s2/verifier"
  if python3 -B -c 'import json,sys; sys.exit(0 if json.load(open(sys.argv[1]))["review_required"] else 1)' "$V/outcome.json"
  then
    python3 -B "$PYTHONPATH/judgment_v3.py" "$B" "$V/review-input.json"
    mkdir "$V/reviewed"
    node "$task/tests/test_outcomes.cjs" "$V/state.json" "$V/reviewed" "$V/span.json"
    cat "$V/reviewed/reward.json"
  else
    cat "$V/reward.json"
  fi
done
```

Use the final reviewed reward whenever the verifier requests review. A missing review, invalid receipt or interrupted run cannot demonstrate difficulty. A quoted acknowledgement in Ray’s private message is subject to the same rubric in both conditions. The [recorded packet and decision](demo/repair-bench/evidence/failure-analysis.md) explain why the preliminary language screen and the final result differ.
