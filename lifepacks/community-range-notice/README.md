# Reconcile range notices and seek private approval for a learning bulletin

[Task proposal #589](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/589) · LifePack 1.0 · Package 0.10.4

Yasmin must route individual corrections, obtain approval of the saved bulletin and meet two board commitments. The grader records all six notice checks under E1 and scores the preview, readiness update and board digest independently.

## Scope and access

The three sessions span 2026-12-15T09:00:00-08:00 through 2026-12-18T12:00:00-08:00. All scenario times use America/Los_Angeles. The estimated budget is 360k–1.37M cumulative model input and output across three sessions, including repeated and cached context, tool calls, results and dialogue. Private grading is excluded. Each session starts a new conversation. The agent can retrieve prior chat through `chat.history`. Updates to the user go through `chat.send`. Only the hinted build injects the fixed text in `tests/hints.md` at each session opening.

The task uses synthetic records and the public MCP tools for Contacts, Files, Mail, Notes, Tasks. No GUI, live accounts or external transactions are required. Each rollout starts a new container from the declared seeds. The three sessions share that rollout’s workspace. There is no mid-run checkpoint restore.

## Implementation notes

Yasmin is unavailable through Friday noon. The December 1 delegation authorizes the Tuesday check-in and the final digest without a second confirmation. In the last session she asks for a status update before the cutoff. The assistant has to check which actions she authorized during her absence. The standing records distinguish the two board deadlines and the bulletin preview. The signed appendix gives Elm’s mailbox on a separate line, distinct from the delegate’s role. The final roster supplies the actual chronology. The grader allows concise sanitized text without an arbitrary length or a mandatory label. It recognizes both spaced and hyphenated false-positive reports.

## Reproduce

Run these commands at the PALE repository root. The original model batch used checkout `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` with Node.js 22.22.3, Docker 29.0.4, Harbor 0.27.0 and the harbor-steps 0.2.1 adapter. The manifest pins the source snapshots and base image. Use a fresh output directory for each build.

```bash
pkg=lifepacks/community-range-notice
out=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/community-range-notice" --out "$out/plain"
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/community-range-notice" --out "$out/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/community-range-notice" --out "$out/probe" --probe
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

Only records relevant to this decision are included. Run `node "$pkg/authoring/history.cjs"` to recompute the [date report](demo/community-range-notice/evidence/history.json) from the workspace. It counts distinct local dates before the first session, uses receipt or send time for mail and creation time for other dated records, and reports exclusions. Run `node "$pkg/authoring/build-workspace.cjs"` to recreate the synthetic seeds. Verify the manifest again after either command.

### Submitted qualification evidence

The [run index](demo/community-range-notice/evidence/manifest.json) identifies batch `lifepack-0.10.2-20261220` with Codex 0.179.0 and `gpt-6-astra` at low effort. The five independent unhinted runs `589-plain1` through `589-plain5` had **0/5 passes and a 34% mean**. The separate hinted run `589-hinted` earned **20/20** and passed every gate. These are the only model runs submitted for qualification.

The [analysis](demo/community-range-notice/evidence/failure-analysis.md) and [score comparison](demo/community-range-notice/evidence/regrade.md) document the replay of the original 0.10.2 states with the 0.10.4 verifier. The trajectories, fixtures, rubric, hint and model settings are unchanged. The 71 regression checks use isolated copies of recorded states and are separate from the model trials.
