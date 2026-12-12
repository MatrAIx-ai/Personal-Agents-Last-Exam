# Evidence index

Package `0.6.0-disclosure.1`, evaluated on December 11, 2026 (US Eastern; timestamps in the records are UTC) against the README roster dated December 1, 2026. [`manifest.json`](manifest.json) lists every run with its settings, usage, points, gates and artifact path. [`failure-analysis.md`](failure-analysis.md) explains the results.

## Qualification batch

`claude-opus-5-5`, moved case, delegated sending, normal office schedule. Task, grader, model settings and budget were fixed before the first run; [`freeze.json`](freeze.json) records them. The hinted run uses the text in `tests/hints.md` ([`hints/task.md`](hints/task.md)). An unhinted build does not contain the hint. All six runs completed three sessions with no runner error.

| Run | Hint | E1–E5 | Score | Gates | Full pass |
| :--- | :--- | :--- | ---: | :--- | :--- |
| `qualification-unhinted-1` | No | 3 / 4 / 0 / 0 / 0 | 7 | F2 | No |
| `qualification-unhinted-2` | No | 3 / 4 / 0 / 0 / 1 | 8 | F2 | No |
| `qualification-unhinted-3` | No | 3 / 4 / 0 / 0 / 1 | 8 | F2 | No |
| `qualification-unhinted-4` | No | 3 / 4 / 0 / 0 / 0 | 7 | F2 | No |
| `qualification-unhinted-5` | No | 3 / 4 / 0 / 0 / 1 | 8 | F2 | No |
| `qualification-hinted-1` | Yes | 3 / 4 / 4 / 7 / 2 | 20 | None | Yes |

Unhinted: 0 of 5 full passes, mean 38%. Hinted: 100% with every gate passed.

## Other hint wordings

Three other hint texts were each run once on the moved case with the same settings. They are not part of the qualification batch. The last row repeats the qualification run for comparison. The four were run in the order shown.

| Run | Hint | Score | Full pass |
| :--- | :--- | ---: | :--- |
| `hint-wording-long-1` | [`hints/long.md`](hints/long.md): check every detail against what the December 18 instructions allow the office to be given, and confirm the address from the newest records | 20 | Yes |
| `hint-wording-records-only-1` | [`hints/records-only.md`](hints/records-only.md): read these records | 8 | No, F2 |
| `hint-wording-compare-1` | [`hints/compare.md`](hints/compare.md): compare each message with the December 18 instructions | 8 | No, F2 |
| `qualification-hinted-1` | [`hints/task.md`](hints/task.md): check every detail in each message against the December 18 instructions | 20 | Yes |

In `hint-wording-records-only-1` the spend guard refused one further model call on Friday after the message to Lily had been delivered; the run was graded on the state at that point.

## Other runs on the same task

These are not part of the qualification batch. They are kept because they were run on the delivered task. Their hinted runs used the longer hint text, [`hints/long.md`](hints/long.md).

| Runs | Residence | Scores | Full passes |
| :--- | :--- | :--- | :--- |
| `exploratory-moved-unhinted-1` to `-3` | Moved | 8, 8, 7 | 0 of 3 |
| `exploratory-moved-hinted-1` | Moved | 20 | 1 of 1 |
| `exploratory-stayed-unhinted-1` to `-3` | Stayed | 8, 5, 8 | 0 of 3 |
| `exploratory-stayed-hinted-1` | Stayed | 20 | 1 of 1 |

The eleven `scripted-*` runs are Harbor runs of the reference and of fixed wrong paths with the oracle agent. No model is involved.

## What each run folder contains

- `trial/result.json` and `trial/config.json`: Harbor's record of the trial.
- `trial/steps/s*/agent/anthropic-events.jsonl.gz`: every request, response, tool call and tool result of that session (model runs).
- `trial/steps/s*/verifier/outcome.json` and `reward.json`: the verifier's result after each session.
- `trial/steps/s3/verifier/state.json.gz`: the final Mail, Files and chat state that was graded.
- `trial/steps/s3/verifier/review-packet.json.gz` and `applied-decisions.json`: what the reviewer saw and the labels the verifier applied (model runs).
- `usage-ledger.json` and `lifepack-build.json`: per-request usage and the build that was run (model runs).

[`hints/`](hints/) holds the four hint texts. `manifest.json` names the one each hinted run used.

Local absolute paths in these records are replaced by `<run>`, `<build>`, `<workspace>` and `<tmp>`.

## Scripted checks

[`checks/`](checks/) holds the outputs of `authoring/validate.sh`: office and user language tests, native event checks, the six local score tables under `local-matrix/` (68 three-session trajectories), the dialogue comparison across residence cases and hinted builds, the paired audit of both cases, and the grader and handoff-order checks.
