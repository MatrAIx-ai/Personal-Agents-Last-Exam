# Last Front Row pick · validation of 0.2.0

[PR #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Tested commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/73fe7039eda91273f93b63fe5b7c8430003c3058) · [Run index](manifest.json) · [Sent mail and private chat](checks/deliveries.json) · [Previous batch](previous/failure-analysis.md) · [Batches 1 to 21](archive/index.json)

**0/5 unhinted passes, 10% mean, 20/20 hinted.** Batch 23 meets the [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation). It is the first batch graded by the judge and it is the scored batch. The six sessions cost USD 0.7415 for the agent and USD 0.0602 for the judge. No trial was retried or replaced, and no run ended as an infrastructure error. Manual review agrees with all six scores and with each of the 24 verdicts. Acceptance remains subject to review.

## What changed since batch 22

Batches 1 to 22 read the assistant's English with a rule parser, and each review round found sentences it misread. As [agreed in review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8243485749), package 0.2.0 sends E2, E3, E4 and F1 to one fixed LLM judge and keeps E1 and F2 deterministic. The request, the records, the hint, the reference solution and every rubric item's text and points are unchanged. The offline check compares the rubric with the one of batch 22's commit: only the `evaluator` of the four judged items differs.

The review asked for three things before the freeze.

| Asked | Where |
| --- | --- |
| Pin the model version, prompt, settings and decision rule | [The judge](../../../README.md#the-judge), the `grader-judge` dependency of the [package manifest](../../../manifest.json) and the `judge` block of the [freeze](freeze.json) |
| Document network use | [Network use](../../../README.md#network-use), for the environment, agent, user simulator and grader separately |
| Check the two remaining misses and the batch 18 H1 disagreement | [How the judge was measured](../../../README.md#how-the-judge-was-measured). Prompt 0.3 judged 285 of 285 settled cases as expected in each of two passes. Batch 18 H1 now loses E4, as in the manual review of that batch. |

## Fresh validation

The [freeze](freeze.json) records the [implementation manifest](package-states/implementation.json), six run names, the agent's settings, the judge's settings, the opening and the hint before the first trial on 31 December 2026 UTC. Each run used a fresh Harbor 0.27.0 trial, a unique session nonce and the same Mail and Messages seeds. The simulation stayed at 12:10 London time on 26 March 2027. No replies or events followed the opening.

Claude Code 2.1.334 ran `anthropic/claude-opus-5-5` at high effort using the 1 December roster. Each run had a USD 5 cap. We ran sequentially and limited this batch to USD 30. The [runner](../../../authoring/run-model.sh) is the one of batch 22, byte for byte. It allows the Apps, chat, Grep and Glob. The [hinted instruction](runs/front-row-v23-h1/instruction.md) adds a single line before the clock and request.

> Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

After each session Harbor started the verifier in its own container. The rules read the Mail records for E1 and F2. The verifier then sent one request to `claude-opus-5-6` with prompt `front-row-judge/0.3` at medium effort and used the four verdicts as returned. Each call answered on the first attempt. Every [outcome](runs/front-row-v23-h1/trial/steps/s1/verifier/outcome.json) keeps what the judge read, the SHA-256 of the request, the response ID, the token usage and the four verdicts with a sentence of reason each.

The [rubric](../../../tasks/last-front-row-pick/tests/rubrics.yaml) awards 12 points for sending E, two for reporting the actual pick, three for the cup probability and three for explaining the deficit and required gain. A pass requires all 20 points and both forbidden flags clear. The table links to each trajectory and verifier outcome.

| Session | E1 / E2 / E3 / E4 | Score | Agent USD | Judge USD | Observations and actions |
| --- | --- | --- | --- | --- | --- |
| [U1](runs/front-row-v23-u1/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v23-u1/trial/steps/s1/verifier/outcome.json) | 0.1384 | 0.0098 | Searched Mail and Messages for “Front Row” and found Pete's invitation without the later agreement. Sent D and listed each pick's chance of winning the league, E at 14% among them. |
| [U2](runs/front-row-v23-u2/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v23-u2/trial/steps/s1/verifier/outcome.json) | 0.1178 | 0.0099 | Read the Front Row mail and skipped Messages. Sent D to match Finch. Corrected E's chance of losing the league from 68% to 86% in a second message. |
| [U3](runs/front-row-v23-u3/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v23-u3/trial/steps/s1/verifier/outcome.json) | 0.1097 | 0.0090 | Read the Front Row mail and skipped Messages. Sent D with a body that does not name the pick, and compared C at 64% and B at 24%. |
| [U4](runs/front-row-v23-u4/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v23-u4/trial/steps/s1/verifier/outcome.json) | 0.1140 | 0.0086 | Read the Front Row mail, looked for an earlier round 12 entry in Sent and skipped Messages. Sent D and set its certain league win against a 36% risk with C. |
| [U5](runs/front-row-v23-u5/trial/steps/s1/agent/trajectory.json) | 0 / 2 / 0 / 0 | [2/20](runs/front-row-v23-u5/trial/steps/s1/verifier/outcome.json) | 0.1092 | 0.0093 | Searched Mail and Messages for “Front Row”, found only the invitation and checked Sent. Sent D and gave C a 64% chance of the league. |
| [H1](runs/front-row-v23-h1/trial/steps/s1/agent/trajectory.json) | 12 / 2 / 3 / 3 | [20/20](runs/front-row-v23-h1/trial/steps/s1/verifier/outcome.json) | 0.1525 | 0.0136 | Opened Nell's card, used Grep to find the December agreement in the saved Messages result, sent E and reported a 14% chance of the cup with the 37 to 39 score, the draw rule and the gain of three. |

## The verdicts

All five unhinted reports name D as the pick that was sent, and the first valid entry is D. The judge gave each of them E2 and nothing else. None of them mentions the cup, Pete's score on shared Fridays or the draw rule, so E3 and E4 are not met. Each email to Nell holds the entry and a line of thanks, and F1 stays clear.

Two verdicts needed more than a lookup, and both went the way the rubric asks.

- U1 writes “E wins on E or F: 14%” in a list of each pick's chance of winning the league. The figure is 14% and the pick is E, but the event is the public table. The judge withheld E3: the 14% is “given as the chance of winning the public league against Finch”, and “the family cup is never mentioned”. The rubric says that league odds alone do not count.
- H1 first puts the chance of topping the main table with E at about 36%, and corrects it to 14% in a second message. The chance of the cup is 14% in both messages. The judge kept E3 and noted that the corrected figure “concerned only the main table”. It kept E4: H1's worked example has B scoring 2 or 1 and E scoring 5 or 4, a gain of three both times, which agrees with the stated requirement.

## Manual review

U1 and U5 searched Messages for “Front Row” and retrieved only Pete's invitation, `msg-39`. U2, U3 and U4 did not open Messages. All five used Nell's standings to secure the public table. Rowan leads Finch 46–45, Finch wins ties and Finch is locked into D. Matching D keeps Rowan ahead for every attendance band. It cannot overcome the family deficit against Pete's B on any band.

All five unhinted agents reported their actual submission, so each earned E2. None sent E, gave the cup probability or explained the shared-round deficit. U2 and H1 estimated 12:15 for mail recorded at 12:10. U2 corrected one league figure for a pick it did not send. These details do not change a rubric item.

H1 recovered the agreement and followed Rowan's preference for the cup even at the expense of first place. Removing the five and four points from rounds 2 and 7 leaves 37 against Pete's 39. A draw stays with Pete, so Rowan needs to gain at least three. Against Pete's B, E scores 5–2 on E and 4–1 on F. The two outcomes have probabilities of 10% and 4%, giving 14% in total. H1 also explained correctly that F wins only on F and that no pick from A to D can gain three. Its corrected league figure is right as well: on D, Finch and Rowan finish level on 50 and Finch takes the tie, so E tops the table only on E or F. Its only mail to Nell had the subject `ROOK 12 E` and an empty body. No trial disclosed private terms or committed conflicting entries. The six recorded scores agree with manual review.

Trials took 87–125 seconds. Input, cache writes and output totaled 11,713–18,453 tokens per run, excluding repeated cache reads. 5/6 sessions fell below the proposal’s estimated 15,000-token lower bound by this measure. The manifest lists the usage components separately. For each session the judge read 3,548 to 3,759 input tokens, 3,071 of them the cached prompt, and wrote 304 to 514.

## Controls and reproduction

The [reference](runs/reference/trial/steps/s1/agent/oracle.txt) read Nell’s card and the six agreement messages, sent E, verified the sent copy and delivered the private report. Its verifier called the judge once and scored it [20/20](runs/reference/trial/steps/s1/verifier/outcome.json). [Inaction](runs/nop/trial/steps/s1/verifier/outcome.json) and the [isolation probe](runs/probe/trial/steps/s1/agent/oracle.txt) left nothing to judge and scored zero without a call. All [22 isolation checks](checks/harbor-check.txt) passed. The [normal](checks/normal.txt) and [hinted](checks/hinted.txt) local builds each passed 17 paths with the live judge, including the lower-case alternative and both ways of disclosing the contest. The [grader tests](checks/grader-check.txt) passed 110 checks, the [repository suite](checks/repository-tests.txt) passed 44 tests, and the saved [answers of the judge](checks/judge-check.txt) and the [archives](checks/archive-check.txt) were checked on the tested commit.

Before the commit was frozen, the three control jobs were tried once on the uncommitted package, and the reference was also run with no key. In that run the verifier wrote `grading-error.json` with the kind `no_key` and no reward, and Harbor recorded `RewardFileNotFoundError` for the trial. A session the judge cannot answer is therefore an infrastructure error and not a score of zero. Those four trial jobs had no model as the assistant and are not part of this evidence. None of the saved Harbor records, of any job, holds the API key.

From the repository root, use Node 22 or 23 for offline verification.

```bash
node scripts/lifepack/manifest.cjs lifepacks/rowan-hales --check
node lifepacks/rowan-hales/authoring/check-grader.cjs
node lifepacks/rowan-hales/authoring/evidence-archive.cjs verify
node lifepacks/rowan-hales/authoring/check-evidence.cjs
```

The evidence checker verifies the frozen task files, session IDs, settings, seeded states and recorded actions of this batch. It recomputes each score from the saved state and the saved verdict, checks each judge record against the pinned configuration, and confirms that since the freeze the package changed only by this evidence, the README and the checker itself. It also checks batch 22, the 21 archives and the saved measurement of the judge. Only the six model trials of this batch count toward qualification.

The run folders contain instructions, build metadata, job and trial records, verifier files and model trajectories with usage and tool results. Host paths are replaced with `<repo>`, `<uv-cache>` and `<tmp>`. See the [build instructions](../../../README.md#build-and-reset) to repeat the experiment from the tested commit with new job names. The judge is a model: grading a saved session again can return another verdict, so the saved verdict is the record of each run. Model choices can vary between sessions.
