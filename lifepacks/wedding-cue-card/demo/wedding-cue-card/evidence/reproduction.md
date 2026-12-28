# Reproduce the recorded trials

Start at the [package root](../../../README.md) after installing the pinned dependencies. The manifest includes development attempts as well as scored trials. Keep the original frozen inputs with each record. Review the archived source before running it.

~~~bash
python3 adapter/trial_evidence.py --check-index
python3 adapter/usage.py
for saved in demo/wedding-cue-card/evidence/model-batches/*; do
  src="$(mktemp -d)/inputs"
  python3 adapter/trial_evidence.py --output "$saved" --restore-inputs "$src"
  python3 adapter/trial_evidence.py --output "$saved" --source-root "$src" --verify
done
~~~

These commands cost no model tokens. The exporter checks digests and role-specific prompt placement, restores the run files, replays saved votes, recomputes grades and compares the qualification reports. Task paths and absolute executable names are made portable on export. Hashes for changed files allow comparison with the source records.

## Optional new model run

Requires a signed-in Codex CLI 0.172.0 with access to gpt-6-astra. This uses the account’s model allowance. The preflight is local. Use a new directory outside this package. Run the following commands individually and inspect status.json before adjudicating.

~~~bash
python3 adapter/trial.py preflight
new="$(mktemp -d)/validation"
python3 adapter/trial.py validate "$new" --allow-model
~~~

Check that both arms exited 0, frozen_inputs_verified is true and all six records are complete. A provisional qualification exit of 1 can reflect pending semantic questions or a real shortfall. When any item needs a judge, run this loop once on the full batch. Preserve all attempts. Never repeat a completed model turn or vote to change its answer.

~~~bash
for record in "$new"/batch/*/*/*/*/grade.json; do
  python3 "$new/inputs/adapter/semantic_judge.py" --allow-judge "$(dirname "$record")"
done
~~~

For an interrupted vote only, use **python3 adapter/retry_votes.py --help** to see the recovery options. Export after all expected questions have three recorded votes. The exporter retains the pre-adjudication result when applicable.

~~~bash
python3 adapter/trial_evidence.py "$new" --version 2.7.0 --output "$work/new-report"
~~~

Both arms use the same user, search memory, tools, rules, low reasoning effort and 64-call allowance per agent turn. Formal seeds are 0–4 without the hint and 0 with it. Development pairs use seed 11. PALE seeds govern the simulation. Model generation remains stochastic. The CLI exposes token counters and its own version. It supplies no immutable backend build ID or itemised charge.
