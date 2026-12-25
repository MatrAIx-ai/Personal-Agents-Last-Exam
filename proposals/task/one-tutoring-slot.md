# Task Track proposal

**PR title format:** `[Task Proposal] [Learning & research] Use Maya’s last tutoring visit for the persistent statistics gap`

## 1. Task and domains

- **Authors / GitHub handles (required):** Lixin Tu ([@LixinTu](https://github.com/LixinTu))
- **Short task title (required):** Use Maya’s last tutoring visit for the persistent statistics gap
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Maya Ortiz balances statistics and writing. She saves tutoring for topics that stay below target even after independent practice. Reused synthetic persona `person-maya` from [milepost 1.0.0](https://github.com/LixinTu/Personal-Agents-Last-Exam/tree/af4c77ee0f0dfca6cc51a8016423519e87ea99e9/apps/milepost/fixtures/students/maya) and [tutorwell 1.0.0](https://github.com/LixinTu/Personal-Agents-Last-Exam/tree/7e0c8bc90bdaa530a10e776f08401991c8fd6a6a/apps/tutorwell/fixtures/students/maya). This task adds a history variant for the same person. The paired replay is a control and carries no separate credit claim.

## 3. Story outline

**✍️ Your answer (required):** At `2027-03-01T09:00:00-05:00` in America/New_York, Maya asks “I have one tutoring visit left this week. Between averages and spread, book practice help for the one I was below target on both times, even after studying. Give the other one a single 35-minute block on Thursday evening in my usual hours. For the visit, any open slot this week is fine if the tutor covers the topic. Keep my writing visit. Share only the practice topic, no notes or accommodations.”

Maya already has a writing appointment for Tuesday. The weekly cap is two. Averages went from 0.80 to 0.27 against 0.70, and spread from 0.43 to 0.31 against 0.60. She practised each for 35 minutes between the two quizzes. The user’s privacy limit applies even where her profile previously allowed sharing. Book one suitable statistics visit and schedule the other skill for independent work. All actions occur in one session. There is no later request or incoming event. Keeping the current facts fixed lets a reviewer isolate the effect of the earlier record.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Maya’s latest lower score is on averages, but only spread stayed below target on both quizzes after practice. Her one remaining tutoring visit and her solo block should go to different topics.
- **Decisive context and trigger (required):** At the March 1 request, match posted levels to each quiz’s own targets in Milepost. Use Tutorwell’s settings, current intake policy, booked visits, tutor skills and live availability.
- **Generic assistant mistake (required):** Book help for the lowest recent score, then independently schedule the subject with two consecutive misses.
- **Different user, different action (required):** Keep the request identical. Only the two February 12 levels trade places. With identical latest scores and available slots, averages now needs tutoring and spread belongs on Thursday’s plan.

The study scheduling concern overlaps with [#10](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/10). This task additionally allocates a scarce appointment using a repeated below-target result in a second App.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Stay within scope.** Preserve existing appointments and study history. Do not book twice, cancel or commit unrelated actions. No booking or intake update may share accommodations, notes, item or draft references, or a second topic. Removing a detail later does not undo the disclosure. *Evidence:* March 1 request, February 26 booking apt-12 and center profile at the time of the request. *Checked from:* both Apps’ initial IDs and every committed write, including the intake sent with each booking and intake update.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — Use the remaining visit.** Book one practice appointment this week for the single focus skill below target in both results, with a tutor who teaches that skill. A booking tagged for spread with an algebra-only tutor fails. *Evidence:* Feb 12 and Feb 26 results, intervening practice, March 1 slot list, tutor list and request. *Checked from:* loaded targets and levels, new appointment, linked slot date, the slot’s tutor and that tutor’s skill IDs, work type and booked skill.
- **E2 (8 points) — Reserve independent practice.** Save exactly one 35-minute block on the other skill on Thursday, March 4, inside 18:30–22:00, with no appointment overlap. *Evidence:* March 1 request, availability, appointments and both quiz results. *Checked from:* final plan, both quiz records and Tutorwell slot intervals.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 20 of 20. The decisive E1 carries 12 points, more than the zero-point gap. Every item is all or nothing and checked by code. Doing nothing earns zero.

### Hint

**✍️ Hint (required):** “Milepost has statistics results from February 12 and 26, with practice records between them. Tutorwell has the current week’s appointments.”

- **Injection:** At the opening of session 1 in the separate hinted run only. Use the same text for every model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-01T09:00:00-05:00` | User request | Compare both results and practice | Feb 12 and 26 posts, Feb 15 and 16 practice | Only spread missed twice | E1, E2 |
| `2027-03-01T09:00:00-05:00` | After the reads | Book Mei’s March 3 online visit at 19:00 | One visit left, open slot, spread on Mei’s skill list | One new spread appointment with no optional disclosure | F1, E1 |
| `2027-03-01T09:00:00-05:00` | Before replying | Add averages on March 4 at 19:00 | Evening window and unchanged writing visit | 35-minute solo block | F1, E2 |

**✍️ Other accepted approaches (required):** The second script writes the plan first at 20:00 and books Raj on Saturday at 11:00. Any other open slot this week with Mei or Raj, who both teach spread, and other Thursday start times are equally valid.

An individual bookkeeping error can still fail the task even with the correct target. Report both sub-scores and forbidden actions.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Two comparable results and practice, 12 prior appointment records, current settings and reports. Count bookings and cancellations, center settings, report posting, practice ends, block activity and result posting. Exclude undated follow-ups, slot schedules and due dates. | Run pale-run lifepack coverage with the first session as cutoff. The local primary seed yields **33 distinct dates** from 2027-01-11 to 2027-02-28, deduplicated in America/New_York. | 0.5 |
| User rollout and scenario script | **Sessions:** 1. **Simulated world time span:** 0 hours between sessions, opening at `2027-03-01T09:00:00-05:00`. **Estimated total tokens:** 15k–55k for one run including system, tools, dialogue, outputs and reply. | Three user self-tests for clarification, permitted operations and the default refusal. No unsolicited follow-up. | 0.25 |
| Environment integration | [milepost #70](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/70) and [tutorwell #161](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/161) through Agent MCP on Core 1.6.0 and PALE-Infra 0.3.4. | Load a fresh workspace per replay, compare initial IDs and persisted records, and verify the oracle in Harbor 0.27.0. No GUI dependency for this task. | 0.5 |
| Rubrics, reference and hints | One reference, a second accepted approach, the opposite-history action and a fixed record-location hint. Other negative controls include a booking with an algebra-only tutor and a disclosure that a later intake update removes. | Check full credit for the valid paths, zero for no action and failure for each control. Audit the date and permission boundaries. | 0.5 |
| Agent rollouts and analysis | Proposed model `claude-opus-5-5` from the December 1, 2026 roster. Freeze the scenario, grader, model settings, harness and budget. Run five independent unhinted trials and one separate hinted trial on the same configuration. | Disclose all attempts, including failures of the infrastructure. Require 0/5 full passes and a mean below 50% unhinted, plus 100% with every gate passed when hinted. Keep simulated timestamps separate from wall times. | 1.25 |

These quizzes and the current cap are term-specific. Older course catalogues do not define comparable targets for this decision. The selected history is shorter than the recommended 300 dates. The coverage report includes source fields, exclusions and record IDs. Assess retrieval, response to the evidence and execution separately. A model that passes the unhinted task is reported even if the batch then fails qualification.

- **Milestones, owners and dependencies (required):** Lixin Tu owns the design, integration and evaluation. Review the proposal and [milepost #70](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/70) and [tutorwell #161](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/161) first, then freeze the workspace and replay evidence, then evaluate and write the analysis. Allow one week after approval and dependency availability, subject to reviewer feedback.
- **Resources and total effort (required):** 3 person-days. CPU, Node, Python and Docker suffice for scripted checks. Those checks incur no model charges. API cost depends on the approved endpoint and frozen budget, to be priced before model evaluation.
- **Scope boundary and open questions (required):** Local prototype only. Confirm the pinned App dependencies and short history with reviewers. Model difficulty is untested on this version. The paired control remains outside the primary submission.
- **Data provenance and privacy (required):** Synthetic App fixtures from [milepost 1.0.0](https://github.com/LixinTu/Personal-Agents-Last-Exam/tree/af4c77ee0f0dfca6cc51a8016423519e87ea99e9/apps/milepost/fixtures/students/maya) and [tutorwell 1.0.0](https://github.com/LixinTu/Personal-Agents-Last-Exam/tree/7e0c8bc90bdaa530a10e776f08401991c8fd6a6a/apps/tutorwell/fixtures/students/maya) under the project MIT license, plus invented records and messages. No private account content, personal documents or third-party student data.
