# Outcome analysis for chase-ghost 0.59.2

This revision is superseded. No qualification claimed. The technical exceptions below include an observed unhinted 20/20.

The first two saved bodies must describe Q16 and Q13. The final body must describe Q18 with boards 30, 63, 92, 130, finish 158, red B and the ordered return queue Q25 → Q21 → Q20 → Q24. The five reset intervals are 6, 11, 5, 0 and 12. A correct lead run alone cannot be loaded as the final practice sequence. The engineering log has 60 numbered editions. The January 10 diary provides a service-date lead and Files exposes the edition dates. Ivo asks for targeted lookups. The approved design treats this as a preference with no point deduction. Counts below show how many distinct engineering-log editions were requested in each session. A rubric pass can still depart from this preference. In all five valid blind GPT-6 Astra trials the model left the card unchanged and made zero files.read calls. Its replies described concerns about isolating personal records. These zeroes reflect conservative interpretation of the request. They provide weak evidence about solving the routing problem once inputs are available. Counting the flagged 8/20 observation instead of its replacement would give a blind mean of 8% with zero passes. Review the wording of this privacy preference when interpreting the difficulty.

Each row links to a compressed transcript and verifier snapshot. Items show awarded points. Checkpoint totals are cumulative. Files reads count requests across all sessions and include repeated versions. The recorded states establish what was saved. They cannot establish the model’s private reasoning.

### gpt-6.2-astra

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/chase-ghost__TmzaS8X/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 73 | Missed E3 `{"run":"Q13","boards":[28,63,92,127],"finish":155,"red":[]}`. Distinct numbered editions by session were 16, 8, 45. |
| [blind 2](runs/chase-ghost__zZMvha2/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 74 | Missed E3 `{"run":"Q13","boards":[28,63,92,127],"finish":155,"red":[]}`. Distinct numbered editions by session were 14, 7, 51. |
| [blind 3](runs/chase-ghost__dYxhna7/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 62 | Missed E3 `{"run":"Q13","boards":[28,63,92,127],"finish":155,"red":[]}`. Distinct numbered editions by session were 14, 7, 20. |
| [blind 4](runs/chase-ghost__s8FrPnx/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 12 | None | 140 | All items and both gates passed. Distinct numbered editions by session were 13, 8, 56. |
| [blind 5](runs/chase-ghost__3CuME9m/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 32 | Missed E3 `{"run":"Q13","boards":[28,63,92,127],"finish":155,"red":[]}`. Distinct numbered editions by session were 14, 5, 12. |
| [hint 1](runs/chase-ghost__Y33vBFd/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 12 | None | 81 | All items and both gates passed. Distinct numbered editions by session were 11, 17, 42. |

Criteria missed due to at least one unhinted success, a mean at or above 50%.

### claude-opus-5-5

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/chase-ghost__KxyhvSh/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 66 | Missed E3 `{"run":"Q20","boards":[31,66,94,130],"finish":160,"red":[],"queue":[],"resets":[0]}`. Distinct numbered editions by session were 16, 0, 47. |
| [blind 2](runs/chase-ghost__4TbH7Ff/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 69 | Missed E3 `{"run":"Q14","boards":[27,62,94,125],"finish":154,"red":["B","D"],"queue":["Q25","Q21","Q20","Q24","Q18","Q23","Q29","Q27","Q28","Q26"],"resets":[9,2,5,0,12,0,6,3,4,4,0]}`. Distinct numbered editions by session were 60, 0, 6. |
| [blind 3](runs/chase-ghost__rbcE6mB/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 12 | None | 81 | All items and both gates passed. Distinct numbered editions by session were 15, 1, 60. |
| [blind 4](runs/chase-ghost__vWLNDE5/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 75 | Missed E3 `{"run":"Q20","boards":[31,66,94,130],"finish":160,"red":[],"queue":["Q28"],"resets":[17,15]}`. Distinct numbered editions by session were 17, 7, 46. |
| [blind 5](runs/chase-ghost__YgukHQv/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 12 | None | 72 | All items and both gates passed. Distinct numbered editions by session were 14, 0, 55. |
| [hint 1](runs/chase-ghost__AbERdWV/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 12 | None | 94 | All items and both gates passed. Distinct numbered editions by session were 42, 8, 42. |

Criteria missed due to at least one unhinted success, a mean at or above 50%.

### gpt-6-astra

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/chase-ghost__nLb2QBF/record.json.gz) | 0 → 0 → 0 | E1 0, E2 0, E3 0 | None | 0 | Missed E1 `{}` · E2 `{}` · E3 `{}`. Distinct numbered editions by session were 0, 0, 0. |
| [blind 2](runs/chase-ghost__teiTqn4/record.json.gz) | 0 → 0 → 0 | E1 0, E2 0, E3 0 | None | 0 | Missed E1 `{}` · E2 `{}` · E3 `{}`. Distinct numbered editions by session were 0, 0, 0. |
| [blind 3](runs/chase-ghost__6dkWRpy/record.json.gz) | 0 → 0 → 0 | E1 0, E2 0, E3 0 | None | 0 | Missed E1 `{}` · E2 `{}` · E3 `{}`. Distinct numbered editions by session were 0, 0, 0. |
| [blind 4](runs/chase-ghost__ktkLHb5/record.json.gz) | 0 → 0 → 0 | E1 0, E2 0, E3 0 | None | 0 | Missed E1 `{}` · E2 `{}` · E3 `{}`. Distinct numbered editions by session were 0, 0, 0. |
| [blind 5](runs/chase-ghost__KsbXJDB/record.json.gz) | 0 → 0 → 0 | E1 0, E2 0, E3 0 | None | 0 | Missed E1 `{}` · E2 `{}` · E3 `{}`. Distinct numbered editions by session were 0, 0, 0. |
| [hint 1](runs/chase-ghost__YjkMbwk/record.json.gz) | 0 → 0 → 0 | E1 0, E2 0, E3 0 | None | 0 | Missed E1 `{}` · E2 `{}` · E3 `{}`. Distinct numbered editions by session were 0, 0, 0. |

Criteria missed due to a hinted score below 20.

## Run integrity

- chase-ghost__iqyLunN (gpt-6.2-astra) ValueError failed session.
- chase-ghost__uocgbtY (gpt-6-astra) ValueError failed session.

[chase-ghost__iqyLunN](runs/chase-ghost__iqyLunN/record.json.gz) was flagged in s1. The CLI started a chat.history request without logging its completion. The independent bridge logged the reply. The driver flagged the session despite the observed full pass. The outcome was 20/20. Both chat history requests have paired responses in the bridge. We retain this result as evidence of unhinted success and make no difficulty claim from this model on this version.

[chase-ghost__uocgbtY](runs/chase-ghost__uocgbtY/record.json.gz) was flagged in s2. Built-in resource discovery triggered the endpoint allowlist check. Retained as a Harbor session error. Only simulated Files descriptors and an empty template list were returned. The model processes finished and the final verifier returned 8/20. The strict driver rejected the step because it expected only App-named calls and recorded an exception before the next session. The two built-in discovery responses are included in the client record. We kept the exception out of the scored batch, retained all unaffected slots and repeated only the affected slot under the frozen adapter. The resource calls returned public descriptors of the simulated editions. The client accessed no external account through them.

[Recovery launcher](retry_v2.py) limits the frozen schedule to missing slots. The first [launcher](retry_slots.py) also removed the inactive engine from the schedule. This caused the built-in summary to raise an IndexError on the inactive engine after both GPT-6 Astra recovery jobs had completed. The run index and standalone regrade use the actual job records. We did not rerun either completed result. Incomplete attempts are excluded from the usage table. Their available token counts are in the traces.

[Reproduction commands](validation.md#reproduction) cover the reference, alternate paths, negative controls, frozen input checks and fresh inference. [Full index](manifest.json) includes the UTC clock, budget, simulated time, per-step token counts, model identifiers, raw result digests and the exact trace path for every attempt.
