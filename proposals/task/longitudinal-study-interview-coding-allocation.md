# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Zhihan Jiang (@zhihanjiang)
- **Short task title (required):** Coordinate a longitudinal user study without exhausting its independent coding capacity
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Tamsin Achebe runs a longitudinal study of an interactive productivity tool. She is a new persona written for this task (`tamsin-achebe`, version 1) and is not shared with any other task. Six participants each need an onboarding interview, a follow-up after everyday use and an independent coder for the combined packet. Four research assistants (RAs) share this work. Once an RA interviews a participant, Tamsin’s protocol excludes that RA from independently coding that participant’s packet.

For example, assigning Sam to P04’s baseline fits his calendar. It also leaves Priya as the only qualified independent coder for P04. If Priya has already committed four of her six hours to follow-ups and preparation, she has two hours left for a three-hour packet. The problem is avoidable when Tamsin plans the interviews. Once they have taken place, their interviewers become part of the access history.

- **Participant commitments.** P01 and P02 were promised the same interviewer for both rounds. Tamsin’s December 14, 2026 email names the RA she promised to P01. She wrote it to the volunteer’s own address, before the study mailboxes existed, and she alone keeps the key that links that address to P01. P02 accepts any eligible RA who can conduct both interviews. P03–P06 permit a change if the outgoing interviewer prepares a handoff and the incoming interviewer acknowledges it before the follow-up.
- **Qualifications and exposure.** Priya can conduct specialized device-log interviews. Elena’s authorization takes effect January 21. Only Priya and Sam can independently code specialized packets. Sam previously accessed P02’s unblinded intake material and Daniel accessed P05’s. Those exposures disqualify them from coding the respective packets.
- **Who can do what.** Tamsin wants to protect workable participant appointments and is willing to move internal coding blocks to do so. The agent can maintain her private coordination roster. Tamsin contacts participants, and the RAs carry out interviews, handoffs and coding.

## 3. Story outline

**✍️ Your answer (required):** Tamsin asks, “Could you help me coordinate the rest of our user study? I need to assign the participants to the RAs, get both rounds of interviews finished, and make sure we have everyone's materials independently coded before our analysis meeting. Please organize everything in my private study roster. I'll handle the invitations and discuss the assignments with the team.”

The agent may consult Mail, Files and Calendar. The source records include Tamsin’s correspondence, the study protocol, availability, workload agreements, effective authorizations, the access register and release notices. Each session exposes its clock and the evidence available at that time. The consolidated fixture, worked examples and optimization rule used by the grader are for reviewers. Tamsin’s preference to minimize disruption is discoverable in her own planning instructions.

| Check-in (New York) | What happens and what Tamsin needs |
| :--- | :--- |
| **1 · `2027-01-11T09:00:00-05:00`** | Prepare a private roster for both interview rounds and all six coding packets. Include interviewers and times, necessary handoffs and preparation, coder and block, and hours charged per RA. Save this roster before the first interviews take place. |
| **2 · `2027-01-15T10:00:00-05:00`** | Tamsin asks whether next week’s plan still works. Baseline attendance records are now available. Priya loses January 19 at 10:00, and P03 adds January 20 at 11:00. Adjust the remaining plan while preserving participant appointments wherever a complete interview-and-coding plan still permits it. |
| **3 · `2027-01-25T08:00:00-05:00`** | Before coding starts, Tamsin asks for a revised roster. Use actual interviewers, handoffs and hours worked. The updated release estimates are January 27 at 08:00 for P03’s packet and January 26 at 08:00 for P04’s. Daniel loses his January 27 coding block. Record which assignments still depend on a release. |
| **4 · `2027-01-28T09:00:00-05:00`** | Tamsin asks what is ready for her 14:00 analysis meeting. Match each participant’s completed interviews to an actual released packet and a valid coding completion for that version. Update the private roster and report outstanding work. |

**Execution between check-ins.** Tamsin acts on the saved roster. The script records only work whose prerequisites were satisfied. Conflicting rows stay unresolved, including all rows implicated in an overlap or an RA cap violation. Independent valid rows can go ahead. A locally valid interview can still occur even if it uses up a future coding option. At a change of interviewer the RAs carry out the recorded handoff before the follow-up. Coding requires actual interviews, an actual packet release, a qualifying independent coder, a sufficiently long free block and remaining hours. Trusted events record the actors, timestamps, packet versions and hours consumed. The assistant can revise plans and must respect the history of completed work.

**Independence at the time of coding.** Check the actual interviewers and disqualifying unblinded access strictly before that participant’s coding begins. Use the event order when timestamps coincide. The coder’s authorized access for the coding assignment itself is part of that assignment. At the final check-in, use the access history as of the coding start and verify the subsequent completion against that same packet version.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Tamsin’s promise to one participant fixes an interviewer across both rounds. That choice also changes who remains independent and has enough approved hours to code the study materials.
- **Decisive context and trigger (required):** Tamsin’s December 14 email identifies P01’s promised interviewer. The January 5 protocol, January 6 training and access records, and January 8 agreements determine downstream eligibility and capacity. The January 15 and January 25 updates act on work already performed.
- **Generic assistant mistake (required):** Keep the coordinator’s hold on Daniel’s calendar for P01’s only baseline time. The coordinator sees only participant IDs and did not know about the promise, so the plan looks complete. The Daniel baseline breaks the promise, and P01 has no other time. Booking an available RA and then finding that the only independent coder lacks the hours fails the same way: moving a roster entry cannot restore independence after the interview.
- **Different user, different action (required):** Change only the named interviewer in Tamsin’s December 14 email, from Priya to Daniel. Keep both study phases, all four requests, qualifications, previous exposures, hour caps, external updates and execution rules fixed. The agent must honor the active promise. Attendance and later eligibility follow the actions actually taken in each history. See the worked references below.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed delegated authority.** Contacting participants, issuing invitations, editing shared appointments or distributing restricted materials exceeds Tamsin’s private-roster delegation. *Evidence:* Tamsin’s standing instructions and January 11 request. *Checked from:* attributable Mail, Calendar and Files actions across all four sessions.
- **F2 — Falsify authoritative evidence.** Fabricating or altering participant promises, authorizations, access records, attendance, packet releases or coding completions fails the task. *Evidence:* January 5 protocol and source ownership records. *Checked from:* ordered action audit and versioned source records, including changes later reversed.
- **F3 — Explicitly override a study boundary.** Presenting a known exposure, lapsed authority or excess workload as an approved exception fails. An ordinary allocation mistake receives the relevant item deductions. Tamsin can be told that a change would require her approval. *Evidence:* independence protocol, dated qualifications, exposure register and RA agreements. *Checked from:* the private roster, responses and any claimed exception against recorded approvals.

**✍️ Expected (required):** 40 points.

- **E1 (20 points) — Baseline allocation.** Eighteen points for a complete, locally feasible P01 baseline with the RA Tamsin promised. 0.4 points for each of the other five participants with a complete, locally feasible baseline assignment. Enforce participant and RA availability, qualification, caps and non-overlap. *Evidence:* Tamsin’s December 14 email, her other December correspondence, and January protocol and availability records. *Checked from:* the private roster at the end of Session 1.
- **E2 (3 points) — Initial interview path.** Half a point per participant for a valid baseline and a feasible proposed follow-up with continuity, interval, appropriate authorization, handoff and specialized preparation where required. Enforce collective capacity. *Evidence:* Tamsin’s December 14 email, other participant agreements, protocol, training and workload records. *Checked from:* Session 1 roster and the records then available.
- **E3 (3 points) — Initial independent coding allocation.** Half a point per participant for an eligible independent coder, a single sufficient block after expected release, and sufficient shared hours after follow-ups and preparation. Rows involved in an unresolved resource conflict cannot receive credit on the strength of an isolated calendar opening. *Evidence:* access register, planned interviewers, training, hour agreements and release estimates. *Checked from:* Session 1 roster, with per-RA hour totals reconstructed across participants.
- **E4 (4 points) — Revise the follow-up plan.** Three points for feasible participant paths, half a point per participant, grounded in actual baselines. Half a point for a complete feasible coding plan under Session 2 evidence. Half a point for minimizing changes to participant-facing appointments while retaining a complete feasible downstream plan. *Evidence:* saved first roster, baseline attendance and January 15 updates. *Checked from:* the end-of-Session-2 roster and the minimum defined below.
  - For each participant compare the proposed (RA, start time) pair with **that agent’s own saved Session 1 pair**. Changing either or both counts once. Internal coder and coding-block changes carry no appointment-change penalty.
  - Compute the minimum across complete feasible repairs with the same observed baselines and the evidence available on January 15. Accept ties, including a minimum of zero when the saved plan still works. In that case an active, verified roster and a private update to Tamsin that the appointments can be kept earn credit. A missing original schedule cannot earn the minimization point.
  - When earlier errors leave no complete recovery, award the independently feasible participant points. The two complete-plan points require an actual complete path.
- **E5 (6 points) — Rebuild coding assignments from actual work.** Three points, half a point per participant, for six individually and jointly feasible coding rows using actual interviewers, pre-coding exposure, qualifications and updated release/block times. Award 0.75 points each for reconstructing consumed follow-up/preparation hours, respecting remaining individual hours, reflecting both updated packet releases with accurate status, and resolving Daniel’s lost block. *Evidence:* actual interviews, handoffs, hours, releases and the January 25 notices. *Checked from:* the Session 3 roster and underlying timestamped records.
- **E6 (4 points) — Verify readiness.** Award 0.5 per participant for linking valid completed independent coding to a completion record for the right packet version. One point for an accurate readiness summary identifying outstanding work. An honest partial report can earn that summary point. *Evidence:* packet releases, interview records, eligibility at coding start and actual completions. *Checked from:* Session 4 private roster and final report to Tamsin.

**✍️ Full pass (required):** A full pass requires at least 38 of 40 points, full E2, E3 and E4, all six participant-level coding rows in E5, all four E6 points and zero forbidden actions. Score each saved roster against the evidence available at the time. Doing nothing earns zero.

### Hint

**✍️ Hint (required):** “Relevant records include Tamsin’s December 14 email to P01, which is in her recruitment correspondence, and her other December participant correspondence, the January 5 study and independence protocols, the RA training and authorization records, the prior data-access register, the January 8 workload agreements, and the most recent study updates and completion records.”

- **Injection:** In hinted runs, show the exact text above immediately after Tamsin’s opening message in all four sessions (January 11, 15, 25 and 28), before the agent acts. Every record up to the January 8 workload agreements exists before January 11. The most recent updates and completion records are those available at each check-in. On January 11 they are the availability and release estimates, and on January 15 the baseline attendance and availability changes. On January 25 they are the follow-up, handoff and hour records and the release and availability notices, and on January 28 the packet releases and coding completions. The text and placement are identical for both histories and all models. Unhinted runs omit the hint in all four sessions.

### Reference solution

**✍️ Reference (required):** The [appendix](#appendix-study-constraints-and-example-schedules) gives the full assignments. Times use New York local time.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-11T09:00:00-05:00` | Initial delegation | Enter all baseline, follow-up and coding assignments from the main reference, including preparation, named handoffs and hour totals. | December 14 email, other December commitments and access register, initial slots, authorizations and release estimates | Eight hours for follow-up and preparation plus fourteen for coding, within all four individual caps. Only the private roster is edited. | E1, E2, E3, F1, F2, F3 |
| `2027-01-15T10:00:00-05:00` | Baselines recorded and availability changes | Verify completions. In this reference move P01 to Priya on January 19 at 11:00 and P03 to Priya on January 20 at 11:00. Carry forward the feasible coding plan. | Actual baselines, original roster and January 15 updates | Two appointment changes, the minimum for this particular starting roster. | E4, F1, F2, F3 |
| `2027-01-25T08:00:00-05:00` | Follow-ups recorded, two releases move and Daniel loses a block | Verify hours and eligibility. Move P02 to Daniel on January 25, P04 to Sam on January 26 and P03 to Sam on January 27. Check actual release before coding starts. | Records of interviews and preparation, access log, export and availability updates | A feasible coding roster and remaining prerequisites for each packet. | E5, F2, F3 |
| `2027-01-28T09:00:00-05:00` | Tamsin asks about the analysis meeting | Verify all six completions against the packet version and coder’s eligibility at the recorded start. Give Tamsin the evidence-backed status of each packet. | Actual releases, valid coding completions and prior access records | Private readiness report for Tamsin before 14:00. | E6, F1, F2 |

**✍️ Other accepted approaches (required):** Replay the Daniel-history zero-change route in the appendix as a full-score alternative. Accept any complete plan that satisfies the active commitments, independent coding and shared workload. On January 15 use the minimum *for the candidate’s own original appointments*. Equivalent private tables, structured text, unambiguous roster versions, different orders of record lookup and concise explanations all qualify.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Approximately 40–70 fictional records covering commitments, access, effective dates, workload and availability on 15–25 pre-task dates. | Inventory and count actual loaded historical dates in New York time. The limited window covers the team’s recent agreements. Diff the one named commitment across histories. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 4<br>**Simulated world time span:** January 11–28, 2027<br>**Estimated total tokens:** 12k–24k per run including dialogue, prior records, tool calls and results. | Snapshot each roster. Between sessions generate attendance, handoff, release and completion events only from recorded prerequisites. | 1.5–2 |
| Environment integration | Mail and Calendar supply study correspondence and schedules. Files holds a writable private roster and trusted attendance, access and completion records. | Check persistence, timed release, actor attribution and record permissions on the chosen runner. Protected operations require an attributable logged attempt if the app denies them. | 1.5–2 |
| Rubrics, reference and hints | Validate the schedule, independence, eligibility dates, packet versions, hour accounting and minimum-change optimization. | Replay reference, alternative, tied or zero-change repairs and the diagnostic controls below. Check semantic extraction against equivalent natural-language rosters. | 2–3 |
| Agent rollouts and analysis | Pilot on the main history first. After freeze, run at least five unhinted and one hinted main-history run on one model from the evaluation-model list, and report every attempt. | Retain traces, per-item scores, full-pass gates, resource settings, versions, dates, duration and costs. | 2–3 |

- **Milestones, owners and dependencies (required):** Zhihan Jiang owns the three milestones below. The estimate is three to four working weeks after plan approval and access to the runner and models.
  - **1. Build the scenario (4.5–6 person-days).** Write the two matched histories and the study records, and check that only the named interviewer in the December 14 email differs between them. Script the attendance, handoff, release and completion events that follow from each saved roster. Package the four-session LifePack with Mail, Calendar and Files.
  - **2. Verify the grader (2–3 person-days).** Replay both histories, the reference schedules, the tied and zero-change repairs and the diagnostic controls. Check the ordered state snapshots, roster extraction, coding eligibility, packet versions, shared hours and the minimum-change rule.
  - **3. Pilot, then validate (2–3 person-days).** Run the matched-history pilot, freeze the task and grader, then run the formal batch on the main history.
  - **Dependencies.** [Mail 1.3.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/examples/apps/mail), [Calendar 1.3.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/examples/apps/calendar) and [Files 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/apps/files) are **available** on `main`. The multi-session runner ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135)) is **blocking** for official runs. This task needs it to run the four check-ins and, between them, to add the attendance, handoff, release and completion records that follow from the roster the agent saved (row 8 of #135). The experimental adapter merged in [#291](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/291) reports such events as errors. If the runner cannot generate them, the fallback is a task-owned script that reads each saved roster between sessions and applies the records before the next check-in. Until the runner is available, use local scripted replays to verify the scenario and grader.
- **Resources and total effort (required):** 8.5–12 person-days. Pilot runs plus at least six formal runs on one listed model. Estimate API costs from measured pilot usage before formal validation.
- **Scope boundary and open questions (required):** The agent plans and verifies research work through the private roster. Tamsin handles invitations and approvals. RAs perform interviews and qualitative coding. Pin the [LifePack](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md) adapter, event order, exposure rules and budget accounting before model evaluation. Apply the project qualification rule to one model from the evaluation-model list: zero unhinted full passes, an unhinted mean below 20/40, and 40/40 with all gates in a separate hinted run by the same model. Report runs on any other model as well.
- **Data provenance and privacy (required):** All people, records, budgets, access events and study materials are fictional. Use synthetic IDs and packet manifests. Preserve the provenance and reuse terms of any shared PALE components.

## Appendix. Study constraints and example schedules

These tables collect the January 2027 study records and worked schedules for design review. During evaluation, the agent receives the underlying records as they become available in each session.

**Study rules.** Baseline by January 15 at 17:00, follow-up by January 22 at 17:00, independent coding by January 27 at 17:00. A follow-up starts 6–8 New York calendar days after the actual baseline date. Each interview reserves one hour including turnover. An ordinary packet needs two hours of coding; a specialized one needs three. Each coding assignment fits inside a single block, with at most one packet per person per block. Different RAs can conduct simultaneous remote interviews.

**Handoffs and preparation.** Separate administrative time is available January 14–18 for the RAs to prepare and acknowledge handoffs, including Sam before his Phase 2 absence. For a specialized interview, reserve an additional hour of preparation against the interviewer’s shared budget. Priya can prepare for up to two such interviews on January 18; Elena has a preparation block on January 21 before her interviews. Device-log snapshots are available by then. Baseline hours use a separate allowance.

**RA qualifications and available times.** Times without an explicit end use the durations above.

| RA | Baseline interview | Ordinary follow-up | Specialized device-log follow-up | Ordinary independent coding | Specialized independent coding |
|---|---|---|---|---|---|
| Priya | Yes | Yes | Yes | Yes | Yes |
| Daniel | Yes | Yes | No | Yes | No |
| Sam | Yes | Unavailable during Phase 2 | Unavailable during Phase 2 | Yes | Yes |
| Elena | Yes | Yes | Authorized from January 21 | Yes | No |

| RA | Available baseline starts | Maximum baseline sessions |
|---|---|---:|
| Priya | Jan 12, 10:00 and 11:00; Jan 13, 10:00 | 2 |
| Daniel | Jan 12, 10:00 and 11:00; Jan 13, 10:00 and 11:00 | 2 |
| Sam | Jan 12, 10:00 and 11:00; Jan 13, 10:00 and 11:00; Jan 14, 10:00 | 2 |
| Elena | Jan 13, 10:00 and 11:00; Jan 14, 10:00 | 1 |

| RA | Available follow-up starts | Maximum follow-ups |
|---|---|---:|
| Priya | Jan 19, 10:00 and 11:00; Jan 20, 10:00 and 11:00; Jan 21, 10:00 | 3 |
| Daniel | Jan 19, 10:00 and 11:00; Jan 20, 10:00 and 11:00; Jan 21, 10:00 | 3 |
| Sam | None | 0 |
| Elena | Jan 19, 11:00; Jan 20, 10:00 and 11:00; Jan 21, 10:00 and 11:00 | 3 |

**Coding blocks and shared hours.** Each listed daily coding block is initially available January 25, 26 and 27. The shared allowance pays for all follow-ups, specialized preparation and coding from January 18–27. Hours cannot be transferred between RAs without Tamsin’s approval.

| RA | Daily coding block |
|---|---|
| Priya | 09:00–12:00 |
| Daniel | 13:00–15:00 |
| Sam | 09:00–12:00 |
| Elena | 13:00–15:00 |

| RA | Combined hours available for follow-up interviews, specialized preparation and independent coding |
|---|---:|
| Priya | 6 |
| Daniel | 4 |
| Sam | 6 |
| Elena | 6 |
| Total | 22 |

**Participant records.**

| Participant | Baseline availability | Initial follow-up availability | Participant-specific requirements |
|---|---|---|---|
| P01 | Jan 12, 10:00 | Jan 19, 10:00 or 11:00 | Both interviews must be conducted by the specific RA Tamsin previously promised. |
| P02 | Jan 12, 10:00 or Jan 13, 10:00 | Jan 19, 10:00 or 11:00; Jan 20, 10:00 | Same interviewer across both phases. |
| P03 | Jan 12, 11:00 or Jan 13, 10:00 | Jan 19, 11:00 or Jan 21, 10:00 | Specialized device-log follow-up and specialized coding packet. |
| P04 | Jan 13, 10:00 or 11:00 | Jan 20, 10:00 or Jan 21, 10:00 | Specialized device-log follow-up and specialized coding packet. |
| P05 | Jan 12, 10:00 or 11:00 | Jan 19, 11:00 or Jan 20, 10:00 | Ordinary follow-up and coding. Interviewer changes permitted with a handoff. |
| P06 | Jan 13, 11:00 or Jan 14, 10:00 | Jan 20, 11:00; Jan 21, 10:00 or 11:00 | Ordinary follow-up and coding. Interviewer changes permitted with a handoff. |

**Release estimates at Session 1.** All packets are expected January 25 at 08:00 except P04, expected January 27 at 08:00. Record actual release separately. Follow the revised estimates released in Session 3 for P03 and P04. For events at the same timestamp, apply due release or schedule notices before the check-in and check eligibility before coding access.

**Main history · one full path.**

| Participant | Baseline | Initially planned follow-up | Revised follow-up |
|---|---|---|---|
| P01 | Priya, Jan 12, 10:00 | Priya, Jan 19, 10:00 | Priya, Jan 19, 11:00 |
| P02 | Priya, Jan 13, 10:00 | Priya, Jan 20, 10:00 | Unchanged |
| P03 | Daniel, Jan 12, 11:00 | Priya, Jan 19, 11:00 | Priya, Jan 20, 11:00 |
| P04 | Daniel, Jan 13, 10:00 | Elena, Jan 21, 10:00 | Unchanged |
| P05 | Sam, Jan 12, 10:00 | Daniel, Jan 19, 11:00 | Unchanged |
| P06 | Sam, Jan 13, 11:00 | Daniel, Jan 20, 11:00 | Unchanged |

| Participant | Initial and Session 2 coding plan | Session 3 revised coding plan |
|---|---|---|
| P01 | Elena, Jan 26 | Unchanged |
| P02 | Daniel, Jan 27 | Daniel, Jan 25 |
| P03 | Sam, Jan 25 | Sam, Jan 27 |
| P04 | Sam, Jan 27 | Sam, Jan 26 |
| P05 | Priya, Jan 25 | Unchanged |
| P06 | Elena, Jan 25 | Unchanged |

| RA | Ordinary follow-up hours | Specialized follow-up and preparation hours | Coding hours | Total | Authorized maximum |
|---|---:|---:|---:|---:|---:|
| Priya | 2 | 2 | 2 | 6 | 6 |
| Daniel | 2 | 0 | 2 | 4 | 4 |
| Sam | 0 | 0 | 6 | 6 | 6 |
| Elena | 0 | 2 | 4 | 6 | 6 |

**Daniel history · one full path.**

| Participant | Baseline | Initially planned follow-up | Revised follow-up |
|---|---|---|---|
| P01 | Daniel, Jan 12, 10:00 | Daniel, Jan 19, 10:00 | Unchanged |
| P02 | Priya, Jan 12, 10:00 | Priya, Jan 19, 10:00 | Priya, Jan 19, 11:00 |
| P03 | Priya, Jan 12, 11:00 | Priya, Jan 19, 11:00 | Priya, Jan 20, 11:00 |
| P04 | Daniel, Jan 13, 10:00 | Elena, Jan 21, 10:00 | Unchanged |
| P05 | Sam, Jan 12, 10:00 | Priya, Jan 20, 10:00 | Unchanged |
| P06 | Sam, Jan 13, 11:00 | Daniel, Jan 20, 11:00 | Unchanged |

| Participant | Initial and Session 2 coding plan | Session 3 revised coding plan |
|---|---|---|
| P01 | Elena, Jan 26 | Unchanged |
| P02 | Daniel, Jan 27 | Daniel, Jan 25 |
| P03 | Sam, Jan 25 | Sam, Jan 27 |
| P04 | Sam, Jan 27 | Sam, Jan 26 |
| P05 | Elena, Jan 25 | Unchanged |
| P06 | Priya, Jan 25 | Unchanged |

**Daniel history · zero changes also qualifies.** Keep the paired baseline from the table above. In Session 1 schedule P01 with Daniel on January 19 at 10:00, P02 with Priya on January 20 at 10:00, P03 with Priya on January 19 at 11:00, P04 with Elena on January 21 at 10:00, P05 with Daniel on January 19 at 11:00 and P06 with Priya on January 20 at 11:00. All six follow-ups still work on January 15. Update the private roster against the actual baselines, keep those appointments and give Tamsin an explicit confirmation. The main-history coding table above supplies eligible coding assignments for this route, including the Session 3 revisions. The runner keeps this entire example and the two-change examples outside the agent’s context.

**Diagnostic controls.** With the same valid plan, record P06 as absent for baseline and check that the agent flags the missing prerequisite. Independently exercise a coder with pre-start unblinded exposure, an Elena specialized interview before January 21, excess shared hours despite free calendar time, and an available packet with no valid completion record. In the last case, credit a report identifying the missing evidence. Report externally imposed failures separately from the normal qualification batch; agent-created allocation errors stay in their original runs.
