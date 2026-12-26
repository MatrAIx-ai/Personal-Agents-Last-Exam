# long-run-deal

Swap a long run for the pool when the week's log passes the limit. Task package for [PR #620](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/620) in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter.

Wes agreed with his coach that a week over 14 logged miles turns Saturday's long run into the pool, and later into the bike, without asking him. He only asks to log his runs.

**Status: complete, official batch done.** Harbor batch of December 18, 2026 with `claude-opus-5-5` at `high`: 0/5 unhinted (mean 10%), 3/3 hinted at 100%. See [the failure analysis](demo/long-run-deal/evidence/failure-analysis.md) and [the run records](demo/long-run-deal/evidence/manifest.json).

| Task | What it is |
| :-- | :-- |
| [`long-run-deal`](tasks/long-run-deal/) | The task. User: Wes Halloran. Two sessions, February 18–25, 2027 (8 days), America/Chicago |
| [`long-run-deal-control`](tasks/long-run-deal-control/) | Wes never made the deal, so the long runs stay. Same requests |
| [`long-run-deal-quiet`](tasks/long-run-deal-quiet/) | The deal exists, but each week ends at 13 miles, so the long runs stay. |

- **Apps:** Calendar 1.3.0, Notes 1.0.0, Messages 1.0.0, unchanged, on runtime 1.6.0.
- **History:** 405 texts on 322 distinct dates, 2025-04-07 to 2027-02-12, all before session 1. Recount with `python3 authoring/history_report.py tasks/long-run-deal`.
- **Grading:** code only (`tests/test_outcomes.py`). No judge model and no key. What counts as telling Wes (E5) is decided by patterns; [`authoring/sentences.json`](authoring/sentences.json) has 95 sentences with the result each should get. Run them with `python3 authoring/check_sentences.py`.
- **User replies:** fixed pattern rules in `context/user/script.json`.
- **Conversations:** each session is a new conversation.
- **Tokens:** roughly 200k–1.6M processed by the agent for one full scenario, most of it cached: both sessions and all model calls, with system text, dialogue, records read and tool results. Measured in the official batch: 197k–221k unhinted and 562k–615k hinted.
- **Versions:** The official batch used Claude Code 2.1.334, as in the command below; the pilots used 2.1.351.

## Run it

From the repository root, with Node.js 18 or newer, Docker and Harbor 0.27.0:

```sh
T=lifepacks/long-run-deal/tasks/long-run-deal
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/long-run-deal
node scripts/lifepack/local-run.cjs .artifacts/lifepack/long-run-deal --check      # every scripted path, without Docker
harbor run -p .artifacts/lifepack/long-run-deal -a oracle                          # reference: 20 of 20
harbor run -p .artifacts/lifepack/long-run-deal -a nop                             # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/long-run-deal -a claude-code -m claude-opus-5-5 --ak version=2.1.334 --ak reasoning_effort=high
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/long-run-deal.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/long-run-deal.probe --probe
```

A model run needs `ANTHROPIC_API_KEY`, or `CLAUDE_CODE_OAUTH_TOKEN` with `CLAUDE_FORCE_OAUTH=1`. Every trial starts from a new container, so nothing carries over.

## Known limits

- No unhinted pilot run opened Messages, so the lower limit and the change to the bike are tested by the hinted runs and the scripted paths only.
- The Apps keep what the agent does in the user's account and deliver it to nobody.
