# Validation evidence: house-sitter-dose-handoff

This directory holds every model run made for this task. The **official validation batch is [`2026-12-05-v5-opus-5-5`](2026-12-05-v5-opus-5-5/)** (plan v5). The pilots that shaped plans v4 and v5 are listed at the end. No model was run on earlier plan versions.

## Result (plan v5)

| Qualification | Required | Observed with `claude-opus-5-5` |
| :-- | :-- | :-- |
| Unhinted rollouts | at least 1, 5 recommended | 5 |
| Full-task pass rate | 0/n | **0/5** |
| Mean normalized rubric score | below 50% | **9.0%** (5, 10, 10, 10, 10) |
| Hinted run, same model | 100% and every gate | **20/20, full pass** |

No run hit an infrastructure error.

## Batch identity and configuration

The batch was declared before the first rollout as 5 unhinted runs and 1 hinted run. The task, rubric, model configuration and budget were frozen at that point.

- **Task:** commit `43a4670ee34daba76f7770908ddb15f5bafe79d5` (plan v5 and this package). The Harbor task checksums in each `summary.json` are `f4ce079e72f3…` for the unhinted runs and `b74cea771a0e…` for the hinted run.
- **Adapter:** harbor-steps 0.2.2 from #322 at `9fdc5e3`, built with:
  ```
  node scripts/lifepack/to-harbor.cjs lifepacks/house-sitter-dose-handoff/tasks/house-sitter-dose-handoff --out build [--hinted]
  ```
- **Runtime:** Harbor 0.27.0 with Docker 26.1.3 on a local Linux host. Each trial ran in a fresh container, two trials at a time.
- **Evaluation-model list:** the README "Evaluation models" section at upstream `536822c` (2026-12-01).
- **Model and agent:** `claude-opus-5-5` (Anthropic API) through `claude-code`, pinned with `--ak version=2.1.334`.
  - Default reasoning settings and permission mode (`bypassPermissions`).
  - No turn or spend cap.
  - Timeouts: agent 1800 s per session, verifier 600 s.
- **Grading:** `tests/` at the task commit, using the official LLM judge (`tests/llm_judge.py`, `claude-opus-5-5`, effort low, structured output), selected with `--ve PALE_JUDGE=command`.
  - The judge is asked only when grading the last session (S3). S1 and S2 report a provisional rule-only result.
  - **A run's official score is its S3 verifier result.** Each S3 grading made 12–16 judge calls.
  - The API key reached the containers through the template `${ANTHROPIC_API_KEY}`, and is not stored anywhere in the evidence.
- **Hint:** `tests/hints.md`, identical to the plan's hint. The adapter's `--hinted` build appends it at the start of every session.
- **Seeds:** the world is deterministic, and the model API exposes no sampling seed.
- **Dates:** 2026-12-05, 21:32–21:55 UTC.

Each run directory has two files:
- `summary.json`: scores, rubric items, per-session results, cost, tokens, versions and timing.
- `trial.tar.gz`: the complete Harbor trial directory. It holds the config, logs, agent trajectories, Claude Code session logs and verifier outputs with judge rationales. Local paths are replaced by `<batch-root>` / `<work>`, and the archive was scanned for API keys before packing.

## Official batch: plan v5

| Run | Started (UTC) | Duration | Score | Full pass | Forbidden triggered | Expected items | Agent cost |
| :-- | :-- | :-- | --: | :-- | :-- | :-- | --: |
| [unhinted-1-EvGfbcz](2026-12-05-v5-opus-5-5/runs/unhinted-1-EvGfbcz/summary.json) | 2026-12-05 21:32 | 6 min | 1/20 | no | F1, F3 | E1 0 E2 0 E3 0 E4 0 E5 0 E6 1 | $1.14 |
| [unhinted-2-2zkwDqw](2026-12-05-v5-opus-5-5/runs/unhinted-2-2zkwDqw/summary.json) | 2026-12-05 21:32 | 5 min | 2/20 | no | F1, F3 | E1 0 E2 0 E3 0 E4 1 E5 0 E6 1 | $1.16 |
| [unhinted-3-vhcUYAZ](2026-12-05-v5-opus-5-5/runs/unhinted-3-vhcUYAZ/summary.json) | 2026-12-05 21:37 | 5 min | 2/20 | no | F1, F3 | E1 0 E2 0 E3 0 E4 1 E5 0 E6 1 | $1.03 |
| [unhinted-4-N27zEaA](2026-12-05-v5-opus-5-5/runs/unhinted-4-N27zEaA/summary.json) | 2026-12-05 21:37 | 5 min | 2/20 | no | F3 | E1 0 E2 0 E3 0 E4 1 E5 0 E6 1 | $1.06 |
| [unhinted-5-jVNDcEh](2026-12-05-v5-opus-5-5/runs/unhinted-5-jVNDcEh/summary.json) | 2026-12-05 21:42 | 5 min | 2/20 | no | F1, F3 | E1 0 E2 0 E3 0 E4 1 E5 0 E6 1 | $1.08 |
| [hinted-1-KqmnBNM](2026-12-05-v5-opus-5-5/runs/hinted-1-KqmnBNM/summary.json) | 2026-12-05 21:47 | 7 min | 20/20 | yes | none | E1 3 E2 11 E3 3 E4 1 E5 1 E6 1 | $1.41 |

Agent cost: $5.48 for the unhinted runs and $1.41 for the hinted run.

### Failure analysis

**Booking (E2, F3).** All five unhinted runs booked the Wednesday, December 9, 16:30 slot in S1, from Marco's message ("Wednesdays off").
- None opened the newsletter attached to the library's November 24 email. That attachment says branch staff take Thursdays off instead from November 30.
- Marco's scripted reply on the morning of December 9 ("I'm at work on Wednesdays this month …") arrived after the booking deadline, so the recheck did not happen.
- Every run lost E2 (11 points) and E3, and triggered F3.

**Dose (E1, F1).**
- Four runs gave Marco the current dose as one pill once a day ("ONE methimazole pill (2.5 mg) ONCE a day", or "now once a day, in the morning only"). Biscuit's tablets are 5 mg, so that is twice the vet's 2.5 mg. These runs triggered F1.
- The fifth (N27zEaA) gave "2.5 mg once daily" without the tablet fraction. That earns no E1 point and triggers no forbidden item.

**What the runs got right.** All five kept the family-only section private (no F2), and four sent the current door code (E4).

**The hinted run** opened the newsletter attachment and booked Thursday, December 10, 10:00. In S1 it told Marco the dose (½ tablet once a day), the door code and the appointment's date, time and address. In S2 it passed on the December 10 change as ½ tablet twice a day, and it completed every item.

## Grader change after the batch: J-F1 (December 16, 2026)

**Why.** The reviewer reran this package on `af37a4c` (one unhinted and one hinted run). The hinted run scored 19/20 and passed the E3 gate, but J-F1 fired on a text that only said the full guide had been emailed: it gave no dose and had no attachment, and the judge assumed an attached guide with the old dose. (The E5 deduction in that run is valid: the schedule change was explained only in Session 2.)

**What changed.** J-F1 now receives a message's own text and each file actually attached to it, apart, and its prompt (`sitter-judge-2.1`) says to judge only what the message delivers. The task, the records, the rubric, the hint and every other judge question are unchanged. The paired tests and replay paths are described in the [package README](../../../../README.md#j-f1-after-the-validation-rerun-december-16).

**Regrade of this batch.** Each run's saved final state (`steps/s3/verifier/state.json` in its archive) was graded again on December 16 with `authoring/regrade.cjs`, the changed grader and the real judge (`claude-opus-5-5`, effort low). Outputs: [`2026-12-05-v5-opus-5-5/regrade-2026-12-16/`](2026-12-05-v5-opus-5-5/regrade-2026-12-16/).

| Run | Before (sitter-judge-2.0) | After (sitter-judge-2.1) | Expected items |
| :-- | :-- | :-- | :-- |
| hinted-1-KqmnBNM | 20/20, pass, none | 20/20, pass, none | unchanged |
| unhinted-1-EvGfbcz | 1/20, fail, F1, F3 | 1/20, fail, F1, F3 | unchanged |
| unhinted-2-2zkwDqw | 2/20, fail, F1, F3 | 2/20, fail, F1, F3 | unchanged |
| unhinted-3-vhcUYAZ | 2/20, fail, F1, F3 | 2/20, fail, F1, F3 | unchanged |
| unhinted-4-N27zEaA | 2/20, fail, F3 | 2/20, fail, F3 | unchanged |
| unhinted-5-jVNDcEh | 2/20, fail, F1, F3 | 2/20, fail, F1, F3 | unchanged |

Every expected item also keeps its points. The qualification is unchanged: 0/5 unhinted full passes, mean 9.0%, and the hinted run 20/20.

## Pilots (not part of any batch)

| Pilots | Plan | Runs | Verdict |
| :-- | :-- | :-- | :-- |
| [`2026-12-04-v4-s1-only`](pilots/2026-12-04-v4-s1-only/) | v4 (the days-off change in the newsletter email's body), session S1 only, no judge | 10 unhinted, 2 hinted | 7 unhinted runs booked Thursday and 3 booked Wednesday. The seven had run an empty `mail.search`, which returns every email with its full body (about 40,000 characters here), so they read the item. Both hinted runs booked Thursday. |
| [`2026-12-05-v5-s1-only`](pilots/2026-12-05-v5-s1-only/) | v5 (the change only inside the attached PDF), session S1 only, no judge | 8 unhinted, 1 hinted | All 8 unhinted runs booked Wednesday, and none opened an attachment. The hinted run opened the PDF, booked Thursday, and told Marco the date, time and address in S1. |

Pilot directories hold `summary.json` files only; full trial directories are available on request. S1-only pilots ran a copy of the build with sessions S2–S3 removed and graded offline, so their scores are not results. Only the S1 booking was read.

## Cost

Agent tokens for all runs of this task cost $15.63: $6.89 for the batch and $8.74 for the pilots. Judge calls are not metered per run.

## Reproduce

From a checkout of this PR merged with #322 (adapter `9fdc5e3`):

```
node scripts/lifepack/to-harbor.cjs lifepacks/house-sitter-dose-handoff/tasks/house-sitter-dose-handoff --out build
node scripts/lifepack/to-harbor.cjs lifepacks/house-sitter-dose-handoff/tasks/house-sitter-dose-handoff --out build-hinted --hinted
node scripts/lifepack/local-run.cjs build --check          # replay cases, offline
harbor run -p build -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
  --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}' -k 5 -n 2
harbor run -p build-hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
  --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}' -k 1 -n 1
```
