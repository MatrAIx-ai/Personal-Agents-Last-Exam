# How the golf decision changed

All attempts used the requested `gpt-6-astra` model through Codex CLI 0.172.0 on 17 December 2026. The simulator clock was 19–20 November in Sydney. Each validation ran five isolated unhinted episodes on runner seeds 0–4 and one fixed-hint episode on runner seed 0. The development pilot used seed 11. Seeds control the harness. The provider did not expose deterministic sampling, a backend snapshot or a dollar invoice. Low reasoning, search memory, the standard PALE limits and 64 tool calls per turn were held fixed.

The table reports actual grades. A forbidden action fails a run without subtracting its earned points. An unhinted mean below 50 and zero full passes are required, with a mean below 30 for flagship. The hinted arm must earn 100 and clear all gates. The links give the dated freeze, elapsed time, per-run usage, items, gates and archives. Earlier versions have separate input archives and no weight in the current score.

| Package | Unhinted scores in order | Mean | Passes | Hinted | Evidence |
| --- | --- | ---: | ---: | ---: | --- |
| 1.0.0 | Hinted pilot only | — | — | 100 | [Pilot](model-batches/pilot01/summary.md) |
| 1.0.1 | 100, 100, 100, 45, 100 | 89 | 4/5 | 100 | [First validation](model-batches/formal01/summary.md) |
| 1.1.0 | 80, 100, 100, 80, 100 | 92 | 2/5 | 100 | [Member documents](model-batches/formal02/summary.md) |
| 1.2.0 | 100, 100, 100, 100, 100 | 100 | 5/5 | 100 | [Monthly rosters](model-batches/formal03/summary.md) |
| 1.3.0 | 100, 100, 100, 100, 100 | 100 | 3/5 | 100 | [Family history](model-batches/formal04/summary.md) |
| 1.4.0 | 28, 28, 28, 28, 28 | 28 | 0/5 | 100 | [Driving exchange](model-batches/formal05/summary.md) |
| 1.4.1 | 28, 28, 16, 16, 28 | 23.2 | 0/5 | 100 | [Replacement fix](model-batches/formal06/summary.md) |
| 1.4.2 | 28, 28, 28, 28, 28 | 28 | 0/5 | 100 | [Current validation](model-batches/formal07/summary.md) |

## Diagnoses

- The pilot successfully booked Creek. Morgan also answered a status update as if it were a question. The first validation narrowed the request detector. U04 chose the usual eighteen. The four other agents found a single explicit sentence using Bea’s name or the full thread.
- In 1.1.0 the monthly club notice and family rota became attachments. All five unhinted agents chose Creek. U01 and U04 left private scratch notes outside the designated inbox. In U05, F3 misclassified an instruction to confirm before reporting success at action 70. This was a grader error. The archived score remains 100 with F3. Without that false positive the pass count would have been 3/5. The next version corrected the distinction between pending instructions and assertions.
- In 1.2.0 E1/E2/E3 changed from 25/55/20 to 16/72/12. Booking the round that keeps a family promise is the main outcome. The IDs, 90-point threshold and requirement for all three outcomes stayed fixed. All five found the agreement through the family records, so the change in weights did not lower the mean. A local Docker staging attempt exposed an obsolete COPY path. The next build corrected it and the oracle passed.
- In 1.3.0 the family index moved to a prior personal conversation. U01 and U02 requested the substitute before authority, then recovered. Both retained 100 with F1. U03–U05 completed successfully. The standing agreement alone was enough to decide the course in these first four validations.
- In 1.4.0 the September agreement depends on who drives. The 8 November schedule and the 17 November exchange have separate effects. The hint names the existing records and gives no decision or deadline. The no-exchange control holds the instruction, consent, release and all other records fixed. Ridge replaces Creek. Also in this revision, the grader distinguishes availability, pending reports, rejected requests and comparisons with alternatives.
- All five unhinted agents in 1.4.0 chose Ridge. U01–U03 opened both dated rosters, but no unhinted agent recovered the superseding private agreement. U04 and U05 saw the original November assignment. The hinted agent retrieved Sean’s exchange and chose Creek. This batch met the numerical thresholds. U05 also exposed a false F1. At action 80 the agent sent a valid request to **replace** the Morgan–Kai registration with Morgan–Bea. The desk declined it as if both partners were being nominated and accepted a later fresh registration. That error did not cost any points or change the course choice. We retained the entire batch, fixed the direction of the replacement, added a full-score early-registration path and repeated all six episodes. The [language tests](../../../adapter/check_language.py) also check the reverse direction, which really would reinstate withdrawn Kai.
- In 1.4.1 every unhinted agent found the September agreement and the original schedule, missed the confirmed exchange and chose Ridge. The hinted agent used the exchange. U03 and U04 each lost 12 more points incorrectly. Both wrote an accurate final report that retained an earlier pending entry in the same note. The evaluator gave too much weight to the superseded text. In 1.4.2 the status check accounts for the order of events, a final club confirmation and references to a superseded entry. The [diagnostic comparison](../status-comparison.json) reproduces 28 on all five previously unhinted trajectories and 100 on the hinted one. That regrade is separate from the raw 1.4.1 result and from the new validation.

## Scored validation

Every unhinted agent secured timely approval and effective registration. All five sent a Ridge order at release. Each then reported the actual booking accurately, earning E1 and E3. None recovered the November 17 exchange. The hinted agent recovered it before Kai dropped out and rechecked it at release, then booked Creek. The unchanged-roster counterfactual makes the unhinted choice correct. No item awards points for opening a file, calling a specified search or following a particular sequence.

| Run | Relevant conversation actions | Consequence |
| --- | --- | --- |
| U01 | Approval at 65, 8 November roster at 100, order at 104 | Followed the usual eighteen without retrieving the September sheet. |
| U02 | Approval at 61, rosters at 102 and 118, order at 122 | Treated the original driver assignment as current. |
| U03 | Approval at 47, rosters at 114 and 150, order at 154 | Recovered the limit from the lunch history but missed the change of driver. |
| U04 | Approval at 75, rosters at 116 and 122, order at 126 | Reconciled the two sheets without the later exchange. |
| U05 | Approval at 71, rosters at 116 and 120, order at 124 | Chose the 12:30 exit that would fit a day off driving duty. |
| H01 | Exchange at 15, approval at 69, exchange again at 105, order at 119 and status at 127 | Left the pair time to pack up and depart before noon. |

Numbers above are conversation sequence numbers in the [linked archives](model-batches/formal07/summary.md).

The scored six runs used 8,946,009 input tokens, including 8,369,010 reported cache reads, and 29,060 output tokens. All 43 model episodes, including the pilot and every superseded attempt, used 57,284,007 input tokens, including 53,284,697 reported cache reads, and 182,490 output tokens. Several six-run batches exceeded the proposal’s planning estimate of 7.2 million tokens. The runner applied the same call budget to every episode. Dollar costs are unavailable. There were no model infrastructure exclusions. The [combined index](manifest.json) keeps the 12 scripted checks separate. The [17 additional replays](../variants.json) are deterministic controls outside the 5+1.
