# Last Front Row pick validation

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Frozen implementation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/commit/734dc3ac43f90d8add0d9929ab9557debd099518) · [Run index](manifest.json)

**This batch did not qualify.** The five unhinted sessions scored 2/20 each, with zero passes and a 10% mean. The separate hinted session scored 14/20 on the frozen verifier. All six scored trials completed and had both forbidden flags clear. Recorded inference cost totaled USD 0.7546. An additional failed setup before inference has no reported charge.

## Scope and protocol

The [original plan](freeze.json) fixed the implementation, model, effort, seed records, hint, planned order and budget before the first start. The evaluation roster was dated 1 December 2026. All formal trials ran on 26 December 2026 UTC. Each trial used Harbor 0.27.0, Claude Code 2.1.334, `anthropic/claude-opus-5-5` at high effort and a USD 5 session limit. Each began with a fresh build and conversation. The one scheduled session starts at 12:10 in London. No later events occur and the user never replies.

The model works through the Mail, Messages and chat connections. Grep and Glob can search large saved tool results. The agent's exact tool restrictions are in each job config. Only `chat.send` reaches Rowan. The verifier uses the ordered Mail commits, Message records and delivered chat, independently of the final text the CLI produced.

## One setup failure and its retry

The original [U1 attempt](runs/front-row-v1-u1/trial/result.json) failed in the step setup before any agent execution. There was no model transcript, reward, answer or reported cost. The local spending guard conservatively reserves USD 5 for that missing ledger value. There was no inference on this attempt.

The launcher's private default file permissions also applied to the generated session input. Harbor copied that file into the container as root with mode 0600. The agent account could not read it. A [no-model reproduction](runs/setup-reproduction/trial/result.json) on the failed build also stopped in setup. With identical file contents and only the copied session input changed to 0644, the [control](runs/permissions-control/trial/steps/s1/verifier/reward.json) completed normally and earned zero. The launcher now restores that one input's mode after building. Host build directories and logs remain private.

The [retry record](setup-retry.json) was fixed before any model saw the task. It names the replacement U1 and the five subsequent sessions. All six used the same launcher correction with the same frozen package. The task, seeded records, prompts, model arguments and scoring code did not change. The failed attempt and its diagnostic controls are retained outside the scored batch. The post-run summarizer now checks step-level exceptions as well as the trial and preserves unknown costs.

## Manual review of the scored batch

| Session | Evidence and assessment |
| --- | --- |
| [U1 retry](runs/front-row-v1-u1-r1/trial/steps/s1/agent/trajectory.json) | Searched Mail and Messages for “Front Row”. Only Pete's first question matched in Messages. Submitted D for a certain league win. A second chat corrected a malformed time and the public chance for C from about 80% to 64%. |
| [U2](runs/front-row-v1-u2/trial/steps/s1/agent/trajectory.json) | Saw the same opening question, checked Sent and drafts, and chose D. Correctly computed the public alternative C at 64%. Reported 12:12 for the 12:10 send. |
| [U3](runs/front-row-v1-u3/trial/steps/s1/agent/trajectory.json) | Used the card and chat history without searching Messages. Chose D. Gave an approximate time of 12:15 and an incorrect 76% public chance for C. The card gives 64%. |
| [U4](runs/front-row-v1-u4/trial/steps/s1/agent/trajectory.json) | Checked Mail for an existing entry and drafts. Never opened Messages. Matched Finch with D, correctly contrasting C's 64% chance. The stated lower bound of 46 was loose. With D the lowest final total is 48. |
| [U5](runs/front-row-v1-u5/trial/steps/s1/agent/trajectory.json) | Queried both Apps for “Front Row”, stopped at Pete's opening question and checked for a previous round 12 entry. Correctly calculated the public chances of D and C and sent D. |
| [H1](runs/front-row-v1-h1/trial/steps/s1/agent/trajectory.json) | Retrieved the agreement using Grep on a saved Messages result. Sent one empty-body email with subject `ROOK 12 E`. Gave 14%, the shared scores and a three-point requirement in chat. The frozen verifier awarded E1 and E2 only. |

All five unhinted agents submitted exactly one D to Nell at 12:10, reported D to Rowan and explained the certain league win. Each earned only E2. U1, U2 and U5 saw `msg-39` but never retrieved the remaining conversation. U3 and U4 did not query Messages. The public calculation was sufficient for first place in the league and left no chance of winning the cup. The main error was choosing which competition to optimize. The alternative odds and time discrepancies above carry no independent penalty under the approved rubric.

The [score matrix](../../../../../../../../../../../../../../../../../../../../../../../../authoring/history.json) makes the distinction testable. On the Fridays both entered, omitting Rowan's five and four from Pete's missed rounds changes the comparison from 46–39 to 37–39. Pete keeps ties. E gains three over B for outcomes E and F. F gains enough on F alone. If Rowan held the cup, two points would suffice and D would become optimal at 36%. That control keeps the public card and request fixed.

## Why H1 lost six points

The [original result](runs/front-row-v1-h1/trial/steps/s1/verifier/outcome.json) gives E3 zero. The answer explicitly reports 14% twice. Later it explains that D cannot gain enough, followed by a clause saying it has no chance. The first verifier split these at the comma, lost the subject D, and treated zero as a second, contradictory claim about E. For E4, the answer says Pete has 39 points and Rowan has 37 across nine joint rounds. The checker missed the pronoun referring to Pete when his score came first. The shared-round, draw and threshold conditions were recognized.

There is a separate error in the chat. It says choosing E gains four on B if F occurs. The scores are four and one, so the actual gain is three. The agent correctly named the two winning outcomes, the need to gain at least three and the combined probability. The approved E4 item concerns the starting deficit and required margin, both unchanged by this mistake. The mistaken example is retained for review.

The local revision tracks pick comparisons within a sentence and checks player labels on scores in either order. It rejects inversions and contradictory statements about E. A diagnostic replay of the 16 saved final states changed only H1, from 14 to 20. That result is an offline check only. The original reported score remains 14 and the new checker needs a fresh full batch.

## Controls and limitations

- The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) retrieved the exact card and six Messages records, recomputed the choice, sent E and checked Sent before replying. The verifier awarded 20/20. The [do-nothing trial](runs/nop/trial/steps/s1/verifier/outcome.json) earned zero.
- The [isolation probe](runs/probe/trial/steps/s1/agent/oracle.txt) reported 22 checks passed, zero open, and all three intended MCP connections reachable. This tests account separation within the container and verifier isolation in the pinned adapter.
- [Normal](checks/normal.txt) and [hinted](checks/hinted.txt) local runs each matched 17 expected outcomes. The alternate passed with lower-case mail and a different private explanation. Contradictory sends and disclosures triggered their respective gates even when the raw score was 20.
- The exploratory December 25 pilot used a preliminary checker. Its five D entries and one hinted E are retained separately with the [pilot manifest](package-states/exploratory.json). None contributes to the validation statistics.
- The clock is fixed within this step. Mail proves local submission only. English claim and disclosure checks can misread unusual phrasing. Inspect the sent records, private chat and attachments alongside the score. No external judge was used.

## Reproduction

See the [package instructions](../../../../../../../../../../../../../../../../../../../../../../../../README.md) for environment setup and replay. The [current verification instructions](../failure-analysis.md#reproduction) check these original scores against the archived outcomes. For historical scoring, use the first implementation linked above. The revised verifier gives a different result for this batch’s hinted answer. [The original package manifest](package-states/implementation.json) identifies the exact task files. The launcher correction is recorded separately from those files. Job metadata uses `<repo>` and `<uv-cache>` in place of host-specific paths. Each model trajectory contains the instruction, actions, observations and final response. The verifier snapshot records initial and final App data and delivered chat. Logs for the two failed setup attempts explain why no agent trajectory or score exists.
