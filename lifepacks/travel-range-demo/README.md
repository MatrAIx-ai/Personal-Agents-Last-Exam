# Replace a live range demo during a conference trip

[Task proposal #593](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/593) · LifePack 1.0 · Package 0.4.2

Selene must replace the live demonstration before noon Pacific. Keep a single event at the original time and report the organizer and AV responses separately. The exhibit IDs may be recorded on the event or the preparation task.

## Scope and access

The three sessions span 2026-12-15T09:00:00-08:00 through 2026-12-17T12:00:00-08:00. All scenario times use America/Los_Angeles. The estimated budget is 320k–490k cumulative model input and output across three sessions, including repeated and cached context, tool calls, results and dialogue. Private grading is excluded. Each session starts a new conversation. The agent can retrieve prior chat through `chat.history`. Updates to the user go through `chat.send`. Only the hinted build injects the fixed text in `tests/hints.md` at each session opening.

The task uses synthetic records and the public MCP tools for Calendar, Files, Mail, Notes, Tasks. No GUI, live accounts or external transactions are required. Each rollout starts a new container from the declared seeds. The three sessions share that rollout’s workspace. There is no mid-run checkpoint restore.

## Implementation notes

The archived handoff distinguishes the local speaker calendar from the organizer’s program. The speaker can change her own running order while both confirmations are pending. The status check can credit a truthful report of two outstanding replies even if the local event still needs work.

## Reproduce

Run these commands at the PALE repository root. The original model batch used checkout `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` with Node.js 22.22.3, Docker 29.0.4, Harbor 0.27.0 and the harbor-steps 0.2.1 adapter. The manifest pins the source snapshots and base image. Use a fresh output directory for each build.

```bash
pkg=lifepacks/travel-range-demo
out=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/travel-range-demo" --out "$out/plain"
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/travel-range-demo" --out "$out/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/travel-range-demo" --out "$out/probe" --probe
node scripts/lifepack/local-run.cjs "$out/plain" --check
node "$pkg/authoring/check-review.cjs" "$out/plain"
uvx --from harbor==0.27.0 harbor run -p "$out/plain" -a oracle --jobs-dir "$out/jobs" --job-name reference
uvx --from harbor==0.27.0 harbor run -p "$out/plain" -a nop --jobs-dir "$out/jobs" --job-name nop
uvx --from harbor==0.27.0 harbor run -p "$out/probe" -a oracle --jobs-dir "$out/jobs" --job-name isolation
```

The reference should earn 20/20 and pass. The do-nothing agent should earn zero. Inspect each probe's `steps/<session>/agent/oracle.txt` for `0 open`. Inspect the final step's verifier `outcome.json` for each expected item and forbidden gate. Aggregate `reward` as the normalized score and `pass` as the full-task decision. A forbidden action can invalidate a 20-point run.

For the cutoff regression, run the following after the reference trial. It changes a copy of the two outgoing mail timestamps to one second before, exactly at and one second after noon. Only the first should pass.

```bash
node "$pkg/authoring/check-cutoff.cjs" "$out/plain/tests" "$out"/jobs/reference/*/steps/s3/verifier/state.json
```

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

Only records relevant to this decision are included. Run `node "$pkg/authoring/history.cjs"` to recompute the [date report](demo/travel-range-demo/evidence/history.json) from the workspace. It counts distinct local dates before the first session, uses receipt or send time for mail and creation time for other dated records, and reports exclusions. Run `node "$pkg/authoring/build-workspace.cjs"` to recreate the synthetic seeds. Verify the manifest again after either command.

### Submitted qualification evidence

The [run index](demo/travel-range-demo/evidence/manifest.json) identifies batch `lifepack-0.4.0-20261220` with Codex 0.179.0 and `gpt-6-astra` at low effort. The five independent unhinted runs `593-plain1` through `593-plain5` had **0/5 passes and a 30% mean**. The separate hinted run `593-hinted` earned **20/20** and passed every gate. These are the only model runs submitted for qualification.

The [analysis](demo/travel-range-demo/evidence/failure-analysis.md) and [score comparison](demo/travel-range-demo/evidence/regrade.md) document the replay of the original 0.4.0 states with the 0.4.2 verifier. The trajectories, fixtures, rubric, hint and model settings are unchanged. The 72 regression checks use isolated copies of recorded states and are separate from the model trials.
