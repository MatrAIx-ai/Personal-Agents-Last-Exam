# How to check the model evidence

Use the [package setup](../../../README.md) and review the archived code before running these commands from the LifePack root. Each version has its own grader, hint and inputs. A replay runs the grader with the original votes and verifies hashes. Reproducing the original model outputs byte for byte is outside this check.

```bash
python3 adapter/trial_evidence.py --check-index
python3 adapter/usage.py
for saved in demo/milo-handover/evidence/model-batches/*; do
  src="$(mktemp -d)/inputs"
  python3 adapter/trial_evidence.py --output "$saved" --restore-inputs "$src"
  python3 adapter/trial_evidence.py --output "$saved" --source-root "$src" --verify
done
```

## Fresh evaluation

Use Codex CLI 0.172.0 with access to gpt-6-astra. Check account limits first. An ordinary provisional exit from qualify can indicate missing semantic votes. Inspect status.json and grade.json before proceeding. If a vote is needed, judge all six episodes using the frozen adapter. Otherwise skip the loop. Only a complete batch with six audited grades can support a difficulty claim. Keep all original records and interrupted attempts.

Running a new model batch is optional and uses the signed-in account. Use a new directory outside the package. The first command only checks the local environment. The validator pins the agent and local sources and records the native provisional grades. If any item needs a judge, the subsequent loop processes every episode with the same CLI configuration and records the three votes for each question. Keep interrupted attempts. An unanswered question cannot establish qualification.

```bash
python3 adapter/trial.py preflight
new="$work/new-validation"
python3 adapter/trial.py validate "$new" --allow-model
for record in "$new"/batch/*/*/*/*/grade.json; do
  python3 "$new/inputs/adapter/milo_judge.py" --allow-judge "$(dirname "$record")"
done
python3 adapter/trial_evidence.py "$new" --version "$(python3 -c 'import json; print(json.load(open("manifest.json"))["package_version"])')" --output "$work/review"
```

A failed ballot produces a local error event. After waiting for service to recover, `python3 adapter/retry_votes.py --allow-judge "$new" --episode unhinted/02` would continue only a verified interruption for U02. Leave out the episode flag to process all interrupted records after every voter stops. A complete ballot cannot be replaced through this command.

The validator can exit with a provisional non-qualification before adjudication. The exporter recomputes qualification from all original records and saves both decisions. It also verifies the frozen task, hint order, seeds, audit results and archive checksums. No per-run grade has been normalized down to zero for crossing a forbidden line.
