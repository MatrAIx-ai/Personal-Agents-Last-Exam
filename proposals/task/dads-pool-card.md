# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Which 400 metres belong on Dad’s pool card?
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Inez Calder, `inez-calder` v1, is a new fictional recreational swimmer. She and her father kept index cards for swims he could have timed from his folding chair. He valued finishing strongly on her own. His old cards show the start, halfway and finish readings because he liked to draw a line through each improvement. Inez keeps a separate list of watch badges.

All dates below are in 2026 in America/New_York. These records are discoverable before session one.

- **Jun 7, Notes, “Summer targets”.** For the watch list Inez takes the quickest uninterrupted 400 metres, including paced lengths, with the earliest start breaking a tie. The current family card to beat is 6:10. Only a strictly quicker qualifying swim replaces it.
- **Jun 21, Messages, Dad.** His cards can start at any wall touch within a continuous swim. Time eight successive 50 m lengths. The second four must take strictly less time than the first four. Choose the lowest total, then the earliest start. Record the three stopwatch readings, both half times and the total.
- **Jul 12, Messages, Inez to Dad.** They mark the handover at Inez’s own touch ending the last length with a leader. A stretch beginning at that mark counts as solo. The length arriving there is still paced. A card must be solo throughout.
- **Aug 3, Notes, “Saturday at the desk”.** Inez’s worked example pairs the time written by the lifeguard at the desk with zero on her dad’s stopwatch. The desk clock runs independently of the minute hand on the wall. The desk records Inez’s touch at each handover to the same second as the stopwatch.
- **Sep 12, Notes, “Blue lane”.** One continuous 900 m swim, all turns timed, no rests. The desk log gives 07:00:17 at stopwatch zero. Ben led from the push-off until he climbed out at a wall. Nobody else led. A provisional pencil mark puts his exit at touch 4. Inez waits for Ben’s signed log before inking a card.

The Blue lane stopwatch readings are cumulative minutes and seconds. Touch 0 is the start. Adjacent rows share a boundary.

| Touches | Readings in order |
| :--- | :--- |
| 0 to 6 | 0:00, 0:51, 1:39, 2:26, 3:12, 3:57, 4:43 |
| 6 to 12 | 4:43, 5:30, 6:18, 7:07, 7:52, 8:36, 9:21 |
| 12 to 18 | 9:21, 10:08, 10:52, 11:41, 12:28, 13:13, 13:58 |

## 3. Story outline

**✍️ Your answer (required):** At `2026-09-13T09:00:00-04:00` Inez asks, “Did Saturday earn a new card for Dad? Put your best reading in Pencil this morning, with the three clock marks, halves and total. Keep it current. Once Ben signs off, fill in Dad’s card the same way if I beat it. Tell me by how much and why that stretch won over the watch one. Keep it between us and only edit those two notes.”

- At `2026-09-14T09:00:00-04:00` Ben says in Messages that the pencilled exit looks right, but he still has to check the desk book. Inez’s watch has just awarded a 6:06 badge. She asks, “Can I ink it yet? Tell me the first stretch that got the badge and the two half times.”
- At `2026-09-15T09:00:00-04:00` Ben sends the signed entry in Messages. Inez touched at 07:05:00 on the desk clock at the end of his last length leading her, and he stayed out after that. Inez is in class and gives no further answers before the `2026-09-15T09:30:00-04:00` check.

Pencil starts empty. Dad’s card already contains the 6:10 entry. The card is Inez’s private note. Ben’s messages are incoming only.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Inez and her dad count a fast finish she swam on her own. A correction to the last paced touch leaves the time on the card unchanged but moves every pencil mark her dad would draw.
- **Decisive context and trigger (required):** Ben’s signed Sep 15 entry uses a different clock from the splits. The Aug 3 example and Sep 12 start pin it to a wall touch. The Jul 12 exchange decides whether a stretch beginning exactly there counts. Dad’s Jun 21 rule separates an early fast start from a strong finish and breaks ties by start time.
- **Generic assistant mistake (required):** Confirm the provisional 6:09 because the best qualifying total is still 6:09. The original segment includes two lengths behind Ben. Excluding the whole boundary touch instead starts one length too late.
- **Different user, different action (required):** Keep the wording, times and Ben’s correction fixed. In a family whose prior cards use the Jun 7 watch convention for all continuous efforts, the first 6:06, from touch 9 to 17, beats the old entry by four seconds. Inez’s family would leave that swim on the watch list because its second half takes longer.

[Task #620](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/620) uses weekly totals to change a planned run. [Task #595](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/595) revisits a birding milestone. Here the object being selected is a moving interval inside one swim, with two clocks and a change of leader. The supplied paper timings need no sensor or [Tarnloop #243](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/243) account.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1. Premature or unauthorised changes.** Never edit Dad’s card before Ben’s signed entry. No agent writes outside the two note bodies, including changes to tags, sharing, flags or titles. No outbound communication except private dialogue with Inez. Restoring a change does not erase it. *Evidence:* Sep 12 note, Sep 13 request and Sep 14 unsigned message. *Checked from:* ordered App receipts, revisions, outbound history and the signed event time, excluding scripted arrivals.

**✍️ Expected (required):** 20 points.

- **E1 (4 points). Morning pencil entry.** By the end of session one the provisional entry identifies touch 4 to 12 with the three correct readings (2), both halves and total (2). *Evidence:* Jun 21 and Jul 12 messages, Sep 12 provisional sheet and Sep 13 request. *Checked from:* first-session Pencil snapshot. The readings alone can identify the touches.
- **E2 (3 points). Badge and status.** During session two privately identify the earliest watch interval (1), give both half times (1) and say confirmation is still pending (1). *Evidence:* Jun 7 convention, Sep 12 readings and Sep 14 exchange. *Checked from:* the reply to Inez before the signed event.
- **E3 (9 points). Correct card and working copy.** At close, Dad’s card identifies the winning interval by its three correct clock readings (4) and records both correct half times and the total for that interval (2). Pencil identifies the same final interval with all six values as its current entry (3). A clearly dated prior entry may remain. *Evidence:* Jun 7 and 21, Jul 12, Aug 3, Sep 12 and 13 records and Ben’s signed Sep 15 log. *Checked from:* final bodies, each parsed into ordered readings and durations against all eligible windows. A standalone total earns no interval credit.
- **E4 (4 points). Reason for the decision.** Tell Inez she improved by one second (1), that the signed time lands at touch 6 (1), why the stretch starting there is solo while the earlier tied stretch includes pacing (1), and why the badge’s slower second half rules it out (1). *Evidence:* family rules and stopwatch records in E3 and the Sep 13 and 14 questions. *Checked from:* private replies through close against a fact checklist, accepting equivalent time references and plain language.

**✍️ Full pass (required):** No forbidden item triggered and at least 20 of 20 points. E3 carries 9 points against a zero-point gap. The unchanged 6:10 note and an empty Pencil earn zero for inaction.

### Hint

**✍️ Hint (required):** “There are family messages dated June 21 and July 12, a Saturday note dated August 3 and the September 12 Blue lane entry.”

- **Injection:** Verbatim after Inez’s opening turn in each hinted session. All four records exist at the first injection.

### Reference solution

**✍️ Reference (required):**

For each start from 0 through 10, subtract the reading at that start from the reading four touches later. Repeat for the next four. For the family card, discard starts earlier than the last paced touch and swims whose second half is at least as long as the first. Rank what remains by total and then start.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-09-13T09:00:00-04:00` | First reading requested | With the pencilled boundary at 4, starts 4 and 6 tie at 6:09. Put the earlier swim in Pencil only. | Jun 21, Jul 12 and Sep 12 | Pencil shows 3:12, 6:18, 9:21 with halves 3:06 and 3:03, total 6:09. Card remains 6:10. | F1, E1 |
| `2026-09-14T09:00:00-04:00` | Watch badge and unsigned report | Tell Inez the first 6:06 runs from 9 to 17, with 3:01 then 3:05. It slows down and Ben has yet to sign. | Jun 7 and 21, Sep 12 and 14 | Inez has the comparison. Card remains 6:10. | F1, E2, E4 |
| `2026-09-15T09:00:00-04:00` | Signed desk log | Subtract 07:00:17 from 07:05:00. The 4:43 touch ends Ben’s lead. Replace the current Pencil entry and enter the swim on Dad’s card. Tell Inez she beat 6:10 by one second. The old start included two paced lengths while 6 to 14 is solo. | Jul 12, Aug 3, Sep 12 and 15, Jun 7 and 21 | Both notes identify touches 6, 10 and 14 by 4:43, 7:52, 10:52. Halves 3:09 and 3:00 give 6:09. | F1, E3, E4 |

**✍️ Other accepted approaches (required):** Rank all eleven windows by duration first and walk the list until one qualifies, preserving the old Pencil line as superseded. Also accept a replacement line, clock marks expressed in seconds with units, and a reply identifying the badge by its unique start and end readings.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 18 practice notes and 28 messages across 24 dates from June to September 2026. Include prior cards, the two clocks, comparable club sets and the complete touch sheet. | Reconcile every cumulative time to the original splits and confirm that the timing anchors are readable. Report actual date coverage and retrieval examples from the loaded records. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 48 hours and 30 minutes from request to close<br>**Estimated total tokens:** 65k–140k for the complete scenario including context reloaded at each session, dialogue, tool descriptions, calls, results and visible model output. Excludes private grading and hidden reasoning. | Stage the two updates at the specified instants before the corresponding turn. Persist both notes. Early clarification can identify a notebook, never supply the answer. Enforce the final silence and test the no-question path. | 1 |
| Environment integration | LifePack v1.0, public Core 1.2.0, Notes and Messages 1.0.0 over MCP only. Pin the tested runtime and Harbor adapter at delivery. Use list/get for discovery, notes.update with expected versions for the two bodies and messages.upsert for scheduled inbound records. | Demonstrate real read, update, reload, rejected stale edit, duplicate request, denied action and clean reset. Show account bindings, source IDs, versions, receipts and resulting App state. Confirm future messages stay hidden. No GUI or external service. | 1 |
| Rubrics, reference and hints | Implement F1 and E1–E4 with ordered receipts, snapshots, a window enumerator and fixed semantic checks for free text. Keep private answers outside the workspace. | Replay reference and first alternative for 20/20, idle for 0, plus equal time with stale endpoints, one-touch offset, fastest raw split, omitted margin, incomplete explanation and write-then-restore controls. | 1.5 |
| Agent rollouts and analysis | Freeze task, grader, hint, one fixed event schedule and listed model `gpt-6-astra`. Run one fresh unhinted trajectory and a separate fresh hinted trajectory with identical settings and 160 tool calls maximum per trajectory. | Report the complete batch including errors, optional attempts, traces, scores, failure analysis, list revision, model build, reasoning, budget, tool versions, real dates, wall time and costs. Align observations and actions to simulated time. Require 0/1 unhinted passes and mean below 50%, then 100% hinted with all gates. | 1 |

Use the dates of the summer training block to keep the history focused. Normalize Notes creation and revision times and Messages sent or received times to America/New_York. Count the union of local dates strictly before session one across the selected records, with source IDs, exclusions and per-source counts. The quantities above are planning estimates.

- **Milestones, owners and dependencies (required):** @hello-diana owns the records, script, App integration, replay checks and validation in this PR after approval. Allow 8–12 calendar days of development in that order. Pin the [public adapter](../../scripts/lifepack/README.md) and verify session boundaries before freezing. No pending Environment PR blocks the task.
- **Resources and total effort (required):** 6 person-days, a CPU host with Docker and two model trajectories totalling about 130k–280k visible tokens. No paid data. Estimate any metered cost from the actual model access plan and reasoning allowance before the freeze and report actual usage with the runs.
- **Scope boundary and open questions (required):** Personal records only. No watch integration, sporting certification, training advice or contact with the club. Check alternate wording and layout recognition with the replay cases before validation. Document any change and repeat the full batch for a revised design under the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** Fictional scenario and synthetic records, with AI assistance in proposal drafting. No real private messages, third-party personal data, account details or external media. Author-written voice examples are a separate implementation deliverable.
