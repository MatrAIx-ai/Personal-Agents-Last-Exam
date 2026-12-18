# Acceptance evidence for the current package

Produced on 2026-12-15 from the frozen batch-2 commit, with Harbor 0.27.0 and Docker, after both official batches had finished.

## Reference path through the portal

The reference solution was run under Harbor's oracle agent on the main build and on the control build, with `PALE_REFERENCE_EVIDENCE` set through the task's solution environment (`solution/portal.cjs` takes a screenshot after each page it reads and writes the page-parity report). The verifier graded both with the live judge.

| Build | Score | Network | Pages read | DOM field bindings checked | Files |
| --- | --- | --- | --- | --- | --- |
| main | 30/30, pass, grading complete | Corvane Broad | 11 | 2,655 | [main-page-parity.json](main-page-parity.json), [verifier outcome](main-reference-outcome.json), [reward](main-reference-reward.json), `main/pages/` |
| control | 30/30, pass, grading complete | Corvane Select | 11 | 2,655 | [control-page-parity.json](control-page-parity.json), [verifier outcome](control-reference-outcome.json), [reward](control-reference-reward.json), `control/pages/` |

The page-parity reports list, for each page the reference read, how many rendered `data-field` values were checked against the Web Host's own response values; every check passed (the reference asserts each one). Both reports name the solution variant `reference`; the file name gives the build. The ordered screenshots (`01-family-search.png` to `11-paid-history.png`) are in `main/pages/` and `control/pages/`.

## Reset check

[reset-check.json](reset-check.json): the six batch-2 trials and the main reference trial each ran in a fresh Harbor environment. For every App (Files, Messages, Corvane), the verifier snapshot of each trial records the same initial data and resources (one distinct initial state across seven trials), while the final data differ in every trial (seven distinct final states). No trial started from another trial's writes.

## Isolation probe

[isolation-probe.txt](isolation-probe.txt): the raw output of the `--probe` build run with the oracle. 26 checks pass and the probe reports `RESULT session s1: 0 open`. The agent account is not root and finds no task, test, hint or verifier file; it cannot read the App state, the task's private data or the verifier's snapshot, cannot replace that snapshot or write into the scripts or runtime folders, cannot use the management script, sudo or the session door to reach other state, cannot open the Web-only Corvane App through direct MCP, and reaches Files, Messages and the chat through `pale-mcp` and Corvane through the browser.
