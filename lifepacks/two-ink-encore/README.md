# Two-ink encore

Elin needs two print plates. A correction changes the venue behind a window, then a press slip shifts the whole blue plate. Registration depends on the building and the windows together.

[Task proposal #773](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/773) · [Model results and controls](demo/two-ink-encore/evidence/failure-analysis.md) · [Session results](demo/two-ink-encore/evidence/harbor/0.8.0/controls.json)

The synthetic history covers [24 distinct dates](demo/two-ink-encore/evidence/history.json) in America/Chicago before the opening request. These records span one tour, from the March binding decision through the July print order and bench preparation. The count excludes scheduled deliveries, opening chat and later agent actions. The task uses 2 sessions and a fixed event schedule. Start each trial in a fresh environment. Use the App permissions in [the task](tasks/two-ink-encore/context/permissions.yaml). Keep solutions, hints and verifier files outside the agent workspace.

## Run from the repository root

Use Node.js 18 or later, Python 3.11 or later, Pillow, Docker and Harbor 0.27.0 with the runtime and adapter revisions in [the manifest](manifest.json). Each run uses a new output directory.

~~~sh
id=two-ink-encore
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
