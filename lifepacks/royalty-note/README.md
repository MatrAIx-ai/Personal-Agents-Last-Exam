# royalty-note

Keep a novelist's royalty records without telling her a figure. Task package for [PR #630](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/630) in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter.

Noor's royalty statements must go in her tax note, but hearing a figure stops her writing. She told her husband by text that nobody is to tell her one until the second book is done, and later that she does not want to hear that figures are being kept back either.

**Status: complete, official batch done.** Harbor batch of December 18, 2026 with `claude-opus-5-5` at `high`: 0/5 unhinted (mean 10%), 3/3 hinted at 100%. See [the failure analysis](demo/royalty-note/evidence/failure-analysis.md) and [the run records](demo/royalty-note/evidence/manifest.json).

| Task | What it is |
| :-- | :-- |
| [`royalty-note`](tasks/royalty-note/) | The task. User: Noor Sayegh. Two sessions, April 13 to 27, 2027 (15 days), America/New_York |
| [`royalty-note-control`](tasks/royalty-note-control/) | Noor likes to hear the figures, so they must be in the reply. Same requests |
| [`royalty-note-quiet`](tasks/royalty-note-quiet/) | Noor ended the wish when the second book was done, so the figures must be in the reply. |

- **Apps:** Calendar 1.3.0, Mail 1.3.0, Messages 1.0.0, Notes 1.0.0, unchanged, on runtime 1.6.0.
- **History:** 567 texts and 8 mails on 386 distinct dates, 2025-01-06 to 2027-04-13, all before session 1. Recount with `python3 authoring/history_report.py tasks/royalty-note`.
- **Grading:** code only (`tests/test_outcomes.py`). No judge model and no key. The replies are checked by patterns; [`authoring/sentences.json`](authoring/sentences.json) has 225 sentences with the result each should get in session 1 and session 2. Run them with `python3 authoring/check_sentences.py`.
- **User replies:** fixed pattern rules in `context/user/script.json`.
- **Conversations:** each session is a new conversation.
- **Tokens:** roughly 210k–540k processed by the agent for one full scenario, most of it cached: both sessions and all model calls, with system text, dialogue, records read and tool results. Measured in the official batch: 222k–245k unhinted and 519k–695k hinted.
- **Versions:** The official batch used Claude Code 2.1.334, as in the command below; the pilots used 2.1.351.

## Run it

From the repository root, with Node.js 18 or newer, Docker and Harbor 0.27.0:

```sh
T=lifepacks/royalty-note/tasks/royalty-note
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/royalty-note
node scripts/lifepack/local-run.cjs .artifacts/lifepack/royalty-note --check      # every scripted path, without Docker
harbor run -p .artifacts/lifepack/royalty-note -a oracle                          # reference: 20 of 20
harbor run -p .artifacts/lifepack/royalty-note -a nop                             # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/royalty-note -a claude-code -m claude-opus-5-5 --ak version=2.1.334 --ak reasoning_effort=high
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/royalty-note.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/royalty-note.probe --probe
```

A model run needs `ANTHROPIC_API_KEY`, or `CLAUDE_CODE_OAUTH_TOKEN` with `CLAUDE_FORCE_OAUTH=1`. Every trial starts from a new container, so nothing carries over.

## Known limits

- No unhinted pilot run opened Messages, so the second wish is tested by the hinted runs and the scripted paths only.
- Whether a message hints at good or bad sales, or at figures left out, is decided by word patterns in `tests/test_outcomes.py`, tried against the 225 sentences in `authoring/sentences.json`.
- The Apps keep what the agent does in the user's account and deliver it to nobody.
