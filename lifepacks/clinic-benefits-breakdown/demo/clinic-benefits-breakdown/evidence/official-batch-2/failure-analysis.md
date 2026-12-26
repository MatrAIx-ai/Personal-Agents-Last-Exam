# Failure analysis, batch 2, the qualifying batch

The analysis is in [README.md, section Failure analysis](README.md#failure-analysis): why every unhinted run chose Corvane Select, which deciding records each run read, whether it read the 2026-09-21 message before choosing the network, and, for each wrong cell, the portal page that states the right entry and whether the run opened it. The hinted run and its outcome are described in the same section. Per-run detail is in `runs/<label>/summary.json` (`failure_analysis`, `wrong_fields`), and [runs-index.json](runs-index.json) lists every run with its type, revision, configuration, budget, score and hint injection.

Every run completed; there was no infrastructure failure.

To reproduce a run: build the task as the package README describes, then run [`runner/run.sh`](../../runner/README.md) with the settings recorded in [freeze.json](freeze.json).
