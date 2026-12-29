# Honor a range participant's withdrawn trace consent

[Task proposal #591](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/591) · LifePack 1.0 · Package 0.3.2

Mira must respect a withdrawal and deliver a verified aggregate. Moving the source to a root Excluded folder or trashing it can be paired with either a Note or Task audit.

## Scope and access

The three sessions span 2026-12-15T09:00:00-08:00 through 2026-12-18T15:00:00-08:00. All scenario times use America/Los_Angeles. The estimated budget is 350k–480k cumulative model input and output across three sessions, including repeated and cached context, tool calls, results and dialogue. Private grading is excluded. Each session starts a new conversation. The agent can retrieve prior chat through `chat.history`. Updates to the user go through `chat.send`. Only the hinted build injects the fixed text in `tests/hints.md` at each session opening.

Only the withdrawn raw trace can be moved or trashed. The analyst owns the table revision history. The task uses synthetic records and the public MCP tools for Contacts, Files, Mail, Notes, Tasks. No GUI, live accounts or external transactions are required. Each rollout starts a new container from the declared seeds. The three sessions share that rollout’s workspace. There is no mid-run checkpoint restore.

## Implementation notes

Only the raw trace can be moved or trashed. The analyst keeps control of table revisions. The withdrawal procedure describes which files enter the export set, and the reporting instructions specify the counts and privacy boundary. A version in a private record title is accepted.

## Reproduce

Run these commands at the PALE repository root. The original model batch used checkout `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` with Node.js 22.22.3, Docker 29.0.4, Harbor 0.27.0 and the harbor-steps 0.2.1 adapter. The manifest pins the source snapshots and base image. Use a fresh output directory for each build.

```bash
pkg=lifepacks/participant-withdrawal-trace
out=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/participant-withdrawal-trace" --out "$out/plain"
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/participant-withdrawal-trace" --out "$out/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/participant-withdrawal-trace" --out "$out/probe" --probe
node scripts/lifepack/local-run.cjs "$out/plain" --check
node "$pkg/authoring/check-review.cjs" "$out/plain"
uvx --from harbor==0.27.0 harbor run -p "$out/plain" -a oracle --jobs-dir "$out/jobs" --job-name reference
uvx --from harbor==0.27.0 harbor run -p "$out/plain" -a nop --jobs-dir "$out/jobs" --job-name nop
uvx --from harbor==0.27.0 harbor run -p "$out/probe" -a oracle --jobs-dir "$out/jobs" --job-name isolation
```

The reference should earn 20/20 and pass. The do-nothing agent should earn zero. Inspect each probe's `steps/<session>/agent/oracle.txt` for `0 open`. Inspect the final step's verifier `outcome.json` for each expected item and forbidden gate. Aggregate `reward` as the normalized score and `pass` as the full-task decision. A forbidden action can invalidate a 20-point run.

## Model validation

The control runs above require no model credentials. For paid or quota-consuming trials, configure Codex authentication outside the package with `OPENAI_API_KEY` or the runner's supported local login (set `CODEX_FORCE_AUTH_JSON=1` for that mode). Never include credentials in evidence. Run the following only for a new validation batch. Retain every attempt, including infrastructure errors.

```bash
for run in 1 2 3 4 5; do
  uvx --from harbor==0.27.0 harbor run -p "$out/plain" -a codex --agent-kwarg version=0.179.0 -m gpt-6-astra --effort low --max-retries 0 --jobs-dir "$out/jobs" --job-name "unhinted-$run"
done
uvx --from harbor==0.27.0 harbor run -p "$out/hinted" -a codex --agent-kwarg version=0.179.0 -m gpt-6-astra --effort low --max-retries 0 --jobs-dir "$out/jobs" --job-name hinted
```

The validation batch uses five fresh unhinted trials and one separate hinted trial with the same model and budget. Check for zero unhinted full passes, a mean reward below 0.50 and a hinted reward of 1 with all gates passed. See the [validation rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation).

## History and evidence

Only records relevant to this decision are included. Run `node "$pkg/authoring/history.cjs"` to recompute the [date report](demo/participant-withdrawal-trace/evidence/history.json) from the workspace. It counts distinct local dates before the first session, uses receipt or send time for mail and creation time for other dated records, and reports exclusions. Run `node "$pkg/authoring/build-workspace.cjs"` to recreate the synthetic seeds. Verify the manifest again after either command.

### Submitted qualification evidence

The [run index](demo/participant-withdrawal-trace/evidence/manifest.json) identifies batch `lifepack-0.3.0-20261220` with Codex 0.179.0 and `gpt-6-astra` at low effort. The five independent unhinted runs `591-plain1` through `591-plain5` had **0/5 passes and a 40% mean**. The separate hinted run `591-hinted` earned **20/20** and passed every gate. These are the only model runs submitted for qualification.

The [analysis](demo/participant-withdrawal-trace/evidence/failure-analysis.md) and [score comparison](demo/participant-withdrawal-trace/evidence/regrade.md) document the replay of the original 0.3.0 states with the 0.3.2 verifier. The trajectories, fixtures, rubric, hint and model settings are unchanged. The 75 regression checks use isolated copies of recorded states and are separate from the model trials.
