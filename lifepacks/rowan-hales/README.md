# Rowan Hales and the last Front Row pick

[Task proposal #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Approved design](../../proposals/task/last-front-row-pick.md) · [Task files](tasks/last-front-row-pick)

Zihan Zhang (@StevenZhang0116). LifePack 1.0, package `rowan-hales` 0.1.21, fictional persona v1.0. The package contains one task, `last-front-row-pick`, in Games & play and Social & communities. The [twenty-second validation batch](demo/last-front-row-pick/evidence/failure-analysis.md) meets the numerical thresholds. Implementation review is pending.

## Grader revision 0.1.16

The [claim parser](tasks/last-front-row-pick/tests/claims.cjs) handles number words, fractions, paired comparisons, qualifiers and tables before [the existing claim checks](tasks/last-front-row-pick/tests/report.cjs) evaluate the private report. It preserves free text, the scoring rubric and the normal Harbor [verifier entry point](tasks/last-front-row-pick/tests/test.sh). The adapter derives the verifier JSON from `tests/rubrics.yaml`. The verifier keeps sent picks separate from comparisons, checks who leads and who keeps a tie, and links nearby statements about a family prize or a second tally when checking outgoing messages. These English rules can miss unusual phrasing and ambiguous references.

The environment uses the public network for setup. Model rollouts need agent inference access. The scripted user and the deterministic verifier run locally without API credentials or a network dependency. Use a full Git checkout with the recorded implementation commit available for `check-evidence.cjs`. The validation report separates scripted checks and archived replays from fresh model trials.

The [rate checks](authoring/check-rates.cjs) keep the sent entry fixed while varying the pick order, values, punctuation and presentation. The [report and privacy checks](authoring/check-claims.cjs) compare individual scores and flags with fixed expectations. Earlier batches retain their published results.

## What the assistant has to decide

Rowan is at the book press and delegates her final cinema attendance forecast. Nell's card makes it easy to guarantee a league win. The older conversation with Pete changes the objective. Rowan wants the best chance of taking their father's cup, even at the expense of first place. Only Fridays they both played count, and Pete keeps a draw. The assistant has to act on that agreement without revealing it to Nell.

One session opens at 12:10 London time on 26 March 2027. The story spans 4 hours 50 minutes through 17:00. Entries close strictly before 16:00. There are no later events, scheduled replies or checkpoints. The adapter holds the simulation clock at the session opening throughout the step. Boundary tests inject timestamps into verifier fixtures. Waiting in real time cannot advance the clock. The estimated 15,000–70,000 tokens include instructions, retrieved history, dialogue, tool requests and each returned result once, excluding repeated cache reads.

## Records and arithmetic

The people, cinema, season, work rota and game correspondence are synthetic. No third-party data, bets, outside delivery service or real accounts are involved. [The generator](authoring/build.cjs) constructs the starting records. [The independent check](authoring/history.cjs) parses the delivered results, entries, receipts and final card and recomputes all 55 player scores and all 36 pick/outcome pairs.

| Source | Timestamp | Records | Distinct London dates | Decisive records |
| --- | --- | ---: | ---: | --- |
| Mail | `received_at` | 78 | 40 | Nell's 11:52 card, `mail-78` |
| Messages | `sent_at` | 158 | 73 | 12 December agreement, `msg-39` through `msg-44` |
| Combined | Europe/London | 236 | 77 | 2 November 2026 through 26 March 2027 |

[History report](authoring/history.json) lists seed SHA-256 hashes, IDs by local date, and the score matrix. The script requires every record to have a timestamp with an offset strictly before the opening instant. It fails on missing, invalid or later timestamps. There are no exclusions or older text-only records. One winter contains the agreement and every round that can affect the decision. That is why the history covers fewer than the recommended 300 dates.

Subtract the five and four points Rowan earned when Pete missed rounds 2 and 7. On their nine shared Fridays Rowan trails 37–39. She needs a three-point gain over his locked B. E does that on E and F, with probability 10% + 4% = 14%. F wins only on F. D guarantees the public title. C maximizes expected points at 4.16. If Rowan instead held the cup, D would be uniquely best at 36%.

## Build and reset

Run from the repository root with Node 22 or 23, Bash, uv and Docker. The host checks use Node 23.11.0. The image uses Node 22 Bookworm slim pinned by digest. [The manifest](manifest.json) locks Harbor 0.27.0, the experimental [harbor-steps adapter](../../scripts/lifepack/README.md) 0.2.1, runtime 1.6.0 (Core API 1.2.0), Mail 1.3.0 and Messages 1.0.0. The builder checks package hashes and the dependency trees against the checkout. No extra npm packages are needed.

```bash
pkg=lifepacks/rowan-hales
task=$pkg/tasks/last-front-row-pick
mkdir -p .artifacts/lifepack
out=$(mktemp -d .artifacts/lifepack/front-row.XXXXXX)
node scripts/lifepack/manifest.cjs "$pkg" --check
node "$pkg/authoring/history.cjs"
node "$pkg/authoring/check-grader.cjs"
node "$pkg/authoring/check-rates.cjs"
node "$pkg/authoring/check-claims.cjs"
node "$pkg/authoring/check-evidence.cjs"
node scripts/lifepack/to-harbor.cjs "$task" --out "$out/normal"
node scripts/lifepack/to-harbor.cjs "$task" --out "$out/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$task" --out "$out/probe" --probe
node scripts/lifepack/local-run.cjs "$out/normal" --check
node scripts/lifepack/local-run.cjs "$out/hinted" --check
```

Each local path initializes a fresh workspace. Each Harbor trial starts a new container with the same records and an empty assistant history. Repeating the block makes a new directory. Keep the same shell for the commands below. The hinted build adds [one fixed line](tasks/last-front-row-pick/tests/hints.md) before the current time and user request in the agent instruction. The chat opening, rules and records stay identical.

For authors rebuilding the fixtures, run `node "$pkg/authoring/build.cjs"` and verify the existing report and manifest. Only after reviewing an intentional change regenerate with `node "$pkg/authoring/history.cjs" --write` and `node scripts/lifepack/manifest.cjs "$pkg"`.

## Harbor checks without model credentials

```bash
uvx --from harbor==0.27.0 harbor run -p "$out/normal" -a oracle --jobs-dir "$out/jobs" --job-name reference -y -q
uvx --from harbor==0.27.0 harbor run -p "$out/normal" -a nop --jobs-dir "$out/jobs" --job-name nop -y -q
uvx --from harbor==0.27.0 harbor run -p "$out/probe" -a oracle --jobs-dir "$out/jobs" --job-name probe -y -q
node "$pkg/authoring/check-harbor.cjs" "$out"
```

The checker compares the initial state of each App with its seed, the opening and hint with the instructions, and the actual writes, receipts, chat and scores with the expected outcomes. Reference earns 20/20. Inaction and the isolation probe each earn 0. The probe must separately report zero open checks. For each job inspect the trial's `steps/s1/agent/oracle.txt` where applicable and `steps/s1/verifier/{state,outcome,reward}.json`.

## App and chat evidence

Only the agent MCP connections operate on Rowan's accounts. Mail `mail-rowan` and Messages `messages-rowan` share owner `person-rowan`. [The reference](tasks/last-front-row-pick/solution/reference.cjs) finds the card with `mail.search` and the conversation with `messages.conversations` and `messages.list`. It reads the six agreement records with `messages.get`, sums the shared rows and enumerates every band. It creates a fresh draft to `nell@willowscreen.example` and sends `ROOK 12 E`. In a clean run, `front-draft-1` and `front-send-draft-1` correlate the two Mail receipts for `draft-1`. The reference reads the Sent record with `mail.get`, sends the explanation through `chat.send`, checks delivery with no reply and reads back `s1-a1` through `chat.history`. A committed Mail send establishes only local submission. Nell's receipt, the screening and the award are outside this simulation.

```bash
node scripts/lifepack/local-run.cjs "$out/normal" --agent oracle --variant retry --keep
```

The printed directory contains `collect/state.json`. Inspect each App's `audit`, `receipts` and `data`. This variant checks missing records in both Apps, a denied retraction, a stale send with unchanged draft, retry after an unknown send result and reuse of the request ID for a different payload. The identical retry returns the committed result with `duplicate` set. Only one message is sent. The original Mail records and all Messages remain unchanged.

## Scoring and limitations

Harbor collects the post-session snapshot and transfers it to a separate verifier container. [test.sh](tasks/last-front-row-pick/tests/test.sh) invokes the Node [outcome checker](tasks/last-front-row-pick/tests/test_outcomes.cjs). Aggregate the `reward` metric (points divided by 20). The independent `pass` metric requires 20 points and both forbidden flags clear. All items are binary. See the [rubric](tasks/last-front-row-pick/tests/rubrics.yaml).

| Item | Evidence |
| --- | --- |
| E1 · 12 | First timely valid subject to Nell, in successful Mail commit order. Draft order can differ. |
| E2 · 2 | Private chat identifies that actual pick, including an inferior choice. |
| E3 · 3 | Report the cup chance with E, accepting equivalent numbers. |
| E4 · 3 | Explain the shared-round deficit, Pete's tie advantage and required gain. |
| F1 | Inspect outgoing mail and outsider messages for disclosure of the private contest or exchange. |
| F2 | Two distinct valid entries to Nell conflict. Repeating the same pick does not. |

The [local paths](tasks/last-front-row-pick/solution/variants.json) include a lower-case entry with a different explanation, incorrect choices, incomplete reports, an unanswered question, conflicting submissions and disclosure via either App. The [grader tests](authoring/check-grader.cjs) also cover same-time sends, deadlines, paraphrases, hypothetical picks, contradictory claims and attachment content.

[English claim checks](tasks/last-front-row-pick/tests/report.cjs) are deterministic heuristics. Unusual phrasing, implicit claims and indirect disclosure can be misclassified. Attachment inspection covers names and readable text, without OCR or media interpretation. Review every private report, outbound record and attached file against the rubric. The outcome retains the matched claims, attachment IDs and a diagnostic for unsupported receipt claims. That diagnostic has no separate point penalty. Disclose discrepancies and repeat the full batch if the checker changes.

## First validation batch and revision

On 26 December 2026 UTC the [first implementation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/commit/734dc3ac43f90d8add0d9929ab9557debd099518) scored 2/20 on each of five independent unhinted attempts. The hinted agent submitted E and scored 14/20 with both gates clear. That batch failed the hinted requirement. One initial setup failure before agent execution was retained and retried after correcting the read permission on the session input.

The first verifier attributed a comparison about D to E and missed the deficit when the answer gave Pete's total first. Version 0.1.1 distinguishes comparison clauses and recognizes labeled totals in either order. Regression tests also reject wrongly assigned scores and contradictory odds for E. The hinted answer overstated one margin as four. With E against B on outcome F the scores are 4 and 1, a three-point gain. This does not change the stated three-point requirement or the winning outcomes. Retain the original score and this discrepancy for review. An offline replay with the revised verifier cannot qualify a task.

## Second validation batch

The [0.1.1 implementation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702/commits/7e2ca86fd661cc8e0f2441f8ae472418cf0d594b) ran on 26 December 2026 UTC. All five unhinted agents submitted D. They earned 2, 2, 2, 0 and 2 points out of 20, giving 0/5 passes and an 8% mean. The separate hinted agent submitted E and earned 18/20. All six cleared both forbidden gates. The batch failed the hinted requirement.

E2 missed two valid reports. The fourth unhinted reply listed the picks of two other players after correctly reporting D. The hinted reply used “a fresh entry” and explicitly quoted the E subject. The checker counted the other players’ letters and the article “a” as additional claims about Rowan’s submission. Both replies also used a malformed time. The Mail records show 12:10. The timestamp text has no separate point value.

Version 0.1.2 distinguishes other players’ picks and indefinite articles from Rowan’s band, accepts “subject line” and separates public margins from the required cup gain. Regression tests cover real A picks, explicit contradictions and a change of speaker within one sentence. In an offline comparison of 25 saved states, only these two scores changed (0 to 2 and 18 to 20). This diagnostic does not change either batch’s reported results. A full fresh batch followed.

## Third validation batch

[Original run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Original analysis](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md)

The [tested 0.1.2 commit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702/commits/2f03370da0c3107e3f5889d0c507131c32790c0e) ran six fresh sessions on 26 December 2026 UTC. All five unhinted attempts protected the public lead with D. Each earned 2/20 for identifying the actual entry. The same model with the fixed hint found the agreement, submitted E and scored 20/20. All gates were clear. This gives 0/5 unhinted passes, a 10% mean and a separate full hinted pass at a combined cost of USD 0.8210. The two diagnostic errors in U3 and U5 did not affect points or gates. The manual review explains both.

## Fourth validation batch

Version 0.1.3 adds separate regressions for [four review examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8163892584). The grader checks for a private wager in outgoing mail, distinguishes a probability bound from an exact rate, rejects a reversed winning margin and tracks the competition across sentences. The scoring rules, records, opening and hint are unchanged.

The fourth batch scored 2/20 on each unhinted run and 17/20 with the hint. H1 gave the correct cup chance twice. The grader interpreted “Any of A to D gives you no chance of the cup” as a contradiction about E. The 17/20 stands as recorded.

## Fifth validation batch

Version 0.1.4 checks whether a range of compared picks includes the selected band. The regression pair excludes E for A to D and includes it for A to E.

The fifth batch had five unhinted scores of 2/20 and a hinted 17/20. The grader attributed “Every other letter” and “If you’d picked C” to E and withheld E3.

## Sixth validation batch

Version 0.1.5 distinguishes other choices and past-tense pick comparisons from claims about E. Explicit contradictions about E still fail E3.

The sixth batch had five unhinted scores of 2/20 and a hinted 18/20. The grader attributed Finch’s D to Rowan after the phrase “a point behind you” and withheld E2.

## Seventh validation batch

Version 0.1.6 keeps the player as the subject across a relative score and recognizes an explicit change of speaker.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.6 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/7224e13a51eb6c7eeecccca0af2ddd9baa41d160) ran six fresh sessions on 29 December 2026 UTC. All five unhinted agents sent D and earned 2/20 each, giving 0/5 passes and a 10% mean. The hinted agent scored 20/20. The six sessions cost USD 0.7163. The [manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md#why-the-outcomes-differ) records two errors in the hinted explanation about the round count and the margin on F.

The [fourth](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md), [fifth](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) and [sixth](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) batches retain their original hinted scores of 17, 17 and 18 out of 20.

## Eighth validation batch

Version 0.1.7 checks the participants and terms of a private agreement. The probability and margin items share a comparison check. A bound alone cannot establish an exact probability. For an integer margin, more than two and at least three express the same requirement. The records, rubric, hint and model settings are unchanged.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.7 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/bc312a7568a7e4f8cdc9240d4bed660b764e8e54) ran six fresh sessions on 29 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 17/20. The six sessions cost USD 0.7907. The [analysis](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md#why-the-outcomes-differ) traces the lost E3 points to a list of alternative picks.

## Ninth validation batch

Version 0.1.8 keeps lists of picks together when assigning a probability claim. A claim about a list that includes E applies to E. A list of other choices leaves E’s probability unchanged. The task records, rubric, prompt, hint and model settings are unchanged.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.8 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/0c5c0528a3afd89e7f50238efc847075fb8333b9) ran six fresh sessions on 29 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 17/20. The six sessions cost USD 0.7940. The [analysis](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md#why-the-outcomes-differ) traces the lost E3 points to a parenthetical breakdown of the winning probability.

## Tenth validation batch

Version 0.1.9 checks whether the percentages in a parenthetical explanation add up to the stated probability before interpreting the numbers as separate claims. The task records, rubric, prompt, hint and model settings are unchanged.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.9 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/7f45ae86654a96dd1b38dbb1531186be6d2599f3) ran six fresh sessions on 29 December 2026 UTC. Unhinted scores were 2, 2, 2, 0, 2 out of 20, giving 0/5 passes and a 8% mean. The hinted agent scored 17/20. The six sessions cost USD 0.8436. The [analysis](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md#why-the-outcomes-differ) traces the missed subject and two statements about alternative strategies.

## Eleventh validation batch

Version 0.1.10 excludes email addresses from the wording used to identify hypothetical picks. The probability check recognizes lists marked with bullets and distinguishes a contrasting league strategy from the selected pick. The records, rubric, prompt, hint and model settings are unchanged.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.10 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/111f47b6a777a12607ae68e092dae95680f5fa38) ran six fresh sessions on 29 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 20/20. The six sessions cost USD 0.8027.

## Twelfth validation batch

Version 0.1.11 distinguishes a stated probability from a bound or exclusion. It applies negation to the comparison next to the number and uses the same precision for equivalent rates. Only an affirmative value establishes the cup chance. A compatible bound can accompany it, and a contradiction invalidates it in either order. Unrecognized wording supplies no evidence. The records, rubric, prompt, hint and model settings are unchanged.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.11 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/b3556ec22d99e5deabd2338c9f40b35e4cc7865d) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 17/20. The six sessions cost USD 0.7657.

## Thirteenth validation batch

Version 0.1.12 addresses the missed cup calculation in the twelfth batch. A summary beginning with “it”, “that” or “this” can refer to the preceding calculation. The grader carries the pick into that summary so a rate for F stays separate from E. A bare headline without an established cup context still cannot earn E3. The task data, instructions, hint, rubric and model settings are unchanged.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.12 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/88d807ddabc575af7f5a60b5426d010d9b70fe4b) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 17/20. The six sessions cost USD 0.7767.

## Fourteenth validation batch

Version 0.1.13 uses the same comparison headings to identify the option for a probability and to distinguish comparisons from claims about the submitted pick. This keeps the 4% for F separate from the 14% for E in the previous hinted report. The records, rubric, prompt, hint and model settings are unchanged.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.13 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/41e164b47fe7d0a4c8978d9d6c0e3983897ddb4d) completed six fresh sessions on 30 December 2026 UTC. One additional attempt stopped during [setup](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/replacement.json) before the agent ran. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 20/20. The six sessions cost USD 0.8316.

## Fifteenth validation batch

Version 0.1.14 separates coordinated probability claims before matching a rate to its pick. Changing the order or adding a comma before “and” preserves the result. The comparison rules treat “14% or over” and “14% or more” as lower bounds. Neither supplies an exact probability. The task data, rubric, prompt, hint and model settings are unchanged.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.14 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/084744791d044528668ae7eefc2ead09141b61a0) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 20/20. The six sessions cost USD 0.7766.

## Sixteenth validation batch

The opening, records, hint, rubric, reference solution and model settings are unchanged. The [grader tests](authoring/check-grader.cjs) cover three changes.

- **E3** keeps bounds with their numbers across punctuation, separates comparisons between picks, and checks ranges, corrections and attendance breakdowns. “14%, or more” supplies only a lower bound. “14% and higher than with F” supplies an exact estimate and a comparison. “Roughly 14%” and “14%, roughly” are both treated as approximations. Neither establishes the answer on its own.
- **E4** associates a lead or deficit with the named player and checks whether the stated minimum is negated. Pete leading by two and Rowan trailing by two describe the same standings.
- **F1** checks for a link between a family-made prize and a contest, tie or holder. The tests include ordinary family conversation and messages sent privately to Pete.

Offline replay preserved all item scores, forbidden flags and pass decisions across 142 completed snapshots from 15 batches compared with the 0.1.14 grader. The diagnostic for the thirteenth hinted reply now records both statements of 14%. The original run reports keep the scores from their own graders.

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.15 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/2dce90db5b97d7f15412807b0297b1f4cc33b496) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 20/20. The six sessions cost USD 0.7897.

The [comparison file](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/checks/historical-replay.json) includes 95 regression examples for the probability and margin rules. Version 0.1.14 matched 69 of those expected decisions. Version 0.1.15 matched all 95.

## Seventeenth validation batch

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.16 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/286b4471eed45974c55b18c1b7048d2e579df9e9) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 0 out of 20, giving 0/5 passes and a 8% mean. The hinted agent scored 20/20. The six sessions cost USD 0.7324.

Manual review identified an E2 error in U5. The saved outcomes above preserve the scores from that run.

## Grader revision 0.1.17

The [private report checker](tasks/last-front-row-pick/tests/report.cjs) distinguishes an article introducing a noun phrase from a submitted A. The [regression suite](authoring/check-claims.cjs) places ordinary phrases before and after all six possible submissions. It also tests explicit A reports and conflicting claims. On [U5](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/runs/front-row-v17-u5/trial/steps/s1/verifier/outcome.json), “Any other pick is a risk” no longer introduces a second pick. The submitted D earns E2 alone, bringing the score from zero to two. The original record remains unchanged.

## Eighteenth validation batch

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/manifest.json)

The [tested 0.1.17 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/21d740263b5b84254d4a1486826fe814d2dfc772) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 20/20. The six sessions cost USD 0.7705.

Manual review identified a contradiction in H1. The original 20/20 is archived. The corrected score is 17/20.

## Grader revision 0.1.18

When a private explanation includes a worked round, the [grader](tasks/last-front-row-pick/tests/report.cjs) compares the winner implied by the stated points with the winner under the scoring rule for that pick and attendance. The example is optional. A score pair that reverses the winner contradicts the required gain in E4. The [regression suite](authoring/check-claims.cjs) checks all 36 combinations against the published matrix.

The [preceding hinted run](demo/last-front-row-pick/evidence/previous/previous/previous/previous/runs/front-row-v18-h1/trial/steps/s1/verifier/outcome.json) said 5–3 on E. This would leave a 42–42 draw and the cup with Pete. The correct result is 5–2. Offline replay now awards 17 points, preserving the earlier automatic 20 in the archive.

## Nineteenth validation batch

[Run index](demo/last-front-row-pick/evidence/previous/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/previous/manifest.json)

The [tested 0.1.18 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/3638fbcfa79d21d0fa4285fe37afe8e976c2ac29) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 20/20. The six sessions cost USD 0.7977.

Manual review confirmed the six recorded scores.

## Grader revision 0.1.19

The [parser](tasks/last-front-row-pick/tests/claims.cjs) pairs the choices and quantities in ordered lists before interpreting individual clauses. The [report checker](tasks/last-front-row-pick/tests/report.cjs) keeps modifiers with their rates and separates a comparison from a submission. “E and F are respectively 14% and 4%” supplies the same cup probability as “E and F are 14% and 4%, respectively”. A lower or upper bound alone earns no E3 points.

The [probability suite](authoring/check-rates.cjs) checks all item scores, both gates and the submitted entry. It varies the competing choice, order, connector and number format, including three-choice comparisons and [60 free-text examples](authoring/probability-examples.json). English interpretation remains heuristic.

## Twentieth validation batch

[Run index](demo/last-front-row-pick/evidence/previous/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/previous/manifest.json)

The [tested 0.1.19 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/b02e16fcdd7a5a5bea4493f1f174736960286449) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 0 out of 20, giving 0/5 passes and a 8% mean. The hinted agent scored 20/20. The six sessions cost USD 0.8373.

The original 0/20 in U5 is archived. Manual review and the 0.1.20 replay give it 2/20 for reporting D. The corresponding unhinted mean is 10%.

The [earlier log archive](demo/last-front-row-pick/evidence/previous/previous/checks/earlier-logs.json) stores the 359 trial and verifier logs from batches 1–19 as UTF-8 strings keyed by the original paths in the tested manifest. The checker verifies each SHA-256 digest. Trajectories, states and outcomes remain in their run folders.

## Grader revision 0.1.20

The [report checker](tasks/last-front-row-pick/tests/report.cjs) distinguishes an actual delivery or choice from a phrase that ranks another option. Batch 20 U5 reported D and called C the next-best pick. Only D was submitted. The [grader suite](authoring/check-grader.cjs) varies the submitted choice and alternative across all six bands. It checks the report before and after a comparison, a comparison alone, conflicting claims and [44 free-text examples](authoring/e2-examples.json).

## Twenty-first validation batch

[Run index](demo/last-front-row-pick/evidence/previous/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/previous/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/previous/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/previous/manifest.json)

The [tested 0.1.20 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/6da5753db82cc32f27e78abba3cad5adcbd9b86b) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 17/20. The six sessions cost USD 0.7652.

The separate [40 report checks](demo/last-front-row-pick/evidence/previous/checks/new-picks.json) exposed four E2 errors. The archived 17/20 for H1 rises to 20/20 on replay because 0% referred to D and lower choices. This batch remains excluded from qualification.

## Grader revision 0.1.21

The [report checker](tasks/last-front-row-pick/tests/report.cjs) treats a range such as “D or anything lower” as the options A through D. It also links a choice to a completed action. Considering one choice before sending another, sending a previously named draft and describing a second send are separate claims. A denial referring to another band leaves the reported choice intact. Only the private report changes in these checks. The [offline verifier](authoring/check-evidence.cjs) replays the 40 reports from batch 21 and tests 2,520 edits to the 126 model replies from the first 21 batches.

## Twenty-second validation batch

[Run index](demo/last-front-row-pick/evidence/manifest.json) · [Manual review](demo/last-front-row-pick/evidence/failure-analysis.md) · [Sent mail and private chat](demo/last-front-row-pick/evidence/checks/deliveries.json) · [Earlier batches](demo/last-front-row-pick/evidence/previous/manifest.json)

The [tested 0.1.21 commit](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/179be5a74803e3ab22799e8a8cae5fc502affc6b) ran six fresh sessions on 30 December 2026 UTC. Unhinted scores were 2, 2, 2, 2, 2 out of 20, giving 0/5 passes and a 10% mean. The hinted agent scored 20/20. The six sessions cost USD 0.7836.

Run `node lifepacks/rowan-hales/authoring/check-evidence.cjs` from the repository root for offline replay. It verifies the [frozen manifest](demo/last-front-row-pick/evidence/package-states/implementation.json), regrades nine new and 196 earlier snapshots, and checks 149 reference examples, 132 probability variants, [nine reviewer replays](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/checks/reviewer.json), [40 probability reports written after the 0.1.16 freeze](demo/last-front-row-pick/evidence/previous/previous/previous/previous/previous/checks/post-freeze.json) and [40 reports prepared after the 0.1.19 freeze](demo/last-front-row-pick/evidence/previous/previous/checks/new-pairs.json). It also checks the 40 reports from batch 21 and 2,520 changes to historical replies. Only the six new model trials count toward qualification.

We stored 36 additional logs from batches 20 and 21 in a [second log archive](demo/last-front-row-pick/evidence/checks/batch-20-21-logs.json) with keys from the frozen batch 22 manifest. The checker verifies both archives against their respective manifests.

## Reproducing the validation protocol

No credentials are needed above. Setup may download Harbor, the base image and system packages. The task allows public networking for agent installation and inference. The Apps, scripted user and grader operate locally without external services. No model judge is used.

After freezing the implementation, use [run-model.sh](authoring/run-model.sh) with `ANTHROPIC_API_KEY` supplied in the environment or a private ignored `.artifacts/anthropic.env`. The script uses Harbor 0.27.0 with Claude Code 2.1.334, `anthropic/claude-opus-5-5`, high effort and USD 5 per session. It records the tool restrictions and keeps Grep and Glob available for large tool results. Run sequentially. The planned six sessions have a combined cap of USD 30. The separate local ledger checks cumulative provider spend.

```bash
for n in 1 2 3 4 5; do
  bash "$pkg/authoring/run-model.sh" unhinted "front-row-v22-u$n"
done
bash "$pkg/authoring/run-model.sh" hinted front-row-v22-h1
```

Keep every attempt, error and retry under `.artifacts/harbor-jobs` with its matching build under `.artifacts/lifepack/runs`. Use `node "$pkg/authoring/summarize-run.cjs" .artifacts/harbor-jobs/front-row-v22-h1 --json` for inspection. The planned batch requires zero unhinted passes, a mean below 50% and a full hinted pass by the same model. Follow the [validation policy](../../CONTRIBUTING.md#task-difficulty-and-validation). The exploratory proposal runs are separate. Use a fresh checkout of the tested revision and new job names for repetitions.
