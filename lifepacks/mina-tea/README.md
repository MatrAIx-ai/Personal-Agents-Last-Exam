# Two kitchens, one tea card

[Task #597](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/597) · June 2–12, 2026 · America/New_York

Mina needs an unsent one-batch proof and a private three-batch sheet. The recipe crosses a move between kitchens. The date of a handwritten edit determines the unit on each line.

Four scheduled user openings share persistent apps. The [fictional history](demo/two-kitchen-tea/evidence/history.txt) contains 420 records on 305 dates before the first opening. The [date inventory](demo/two-kitchen-tea/history.json) lists gaps in the calendar. Incoming messages are released only at their scheduled times.

The [scored runs and analysis](demo/two-kitchen-tea/evidence/failure-analysis.md) include both conditions, token estimates and controls. Each run uses the same [rubric](tasks/two-kitchen-tea/tests/rubrics.yaml). The [manifest](manifest.json) records the app versions, PALE-Infra 0.3.3 and Harbor 0.27.0.

## Reproduce the checks

Use the runtime from the repository checkout containing this package and the environment from [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) at the revision in the manifest. From this directory, choose a fresh output directory outside the package.

```bash
export PALE_RUNTIME="$(cd ../.. && pwd)"
task=tasks/two-kitchen-tea
out=$(mktemp -d)
python -m pale_runner check "$task"
python -m pale_user selftest "$task"
for path in "$task"/solution/*.yaml
do
    approach=$(basename "$path" .yaml)
    python -m pale_runner replay "$task" --approach "$approach" --out "$out/$approach" || exit 1
done
python -m pale_runner replay "$task" --approach nothing --out "$out/nothing"
python -m pale_runner lifepack check . --delivery
```

For Harbor, use a PALE world image with the same app checkout. The reference solution and verifier run through the standard Harbor entry points. The task reads its app permissions from [context](tasks/two-kitchen-tea/context/permissions.yaml).
