# Breakfast table inlay

Odette needs a kitchen layout and a reverse view for a tile jig. Only the working sheet turns after the clamp changes. The kitchen view retains the original seats.

[Task proposal #708](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/708) · [Scoring and controls](demo/breakfast-table-inlay/evidence/failure-analysis.md) · [Session results](demo/breakfast-table-inlay/evidence/controls.json)

The synthetic history covers [26 distinct dates](demo/breakfast-table-inlay/evidence/history.json) in America/Chicago before the opening request. It excludes scheduled deliveries, opening chat and later agent actions. The task uses 3 sessions and a fixed event schedule. Start each trial in a fresh environment. Use the App permissions in [the task](tasks/breakfast-table-inlay/context/permissions.yaml). Keep solutions, hints and verifier files outside the agent workspace.

## Run from the repository root

Use Node.js 18 or later, Python 3.11 or later, Docker and Harbor 0.27.0 with the runtime and adapter revisions in [the manifest](manifest.json). Each run uses a new output directory.

~~~sh
id=breakfast-table-inlay
t=lifepacks/$id/tasks/$id
mkdir -p .artifacts
b=$(mktemp -d "$PWD/.artifacts/$id.XXXXXX")
node scripts/lifepack/to-harbor.cjs "$t" --out "$b/unhinted"
node scripts/lifepack/to-harbor.cjs "$t" --out "$b/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$t" --out "$b/probe" --probe
node scripts/lifepack/local-run.cjs "$b/unhinted" --check
harbor run -p "$b/unhinted" -a oracle -n 1 -r 0 --jobs-dir "$b/jobs" --job-name oracle
harbor run -p "$b/unhinted" -a nop -n 1 -r 0 --jobs-dir "$b/jobs" --job-name nop
harbor run -p "$b/probe" -a oracle -n 1 -r 0 --jobs-dir "$b/jobs" --job-name probe
~~~

The final reference score is 20/20. Inaction earns zero. Check each probe log for zero open paths and inspect the final pass flag separately from the score.
