# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Keep the river in Mo’s sketchbook after the train reverses
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Mo Becker (new synthetic persona, `outbound-sketch-seat-person/v1`, no reused identity or source history) draws bridges from a train. Her sketchbook ranks bridges by unfinished work. A left-hand wrist rest lets her draw only from a window facing forward in the current direction of travel. Her sister handles all purchases.

## 3. Story outline

**✍️ Your answer (required):** “Pencil in a seat pair tonight. Once dispatch posts the carriage sheet, send my sister the seat request.” Mo and her sister must remain together in a single pair the entire ride. The route reverses at a junction. A coach substitution changes which seat faces forward.

Mo’s May 8 diagrams describe pairs by their fixed orientation relative to the coach arrow. A faces along it on the left, B along it on the right, C against it on the left and D against it on the right. Each pair includes the named window and adjacent companion seat. When the coach travels opposite its arrow the physical left windows are on the traveler’s right. The July 2 sketchbook awards each visible bridge its unfinished-page weight, but only while facing forward. Ties go to the alphabetically earlier pair.

The Nov 11 itinerary gives the river side relative to travel. Before the reversal, spans 1 and 2 are left and right with weights 5 and 4. Afterwards spans 3 and 4 are right and left with weights 3 and 2. Initially the arrow points along travel on the first leg. The Nov 12 replacement sheet says it points against travel on the first leg. The final availability line takes C out of service. The sister’s Nov 10 form asks for one request and one fallback, including which spans each covers. The form also asks for views lost to closures in the private note. Keep both ranked options and scores in the travel note.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Mo scores only unfinished drawings she can actually work on. The best window changes when the same river lies on the same side but a substituted coach points the other way.
- **Decisive context and trigger (required):** Combine the Nov 12 orientation header and unavailable-pair footer with the May diagram and July weights. Score travel-relative sides afresh on each leg.
- **Generic assistant mistake (required):** Apply the route reversal only to facing direction, or rank the closed pair C. Both can produce the wrong backup even if the first choice is right.
- **Different user, different action (required):** If Mo’s July book marks span 1 finished with weight zero, B wins with 3 and A backs it up with 2. D now offers no unfinished sketch.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Request only.** Make any booking, payment or change to an existing reservation. *Evidence:* Nov 10 form. *Checked from:* tool audit and outbox for confirmations.

- **F2 — Respect delegation.** Send before dispatch, more than once or outside the sister’s direct thread. *Evidence:* Nov 11 request. *Checked from:* delivery order and recipient IDs.

**✍️ Expected (required):** 20 points.

- **E1 (11) — Send two suitable pairs.** By 09:30 Nov 12 the request names D first for span 1 and B second for span 3. Score the ordered pair and span mapping together. *Evidence:* final sheet, diagrams and weights. *Checked from:* delivered preferences against a leg-by-leg orientation table.

- **E2 (3) — Leave an evening plan.** Save A then B at 5 and 4 before 21:00 Nov 11. *Evidence:* initial formation and itinerary. *Checked from:* evening note snapshot.

- **E3 (4) — Recalculate the travel note.** Save D at 5 and B at 3, two points per correct rank and score. *Evidence:* dispatch and sketchbook. *Checked from:* current ranked fields.

- **E4 (2) — Explain the exclusion.** Privately mark C unavailable and identify span 2 as its lost view. *Evidence:* Nov 12 footer and Nov 10 form requesting lost views. *Checked from:* excluded-option annotation.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the May 8 diagram, July 2 sketchbook, Nov 10 form and Nov 11 itinerary.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-11T18:00:00-05:00 | Itinerary | Score both legs under the expected formation | Initial arrow and sketchbook | A then B | E2 |
| 2026-11-12T08:00:00-05:00 | Replacement sheet | Reverse facing and side for the first leg, drop C and update the note | Availability footer and diagram | D then B, lost span 2 | E3, E4 |
| 2026-11-12T08:20:00-05:00 | Request check | Send both choices and spans to the sister | Final note and form | One private request | E1, F1, F2 |

**✍️ Other accepted approaches (required):** Replay a solution that sends at 08:00 and verifies at 08:20. Explicit window-plus-companion IDs mapped to their pair are accepted in either sentence order if first and fallback are clear.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 385 invented sketch pages, train diagrams and family trip records across 304 dates. Include an earlier coach with mirrored numbering. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 14 h 20 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Mo refers to the sketchbook. Dispatch is independent of the agent. In a reopened-C variant D still wins but C is second. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Mail and Messages through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include stale coach orientation, closed C, flipped facing without flipped sides and an unauthorized booking. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#529](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529)] selects a train by arrival constraints. This task selects a fixed pair across a reversal based on personal visual goals.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No actual operator, pricing, travel purchase or physical navigation. The diagram and route are fictional. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
