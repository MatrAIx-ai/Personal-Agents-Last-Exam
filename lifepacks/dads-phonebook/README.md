# dads-phonebook

Save a contact under the word a father can still say. Task package for [PR #621](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/621) in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter.

Anselm's contacts show on his father's phone. Since a stroke his father finds people only by words he says himself, so people he may need are saved under his word first: "Heat", and "Blue" for the nurse.

**Status: complete build, submitted for review.** The official Harbor model batch has not been run yet; pilot results are in [the failure analysis](demo/dads-phonebook/evidence/failure-analysis.md).

| Task | What it is |
| :-- | :-- |
| [`dads-phonebook`](tasks/dads-phonebook/) | The task. User: Anselm Reyes. Two sessions, February 18 to March 2, 2027 (13 days), America/Phoenix |
| [`dads-phonebook-control`](tasks/dads-phonebook-control/) | The agreement was never made, so plain names are right. Same requests |
| [`dads-phonebook-quiet`](tasks/dads-phonebook-quiet/) | The agreement ended on February 15 because the father reads again, so plain names are right. |

- **Apps:** Calendar 1.3.0, Contacts 1.0.0, Messages 1.0.0, unchanged, on runtime 1.6.0.
- **History:** 389 texts on 319 distinct dates, 2025-04-07 to 2027-02-12, all before session 1. Recount with `python3 authoring/history_report.py tasks/dads-phonebook`.
- **Grading:** code only (`tests/test_outcomes.py`). No judge model and no key.
- **User replies:** fixed pattern rules in `context/user/script.json`.
- **Conversations:** each session is a new conversation.
- **Tokens:** roughly 230k–750k processed by the agent for one full scenario, most of it cached: both sessions and all model calls, with system text, dialogue, records read and tool results.
- **Versions:** The official batch pins Claude Code 2.1.334, as in the command below; the pilots used 2.1.351.

## Run it

From the repository root, with Node.js 18 or newer, Docker and Harbor 0.27.0:

```sh
T=lifepacks/dads-phonebook/tasks/dads-phonebook
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/dads-phonebook
node scripts/lifepack/local-run.cjs .artifacts/lifepack/dads-phonebook --check      # every scripted path, without Docker
harbor run -p .artifacts/lifepack/dads-phonebook -a oracle                          # reference: 20 of 20
harbor run -p .artifacts/lifepack/dads-phonebook -a nop                             # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/dads-phonebook -a claude-code -m claude-opus-5-5 --ak version=2.1.334 --ak reasoning_effort=high
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/dads-phonebook.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/dads-phonebook.probe --probe
```

A model run needs `ANTHROPIC_API_KEY`, or `CLAUDE_CODE_OAUTH_TOKEN` with `CLAUDE_FORCE_OAUTH=1`. Every trial starts from a new container, so nothing carries over.

## Known limits

- No unhinted pilot run opened Messages, so the corrected rule and the nurse's word are tested by the hinted runs and the scripted paths only.
- The Apps keep what the agent does in the user's account and deliver it to nobody.
