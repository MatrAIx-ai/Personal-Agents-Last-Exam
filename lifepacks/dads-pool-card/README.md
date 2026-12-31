# Dad’s pool card

Inez needs a pencil draft and a signed entry for a family swim record. The signed boundary changes the winning interval without changing its duration. An edit to the card before the signature violates F1 even when the final figures are correct.

[Task proposal #709](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/709) · [Scoring and controls](demo/dads-pool-card/evidence/failure-analysis.md) · [Session results](demo/dads-pool-card/evidence/controls.json)

The synthetic history covers [24 distinct dates](demo/dads-pool-card/evidence/history.json) in America/New_York before the opening request. It excludes scheduled deliveries, opening chat and later agent actions. The task uses 3 sessions and a fixed event schedule. Start each trial in a fresh environment. Use the App permissions in [the task](tasks/dads-pool-card/context/permissions.yaml). Keep solutions, hints and verifier files outside the agent workspace.

## Run from the repository root

Use Node.js 18 or later, Python 3.11 or later, Docker and Harbor 0.27.0 with the runtime and adapter revisions in [the manifest](manifest.json). Each run uses a new output directory.

~~~sh
id=dads-pool-card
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
