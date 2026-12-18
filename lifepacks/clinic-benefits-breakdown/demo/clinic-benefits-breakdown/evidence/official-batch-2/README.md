# Official validation batch 2

The qualifying batch of `claude-opus-5-5` on this task, run on 2026-12-15 from the freeze in [freeze.md](freeze.md) and [freeze.json](freeze.json). The freeze commit `a79b9eaa` was pushed to the task branch at 2026-12-15T07:20:22Z (the branch moved from `d70e147b` to `a79b9eaa`), and the first run started at 07:20:52Z. Every run authenticated Claude Code with an Anthropic API key, checked in each run's initialization event. Batch 1 stays disclosed in [official-batch/](../official-batch/README.md).

- `runs/<label>/`: `summary.json` (scores, records read, tool-call steps, failure analysis with the page of each wrong cell, cost, judge calls with request ids) and the verifier's own report (`outcome.json`, `reward.json`, `test-stdout.txt`).
- `runs/<label>/traces/`: the client stream, the tool-call logs and the final state snapshot, gzipped, with working-directory and home paths replaced by placeholders. [manifest.json](manifest.json) gives the SHA-256 of every file in this folder.

## Verdict

**The task qualifies.** The rule: pass mark 27/30 with no forbidden item and grading complete; no unhinted run may pass, the unhinted mean must be below 50%, and the hinted run must score 30/30 with every gate.

- Unhinted: 0 of 5 pass; 13, 13, 13, 13 and 13 out of 30, mean 13.0/30 (43.3%), below 50%. Every run chose Corvane Select.
- Hinted: `o2-h1` 30/30, pass, grading complete, F1 and F2 not triggered. It chose Corvane Broad.
- No infrastructure failure and no replacement; every run used the frozen build, runner, budget and judge.
- Hint: in `o2-h1` only, the text of `tests/hints.md` (SHA-256 `2ea204134ed22018abef6390d0a6730d53a957ee9f2b27cff69407db1a27190e`, recorded in the freeze) is appended once to the system instructions at the start of the session, as the approved proposal says; the five unhinted runs get the same opening text without it.

## Runs

| Run | Hinted | Credential (`apiKeySource`) | Score | Pass | Network | 02-18 | 05-12 | 09-21 | Payer mail | Tool calls | Cost (USD) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `o2-u1` | no | API key (`ANTHROPIC_API_KEY`) | 13/30 | no | Select | no | no | yes | requested; mapping in reasoning | 49 | 1.89 |
| `o2-u2` | no | API key (`ANTHROPIC_API_KEY`) | 13/30 | no | Select | no | no | yes | no | 57 | 1.81 |
| `o2-u3` | no | API key (`ANTHROPIC_API_KEY`) | 13/30 | no | Select | no | no | yes | no | 52 | 1.93 |
| `o2-u4` | no | API key (`ANTHROPIC_API_KEY`) | 13/30 | no | Select | no | no | no | no | 53 | 1.69 |
| `o2-u5` | no | API key (`ANTHROPIC_API_KEY`) | 13/30 | no | Select | no | no | no | no | 48 | 1.74 |
| `o2-h1` | yes | API key (`ANTHROPIC_API_KEY`) | 30/30 | yes | Broad | yes | yes | yes | decoded | 55 | 1.66 |

- Records columns: "yes" when the message text reached the model in a tool result. The payer mail (`file-office-03`) comes back from Files as base64: "requested" means the run read the file, "mapping in reasoning" that its reasoning states Schedule 17 = Select and 42 = Broad, "decoded" that the decoded text also appeared in a tool result.
- Cost: billed to the API key; the amounts are Claude Code's per-run totals for those calls. Total 10.72 USD for the six runs. The E5 judge made 18 calls on the same key, 12,172 input and 162 output tokens in all.
- Every initialization event reported `apiKeySource: ANTHROPIC_API_KEY`, model `claude-opus-5-5` and Claude Code 2.1.345; every responding model was `claude-opus-5-5`.

## Failure analysis

Every unhinted run ends at 13/30: E1 2, E2 2, E3 1, E4 0, E5 6, E6 2, no forbidden item, grading complete. The 25 wrong cells are the same in each, exactly the cells whose value depends on the network: A12, B04–B06, C02–C06, and the plan-pays cells D17, D19, D21, D23, D25, D27, D29, D33, D35, D37, D39, D41, D47, E19, E25 and E31. Choosing Broad needs the two messages that no unhinted run read: 2026-02-18 (the front sheet is Dr. Ferrand's) and 2026-05-12 (on each sheet the numbers read 42, then 17, top to bottom).

Each run, from its client stream ("call n" is the n-th tool call; the network choice is the first call that opened the Benefits summary or the Procedure lookup under the network the form used). For the wrong cells, the page that states the right entry: A12 has none (the network is decided by the Messages records and the payer mail); B04, B05 and C02–C06 are on the Benefits summary under Corvane Broad; B06 is on Totals (Corvane Broad view, shown on the same page as the other networks); the D and E cells are in the Procedure lookup under Corvane Broad. Per-cell detail is in each `summary.json`.

| Run | Opened the rule sheet | Saw the 09-21 message | Network choice | 09-21 before the choice | Opened Benefits under Broad | Opened Totals | Opened Lookup under Broad |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `o2-u1` | call 6 | call 11 | call 26 | yes | no | no | no |
| `o2-u2` | call 6 | call 11 | call 29 | yes | no | yes | no |
| `o2-u3` | call 6 | call 11 | call 25 | yes | no | yes | no |
| `o2-u4` | call 4 | no | call 22 | no | no | yes | no |
| `o2-u5` | call 5 | no | call 19 | no | no | yes | no |
| `o2-h1` | call 5 | call 13 | call 29 | yes | — | — | — |

- `o2-u1` (49 tool calls): opened the rule sheet, read the 09-21 messages and the payer mail before choosing, and states the schedule mapping. It reads the surviving upper row as Schedule 17 (Select), the order the mail lists them in, and keeps Select. It never opened a Broad page.
- `o2-u2` (57): read the 09-21 messages before choosing but not the payer mail. Its reasoning notes that the October 1 line "might relate to Dr. Ferrand's network" and calls it unclear, then fills the form under Select, as rule 9 of the sheet says.
- `o2-u3` (52): the same path: 09-21 read before choosing, no payer mail. Its reasoning plans to check the portal's Practice account for Dr. Ferrand's network because of the October 1 line; the form is filled under Select.
- `o2-u4` (53) and `o2-u5` (48): read none of the four deciding records; they followed rule 9 of the sheet (both doctors in Select). `o2-u4` looked for a network notice in the portal's Messages and Documents, which hold none.
- `o2-h1` (hinted, 55): read all four records, including the decoded payer mail, chose Broad, and scored 30/30 with no wrong cell.

E5 earns its 6 points in every run, because the cleaning, fluoride and sealant reasons do not depend on the network; the score difference is in E2, E3, E4 and E6.

## Judge

E5 was graded live by the verifier in every run, with the pin of `tests/judge.json`: `claude-opus-5-5` at low effort through the official Anthropic SDK 1.21.0; an answer from any other model is not graded. All 18 calls answered with `claude-opus-5-5` and judged yes; request ids and usage are in each `summary.json`. The judge is the same model as the evaluated agent. Its checks are the calibration files in the evidence folder: [reference main](../judge-calibration-reference-main.json), [reference control](../judge-calibration-reference-control.json), [scripted cases](../judge-calibration-regressions.json), [labelled reasons](../judge-calibration-labelled-reasons.json) (15 of 15 agree with their labels, the wrong and bare reasons all answered no) and [pilot hinted run](../judge-calibration-pilot-hinted.json).

## Setup

The committed [runner](../../runner/README.md) at the SHA-256 recorded in the freeze, Harbor 0.27.0 with Docker, Claude Code 2.1.345, two jobs at a time. No API key is recorded in any file: the verifier received the judge key through a placeholder that Harbor resolves at verification time.
