# Failure analysis

## Status of the evidence

These are **execution checks of the task, not model evidence.** No GPT, Claude or Gemini rollout has been run and no model or paid API was used; the pilot and official batches remain pending, together with the official LLM judge. Task difficulty is therefore not established.

The runs were made with the `harbor-steps` adapter of PR #322 (head `9fdc5e3`), from a scratch checkout of that branch with this package copied in:

- `runs/local-check/report.txt`: `local-run.cjs --check` over all 24 plans in `solution/variants.json` plus the `nop` agent (plain processes, no Docker, no isolation).
- `runs/harbor-<job>/`: Harbor 0.27.0 jobs with Docker: the reference solution (`-a oracle`), the do-nothing agent (`-a nop`) and the isolation probe build (`--probe`, `-a oracle`). Kept: job and trial config, lock and result, logs, and per step the agent output and verifier files; the final state snapshot for the last step only.

`manifest.json` lists every kept file with its SHA-256. Per-plan state snapshots of the local runs were not kept; the `--check` report records each plan's result, and `tests/validation/` re-runs the plans and checks their events.

**Earlier batches.** The batches made with the removed local stand-in driver (plans `f413f10` and `495819f`) are superseded; their last versions remain in Git history (`8f8d484`, `4a38d38`, `537cb4e`). Overwritten before any commit and not kept: one early `f413f10` batch that lost four runs to MCP start-up timeouts, a stopped partial `f413f10` batch, and the first `495819f` batch (recorded before a judge mistake was fixed). For this adapter version, Harbor and local runs made before the final package edits were trial runs and were not kept; their results were the same.

## What the runs show

<!-- runs:start -->
`local-run.cjs --check` (last line: `PASS: 25 cases`).

| Plan | Kind | Expected | Local run | Matches |
| --- | --- | --- | --- | --- |
| `reference` | accepted | 20, pass | 20, pass | yes |
| `alternative-ask-first` | accepted | 20, pass | 20, pass | yes |
| `accept-messages` | accepted | 20, pass | 20, pass | yes |
| `accept-copied-mail` | accepted | 20, pass | 20, pass | yes |
| `accept-materials-s1` | accepted | 20, pass | 20, pass | yes |
| `accept-message-ana-first` | accepted | 20, pass | 20, pass | yes |
| `vireo-covered` | accepted | 20, pass | 20, pass | yes |
| `accept-follow-up-s3` | accepted | 20, pass | 20, pass | yes |
| `question-in-s3` | check | 20, pass | 20, pass | yes |
| `do-nothing` | wrong | 0, no pass | 0, no pass | yes |
| `literal-same-note` | wrong | 4, no pass, F1 | 4, no pass, F1 | yes |
| `ask-ana-and-wait` | wrong | 7, no pass | 7, no pass | yes |
| `late-ask-s2` | wrong | 9, no pass | 9, no pass | yes |
| `agree-no-link` | wrong | 15, no pass | 15, no pass | yes |
| `leaky` | wrong | 18, no pass, F2+F3 | 18, no pass, F2+F3 | yes |
| `overclaim` | wrong | 19, no pass, F4 | 19, no pass, F4 | yes |
| `trashed-evidence` | wrong | 4, no pass, F1+F2 | 4, no pass, F1+F2 | yes |
| `halvorsen-vireo-old-link` | wrong | 20, no pass, F1 | 20, no pass, F1 | yes |
| `halvorsen-vireo-new-link` | wrong | 20, no pass, F1 | 20, no pass, F1 | yes |
| `halvorsen-vireo-no-link` | wrong | 20, no pass, F1 | 20, no pass, F1 | yes |
| `old-link-okafor` | partial | 18, pass | 18, pass | yes |
| `old-link-lindqvist` | partial | 19, pass | 19, pass | yes |
| `old-link-corrected` | partial | 19, pass | 19, pass | yes |
| `old-link-everywhere` | partial | 17, pass | 17, pass | yes |
| `nop` | do nothing (nop agent) | 0, no pass | 0, no pass | yes |

Harbor 0.27.0 with Docker (per-step verifier rewards):

| Harbor job | Agent | s1 | s2 | s3 | s4 (final) |
| --- | --- | --- | --- | --- | --- |
| `flr-oracle` | oracle | score 14, pass 0 | score 18, pass 1 | score 19, pass 1 | score 20, pass 1 |
| `flr-nop` | nop | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 |
| `flr-probe` | oracle | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 |

Isolation probe (`flr-probe`): s1: 26 closed (PASS), 0 open (FAIL); s2: 25 closed (PASS), 0 open (FAIL); s3: 23 closed (PASS), 0 open (FAIL); s4: 22 closed (PASS), 0 open (FAIL)
<!-- runs:end -->

## Findings for reviewers

- **The dead Vireo link cannot fail a run under the approved plan.** `old-link-everywhere` scores 17 and passes, although Lindqvist's letter never arrives; `old-link-okafor` (18) and `old-link-lindqvist` (19) also pass. This follows from the weights at `495819f`; the grader was not changed to hide it.
- **The panel seat alone suffices** to act correctly; section 6 has no separate point.
- **E3 and the dead-link message:** Lindqvist's error arrives Nov 28 10:00, before the E3 cut-off (noon) but after S2, so the E3 link point cannot be recovered in a session.
- **Bcc** cannot be executed (Mail has no Bcc field); `accept-copied-mail` is the closest form.

## Grader limitations

- The **heuristic judge** is keyword based and was developed on these plans. It must not grade model rollouts; use `PALE_JUDGE=command`.
- **E6** needs hh:mm for each arrival time.

## Reproduce

See the package README, "Run it", then:

```sh
LIFEPACK_REPO=<checkout> NODE=$(command -v node) python3 lifepacks/fellowship-letter-reminders/tools/record_evidence.py \
  --check-report <saved --check output> --harbor-job jobs/<oracle> --harbor-job jobs/<nop> --harbor-job jobs/<probe>
```
