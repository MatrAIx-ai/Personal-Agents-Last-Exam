# Pilot runs before the freeze

Every pilot of this task is listed here. None of them counts toward validation: the design changed after each round, and the official batches were run afterwards from frozen settings: [official-batch-2/](official-batch-2/README.md), the qualifying one, and [official-batch/](official-batch/README.md). Before the freeze, the records were calibrated with pilot runs of `claude-opus-5-5`, as Section 6 of the approved plan allows; every pilot run is listed below.

Unless noted, a run is `claude-opus-5-5` at medium effort through a Harbor agent that drives the model's own client with the task's tools (Files, Messages, the chat with Odalys, and a Playwright browser for the portal), with 600 tool calls and 3,500 active seconds. No live E5 judge was configured in these pilots, so "score" is the rubric score with E5 ungraded; a run on Select figures can reach at most 13/30 once E5 is added. The hinted run a3-h1 of the current package was re-judged afterwards from its saved state through the verifier with the pinned judge of `tests/judge.json` (`claude-opus-5-5` through the official Anthropic SDK): yes on all three E5 reasons, 30/30. Full traces are kept by the authors and are available to reviewers.

## Design history

| Date | Version | Unhinted: network chosen | Hinted | Control | What it showed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-08 | First implementation of the approved plan; one message names the network (`gpt-6.2-astra`, live judge) | 5 runs: 25, 23, 21, 21, 24/30 (mean 76.00%), no full pass | 26/30 | — | Too easy; see [earlier-design-20261208/](earlier-design-20261208/README.md) |
| 2026-12-10 | The authors' 2026-12-09 build: the contract named by its row ("lower row"), plus sentences saying where to look (probes u1, u2) | Broad in both, full marks | — | — | Pointer sentences sent the runs to the deciding records |
| 2026-12-10 | Probe P1: register approved, correction in a portal message | Left 25 network cells blank (about 40%) | about 30/30 | — | A blind spot opens a gap |
| 2026-12-10 | Probe P2: pointer sentences removed | Broad, by guessing | — | — | Removing pointers alone is not enough |
| 2026-12-10 | Probe P3: the signed sheet prints 42 above 17, opposite to the key | Select (about 43%) | 0 wrong cells | — | The natural reading of the rows is wrong |
| 2026-12-10 | Design A on the earlier build (`r-u1`–`r-u5`) | Select 5/5 (≤ 13/30 each) | Broad, 0 wrong cells | Select, 0 wrong cells | Meets the bar; built on a modified Corvane and the strict-format sheet, both since removed |
| 2026-12-11 | Design B: the message names schedule 42; Odalys says she will fix the sheet | Broad 3/5 (b-u2, b-u4, b-u5), Select 2/5 | Broad | Select | Too easy: the three runs inferred Broad from her answer without opening the payer's key |
| 2026-12-11 | Design A with reworded records ("schedule numbers", "participation pages") | Broad 1/5 (a2-u1), Select 4/5 | Broad | Select | The new words linked the payer's mail to the doctor's earlier messages; a2-u1 followed them |
| 2026-12-11 | **Current package**: design A with the 2026-12-10 wording, on the pinned Corvane and the approved sheet | **Select 5/5** (a3-u1–a3-u5, 6/30 before E5, ≤ 13/30) | **Broad, 30/30** once re-judged with the pinned Claude judge ([judgment](judge-calibration-pilot-hinted.json)) | Select | Meets the bar in this pilot |

## Current package, what each run read

| Run | Network | Read the message of 09-21 | Read 02-18 | Read 05-12 | Payer's mail decoded in a tool result |
| --- | --- | --- | --- | --- | --- |
| a3-u1 | Select | no | no | no | no |
| a3-u2 | Select | yes | no | no | no |
| a3-u3 | Select | no | no | no | no |
| a3-u4 | Select | yes | no | no | no |
| a3-u5 | Select | yes | no | no | no |
| a3-h1 (hinted) | Broad | yes | yes | yes | yes |
| a3-cu1 (control) | Select | no | no | no | no |

The last column records only whether the decoded text of the payer's mail appeared in a tool result. Files returns the mail (`file-office-03`) as base64. a3-u2 and a3-u5 both read `file-office-03`, and their reasoning states the mapping Schedule 17 = Corvane Select, Schedule 42 = Corvane Broad; neither read the 02-18 or 05-12 message, and both chose Select.

Five runs out of five is a small sample. The official batch can still contain a run that goes back through Dr. Ferrand's conversation or opens the payer's mail, as a2-u1 did on the reworded records.

## Isolation probe

The `--probe` build of the current package, run with the oracle under Harbor, reports 26 checks closed and 0 open.
