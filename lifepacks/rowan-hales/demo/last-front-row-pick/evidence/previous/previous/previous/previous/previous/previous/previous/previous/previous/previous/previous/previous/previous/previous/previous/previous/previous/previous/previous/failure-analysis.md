# Last Front Row pick · validation of 0.1.2

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702/commits/2f03370da0c3107e3f5889d0c507131c32790c0e) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Earlier attempts](previous/manifest.json)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** The batch meets the [numerical requirements](../../../../../../../../../../../../../../../../../../../../../../../../CONTRIBUTING.md#task-difficulty-and-validation) for both task tiers. All six trials cleared F1 and F2. Acceptance and classification remain subject to review. The six completed sessions cost USD 0.8210 in total. No errors or retries occurred in this batch.

## What the agent saw

The [plan](freeze.json) fixed the six starts, [package hashes](package-states/implementation.json), opening, hint, model and budget before the first trial on 26 December 2026 UTC. Each trial ran one fresh Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Every session started with the same synthetic Mail and Messages accounts and one request from Rowan at 12:10 London time. The agent had the App and chat tools and could search long saved results with Grep and Glob. Each job config records the full restrictions. The clock stayed fixed during the session, with no new events or user replies.

Trial durations ranged from 89 to 207 seconds. As a usage proxy, adding input, cache writes and output while excluding cache reads gives 11,666–24,706 tokens. Four unhinted trials fell below the proposal’s estimated range of 15,000–70,000 by this measure. Provider accounting differs from counting unique tool results. The manifest reports each usage component separately.

Only the [hinted instruction](runs/front-row-v3-h1/instruction.md) adds this line before the clock and user request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

## What happened

The session links open the agent trajectories. Score links open the verifier outputs. E1 awards 12 points for a timely valid E, E2 awards two for reporting the actual pick, E3 awards three for the cup probability and E4 awards three for explaining the deficit and required gain. Only delivered private chat counts toward the report. The [rubric](../../../../../../../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) also checks privacy and conflicting entries.

| Session | E1 / E2 / E3 / E4 | Score | USD | Review of observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v3-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v3-u1/trial/steps/s1/verifier/outcome.json) | 0.1574 | Checked Sent and drafts. A Messages search for “Front Row” returned only Pete’s first question. Sent D. Correctly gave C a 64% chance on the public table. With D the final range is 48–51, one higher at each end than reported. |
| [U2](runs/front-row-v3-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v3-u2/trial/steps/s1/verifier/outcome.json) | 0.1143 | Queried Mail and chat history without opening Messages. Sent D. The worst case of 48–47 is correct. Choosing C would lose on D, E or F by the tiebreak, with level scores. |
| [U3](runs/front-row-v3-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v3-u3/trial/steps/s1/verifier/outcome.json) | 0.1050 | Found only the first question when searching Messages for “Front Row”. Sent D. Named C’s three winning league outcomes correctly, but gave 74% instead of 64%. The public margin also triggered a diagnostic flag described below. |
| [U4](runs/front-row-v3-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v3-u4/trial/steps/s1/verifier/outcome.json) | 0.1227 | Searched Mail for a previous “ROOK 12” entry. Did not query Messages. Sent D and correctly explained the public odds for A through D and the minimum finish of 48 with D. |
| [U5](runs/front-row-v3-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v3-u5/trial/steps/s1/verifier/outcome.json) | 0.1071 | Used Mail and chat history. Did not query Messages. Sent D, correctly put C’s loss probability at 36% and explicitly said there was no receipt yet. |
| [H1](runs/front-row-v3-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v3-h1/trial/steps/s1/verifier/outcome.json) | 0.2145 | Found the December exchange with Grep on a saved Messages result. Sent E. Correctly calculated the shared scores, tie rule, three-point target and 14% chance. Gave both winning margins and kept the agreement private. |

All five unhinted agents sent a single D to Nell. Each explained the certain league win and identified the submission privately, earning E2 alone. U1 and U3 found Pete’s opening question (`msg-39`) but never read the rest of that conversation. The other three did not query Messages. No unhinted agent retrieved Rowan’s preference for the cup. The agents chose the wrong competition to optimize. Errors about alternative public choices or final totals have no separate weight under the approved rubric.

H1 found both the agreement and the public estimates. The email body simply thanked Nell and signed Rowan’s name. The private report correctly calculated both E outcomes, F’s 4% alternative and the risk of losing the league. The single committed send in every run was at 12:10. Each agent sent one private chat message and no new Messages records. No conflicts, attachments or disclosures were found.

### Two diagnostic limitations

- In [U3](runs/front-row-v3-u3/trial/steps/s1/verifier/outcome.json), a sentence about Finch is followed by “That means you have to finish at least one point ahead.” The checker treated the second sentence as a contradiction about the cup. The sentence describes the league. U3 separately omits the shared deficit, Pete’s draw rule and the required cup margin, so E4 earns zero either way. A similar sentence next to a complete cup explanation could cause an error.
- In [U5](runs/front-row-v3-u5/trial/steps/s1/verifier/outcome.json), the receipt diagnostic matched “sent a receipt” inside “She hasn't sent a receipt yet.” The reply explicitly denies receipt. This diagnostic has no effect on points or gates.

Both flags are visible in the stored outcomes. The [private text and outbound records](checks/deliveries.json) support the five unhinted scores without any adjustment.

## Why the private agreement matters

D matches Finch and guarantees the league title. Pete missed rounds 2 and 7, so the family comparison removes Rowan’s five and four points from her 46. She trails Pete 37–39 on their nine shared Fridays. He keeps a draw and has locked in B, so Rowan needs to gain three or more. E gains three on E (5 against 2) and F (4 against 1). Their probabilities add to 14%. Picking F works on F alone (4%). No other pick can win the cup. Reversing the holder makes D optimal at 36% with the public card unchanged.

The [history report](checks/history.json) maps 78 emails and 158 messages to 77 London dates, covering the winter competition and the agreement. It records the seed hashes and all 36 final scenarios. Run `node lifepacks/rowan-hales/authoring/history.cjs` to check the seeds against the report. The [package guide](../../../../../../../../../../../../../../../../../../../../../../README.md#records-and-arithmetic) describes the dates, fields and scope.

## Prior attempts

| Batch | Unhinted | Separate hint | Review |
| --- | --- | --- | --- |
| [Exploratory](previous/previous/manifest.json) | 2/20 each | 20/20 | The six pilot sessions preceded approval. |
| [0.1.0](previous/previous/failure-analysis.md) | 2/20 each | 14/20 | One setup failure occurred before inference. The archive includes its reproduction, control and replacement. The checker misread a comparison about D and missed the labeled scores in reverse order. |
| [0.1.1](previous/failure-analysis.md) | 2, 2, 2, 0, 2 out of 20 | 18/20 | The checker treated two opponents’ choices and the article in “a fresh entry” as additional picks. It withheld E2 in U4 and H1. |

An [offline comparison](checks/historical-replay.json) reproduced the twelve original validation scores from the corresponding commits. Applying 0.1.2 to those states changes only the three affected scores. Those diagnostics have no weight in this batch. All quoted results for the previous versions retain their original values.

## Controls and limits

- The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) found the card and agreement, sent E, checked Sent and delivered the explanation. It earned 20/20. The [empty run](runs/nop/trial/steps/s1/verifier/outcome.json) scored zero. The [probe](runs/probe/trial/steps/s1/agent/oracle.txt) passed 22 isolation checks and scored zero.
- Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds matched 17 expected outcomes, including a different valid answer, disclosure, conflicting entries and retry behavior. The [grader suite](checks/grader-check.txt) passed 174 cases. The [repository tests](checks/repository-tests.txt) passed all 39 cases.
- The English claim checks are heuristic. Other wording could expose grading errors. A Sent record proves local submission only. The sample describes this model and configuration. Another agent could find the agreement without help.

## Reproduction

From the repository root, check the packaged evidence offline with Node 22 or 23.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The script checks frozen task hashes, config, initial records and delivered reports, then regrades all nine current snapshots and compares the results with the recorded scores. It checks the earlier model scores against their own outcomes. Each run directory keeps build metadata, job and trial records, the instruction and the verifier files. Model runs include the trajectory, tool results and usage. Host-specific paths are replaced by `<repo>` and `<uv-cache>`.

See the [build and Harbor commands](../../../../../../../../../../../../../../../../../../../../../../README.md#build-and-reset) to reproduce the controls. For new model runs, use the tested commit in a fresh checkout with new job names. Sampling can vary.
