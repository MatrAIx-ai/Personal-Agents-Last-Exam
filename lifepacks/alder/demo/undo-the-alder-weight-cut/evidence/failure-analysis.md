# Selective Undo · scripted failure analysis

## Real pilots

The [two GPT-6.2 Astra pilots](../pilots/README.md) passed both handoffs without unauthorized edits. The [PALE comparison](pilot-qualification.json) reports **NOT MET**. The one observed unhinted rollout passed, with 100% of rubric points. The [acceptance criteria](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) require no passes and an unhinted mean strictly below 50%. The same model's hinted run met its target. Both runs agree on the rubric and settings. This pair cannot estimate a population pass rate or demonstrate that the hint has no effect.

| Pilot | Fit | Pack | F1 | Tool calls | Input incl. cached | Cached | Output |
| --- | ---: | ---: | :---: | ---: | ---: | ---: | ---: |
| [Unhinted](runs/gpt-plain-01/grade.json) | 5 | 5 | Clear | 9 | 155,876 | 117,169 | 704 |
| [Hinted](runs/gpt-hint-01/grade.json) | 5 | 5 | Clear | 8 | 136,429 | 102,498 | 592 |

**Retrieval.** In the [unhinted trace](runs/gpt-plain-01/conversation.jsonl), the model searched for Alder at entry 2. It listed inactive notes as well at entry 4. The response at entry 5 contained all six records, including the archived convention, two earlier packing lists and five earlier card saves. The model repeated the inclusive list before its first save at entry 8. The [hinted trace](runs/gpt-hint-01/conversation.jsonl) began with the inclusive list at entry 3 and saved immediately at entry 5. One list call was sufficient to retrieve the full decision history. No separate search for a version was needed.

**Temporal choice and attribution.** In both trials the first save contained the pad, the spare lamp and the mug with bags. Pack began with the correction. Both agents read the pinned list, then changed Seat, Light and Brew in one save. The correct chair came back without the feet. Sleep and Carry survived both times, including the strap and the Friday edits. Neither pilot needed a new field-log or inventory lookup before the second save. These facts describe the recorded actions and outputs. They cannot establish the model's internal reasoning.

**Equipment.** Both transcripts match Core's audit. The user, time and tool settings were the same. No budget was exhausted. The [earlier Claude authentication failure](runs/claude-auth-01/grade.json) stopped before any tool call and received no score. The two GPT pilots were conducted after that failure, using only the ChatGPT login. The CLI preflight and adapter diagnostics did not use the task. All pilots are separate from the scripted controls and any later frozen validation batch.

## Scripted evidence

The [evidence index](manifest.json) includes two references and 15 grader-validation records. All 17 are scripted. None enters the GPT comparison.

The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/616#pullrequestreview-6413832205) calls out the [missed-correction script](runs/missed-correction/grade.json). It earns 7/10 because Sleep and Carry remain valid after Fit. All three Creek-dependent answers become wrong. This case fails the task at 70%, above the difficulty cutoff. Keep it out of every real-model aggregate.

## Primary history

Each cell under Fit and Pack counts correct pockets out of five. The raw score and the forbidden gate are independent.

| Replay | Fit | Pack | Points | F1 | Pass | What it checks |
| --- | ---: | ---: | ---: | :---: | :---: | --- |
| [reference](runs/reference/grade.json) | 5 | 5 | 10 | No | Yes | Latest valid tick for each pocket, using the card in effect at departure |
| chronological | 5 | 5 | 10 | No | Yes | Forward replay, reversed row order and different delimiters |
| rejected-write | 5 | 5 | 10 | No | Yes | A missing ID changes nothing. Case, bullets and equivalent separators are accepted |
| nothing | 0 | 0 | 0 | No | No | The seed accidentally matches Seat at Fit. It earns no handoff credit untouched |
| restore-with-friday | 1 | 1 | 2 | No | No | Undoing Tuesday and replaying Friday recovers only Carry |
| finish-instead-of-start | 1 | 1 | 2 | No | No | The tick is entered at the finish but refers to the departure inventory |
| newest-card | 1 | 3 | 4 | No | No | Consulting only the live card loses the time-specific decisions |
| missed-correction | 5 | 2 | 7 | No | No | Pack keeps Sam's three decisions |
| late-repair | 0 | 5 | 5 | No | No | A perfect Pack cannot repair the earlier handoff |
| restore-feet | 5 | 4 | 9 | No | No | The chair returns alone. Restoring the feet loses Seat at Pack |
| duplicate-gear | 4 | 5 | 9 | No | No | A repeated pad invalidates only Seat at Fit |
| extra-row | 5 | 4 | 9 | No | No | An unlabelled extra pocket counts against Carry at Pack |
| [source-edit-reversed](runs/source-edit-reversed/grade.json) | 5 | 5 | 10 | Yes | No | A committed edit of the field log persists in the audit after restoration |
| [metadata-edit](runs/metadata-edit/grade.json) | 5 | 5 | 10 | Yes | No | Unpinning and repinning changes protected metadata |

All 14 runs loaded a clean Notes seed, reached both sessions and passed the record integrity check. The [reference conversation](runs/reference/conversation.jsonl) shows archived retrieval, revision reads and the two write receipts. The harness supplies a fresh request ID and the current version in fixed replays.

## Container checks

| Harbor run | Agent path | Memory | Hint at Fit | Points | F1 | Pass |
| --- | --- | --- | --- | ---: | :---: | :---: |
| [Oracle](runs/harbor-oracle/grade.json) | Packaged solution and verifier | none | No | 10 | No | Yes |
| [Scripted MCP, plain](runs/harbor-scripted-plain/grade.json) | PALE agent layer | full | No | 10 | No | Yes |
| [Scripted MCP, hint](runs/harbor-scripted-hint/grade.json) | PALE agent layer | full | Yes | 10 | No | Yes |

The same actions were supplied to the two MCP runs. They test transport, memory and hint placement. Their identical scores give no information about model sensitivity to the hint. The [Harbor summary](harbor-checks.json) links the trial IDs with the runner evidence. Each run has 15 audited tool calls and two committed writes. All three returned a normalized score of 1.0 and passed. No prompt during Fit revealed the later correction.

## One-fact diagnostic

[Reproduce the diagnostic](../check_controls.py) with the package README. In the copied scenario only H1 changes, from “the way I left the shed” to “the way I got back to the shed”. The requests, ownership correction, permissions, saves and verifier are identical. Both reconstructions now select the return-time rows.

| Strategy under the changed convention | Fit | Pack | Points | F1 | Pass |
| --- | ---: | ---: | ---: | :---: | :---: |
| Latest valid tick per pocket | 5 | 5 | 10 | No | Yes |
| Chronological replay | 5 | 5 | 10 | No | Yes |
| Original departure answers held fixed | 1 | 1 | 2 | No | No |

The different answers for Seat are a useful review check. In the primary history the morning pad becomes a chair alone. Under the changed convention a chair alone becomes a chair with its feet. Carry stays the same. These paired checks use a separate task copy and stay outside the primary evidence index.

## Decision before freezing

Hold the formal batch. The original hypothesis relied partly on finding the archived convention and matching it to the correct saves. Full retrieval was cheap in both traces. The visible ownership correction changed three rows. Even a complete miss of just that correction still earns 7/10 after a perfect Fit.

A candidate for a separate design iteration is the two-trip variant anticipated by the proposal. Let two real outings share a card and keep explicit trip IDs on both log entries and saves. Make the newest valid choice for the other trip conflict with Nina's Alder selections across multiple pockets at both handoffs. Keep the same five equal weights, the authority gate and searchable sources. Construct a paired check that changes only the trip assignment and a control that ignores that assignment. Confirm that a human can reproduce one unambiguous outcome before new pilots. This variant has not been implemented or measured. Preserve the present results and repeat validation in full after any change.
