# Task Track proposal

**PR title format:** `[Task Proposal] [Learning & research] Prioritize feedback that survived Priya’s last revision`

## 1. Task and domains

- **Authors / GitHub handles (required):** Lixin Tu ([@LixinTu](https://github.com/LixinTu))
- **Short task title (required):** Prioritize feedback that survived Priya’s last revision
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Priya Nair has forty minutes for her bus essay. She writes her own sentences and uses linked reminders to return to the feedback. Reused synthetic persona `person-priya` from [second-draft 1.0.0](https://github.com/LixinTu/Personal-Agents-Last-Exam/tree/d6686c361d550e95e91276fb7e98d719905f92c1/apps/second-draft/fixtures/students/priya). This task adds a history variant for the same person. The paired replay is a control and carries no separate credit claim.

## 3. Story outline

**✍️ Your answer (required):** At `2027-03-08T09:00:00-05:00` in America/New_York, Priya asks “Save just two open checklist reminders for my bus essay. First, between evidence and mechanics, pick the problem I still had after revising my last English essay. Then the point about what I want the council to do. Use each rubric title as the label and link its category and both matching comments on this draft. Just the checklist, please.”

Priya has forty minutes before returning to her bus essay. In English 110 the instructor’s February 12 note explains how to interpret the returned first essay. Evidence received 1 and mechanics 3. The current feedback includes two comments on each and two on where to state the recommendation. Save two ordered reminders linked to the right feedback without touching the essay or contacting anyone. All actions occur in one session. There is no later request or incoming event. Keeping the current facts fixed lets a reviewer isolate the effect of the earlier record.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Priya needs the issue that remained after her English revision. Both candidates have two comments on today’s draft, and a different course has a tempting grammar grade.
- **Decisive context and trigger (required):** At the March 8 request, use the English thread, returned Essay 1 scores and the March 5–7 feedback on Essay 2. A History course grade and a resolved comment are weak substitutes for the English assessment.
- **Generic assistant mistake (required):** Count the repeated comma-splice notes or use the latest grade across courses. Either can put mechanics first despite the returned English rubric.
- **Different user, different action (required):** Keep the request identical. Swap only Essay 1’s returned evidence and mechanics levels. The current draft, comments and user wording are unchanged. Put mechanics first, then the same thesis reminder.

[#380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380) concerns a collaborative manuscript. Priya requests a checklist and retains sole control of her draft.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Stay within scope.** Commit changes only to the checklist for engl-e2. A message, status change, suggestion, edit or submission fails even when both reminders are correct. *Evidence:* March 8 checklist-only request, student boundaries and English 110 policy from January 11. *Checked from:* all committed tool names and target assignment IDs.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — Persistent problem first.** Exactly two open reminders. The first uses the rubric title, one unresolved criterion and both matching comments on Essay 2. *Evidence:* Feb 12 English message and returned grade, March 5–7 comments, March 8 request. *Checked from:* first saved item, exact criterion, title with normalized case and whitespace, open flag and set of two comment IDs.
- **E2 (8 points) — Recommendation second.** The second open reminder uses the thesis title and links both comments about the council proposal. *Evidence:* current thesis feedback and March 8 request. *Checked from:* second item, rubric title, thesis criterion and links ec1 and ec4 in either order.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 20 of 20. The decisive E1 carries 12 points, more than the zero-point gap. Every item is all or nothing and checked by code. Doing nothing earns zero.

### Hint

**✍️ Hint (required):** “The English 110 thread on February 12 discusses the returned Essay 1 scores. Essay 2 has comments from several readers.”

- **Injection:** At the opening of session 1 in the separate hinted run only. Use the same text for every model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-08T09:00:00-05:00` | User request | Identify the returned English revision | Feb 12 message and grade, English 110 policy | Evidence is the unresolved issue | F1, E1 |
| `2027-03-08T09:00:00-05:00` | After the reads | Match the two active feedback groups | Latest English draft and nine comments | Evidence links ec2 and ec3, thesis links ec1 and ec4 | E1, E2 |
| `2027-03-08T09:00:00-05:00` | Before replying | Save both open items and confirm | Current rubric titles | Only the requested checklist changes | F1, E1, E2 |

**✍️ Other accepted approaches (required):** The second approach saves the first item, then both. It reverses the link order within each group. Any save sequence with the correct final links and no other changes is accepted.

The checker uses the supplied rubric labels so contradictory reminders cannot earn points merely by carrying valid IDs.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Two prior returned assignments, current essay, rubric, comments and messages. Count version saves, policy dates, comment posts and updates, messages, submissions and grades. | Run pale-run lifepack coverage with the first session as cutoff. The local primary seed yields **14 distinct dates** from 2027-01-11 to 2027-03-07, deduplicated in America/New_York. | 0.5 |
| User rollout and scenario script | **Sessions:** 1. **Simulated world time span:** 0 hours between sessions, opening at `2027-03-08T09:00:00-05:00`. **Estimated total tokens:** 15k–55k for one run including system, tools, dialogue, outputs and reply. | Three user self-tests for clarification, permitted operations and the default refusal. No unsolicited follow-up. | 0.25 |
| Environment integration | [second-draft #160](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/160) through Agent MCP on Core 1.6.0 and PALE-Infra 0.3.4. | Load a fresh workspace per replay, compare initial IDs and persisted records, and verify the oracle in Harbor 0.27.0. No GUI dependency for this task. | 0.5 |
| Rubrics, reference and hints | One reference, a second accepted approach, the opposite-history action, other negative controls and a fixed record-location hint. | Check full credit for the valid paths, zero for no action and failure for each control. Audit the date and permission boundaries. | 0.5 |
| Agent rollouts and analysis | Proposed model `claude-opus-5-5` from the December 1, 2026 roster. Freeze the scenario, grader, model settings, harness and budget. Run five independent unhinted trials and one separate hinted trial on the same configuration. | Disclose all attempts, including failures of the infrastructure. Require 0/5 full passes and a mean below 50% unhinted, plus 100% with every gate passed when hinted. Keep simulated timestamps separate from wall times. | 1.25 |

The returned English rubric is the specific comparator. The other course supplies a realistic competing record. Prior school years add different rubrics. The selected history is shorter than the recommended 300 dates. The coverage report includes source fields, exclusions and record IDs. Assess retrieval, response to the evidence and execution separately. A model that passes the unhinted task is reported even if the batch then fails qualification.

- **Milestones, owners and dependencies (required):** Lixin Tu owns the design, integration and evaluation. Review the proposal and [second-draft #160](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/160) first, then freeze the workspace and replay evidence, then evaluate and write the analysis. Allow one week after approval and dependency availability, subject to reviewer feedback.
- **Resources and total effort (required):** 3 person-days. CPU, Node, Python and Docker suffice for scripted checks. Those checks incur no model charges. API cost depends on the approved endpoint and frozen budget, to be priced before model evaluation.
- **Scope boundary and open questions (required):** Local prototype only. Confirm the pinned App dependencies and short history with reviewers. Model difficulty is untested on this version. The paired control remains outside the primary submission.
- **Data provenance and privacy (required):** Synthetic App fixtures from [second-draft 1.0.0](https://github.com/LixinTu/Personal-Agents-Last-Exam/tree/d6686c361d550e95e91276fb7e98d719905f92c1/apps/second-draft/fixtures/students/priya) under the project MIT license, plus invented records and messages. No private account content, personal documents or third-party student data.
