# Reading-room error bars

Pia needs one SQLite query, two successive exports and a final figure legend. A roster correction merges two badges. The reader-based standard error rises to 5.389 ms while the point estimate stays at 7 ms. The saved query must still work on five private tables.

[Task proposal #848](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/848) · [Model results and controls](demo/reading-room-error-bars/evidence/failure-analysis.md) · [Session results](demo/reading-room-error-bars/evidence/controls.json)

The synthetic history covers [20 distinct dates](demo/reading-room-error-bars/evidence/history.json) in America/New_York before the opening request. It excludes scheduled deliveries, opening chat and later agent actions. The task uses 2 sessions and a fixed event schedule. Start each trial in a fresh environment. Use the App permissions in [the task](tasks/reading-room-error-bars/context/permissions.yaml). Keep solutions, hints and verifier files outside the agent workspace.

## Run from the repository root

Use Node.js 18 or later, Python 3.11 or later, Docker and Harbor 0.27.0 with the runtime and adapter revisions in [the manifest](manifest.json). Each run uses a new output directory.

~~~sh
id=reading-room-error-bars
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

The final reference score is 10/10. Inaction earns zero. Check each probe log for zero open paths and inspect the final pass flag separately from the score.
