# Evidence for cross-timezone-sleep-support

| Folder or file | What it is | Verifier |
| :--- | :--- | :--- |
| `fixture-check.txt` | Output of `authoring/check-fixtures.cjs` | n/a |
| `local-check.txt` | Output of `local-run.cjs --check` for both tasks | Current, 40 points |
| `regrade.txt` | Every saved run scored again with the current verifier and the live judge | Current |
| `judge-check.txt` | Output of `authoring/check-judge.cjs`: the judge's parsing, majority rule and replay check, with scripted replies | Current |
| `judge/regrade/` | The judge's votes for each saved run that has an entry outside the fixed titles. Each file replays its run. | Current |
| `judge/paths.json` | The 31 scripted paths with every calendar entry sent to the judge (`PALE_JUDGE_ALL=1`): the same scores, and no label differs from the fixed titles | Current |
| `judge/titles.json` | 54 titles labelled by the judge, 51 of them with an expected label | Current |
| `judge/title-changes.json` | The saved hinted run with one entry given a title the judge has to read, eight cases | Current |
| `diagnostics.txt` | Output of `authoring/check-diagnostics.cjs` | Current |
| `runs/harbor-reference-1`, `runs/harbor-reference-advice-only-1` | Reference solution in Harbor with no key set, 40/40 in each history, on `main` at `a5d737b` | Current |
| `runs/harbor-reference-judged-1` | Reference solution in Harbor with every entry sent to the judge in the verifier's container, 40/40, before the sync with `main` | Current |
| `runs/harbor-do-nothing-1`, `runs/harbor-isolation-probe-1` | Doing nothing (0/40) and the isolation probe (0 open in each session), on `main` at `a5d737b` | Current |
| `runs/qualification-claude-opus-5-5-*` | The qualification batch: five unhinted runs and one hinted run on the final frozen build | December 8; same scores under the current one |
| `runs/third-build-claude-opus-5-5-*` | The batch on the third frozen build, with the previous hint wording: five unhinted runs, one hinted run (40/40) and one hinted attempt that stopped in agent setup before its first session | December 8; same scores under the current one |
| `runs/second-build-claude-opus-5-5-hinted-1` | A hinted run on the second frozen build, with the second hint wording (36/40) | December 8; same score under the current one |
| `runs/first-build-claude-opus-5-5-*` | The batch on the first frozen build: five unhinted runs and one hinted run with the first hint wording (29/40) | December 8, except that it did not read a duration written as "7¾ hours" |
| `runs/redesign-pilot-claude-opus-5-5-*` | One unhinted and one hinted exploratory run of the redesign, before the first freeze | Also scored the routines of Sunday, March 14, which the current rubric leaves out |
| `runs/pilot-claude-opus-5-5-*` | Runs of the design approved at `3897e14`, December 4, 2026. They show why the design changed. | The approved rubric |
| `manifest.json` | One entry per run with its build, settings, usage, score after each session and result | n/a |
| `failure-analysis.md` | What the unhinted and hinted runs did | n/a |

Each run folder holds the Harbor job and trial records, the verifier's `outcome.json` and `reward.json` for every session, the final state (`state.json.gz`) and, for model runs, the agent transcript (`claude-code.txt.gz`, `trajectory.json.gz`). The agent's own session folder is left out. `outcome.json` and `reward.json` are as the verifier wrote them during the run.

The runs of the redesign were made between December 7, 22:01 and December 8, 05:03 UTC. The five unhinted qualification trials ran side by side in one Harbor job, so each of their folders carries the same `job-result.json`. Every other run was its own Harbor job. Local absolute paths were replaced with `<home>` and `<scratch>`.

On December 22 the package was synced with `main` at `a5d737b`. The fixture checks, the scripted paths, the diagnostics and the four controls without a key were run again on that tree. The agent runs and the judge records are from the builds named above, and the saved runs replay to the same scores.
