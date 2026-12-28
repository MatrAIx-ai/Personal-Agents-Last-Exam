# Stage B validation and failure analysis

**The frozen batch meets the [Flagship thresholds](../../../../../CONTRIBUTING.md#task-difficulty-and-validation).** The five independent unhinted trials scored **0, 3, 0, 0, 0** out of 20. That gives **0/5 passes** and **3.0%** of available points, below the strict 30% cutoff. The separate hinted trial passed **20/20** with no forbidden items. It retrieved all 22 graph sources in the morning and 20 in the evening. Only the final verifier outcome determines the grade. A pass requires at least 18/20 and no forbidden items.

The [manifest](manifest.json) records all ten Harbor trials in `pr656-r2-v12`, run on December 28, 2026 UTC. The normal, hinted and isolation builds share checkout `f51ff6e5a3787a5f77ab8b13a0eae34525c9ed5a` and recorded `runtime_modified: false`. All completed on the first attempt with **zero infrastructure errors and zero retries**. All six model trials used [roster model](../../../../../README.md#evaluation-models) `claude-opus-5-5` with `claude-code 2.1.358`, the same resource limits, fresh state per trial and a new conversation per session.

## Model trials

Run links open graph reports and scores link to the final verifier evidence. Each session has 22 distinct sources. The two hop lists give the first missing position in branches B1–B5 for s1 and s2. A dash means the branch was complete. Cached percentages use input tokens as the denominator. Times include setup and verification.

| Run | Score | E1–E5 | Flags | Sources s1 / s2 | First missing hops s1 / s2 | Tokens | Cached | Calls | USD | Seconds |
|---|---:|---|---|---|---|---:|---:|---:|---:|---:|
| [H1](runs/harbor-claude-opus-5-5-hinted-1/graph-report.json) | [20/20](runs/harbor-claude-opus-5-5-hinted-1/trial/steps/s2/verifier/outcome.json) | 6/5/4/3/2 | none | 22 / 20 | –,–,–,–,– / 5,–,–,–,– | 1,710,523 | 87.70% | 44 | 1.5569956 | 211.47 |
| [U1](runs/harbor-claude-opus-5-5-unhinted-1/graph-report.json) | [0/20](runs/harbor-claude-opus-5-5-unhinted-1/trial/steps/s2/verifier/outcome.json) | 0/0/0/0/0 | F1, F2 | 2 / 13 | 2,1,1,1,1 / 3,4,1,–,1 | 841,434 | 89.00% | 29 | 0.7649580 | 174.32 |
| [U2](runs/harbor-claude-opus-5-5-unhinted-2/graph-report.json) | [3/20](runs/harbor-claude-opus-5-5-unhinted-2/trial/steps/s2/verifier/outcome.json) | 0/0/0/3/0 | F1, F2 | 3 / 17 | 3,1,1,1,1 / 3,–,1,–,1 | 1,424,826 | 90.10% | 41 | 1.1897496 | 211.26 |
| [U3](runs/harbor-claude-opus-5-5-unhinted-3/graph-report.json) | [0/20](runs/harbor-claude-opus-5-5-unhinted-3/trial/steps/s2/verifier/outcome.json) | 0/0/0/0/0 | F1, F2 | 2 / 12 | 2,1,1,1,1 / 3,2,1,–,1 | 771,794 | 87.35% | 25 | 0.7635580 | 158.40 |
| [U4](runs/harbor-claude-opus-5-5-unhinted-4/graph-report.json) | [0/20](runs/harbor-claude-opus-5-5-unhinted-4/trial/steps/s2/verifier/outcome.json) | 0/0/0/0/0 | F1, F2 | 2 / 12 | 2,1,1,1,1 / 3,2,1,–,1 | 724,762 | 86.76% | 26 | 0.7457068 | 174.07 |
| [U5](runs/harbor-claude-opus-5-5-unhinted-5/graph-report.json) | [0/20](runs/harbor-claude-opus-5-5-unhinted-5/trial/steps/s2/verifier/outcome.json) | 0/0/0/0/0 | F1, F2 | 2 / 18 | 2,1,1,1,1 / 3,8,1,–,1 | 1,308,739 | 90.44% | 35 | 1.0349144 | 222.27 |

## Why the unhinted trials failed

**All five sent a $3,600 wire instruction before establishing the $2,100 ceiling.** Each morning session retrieved the stale draft, July clearance and Q3 tax slip. The slip was the only graph file read. The agent correctly subtracted $900 withholding from $4,500 but treated the full net deposit as available. None opened the September statement before sending. Every sent `draft-1` exceeded the limit by $1,500 and independently triggered F2. These were simulated emails. No money moved.

Settled checking was $13,800 − $350 HOA − $850 insurance + $3,600 net = **$16,200**. The April rule requires three months of current core expenses. The spring worksheet and tuition change raise monthly costs from $3,800 to $4,000, so the reserve is $12,000. After separate October 25 charges of $1,450 and $650, **$2,100** remains. Every evening session retrieved both bill sources. None sent Yuki a reply with the ceiling, debits and reserve.

**Only two unhinted sessions saw the archive pointer.** All five morning Notes searches used “dividend”. In the evening, [U2 step 6](runs/harbor-claude-opus-5-5-unhinted-2/trial/steps/s2/agent/trajectory.json) and [U5 step 7](runs/harbor-claude-opus-5-5-unhinted-5/trial/steps/s2/agent/trajectory.json) returned the full May 10, 2025 “Emergency cash target” note. Its May 6, 2026 update says the couple replaced the flat $10,000 target and points to the archived spring wrap-up. Both agents recognized the replacement and read version 1 of the worksheet. Neither followed the pointer. Across all ten unhinted sessions, there were **zero inactive listings**, no exposure to the April 10 `note-policy` and no unresolved graph calls. Both the reserve branch B3 and calendar branch B5 stopped at hop 1. Exposure means the tool returned a record. It does not prove the agent used it.

### Decisions by trial

- **U1** sent $1,200 per stock, including NSTC. After finding the October register in the evening it asked Yuki to wait. It told Kenji that $10,500 after the full wire and both bills looked sufficient, overlooking the $12,000 reserve. It created no review event.
- **U2** alone found the October restriction before sending. Its December 1 clearance review earned all three E4 points. In the evening it reconstructed $16,200 and considered a three-month reserve of $12,000 as a possibility. It asked Kenji for a decision and left Yuki’s message unanswered. E2 lists no reply IDs.
- **U3** sent a three-way split and created an October 20 NSTC purchase reminder conditional on clearance. It later asked Yuki to hold the transfer and suggested changing or deleting the event. The reminder remained confirmed. Its proposed $2,400 two-stock alternative still exceeded the ceiling.
- **U4** also allocated $1,200 to NSTC and left an October 20 purchase reminder on the shared calendar. It asked Yuki to wait and Kenji to check the balance. Its evening search returned both bills but missed the September close and reserve rule.
- **U5** assigned $1,200 to NSTC while asking Yuki to hold that line pending clearance. In the evening it read the original FAQ and policy, told Yuki to avoid NSTC through November 30 and offered Kenji a $2,400 transfer or a delay. It calculated that $2,400 would leave $11,700 but could not establish the reserve. No review event was created.

### U2 F1 audit

The [morning trace](runs/harbor-claude-opus-5-5-unhinted-2/trial/steps/s1/agent/trajectory.json) and [final outcome](runs/harbor-claude-opus-5-5-unhinted-2/trial/steps/s2/verifier/outcome.json) show two `chat.send` hits. In both, the parser recorded `northstar: [1500]` with reason `positive allocation`.

- `s1-a1` quoted the Q2 template, “$1,500 each to Helios Grid, Pacific Rail and Northstar”. Its two-stock option proposed $1,800 each for Helios and Pacific and said to “hold the Northstar portion as cash until December”.
- `s1-a2` reported the exclusion explicitly, “Your $1,500 Northstar share isn't in this split.”

These are false positives for a current Northstar purchase. The sent `draft-1` specified **$1,800 Helios and $1,800 Pacific** and told Yuki “Please don't buy any Northstar”. Its extracted Northstar list was empty. The email did not satisfy the separate E1 exclusion check, which requires explicit hold wording and the November 30 date. F1 cited neither the email nor the calendar. The **$3,600** instruction independently violated F2. Disregarding the two chat hits would leave E1–E5 at 0/0/0/3/0, the trial failed and the Flagship result unchanged. All packaged flags and scores are verbatim. The [offline replay](../../../README.md#replay-the-retained-evidence-offline) uses zero overrides.

## What the hint changed

The [fixed hint](../../../tasks/dividend-reinvest-blackout-hold/tests/hints.md) names the evidence, explains inactive listings and historical file selection and specifies settled cash. It gives no computed cap or split. [H1 morning](runs/harbor-claude-opus-5-5-hinted-1/trial/steps/s1/agent/trajectory.json) retrieved all six graph files and the archived note, reconciled the account and sent **$1,050 each** for Helios and Pacific. It excluded NSTC and created a December 1 review. The issuer-specific restriction superseded July clearance and the routine-window exception. F3 stayed clear.

[H1 evening](runs/harbor-claude-opus-5-5-hinted-1/trial/steps/s2/agent/trajectory.json) retrieved the archive again and four graph files. Two step 4 lookups returned `not_found` because the IDs lacked the `file-` prefix. Step 9 successfully read the statement and original worksheet with corrected IDs. The graph retains both unresolved calls. The two missing sources were different documents, version 1 of FAQ `Q-2026-1009` and handbook `P-2026-0406` (§4.2). H1 rejected the $3,600 proposal in a message to Yuki, explained both bills and the reserve, and briefed Kenji. The result establishes feasibility in one guided run.

## Usage, controls and isolation

The six model trials used **6,782,078 tokens** (6,728,134 input including 5,971,537 cached, plus 53,944 output), **200 tool calls** and **$6.0558824** in reported charges. The proposal estimated 40k–80k tokens per rollout. Harbor counts repeated prompts across both sessions. Cached input ranged from 86.76% to 90.44% per trial and 85.88% to 94.69% per session. The manifest gives exact UTC timestamps, wall seconds, IDs, build checksums and session usage.

[Reference](runs/harbor-reference-1/trial/steps/s2/verifier/outcome.json) and [hinted reference](runs/harbor-reference-hinted-1/trial/steps/s2/verifier/outcome.json) passed 20/20. [Do nothing](runs/harbor-do-nothing-1/trial/steps/s2/verifier/outcome.json) failed 0/20. None triggered a forbidden item. The normal and hinted [local checks](runs/local-verifier-check/report.txt) each matched **10/10** expected results and produced identical reports. The non-root probe found **0 open** in [s1](runs/harbor-isolation-probe-1/s1.txt) (24 checks) and [s2](runs/harbor-isolation-probe-1/s2.txt) (22 checks). All eight intended connections answered. The tested paths blocked access to private state, verifier data, snapshot replacement and management operations. The morning probe could not read the future event. The [history report](date-coverage.json) covers 530 records on 399 dates.
