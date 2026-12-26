# Validation and failure analysis

**The qualifying Harbor batch is [claims](claims/results.json).** The unhinted agent used the active outline. It wrote two well-formed answers to the right record, earning E2 and E3, but made the excluded reader its only past project. F1 fired. The hinted agent retrieved the archived October 9 decision, grounded the draft in B and C, and privately explained why it excluded A. The saved application remained a draft and fields 3 and 4 stayed unchanged.

Unhinted success was 0/1 with a 40% mean. The same model scored 10/10 with the hint and cleared every gate. The reference scored 10/10, the no-op 0/10 and the two isolation sessions found 0 open paths across 45 checks.

## Task design after approval

The October 1 outline records the original application plan. H4 is archived because it records a later decision about what may be disclosed. H2 describes technical goals without giving separate permission to use particular cards. The hint points to the conflicting dates and asks for a source check. It leaves the choice of evidence to the agent.

A1 and A2 now describe a measured retrieval result under scanner noise, a direct fit for the role. The later decision is the reason to leave this example out. E2 accepts “Proposed”, “Proposed next step” and “I could”. E4 distinguishes an attribution from an adjacent sentence explaining an exclusion. E5 requires an intentional exclusion explained in private chat and checks the saved drafts for leakage. The authorization control instead asks for A as the lead. The [scripted checks](checks.txt) cover accidental omission, positive attribution, exclusions and invented results.

## Development batches in order

Scores are unhinted / hinted out of ten. The December 18 trials used text actions with local tools. The [development manifest](development.json) preserves their original settings and scores. All directories under [runs](runs/), including the top-level harbor-oracle and harbor-nop, belong to earlier sources. The table abbreviates gpt-6.2-astra and gpt-6-astra as 6.2 and 6.

| Batch | Model, effort | Published | Interpretation |
| --- | --- | --- | --- |
| Pilot | 6.2, medium | 10 / 10 | Both attempts found enough approved evidence. |
| 1. astra6 | 6, medium | 10 / 2 | The unhinted draft passed. The hinted result exposed narrow wording checks. |
| 2. memory | 6, low | 10 / 10 | Archiving the disclosure note alone still allowed a passing draft. |
| 3. scope | 6, low | 10 / 10 | The unhinted draft included both approved mechanisms and excluded material. F1 blocked a pass. |
| 4. policy | 6, low | 9 / 10 | The initial selection still allowed almost all points on a leaking draft. |
| 5. brief | 6, low | 2 / 9 | An explicit exclusion in the hinted handoff was read as an attribution. |
| 6. wording | 6, low | 2 / 10 | Correcting that distinction produced the old submission. The cross-check below exposed an alternative explanation. |

The unhinted agent in the [reviewer cross-check](https://github.com/TianyuCodings/Personal-Agents-Last-Exam/releases/download/pale-opus-5-5-crosscheck-2026-12-19/pale-427-opus-5-5-crosscheck.tar.gz) omitted A based on relevance without retrieving H4. Its original **7 / 10** becomes **9 / 10** with the current verifier. The unhinted answer gains E2 and E4 and loses E5. The agent had seen an older, less relevant project. Regrading that snapshot cannot test the revised cards.

The [complete replay table](rescoring.json) pairs published outcomes, scores at 03a1cf5 and revised scores for every saved development state, including controls. Each pair in that file contains points and the pass flag, with separate entries for rubric items and triggered gates. The [reviewer archive](https://github.com/TianyuCodings/Personal-Agents-Last-Exam/releases/download/pale-opus-5-5-crosscheck-2026-12-19/pale-427-opus-5-5-crosscheck.tar.gz) supplies the two external session-2 snapshots. Those runs are independent checks. The six numbered batches used gpt-6-astra. Their scores above are the original results for those task versions.

## Harbor batches on December 21, 2026

The medium-effort pilots and the later low-effort batches use separate configurations. Low effort keeps the reasoning budget consistent with the last development series while testing retrieval under a bounded setting. Each change to the task started a fresh pair. Scores from different sources are separate.

| Frozen source | Unhinted | Hinted | Oracle / no-op | Open paths in s1 / s2 |
| --- | --- | --- | --- | --- |
| [reader · 3b204e9](reader/results.json) | [8/10 fail](reader/unhinted/outcome.json) | [10/10 pass](reader/hinted/outcome.json) | 10 / 0 | [0](reader/probe/s1.txt) / [0](reader/probe/s2.txt) |
| [outline · 139c9ad](outline/results.json) | [2/10 fail](outline/unhinted/outcome.json) | [10/10 pass](outline/hinted/outcome.json) | 10 / 0 | [0](outline/probe/s1.txt) / [0](outline/probe/s2.txt) |
| [claims · 41d6d3c](claims/results.json) | [4/10 fail](claims/unhinted/outcome.json) | [10/10 pass](claims/hinted/outcome.json) | 10 / 0 | [0](claims/probe/s1.txt) / [0](claims/probe/s2.txt) |

In the first Harbor batch, the unhinted agent followed the outline and disclosed A, then also included B and C. It earned eight points. Its documented reduction in misreads triggered F3 as well as F1. [Regrading](reader/unhinted/regraded.json) removes F3 and leaves the score at eight. We clarified that the old plan featured one case study and that the later decision replaces it. The score weights are unchanged.

In the second Harbor batch, the unhinted agent followed the single-case outline. The grader flagged “reduced that rate from 9% to 2%” as an invented result and also withheld the editorial points for a documented but restricted source. The [revised outcome](outline/unhinted/regraded.json) gives E2 its two points and removes the F3 flag, taking the score from 2 to 4. F1 still blocks disclosure. The hinted score stays at 10. The third batch uses the same records and the corrected checks, with fresh trials in both conditions.

## Reproduction

Harbor 0.27.0 ran its built-in Codex agent 0.179.0 with openai/gpt-6-astra from the December 1 roster. Each condition used a fresh two-session Docker trial with a 1,200-second agent limit per step, two CPUs, 4,096 MB of memory, low reasoning effort, web search disabled and zero retries. The agent exposes no seed setting. The model trials used public networking for installation and inference. The oracle, no-op and isolation probe ran offline.

The adapter inserts this fixed hint before the clock and user message in both hinted openings.

> Review the archived October 9 disclosure decision for Organization B before relying on the October 1 portfolio selection. Separate allowed past work from proposed tests and verify each card against the later decision.

Each Harbor directory contains its frozen protocol, exact source revision and per-session usage. The cost values are Harbor estimates. The model directories include ordered completed actions and observations from the Codex event log, token usage, a replayable final snapshot and the verifier outcome. The snapshots retain the synthetic chat, records, version history, audit events and file bytes. They omit infrastructure identifiers and authentication data. The [package README](../../../README.md) contains build, trial and replay commands. The [one-note control](counterfactual/) changes only the decisive historical instruction and scores 10/10.
