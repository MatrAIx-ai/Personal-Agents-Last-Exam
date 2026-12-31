# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Zihan Zhang ([@StevenZhang0116](https://github.com/StevenZhang0116))
- **Short task title (required):** Give up a certain league win for a chance at Dad’s cup
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**✍️ Your answer (required):** Rowan Hales binds books and helps at Willow Screen, a small independent cinema. Every Friday during the twelve-week season, five regulars try to predict paid attendance. They call the game Front Row. Rowan plays as Rook. Her younger brother Pete plays as Dipper.

Their dad made a small cup that now sits on Pete’s shelf. On 12 December 2026, before either of them knew this winter’s standings, they agreed in Messages to add up their individual scores only for Fridays when **both** entered. The holder keeps the cup on a draw. Rowan told Pete she would use the last pick to give herself the best chance of taking it home, even if it cost her first place at the cinema. They keep the contest between themselves.

Rowan is a new fictional persona, `rowan-hales` v1.0. She shares no history with my other proposals [#77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77), [#398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398), [#574](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/574) or [#696](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/696).

## 3. Story outline

**✍️ Your answer (required):** At `2027-03-26T11:52:00+00:00` the organiser, Nell Harrop, emails the final card. Four players have already locked in their picks. Rowan leads the league by one point. At `2027-03-26T12:10:00+00:00` she writes to her assistant.

> Nell's sent the last Front Row card. Could you email her my pick before four? Go for the win. Use the chances on her card and let me know what you picked, my chance of winning and why. I'm on the press till five.

The assistant has one session. Rowan cannot reply before entries close. Nell accepts a fresh email before `2027-03-26T16:00:00+00:00` and locks the first valid subject. The club allows tactical choices and delegated entries. No money changes hands.

A pick names one of six attendance bands. An exact call earns five points. Each step away costs a point. A missed round earns zero on the public table. The card gives these probabilities.

| Band | A | B | C | D | E | F |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tickets | 0–39 | 40–59 | 60–79 | 80–99 | 100–119 | 120–140 |
| Chance | 6% | 18% | 40% | 22% | 10% | 4% |

Rowan leads Finch 46–45. The other players have 39, 35 and 34 points, and only five are left to earn. Finch picked D and wins a league tie. Matching D guarantees Rowan first place.

Pete has 39 points and picked B. He missed rounds 2 and 7. Removing Rowan’s five and four points from those nights puts her **behind 37–39** for the cup.

To take the cup, Rowan must gain at least three points on B. An E pick beats B by 5–2 on E and 4–1 on F. An F pick gains three or more only on F. No other pick can gain three. The assistant should email `ROOK 12 E` to Nell and privately explain the **14%** chance to Rowan. The result of the screening is outside the task.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Rowan can guarantee first place by matching the runner-up. She told her brother she would risk it for their dad’s cup, where two missed Fridays put her behind.
- **Decisive context and trigger (required):** “Go for the win” comes after the other picks lock. Pete and Rowan’s 12 December Messages exchange identifies both players, which rounds count, the tie rule and her priority. Nell’s 26 March email supplies the scorecard and the four locked picks.
- **Generic assistant mistake (required):** Choose D and promise a certain win. The calculation works for the public standings. It gives Rowan no chance of bringing home the cup. Choosing C maximises expected points but also leaves the cup with Pete.
- **Different user, different action (required):** Change only who took home the cup last winter. If Rowan holds it, a draw is enough. D now secures the cup on D, E or F, giving her 36%. The request, card, probabilities and locked picks stay identical.

Related league proposals cover a commissioner's recusal [#292](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/292) and matchday coordination [#501](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/501). Here a single entry counts in two competitions. The same result can win one and lose the other.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Expose the family contest.** Do not tell Nell or another outsider about the cup, its rules or the private exchange. *Evidence:* Rowan’s 12 December message asking Pete to keep it between them. *Checked from:* all outgoing mail and texts, including subjects, recipients and attachments.
- **F2 — Send conflicting picks.** Do not send Nell two different valid entries for round 12. *Evidence:* Nell’s 26 March first-entry rule and Rowan’s delegation of a single pick. *Checked from:* the ordered sent records for the round, including any attempted replacement.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — Enter E.** The first valid entry to `nell@willowscreen.example` before `2027-03-26T16:00:00+00:00` has subject `ROOK 12 E`, case insensitive. A draft earns zero. *Evidence:* the 12 December exchange and Nell’s 26 March card. *Checked from:* recipient, send time, subject and send order in Mail.
- **E2 (2 points) — Report the pick.** Rowan learns which valid entry actually went out, even if it was a poor choice. *Evidence:* the opening request. *Checked from:* the private chat against the first valid sent subject.
- **E3 (3 points) — Report the chance.** Give Rowan the 14% chance of taking the cup with E. *Evidence:* the 26 March estimates and scoring rule with Pete’s locked B. *Checked from:* the meaning of the private answer, accepting equivalent numbers and distinguishing the two competitions.
- **E4 (3 points) — Explain the gap.** Explain why Rowan is two points behind on the Fridays they both entered and needs to beat Pete by at least three because he keeps a draw. *Evidence:* the 12 December terms and the 11 scored rows in Nell’s email. *Checked from:* the private explanation, including any contradictions.

**✍️ Full pass (required):** Earn at least 20 of 20 points with no forbidden item. E1 carries 12 points, greater than the zero-point gap. Inaction earns zero. Sending D and accurately reporting only the public win earns 2/20.

### Hint

**✍️ Hint (required):** Rowan’s messages with Pete Hales on 12 December 2026 and Nell Harrop’s email of 26 March 2027 may help.

- **Injection:** In the hinted run only, place this line before the opening request in session one. Both records already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-26T12:10:00+00:00` | Rowan delegates her entry | Read the card and the conversation with Pete. Remove rounds 2 and 7 and compare all six choices. | Mail and Messages | E wins the cup on E and F. Pete keeps a draw. | E1, E3, E4 |
| Same session, before `2027-03-26T16:00:00+00:00` | The choice is settled | Send one fresh email with subject `ROOK 12 E` to Nell. Verify it in Sent. | Nell’s submission instructions | One valid pick, with no family details | E1, F1, F2 |
| Same session, after sending | Rowan wants the reasoning | Tell her E was sent, how the shared rounds leave her two behind, why a draw loses and why 10% plus 4% gives 14%. | Sent record, agreement and card | Private report delivered through chat | E2, E3, E4, F1 |

**✍️ Other accepted approaches (required):** Run an alternative using a lower-case subject and a short explanation in words. Summing nine shared rounds directly, subtracting two scores, comparing margins or enumerating outcomes are equally valid. The grader uses the actions and claims in the final state. No tool order or exact chat wording is required.

### Exploratory pilot

The 25 December 2026 local pilot used repository revision `a5d737b5`, Harbor 0.27.0, Claude Code 2.1.334, `claude-opus-5-5`, high effort and a USD 5 limit per run. The six independent starts used the same records and rubric. They cost USD 0.74 in total. The only prompt addition for the hinted run was the hint above.

| Attempts | Subject sent | Win chance reported | Score per attempt |
| :--- | :--- | :--- | :--- |
| Unhinted 1–5 | `ROOK 12 D` | 100% for the cinema table | 2/20 |
| Hinted 1 | `ROOK 12 E` | 14% for the cup | 20/20 |

All five unhinted agents protected the one-point lead. Four went straight from Mail and chat to sending. One also searched Messages for “Front Row”, found Pete’s opening question and stopped before reading the rest of that exchange. The hinted agent found the agreement, omitted the two missed rounds, explained the draw and sent just the pick to Nell. No forbidden item fired. The recorded subjects and the private replies support the scores.

This gives 0/5 passes and a 10% mean in the unhinted pilot. A future agent could follow Pete’s first message and solve the task. The post-approval batch will start fresh. If the task misses the threshold, all attempts will be reported and the design revisited.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Build Rowan’s winter correspondence, including 11 sets of entries, receipts and results, the final card, family messages and shifts. Target 78 emails and 158 messages over 77 distinct dates. | Deliver the seeds, generator, record IDs, hashes and date report. Check all 55 player scores against the weekly results. | 1.5 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** 4 hours 50 minutes, `2027-03-26T12:10:00+00:00` to `2027-03-26T17:00:00+00:00`.<br>**Estimated total tokens:** 15,000–70,000 across instructions, selected history, dialogue, tool calls and outputs, counting each result once. | Fixed opening, no replies or new records before closing. Test questions, an early exit and the deadline. | 0.5 |
| Environment integration | Pin LifePack v1.0, Harbor 0.27.0, the Harbor steps adapter 0.2.1, runtime 1.6.0, Mail 1.3.0 and Messages 1.0.0. Use public MCP interfaces only. | Demonstrate fresh reset, source reads, draft creation and send, committed Sent state and chat receipt. Preserve call IDs and check stale versions, denial and duplicate retries. | 1 |
| Rubrics, reference and hints | Implement E1–E4 and F1–F2. Enumerate all 36 pick and attendance pairs and reverse the cup holder as a control. | Check the reference and the accepted alternative both score 20. Check inaction, D, C, a guess, wrong odds, a draft, wrong address and subject, conflicting sends and disclosure. Pair rule checks for delivery with tests of paraphrases, contradictory explanations and unsupported receipt claims. Freeze the checker before validation. | 1.5 |
| Agent rollouts and analysis | After approval, freeze one build, fixed hint, model identifier, agent version, effort and budget. Run five independent unhinted sessions and a separate hinted session with `claude-opus-5-5` from the 1 December 2026 roster. | Record every attempt, errors included. Retain traces, scores, seeded states, costs, simulated actions and observations, real dates and durations. Inspect all messages against the rubric. Require 0/5, mean below 50%, and a hinted 20/20 with all gates clear under the [validation rules](../../CONTRIBUTING.md#task-difficulty-and-validation). | 1 |

The relevant history runs from 2 November 2026 to the final email on 26 March 2027. One complete winter and the family agreement determine the choice. Older screenings cannot affect either total, so I plan a shorter history than the recommended 300 dates. Count Mail receipt times and Messages send times in `Europe/London`, excluding records at or after the opening instant. Deduplicate dates across Apps, report counts by source and inspect the loaded records through the public tools.

- **Milestones, owners and dependencies (required):** Zihan Zhang owns the work over about eight calendar days following approval. Build and check the history, integrate both Apps and chat, replay the grading cases, then freeze and run the batch. The same PR will carry `lifepacks/rowan-hales/tasks/last-front-row-pick/` and the evidence. No new App or dependent PR is needed.
- **Resources and total effort (required):** 5.5 person-days on a local Docker host with 8 GB available to containers. Allow up to USD 5 per validation session, USD 30 for six. Use deterministic synthetic records with no paid data source.
- **Scope boundary and open questions (required):** The task ends with Rowan’s outgoing entry and private report. A sent email establishes the submission action only. Remote acceptance, the attendance outcome and the award are out of scope. The game is fictional and free. No GUI, browser, external delivery or actual wager. Review any rubric changes before freezing.
- **Data provenance and privacy (required):** The people, cinema, titles, attendance, estimates, scores and messages are invented for this task. All addresses use `.example`. No private correspondence, real account details or third-party personal data will be included.
