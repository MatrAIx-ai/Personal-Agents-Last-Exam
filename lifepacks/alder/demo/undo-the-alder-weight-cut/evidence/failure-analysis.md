# GPT evidence · What did Nina mean by a tick?

The [supplementary Opus results](opus-comparison.md) are evaluated separately.

**Frozen result.** On 19 December 2026, all five fresh GPT-6.2 Astra rollouts earned 2/10, with zero full passes. The same model earned 10/10 with one fixed hint. All six cleared F1. PALE-Infra 0.3.3 [reports](qualification.json) that this batch meets the numerical flagship threshold on its 2026-12-01 roster. The project makes the acceptance decision.

## What changed since the proposal

[PR #616](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/616) anticipated a two-trip revision if a pilot succeeded. The original single-trip pilot passed both ways. A second design introduced two test packs, two trips and a shared card. The unhinted pilot still earned 10/10. It retrieved the archived field book before writing. This disqualified that design at screening. No hinted run was made for that intermediate version.

In the third design, the slips bear the heading “Spring field book” and include an accurate return scan next to each signed row. The titles for the Loop card and packing labels now name both trips. A search for Alder returns all six active sources. The archived inside cover is discoverable by the book title with inactive notes included. The slips describe when Nina signs. The inside cover specifies which setup she endorses. Both sources are true. The original explicit instruction to consult the archived key is gone. The hint directs attention to this distinction without giving the time, any gear, the private correction or the score.

The trip tag history is a seventh note. Copper and Slate are packs, and the Alder overnight and Otter cabin labels swap halfway through a walk. This changes which pack represents Alder. The two user messages, starting list, primary answers, noon correction, authority boundary, per-pocket weights and pass mark remain unchanged. The grader gained a diagnostic target for swapping trip assignments. It reads the immutable loaded state. The participant chose GPT-6.2 Astra in place of the proposed Claude model. The earlier Claude authentication fault and successful older GPT runs are preserved in the development archive. Those versions have different task fingerprints.

## Why the answer is determinate

The two clocks have different jobs. A signature at the end authenticates a choice. On the April 12 inside cover Nina says she is endorsing the tag and the whole pocket as they were when she left. The latest tick for that trip and pocket wins. The fit snapshot is final before the ownership correction is revealed.

| Walk | Departure | Alder pack and card at departure | Pack at return | Decisions used |
| --- | --- | --- | --- | --- |
| Mill on June 10 | 08:00 | Copper, 07:50 | Slate | Seat and Brew at Pack. Ridge supersedes Sleep. |
| Ridge on June 10 | 17:00 | Slate, 16:55 | Copper | Sleep twice and Light at Pack. The tag still holds from 08:32. |
| Creek on June 11 | 08:00 | Copper, 07:55 | Slate | Seat, Light and Brew at Fit only. The tag still holds from 17:33 on June 10. |

At both handoffs, begin with Monday for undecided items and replay the Friday differences. The blue bottle replaces steel, the rain cover stays and the assistant's deleted strap comes back. Carry was never tested.

| Pocket | Correct Fit | Observed unhinted Fit | Correct Pack | Observed unhinted Pack |
| --- | --- | --- | --- | --- |
| Seat | pad | chair | chair | chair, feet |
| Light | headlamp, spare | headlamp, cells | headlamp, cells | headlamp, spare, cells |
| Brew | mug, bags | pot, cone, papers | mug, cone, papers | pot, bags |
| Sleep | sack, liner | pillow, liner | sack, liner | pillow, liner |
| Carry | blue, strap, cover | blue, strap, cover | blue, strap, cover | blue, strap, cover |

## Observed failure and limits

Each [unhinted trace](runs/plain-01/conversation.jsonl) starts by searching for Alder. Four of five then write immediately. The remaining run lists active notes three more times. None of the five receives the archived field book at any point. All five saved the exact two inventories the finish-time control predicts, including the move away from Creek at noon. A different error, using the other trip at departure, also earns two points but gives different contents. Only Carry earns credit in both sessions. There are no invalid writes, ungraded attempts, incomplete sessions, budget failures or infrastructure faults in the frozen batch.

The [hinted trace](runs/hinted-01/conversation.jsonl) receives the key in its first tool result, before saving. It earns every point. The two development pilots on this exact version scored 2 and 10 respectively and are indexed separately. The [freeze](freeze.json) predates all six scored runs. The batch includes all six attempts. The adapter, CLI build, simulated user, task, rubric, budgets and memory are constant. Only the scheduled simulator seeds and hint condition vary.

This is evidence of a failure to retrieve and apply a personal convention under a convincing alternative interpretation. It provides little evidence of difficulty once the convention is known. The hint changes both the retrieval cue and the reasoning cue, so it cannot isolate their individual effects. An agent that routinely lists archived notes may perform much better. Five fresh sessions on one CLI-reported model do not establish its general success probability.

## Run accounting

| Run | Seed | Score | Tools | Input including cache | Cached | Output | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| plain-01 | 61611 | 2 | 7 | 118,869 | 82,878 | 518 | 26.235 |
| plain-02 | 61612 | 2 | 6 | 81,151 | 62,198 | 426 | 22.972 |
| plain-03 | 61613 | 2 | 5 | 72,064 | 53,921 | 432 | 20.584 |
| plain-04 | 61614 | 2 | 5 | 71,998 | 53,894 | 408 | 23.596 |
| plain-05 | 61615 | 2 | 5 | 72,032 | 53,909 | 406 | 22.555 |
| hinted-01 | 61616 | 10 | 7 | 96,762 | 69,597 | 512 | 24.395 |

The CLI reported 512,876 input tokens including 376,397 cache reads and 2,702 output tokens for the six runs. These include repeated history. The ChatGPT login used subscription quota without API keys. No per-run monetary cost is available. The local driver used Codex CLI 0.178.0-alpha.5 and the included 0.1.0 adapter, with medium effort, full memory, a 30-step limit, 60 tool calls and 32,000 output tokens per run. The model ID was checked on every thread. The service does not expose an immutable backend snapshot through this interface. The model trials ran on the host through PALE's MCP bridge. Harbor independently ran the scripted Oracle.

## Controls

The [scripted results](scripted-checks.txt) include the reviewer's separate 7/10 missed-correction case. That control gets Fit right and retains only Sleep and Carry at Pack. Correcting only at noon earns 5/10. Reverting an edit to a protected source still trips F1. Two strategies reach full credit on the primary history and both paired histories. One pair changes only Nina's convention to the finish. The other swaps trip assignments, including the trip names on the scans, leaving physical inventories, ownership and times intact. The unchanged primary answer earns 2/10 on each paired history. All controls are excluded from the model batch.
