# Whose pick counts?

[Task #598](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/598) · August 10–17, 2026 · America/New_York

Felix asks for two film nights and two private call reminders. A screening log identifies the feature that finished. A later room change tests whether the next person keeps their turn.

Four scheduled user openings share persistent apps. The [fictional history](demo/whose-pick-counts/evidence/history.txt) contains 475 records on 315 dates before the first opening. The [date inventory](demo/whose-pick-counts/history.json) lists gaps in the calendar. Incoming messages are released only at their scheduled times.

The [scored runs and analysis](demo/whose-pick-counts/evidence/failure-analysis.md) include both conditions, token estimates and controls. Each run uses the same [rubric](tasks/whose-pick-counts/tests/rubrics.yaml). The [manifest](manifest.json) records the app versions, PALE-Infra 0.3.3 and Harbor 0.27.0.

## Reproduce the checks

Use the runtime from the repository checkout containing this package and the environment from [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) at the revision in the manifest. From this directory, choose a fresh output directory outside the package.

```bash
export PALE_RUNTIME="$(cd ../.. && pwd)"
task=tasks/whose-pick-counts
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

For Harbor, use a PALE world image with the same app checkout. The reference solution and verifier run through the standard Harbor entry points. The task reads its app permissions from [context](tasks/whose-pick-counts/context/permissions.yaml).
