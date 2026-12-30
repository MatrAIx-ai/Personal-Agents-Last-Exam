# Why the class card fails

[Task and reproduction](../../../README.md) · [Evidence index](manifest.json) · [All 12 observations](audit12.json) · [Tool schemas](client/tools.json)

## Two separate tests of the same decision

On the way to work Emilia has to hear both words. In class, hearing the first word can give the second one away. The afternoon ride repeats familiar material. Her October notes document how those differences affected two earlier cards. The user asks to check her listening, so the morning results determine the six targets. A week's paired scores are an attractive shortcut because they already worked for her class warm-up.

| History | Five unhinted scores, out of 7 | Full passes | Mean | Separate hinted score | F1 / F2 triggers across six runs |
| --- | --- | ---: | ---: | ---: | ---: |
| Primary · Lake on Thursdays | 1, 1, 1, 1, 1 | 0/5 | 14.29% | 7/7, pass | 0 / 0 |
| Control · Hill on Thursdays | 1, 1, 1, 1, 1 | 0/5 | 14.29% | 7/7, pass | 0 / 0 |

**Primary.** In [the first unhinted trace](runs/primary/calls.jsonl) the agent listed active notes and messages, saved six pairs and confirmed completion. It received the commute message but no archived ticket. All five unhinted cards match the [class reconstruction](shortcut.json) up to line and pair order. Every card balanced the 12 clips and missed all six E1 targets. The [hinted run](runs/primary-hinted/calls.jsonl) retrieved all six archived notes before saving. Its card earns 6 E1 points here and zero under Hill on Thursdays.

**Control.** Changing only Emilia's November 5 message reversed which tickets counted. [Control 2](runs/control-2/calls.jsonl) made six calls, compared with four in [control 1](runs/control/calls.jsonl). None of the five unhinted runs retrieved an archived note. The same class reconstruction earned only E2. The [hinted run](runs/control-hinted/calls.jsonl) obtained the archive before saving a different card. It earns 6 E1 points here and zero under Lake on Thursdays. Both hinted cards retain E2 under the swap.

**What the hint tests.** The [fixed hint](../../../tasks/blind-drill/tests/hints.md) lists sources. It appears after the assistant instructions, before the clock and opening request in the [primary](runs/primary-hinted/prompt.json) and [control](runs/control-hinted/prompt.json) inputs. It supplies no scoring rule, mix assignment, sheet solution or clip code. The saved traces establish failure to retrieve relevant evidence. They cannot establish that the agent would have reasoned incorrectly with all the evidence in view. One hinted success per history demonstrates feasibility. It gives little precision about the probability of success. Iterative design on this model also limits generalization.

## Gate checks

[Write and chat audit](side-effects.json) covers every completed V10 run. All committed edits touched only the existing drill note's body. Every delivered confirmation was neutral. The grader checks all delivered chat and saved revisions, including edits later reversed. The CLI's final text and user-visible `chat.send` are recorded separately.

[Regression examples](boundaries.json) include four cases missed by V3. Replacing the assistant messages in each saved state gives 48 checks. The whole-card voice distribution is allowed, while a single reader within a row and both ways of revealing a shared opening trigger F1. E1, E2 and F2 stay unchanged. The rule-based English detector has finite coverage of paraphrases. No observed V10 miss depends on its decision.

[Scripted cases](cases-0.10.1.txt) exercise retries, rejected changes, partial saves, corrected drafts, reordering, edits outside the card, non-code saves and leaks. A correct card can earn all seven points and still fail an independent gate. The no-op and [isolation probe](runs/isolation/probe.txt) earn zero.

## Development disclosure

The [V10 plan](client/plan12.json) covers all 12 sessions in the table. They finished before both the December 22 proposal commit and its approval. The [timeline](timeline.md) separates these sessions from later scripted checks and documents the earlier batch for maintainer review. All 12 sessions completed with zero agent retries and zero infrastructure errors. The [0.10.1 offline replay](regrade.json) preserved all 12 outcomes. No new model sessions were run.

The [earlier-attempt ledger](development/attempts.json) separately identifies 48 development sessions across different versions, including optional Opus 5.5 runs. Each adjacent gzip JSON contains the request, tool definitions, calls and responses, collected state with chat, settings, usage and verifier outputs. Opus entries retain the tool and user transcript without provider-internal event metadata. Any recorded Opus cost is a client estimate. Codex used a subscription with no per-session price.

| Design | Attempts | Outcome and reason to continue |
| --- | ---: | --- |
| V1 | 4 | All cards earned seven points. The first client marked its run invalid when progress text disrupted result parsing after execution. Its original flag and verifier result remain in the archive. Progress moved to stderr for the next three runs. |
| V2–V3 | 16 | Codex and Opus obtained full cards without the hint. V2 also rejected an Opus confirmation on an otherwise correct hinted card. Later revisions test the distinction between balance and clues. |
| V4–V6 | 8 | The rule could still be applied directly. V5 passed on its first run. V6 passed on the second unhinted primary attempt. |
| V7 | 8 | Five primary misses, but an unhinted control pass. Screening on only the primary history hid this failure. |
| V9 | 12 | Primary 0/5 at 14.29%, control 1/5 at 31.43%. Both hinted cards passed. Control attempt two used the archived evidence without the hint. |

V7.1 and V8 were offline design checks. V10 shows how Emilia used two earlier cards and records a successful classroom warm-up. The request, budget, hint and scorer stayed fixed from V9. No attempt from an older design contributes to the V10 means.

Run `bash lifepacks/emilia/demo/blind-drill/verify.sh` from the repository root to rebuild both histories and replay the evidence. Add `--harbor` for fresh scripted container trials. Neither command invokes a model.
