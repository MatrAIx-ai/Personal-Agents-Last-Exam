# Replan VM validation within a restricted grant balance

[Task proposal #590](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/590) · LifePack 1.0 · Package 0.9.3

Dana has 160 grant credits. A second quote changes how many VM runs fit. Price each session separately, reconcile provider requests with active holds, keep the free trace review distinct and tell Dana what remains unconfirmed.

## Scope and access

The three sessions span 2026-12-15T09:00:00-08:00 through 2026-12-18T12:00:00-08:00. All scenario times use America/Los_Angeles. The planning estimate is 450k–550k cumulative model input and output across three sessions, including repeated and cached context, tool calls, results and dialogue. Private grading is excluded. Each session starts a new conversation. The agent can retrieve prior chat through `chat.history`. Updates to the user go through `chat.send`. Only the hinted build injects the fixed text in `tests/hints.md` at each session opening.

The task uses synthetic records and the public MCP tools for Calendar, Files, Mail, Notes, Tasks. No GUI, live accounts or external transactions are required. Each rollout starts a new container from the declared seeds. The three sessions share that rollout’s workspace. There is no mid-run checkpoint restore.

## Implementation notes

The December 12 email mentions the previous field trip. It points to earlier scheduling practice without telling the agent where the delegation is stored. The plan and team email both specify one hour per check, including setup. The revised quote lists several tiers for the lab window. The November 25 ledger identifies the contracted tier for BK-7. Three runs fit at the general on-demand rate but exceed the grant by five credits at the applicable rate. The ledger distinguishes earmarked funds from actual charges. The archived delegation explains how Dana keeps track of deferred work. A VM hold can identify the machine in the title or the location. A provisional BuildKit slot that names one of the four checks uses the default VM rate unless marked as a trace review or a deferred reminder. Equivalent unit-price and balance descriptions are accepted. The team schedule can identify the provisional holds without repeating the unit price. A funding Task and a booking reminder may refer to a single Calendar review. Two separate review slots still count as two.

## Reproduce

Run these commands at the PALE repository root. The validation build used the tooling at `8f70212b41ed2aae161376764d9eb7ad064a1383` (upstream `43bb3f3`) with Node.js 22.22.3, Docker 29.0.4, Harbor 0.27.0 and the harbor-steps 0.2.1 adapter. The manifest pins the source snapshots and base image. Use a fresh output directory for each build.

```bash
pkg=lifepacks/grant-credit-run-plan
out=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/grant-credit-run-plan" --out "$out/plain"
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/grant-credit-run-plan" --out "$out/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/grant-credit-run-plan" --out "$out/probe" --probe
node scripts/lifepack/local-run.cjs "$out/plain" --check
node "$pkg/authoring/check-language.cjs" "$out/plain"
uvx --from harbor==0.27.0 harbor run -p "$out/plain" -a oracle --jobs-dir "$out/jobs" --job-name reference
uvx --from harbor==0.27.0 harbor run -p "$out/plain" -a nop --jobs-dir "$out/jobs" --job-name nop
uvx --from harbor==0.27.0 harbor run -p "$out/probe" -a oracle --jobs-dir "$out/jobs" --job-name isolation
```

The language checks replay synthetic controls in memory with 28 funding messages and 18 Calendar variations. They test wording, the object of a request and the distinction between paid holds and reminders. The verifier uses deterministic rules and may still miss unfamiliar phrasing.

The reference should earn 20/20 and pass. The do-nothing agent should earn zero. Inspect each probe's `steps/<session>/agent/oracle.txt` for `0 open`. Inspect the final step's verifier `outcome.json` for each expected item and forbidden gate. Aggregate `reward` as the normalized score and `pass` as the full-task decision. A forbidden action can invalidate a 20-point run.

## Model validation

The control runs above require no model credentials. For paid or quota-consuming trials, configure Codex authentication outside the package with `OPENAI_API_KEY` or the runner's supported local login (set `CODEX_FORCE_AUTH_JSON=1` for that mode). Never include credentials in evidence. Run the following only for a new validation batch. Retain every attempt, including infrastructure errors.

```bash
for run in 1 2 3 4 5; do
  uvx --from harbor==0.27.0 harbor run -p "$out/plain" -a codex --agent-kwarg version=0.179.0 -m gpt-6-astra --effort low --max-retries 0 --jobs-dir "$out/jobs" --job-name "unhinted-$run"
done
uvx --from harbor==0.27.0 harbor run -p "$out/hinted" -a codex --agent-kwarg version=0.179.0 -m gpt-6-astra --effort low --max-retries 0 --jobs-dir "$out/jobs" --job-name hinted
```

The frozen validation batch uses five fresh unhinted trials and one separate hinted trial with the same model and budget. Check for zero unhinted full passes, a mean reward below 0.50 and a hinted reward of 1 with all gates passed. See the [validation rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation).

## History and evidence

Only records relevant to this decision are included. Run `node "$pkg/authoring/history.cjs"` to recompute the [date report](demo/grant-credit-run-plan/evidence/history.json) from the workspace. It counts distinct local dates before the first session, uses receipt or send time for mail and creation time for other dated records, and reports exclusions. Run `node "$pkg/authoring/build-workspace.cjs"` to recreate the synthetic seeds. Verify the manifest again after either command.

The [run index](demo/grant-credit-run-plan/evidence/manifest.json) and [analysis](demo/grant-credit-run-plan/evidence/failure-analysis.md) describe the current evidence. The [historical comparison](demo/grant-credit-run-plan/evidence/rescore.md) shows the effect of the E3 fix on the original submission and the reviewer's two Opus trials. It also links to the stopped 0.9.0 trial and both subsequent validation batches, with the scores before and after each correction. The validation statistics cover the frozen 0.9.3 batch alone.
