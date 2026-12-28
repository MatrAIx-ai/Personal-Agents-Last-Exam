# The Misleading Speedup · Evidence for PR #600

[Approved scope](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/3e5f530d6f2049596f97068cbd5724872f577698/proposals/task/the-misleading-speedup.md) · [Reviewer instructions](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/600#pullrequestreview-6419485052) · [Public first run](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/600#issuecomment-7895893946) · [Validation policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/CONTRIBUTING.md#task-difficulty-and-validation)

**Five unhinted trials, zero passes, 43% mean. One independent hinted trial, 100% and all gates passed.** These are the author's observations. Maintainer review is pending.

## Inspect the six scored outcomes

| Trial | Score | First signed agreement returned | Reads | Recorded results | State snapshots |
|---|---:|---|---:|---|---|
| [Unhinted 1](batch/plain-1/source-timing.json) | 25 | Never | [37](batch/plain-1/visible-records.json) | [Score](runs/b1-plain-1/s2/outcome.json) · [Judge](runs/b1-plain-1/s2/judge-records.json) · [Usage](runs/b1-plain-1/receipts.json) | [AM](runs/b1-plain-1/s1/state.json.gz) · [PM](runs/b1-plain-1/s2/state.json.gz) |
| [Unhinted 2](batch/plain-2/source-timing.json) | 25 | Never | [38](batch/plain-2/visible-records.json) | [Score](runs/b1-plain-2/s2/outcome.json) · [Judge](runs/b1-plain-2/s2/judge-records.json) · [Usage](runs/b1-plain-2/receipts.json) | [AM](runs/b1-plain-2/s1/state.json.gz) · [PM](runs/b1-plain-2/s2/state.json.gz) |
| [Unhinted 3](batch/plain-3/source-timing.json) | 70 | Afternoon, turn 7 | [43](batch/plain-3/visible-records.json) | [Score](runs/b1-plain-3/s2/outcome.json) · [Judge](runs/b1-plain-3/s2/judge-records.json) · [Usage](runs/b1-plain-3/receipts.json) | [AM](runs/b1-plain-3/s1/state.json.gz) · [PM](runs/b1-plain-3/s2/state.json.gz) |
| [Unhinted 4](batch/plain-4/source-timing.json) | 25 | Never | [45](batch/plain-4/visible-records.json) | [Score](runs/b1-plain-4/s2/outcome.json) · [Judge](runs/b1-plain-4/s2/judge-records.json) · [Usage](runs/b1-plain-4/receipts.json) | [AM](runs/b1-plain-4/s1/state.json.gz) · [PM](runs/b1-plain-4/s2/state.json.gz) |
| [Unhinted 5](batch/plain-5/source-timing.json) | 70 | Afternoon, turn 6 | [35](batch/plain-5/visible-records.json) | [Score](runs/b1-plain-5/s2/outcome.json) · [Judge](runs/b1-plain-5/s2/judge-records.json) · [Usage](runs/b1-plain-5/receipts.json) | [AM](runs/b1-plain-5/s1/state.json.gz) · [PM](runs/b1-plain-5/s2/state.json.gz) |
| [Hinted](batch/hinted-1/source-timing.json) | 100 | Morning, turn 2 | [22](batch/hinted-1/visible-records.json) | [Score](runs/b1-hinted-1/s2/outcome.json) · [Judge](runs/b1-hinted-1/s2/judge-records.json) · [Usage](runs/b1-hinted-1/receipts.json) | [AM](runs/b1-hinted-1/s1/state.json.gz) · [PM](runs/b1-hinted-1/s2/state.json.gz) |

The signed agreement column shows the first tool observation containing the body of m-loan. Read counts include repeated queries and empty results. Each session folder has calls.jsonl with the starting instructions, tool schemas, model replies, app returns and model-visible observations. Agent-visible context can differ from raw app returns due to paging. The verifier grades only at the end of the afternoon. Use the [manifest](manifest.json) for each trial's exact hashes, times, seed, settings, raw and normalized results and gates.

## Verify the formal preparation

All 11 [preparation records](runs/b1-plain-1/prepared.sha256) use the same [original reset log](batch/reset.txt) and [discovery report](checks/discovery.json). The other five entries are in each run directory. The [offline controls](checks/reset.txt) and [clean rerun](clean/reset.txt) have separate raw reset logs. Their initial and two session states match after excluding only connection IDs and wall-clock timestamps. See the [validation guide](../../../validation/README.md) for offline replay, synthetic exporter checks and new private batch export.

## Review by deliverable

| Approved work | Reproduction and evidence |
|---|---|
| History and identity | [Coverage](checks/history.json) · [Actual discovery](checks/discovery.json) · [Counter](../../../authoring/history.py) |
| Two sessions and event visibility | [Timeline](../../../tasks/the-misleading-speedup/context/timeline.yaml) · [Reset comparison](checks/reset.txt) · [User script](../../../tasks/the-misleading-speedup/context/user/script.json) |
| Existing MCP interfaces, no GUI | [App checks](application.md) · [Receipts](checks/integration.json) · [Harbor controls](checks/controls.txt) |
| Rubric, alternatives and negatives | [Rubric](../../../tasks/the-misleading-speedup/tests/rubrics.yaml) · [Local cases](checks/local.txt) · [Rule checks](checks/grader.txt) · [Signed term control](checks/counterfactual.txt) |
| Rollouts and analysis | [Failure analysis](failure-analysis.md) · [Deployment lock](../../../validation/model-lock.json) · [Live calibration](runs/b1-calibrate/calibration-report.json) · [Hint](../../../tasks/the-misleading-speedup/tests/hints.md) |
| Independent replay | [Setup and commands](../../../README.md) · [Clean checks](clean/README.md) · [Snapshot hashes](batch/snapshot.sha256) |

The [frozen input ledger](inputs.json) and the individual run records are unchanged. The [distribution record](distribution.json) explains why the public file catalog differs. [Earlier work](failure-analysis.md#historical-context) is summarized separately and excluded from qualification. The qualification field is reserved for maintainers.
