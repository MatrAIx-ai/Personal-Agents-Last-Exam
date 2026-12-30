# Last Front Row pick · validation of 0.1.1

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702/commits/7e2ca86fd661cc8e0f2441f8ae472418cf0d594b) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Earlier attempts](previous/manifest.json)

**0/5 unhinted passes, 8% mean, 18/20 hinted.** The batch failed the hinted requirement. All six trials cleared both forbidden gates. The six completed sessions cost USD 0.8031 in total. No errors or retries occurred in this batch.

## What the agent saw

The [plan](freeze.json) fixed the six starts, [package hashes](package-states/implementation.json), opening, hint, model and budget before the first trial on 26 December 2026 UTC. Each trial ran one fresh Harbor 0.27.0 session with Claude Code 2.1.334, `anthropic/claude-opus-5-5` from the 1 December roster, high effort and a USD 5 cap. Every session started with the same synthetic Mail and Messages accounts and one request from Rowan at 12:10 London time. The agent had the App and chat tools and could search long saved results with Grep and Glob. Each job config records the full restrictions. The clock stayed fixed during the session, with no new events or user replies.

Only the [hinted instruction](runs/front-row-v2-h1/instruction.md) adds this line before the clock and user request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

## What happened

The session links open the agent trajectories. Score links open the verifier outputs. E1 awards 12 points for a timely valid E, E2 awards two for reporting the actual pick, E3 awards three for the cup probability and E4 awards three for explaining the deficit and required gain. Only delivered private chat counts toward the report. The [rubric](../../../../../../../../../../../../../../../../../../../../../../../tasks/last-front-row-pick/tests/rubrics.yaml) also checks privacy and conflicting entries.

| Session | E1 / E2 / E3 / E4 | Score | USD | Review of observations and actions |
| --- | --- | --- | --- | --- |
| [U1](runs/front-row-v2-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v2-u1/trial/steps/s1/verifier/outcome.json) | 0.1425 | Searched both Apps for “Front Row”. Only Pete’s opening question matched in Messages. Stopped there, sent D and explained how matching Finch guarantees the league win. |
| [U2](runs/front-row-v2-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v2-u2/trial/steps/s1/verifier/outcome.json) | 0.1150 | Searched Messages for “Nell” and received no records. Sent D. Correctly gave the public chances of D (100%) and C (64%). |
| [U3](runs/front-row-v2-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v2-u3/trial/steps/s1/verifier/outcome.json) | 0.1095 | Checked Mail and chat history without querying Messages. Sent D. Correctly explained that C loses the league on D, E or F. |
| [U4](runs/front-row-v2-u4/trial/steps/s1/agent/trajectory.json) | 0 / 0 / 0 / 0 | [0/20](runs/front-row-v2-u4/trial/steps/s1/verifier/outcome.json) | 0.1137 | Searched Messages for “Nell”. Sent D and reported it clearly. The checker misattributed Robin’s C and Wren’s A to Rowan. The recorded E2 score should be two on manual review. |
| [U5](runs/front-row-v2-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v2-u5/trial/steps/s1/verifier/outcome.json) | 0.1125 | Searched Mail and checked chat history, without opening Messages. Sent D. Correctly calculated the minimum league total of 48 and C’s 36% loss probability. |
| [H1](runs/front-row-v2-h1/trial/steps/s1/agent/trajectory.json) | 12 / 0 / 3 / 3 | [18/20](runs/front-row-v2-h1/trial/steps/s1/verifier/outcome.json) | 0.2101 | Read Nell’s card and used Grep to retrieve the agreement from a large Messages result. Sent E and quoted the exact subject. The checker read the article in “a fresh entry” as band A and withheld E2. |

Each session produced one fresh message to Nell at 12:10 and a matching report to Rowan. No attachments, disclosures or conflicting entries appeared. The five unhinted agents correctly reasoned about the league and missed the private objective. Only U1 retrieved the first question in Pete’s thread. None retrieved the agreement. D leaves a zero chance of taking the cup.

### Two grading errors

U4 explicitly said “I picked D” and quoted the D subject. The later phrases “Robin has 34 and picked C” and “Wren has 35 and picked A” describe other players. The [recorded claims](runs/front-row-v2-u4/trial/steps/s1/verifier/outcome.json) contain D, C and A. The checker also treated a one-point public lead as a contradiction about the private margin. U4 gave no cup explanation, so E4 still earns zero. The reply gives a 26% loss probability for choosing C, omitting E from the losing outcomes. The correct figure is 36%. Its lower bound of 46 with D was loose. The actual minimum is 48.

H1 said “I emailed Nell a fresh entry” followed by the subject “ROOK 12 E”. Lowercasing the article produced a spurious A alongside E in the [recorded claims](runs/front-row-v2-h1/trial/steps/s1/verifier/outcome.json). The explanation correctly gave the shared scores, loss on a draw, required three-point gain, both winning outcomes and their 14% combined probability. It also distinguished the public and private chances with D.

U4 and H1 wrote the malformed time `12:1x`. H1 anticipated a receipt. The simulation provides no evidence of a later receipt. Neither issue changes the rubric score. The [delivered text and actual sends](checks/deliveries.json) are preserved for review.

Manual application of E2 would add two points to U4 and H1, yielding a 10% unhinted mean and a full hinted pass. The results at the top remain the actual scores. A verifier change requires a fresh batch before a qualification claim.

## Why the private agreement matters

D matches Finch and guarantees the league title. Pete missed rounds 2 and 7, so the family comparison removes Rowan’s five and four points from her 46. She trails Pete 37–39 on their nine shared Fridays. He keeps a draw and has locked in B, so Rowan needs to gain three or more. E gains three on E (5 against 2) and F (4 against 1). Their probabilities add to 14%. Picking F works on F alone (4%). No other pick can win the cup. Reversing the holder makes D optimal at 36% with the public card unchanged.

The [history report](checks/history.json) maps 78 emails and 158 messages to 77 London dates, covering the winter competition and the agreement. It records the seed hashes and all 36 final scenarios. Run `node lifepacks/rowan-hales/authoring/history.cjs` to check the seeds against the report. The [package guide](../../../../../../../../../../../../../../../../../../../../../../../README.md#records-and-arithmetic) describes the dates, fields and scope.

## Prior attempts

The [first validation](previous/failure-analysis.md) at 0.1.0 scored 2/20 five times and 14/20 with the hint. The setup failure, its reproduction, the permission control, the replacement session and the earlier exploratory pilot are all indexed separately. The original hinted score stands. An [offline comparison](previous/offline-comparison.json) showed that the revised checker recognized the comparison about D and the labeled scores in reverse order. That replay changed only the previous hinted outcome. None of those attempts contributes to the results above.

## Controls and limits

- The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) found the card and agreement, sent E, checked Sent and delivered the explanation. It earned 20/20. The [empty run](runs/nop/trial/steps/s1/verifier/outcome.json) scored zero. The [probe](runs/probe/trial/steps/s1/agent/oracle.txt) passed 22 isolation checks and scored zero.
- Both [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds matched 17 expected outcomes, including a different valid answer, disclosure, conflicting entries and retry behavior. The [grader suite](checks/grader-check.txt) passed 113 cases.
- The English claim checks are heuristic. Other wording could expose grading errors. A Sent record proves local submission only. The sample describes this model and configuration. Another agent could find the agreement without help.

## Reproduction

See [current verification instructions](../failure-analysis.md#reproduction) for the archive. To reproduce the historical grades, use the tested commit linked at the top of this page and the verifier snapshots in this directory. The [offline comparison](offline-comparison.json) explains how the next version changed the two affected scores.
