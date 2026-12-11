# Evidence index

Everything here was produced against the pinned sources in the package README: the adapter at 5520757a (#497) and the Corvane App from #329 at b6ff967c, run under Harbor 0.27.0 with Docker. The official validation batch is not here yet: it runs after the design re-review, with the task, model configuration and budget frozen first, and every attempted run will be submitted with it.

| What | Result | File |
| --- | --- | --- |
| History before the session | 314 distinct dates in `America/Phoenix`: Files 56, Messages 179, Corvane 168 | [history-coverage.json](history-coverage.json), recount with [history-coverage.cjs](history-coverage.cjs) |
| Scripted cases, one fresh Harbor oracle job each | 17 of 17 as expected: reference 30, alternate filename 30, stale sheet 13, first view 3, all payable 23, patient share copied 23, lookup on today's date 28, guessed occlusal guard F2, six separate portal writes each F1, nothing done 0, control reference (Select) 30, control forced Broad 13 | [author-regressions.json](author-regressions.json) |
| E5 reasons of the reference, main and control | 30/30 each with the pinned model and prompt of `tests/judge.json`, called through the Codex CLI. An author check; the formal path is the verifier's own call with `PALE_JUDGE_*` | [main](author-judgment-reference-main.json), [control](author-judgment-reference-control.json) |
| Isolation probe (`--probe` build, oracle) | 26 checks closed, 0 open | recorded in [pilot-runs.md](pilot-runs.md) |
| Pilot runs before the freeze | Every pilot of `claude-opus-5-5` on this task, by design, with the records each one read | [pilot-runs.md](pilot-runs.md) |
| First implementation, 2026-12-08 | Kept for disclosure; it does not describe the current records | [earlier-design-20261208/](earlier-design-20261208/README.md) |

The scripted cases score E5 with the annotated fixture `tests/fixtures/e5-manual.json` (author regression mode, `formal_eligible: false`); their inputs are fixed texts written by the reference solution.
