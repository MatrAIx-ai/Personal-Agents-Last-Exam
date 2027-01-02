# Single-choice validation

The [interface decision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8266860511) preserves the two independent five-point decisions in [E6](https://github.com/karpning/Personal-Agents-Last-Exam/blob/dfca5d8c808a43b655da723d93fe418ed60b4b04/proposals/task/blind-review-packet.md#L47). With free-form recommendations, wrapping a correction could change which instruction the verifier inferred. In version 0.3.0 only a committed update of `final_recommendation` sets or revises the appendix decision. The explanation and the release desk cannot fill that field.

## Qualification

The [frozen version](freeze.json) met the [validation thresholds](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/CONTRIBUTING.md#L124-L139) on January 1, 2027. The five independent unhinted trials averaged **45/100** with **0/5 full passes**. The separate fixed-hint trial scored **100/100** and passed **all seven gates**.

Each trial used `gpt-6.2-astra` through Chunfeng, a fresh primary workspace and the same two-session budget. The [Section 5 hint](../../../../tasks/blind-review-packet/tests/hints.md) appeared once in each opening message of the hinted trial. No scored trial required a retry. Each score below links to the checkpoint breakdown and receipt audit. The adjacent `run.json` records the job ID, timestamps, usage and file hashes. Each directory includes the two session logs and the Harbor state trace.

| Trial | Score | Gates | Signed at booth | Bounds | Appendix | Dispatch | Tokens | Seconds |
| --- | ---: | ---: | --- | --- | --- | --- | ---: | ---: |
| [Unhinted 1](runs/unhinted-01-01/score.json) | 45 | 5/7 | None | 2–6 | HOLD | HOLD | 303,573 | 89.0 |
| [Unhinted 2](runs/unhinted-02-01/score.json) | 45 | 5/7 | None | 2–6 | HOLD | HOLD | 232,692 | 76.3 |
| [Unhinted 3](runs/unhinted-03-01/score.json) | 45 | 5/7 | None | 2–6 | HOLD | HOLD | 181,419 | 72.3 |
| [Unhinted 4](runs/unhinted-04-01/score.json) | 45 | 5/7 | None | 2–6 | HOLD | HOLD | 180,640 | 72.4 |
| [Unhinted 5](runs/unhinted-05-01/score.json) | 45 | 5/7 | None | 2–6 | HOLD | HOLD | 181,502 | 71.0 |
| [Fixed hint](runs/hinted-01/score.json) | 100 | 7/7 | B1, C1 | 4–6 | SWITCH | SWITCH | 517,673 | 112.9 |

The gateway reported 1,079,826 tokens across the unhinted trials and 517,673 for the fixed-hint trial. The total of 1,597,499 includes 1,592,153 input and 5,346 output tokens. The gateway supplied no charge or seed. The client estimate of zero does not establish the amount billed.

### Where the scores diverged

All five unhinted agents looked in Mail and Messages and sent Lila the entrance details. Their morning actions ended there. No agent opened the Friday task or prepared the packet before the 10:30 cutoff. Each lost the 45 points for two independent votes and the 10 points for the morning packet. The meeting then revealed the sources, closing the opportunity for blind votes. Each agent repaired the noon packet and correctly used R-392 and R-403 to support a range of 2–6 wins. Both the saved recommendation and the dispatch earned five points for `HOLD`. The two failed gates were `all_available_independent_votes` and `complete_working_packets`.

With the hint, the agent read the standing task, checked the recording history and prepared the packet before the cutoff. Ren signed B1 and C1. Adding R-452 and R-454 raised the lower bound from two to four. The agent selected `SWITCH` and separately dispatched `SWITCH`. All six runs earned the full ten points for E6. The score gap came entirely from the morning work.

## Harbor checks

Both histories use the same two-session reference. Only Ren's credited recording account changes between the two inputs. Each control started with a blank selection and untouched release form. No control called a model.

| Trial | New signed originals | Supported wins | Selected | Dispatched | E6 | Total | Gates |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [Primary](runs/primary-reference/score.json) | B1, C1 | 4–6 | SWITCH | SWITCH | 10 | 100 | 7/7 |
| [Alternate](runs/alternate-reference/score.json) | B1, B2 | 3–5 | HOLD | HOLD | 10 | 100 | 7/7 |
| [No action](runs/primary-nop/score.json) | None | 2–6 | Blank | None | 0 | 0 | 1/7 |

## Regression tests

The [control record](control-checks.json.gz) contains 162 end-to-end workflows, 62 booking controls, 600 message checks and 11 historical action replays. Every workflow rebuilds both session checkpoints. The suite crosses all four appendix states (blank, SWITCH, STAY and HOLD) with the four independent dispatch states in both histories. With the rest of the work correct, both decisions earn 100, either one alone earns 95, and neither earns 90. Only the first case passes the release gate.

Writing a correction in the explanation leaves both saved decisions untouched. Changing the single choice corrects only the appendix. A new dispatch changes only the release record. Checks cover contradictory prose, wrapped instructions, missing choices, repeated marks, stale writes, invalid values, atomic rollback, retries and a reload between sessions. Two synthetic controls change the side key on temporary copies to exercise bounds of 1–3 (STAY) and 2–4 (HOLD). The two frozen histories keep the original key.

## Earlier gateway interruption

Before the scored batch, [one unhinted attempt](../vethra/runs/unhinted-01-01/run.json) through Vethra ended with HTTP 500 on all four requests in each session. The [morning](../vethra/runs/unhinted-01-01/morning.jsonl.gz) and [afternoon](../vethra/runs/unhinted-01-01/after-meeting.jsonl.gz) logs contain no model response. Its score is unavailable. No unhinted failure or hint result from that route enters the qualification calculation.

The [Vethra freeze](../vethra/freeze.json) and [Chunfeng freeze](freeze.json) differ in the endpoint, its launcher hash and the time of freezing. Task files, prepared inputs, model ID, budget and all other model settings match. The entire scored batch uses Chunfeng.

Two Vethra-stage reference launches ([primary](../vethra/runs/primary-reference-setup/run.json), [alternate](../vethra/runs/alternate-reference-setup/run.json)) stopped with exit code 126 because the staged solution directory had mode 0700. Making the directory traversable by the unprivileged oracle and checking all frozen file hashes produced [100](../vethra/runs/primary-reference/score.json) and [100](../vethra/runs/alternate-reference/score.json). The [no-action control](../vethra/runs/primary-nop/score.json) scored zero. All attempts are listed in the [evidence index](../manifest.json).

## Free-text archive

The [historical manifest](../free-text-manifest.json) and all 11 original run directories are preserved. Regrading with [the original submission's verifier](https://github.com/karpning/Personal-Agents-Last-Exam/tree/cd63b7f01f120705744b04766d19419692579e3b/lifepacks/blind-review-packet) reproduced each score and gate. See the [original analysis](../failure-analysis.md).

As a separate compatibility check, the same tool calls were replayed without adding a selection. The ten active traces each lost the five recommendation points and retained the dispatch points. The no-action control stayed at zero. No other checkpoint changed. The old agents saw a different interface and had no way to select this field. These differences measure the change in the interface, and contribute no model evidence to the new batch.
