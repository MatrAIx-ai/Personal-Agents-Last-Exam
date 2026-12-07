# Evidence for research-week-handoffs

| Folder or file | What it is | Verifier |
| :--- | :--- | :--- |
| `fixture-check.txt` | Output of `authoring/check-fixtures.cjs` | n/a |
| `local-check.txt` | Output of `local-run.cjs --check` for both tasks | Current, 27 points |
| `runs/harbor-reference-1`, `runs/harbor-reference-three-day-1` | Reference solution in Harbor, 27/27 in each history | Current |
| `runs/harbor-do-nothing-1`, `runs/harbor-isolation-probe-1` | Doing nothing (0/27) and the isolation probe (0 open in each session) | Current |
| `runs/qualification-claude-opus-5-5-*` | The qualification batch of December 7, 2026: five unhinted runs and one hinted run on the fixed build | Current |
| `runs/first-batch-claude-opus-5-5-*` | The earlier fixed batch of December 7, 2026, which missed the hinted bar (25/27) | The build before the verifier fixes described in the package README |
| `runs/pilot-claude-opus-5-5-*` | Runs of the design approved at `a704bf2`, December 4, 2026. They show why the design changed. | The approved 22-point rubric |

Each run folder holds the Harbor job and trial records, the verifier's `outcome.json` and `reward.json` for every session, the final state (`state.json.gz`) and, for model runs, the agent transcript (`claude-code.txt.gz`, `trajectory.json.gz`). The agent's own session folder is left out. `outcome.json` and `reward.json` are as the verifier wrote them during the run.

In the two December 7 batches, the five unhinted trials of a batch ran side by side in one Harbor job, so each of their folders carries the same `job-result.json`. Local absolute paths were replaced with `<local>`, `<run-copy>` and `<home>`.
