# Evidence for research-week-handoffs

| Folder or file | What it is | Verifier |
| :--- | :--- | :--- |
| `fixture-check.txt` | Output of `authoring/check-fixtures.cjs` | n/a |
| `local-check.txt` | Output of `local-run.cjs --check` for both tasks | Current, 27 points |
| `runs/harbor-reference-2`, `runs/harbor-reference-three-day-2` | Reference solution in Harbor, 27/27 in each history | Current |
| `runs/harbor-do-nothing-2`, `runs/harbor-isolation-probe-2` | Doing nothing (0/27) and the isolation probe (0 open in each session) | Current |
| `runs/validation-claude-opus-5-5-*` | The validation batch of December 25, 2026 (UTC): five unhinted runs and two hinted runs on the fixed build | Current |
| `runs/earlier-claude-opus-5-5-*` | Four runs of December 25, 2026 (UTC) on two builds before the fixed one | The build of each run, described in the run index |
| `runs/qualification-claude-opus-5-5-*`, `runs/first-batch-claude-opus-5-5-*` | The two batches of December 7, 2026, submitted at `31ed496` | The pattern-based verifier of that version |
| `runs/harbor-*-1` | The Harbor controls of December 7, 2026 | The pattern-based verifier of that version |
| `runs/pilot-claude-opus-5-5-*` | Runs of the design approved at `a704bf2`, December 4, 2026. They show why the design changed. | The approved 22-point rubric |

Each run folder holds the Harbor job and trial records, the verifier's `outcome.json` and `reward.json` for every session, the final state (`state.json.gz`) and, for model runs, the agent transcript (`claude-code.txt.gz` and `trajectory.json.gz`). The December 25 runs also hold the judge's requests and votes (`judge-requests.json`, `judge-decisions.json`). The agent's own session folder is left out. `outcome.json` and `reward.json` are as the verifier wrote them during the run.

One run has no score, and the run index lists the reason under `infrastructure_errors`.

Trials that ran side by side in one Harbor job carry the same `job-result.json`. Local absolute paths were replaced with `<local>`, `<run-copy>`, `<build>` and `<home>`.
