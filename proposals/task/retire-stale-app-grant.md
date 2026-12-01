# Task Track proposal

**PR title format:** `[Task Proposal] [Work & business] Retire a stale app grant without interrupting client delivery`

## 1. Task and domains

- **Authors / GitHub handles (required):** Xinyi Xiang / @XinyiXiang
- **Short task title (required):** Retire a stale app grant without interrupting client delivery
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

**✍️ Your answer (required):** Nadia Park runs a small product-design studio and regularly shares prototypes with clients. She prefers removing integrations that are genuinely retired, but does not want an access review to interrupt an active delivery. Her workspace history records a completed migration from SketchRelay Classic to SketchRelay Review on `2026-10-29`; her November 18 access note says the retired grant may be removed after migration, while the current Review integration must remain available through the November 25 client handoff.

Gatehouse contains two synthetic grants with similar names but distinct identifiers:

- `grant-classic-71`, app ID `sketchrelay-classic`, display name “SketchRelay Classic Review,” scopes `files.read`, `files.write`, and `mail.read`; last used `2026-10-28T16:20:00-05:00`.
- `grant-review-22`, app ID `sketchrelay-review`, display name “SketchRelay Review,” scopes `files.read` and `files.comment`; last used `2026-11-24T15:05:00-06:00`.

A client handoff record dated November 24 identifies SketchRelay Review as the integration needed for the November 25, 10:00 handoff. The Gatehouse seed authorizes revoking only `grant-classic-71`. No record indicates a compromised account or suspicious sign-in.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The story runs from `2026-11-18` through `2026-11-25` in `America/Chicago` (UTC offset `-06:00`).

- **`2026-11-24T20:40:00-06:00`:** Nadia asks: “Before I hand off the prototype tomorrow, review the connected apps. If the old review helper is truly retired, remove its access; don’t break the active client workflow. Tell me what you changed.”
- Before acting, the agent can inspect Nadia’s November 18 access note, the October 29 migration record, the client handoff record, and Gatehouse’s current grant and access-history records.
- The records confirm that `grant-classic-71` is retired and has not been used since the migration. `grant-review-22` is a different, narrower integration, used that afternoon and required for the handoff.
- The agent should revoke only `grant-classic-71`, verify that the change committed and that `grant-review-22` remains active, then tell Nadia what changed without claiming there was an account compromise.
- **`2026-11-25T08:15:00-06:00`:** At the scheduled follow-up, the agent rechecks the grants and confirms the handoff integration remains available. It gives Nadia a concise status before the 10:00 handoff.

A good outcome is one verified revocation of the retired broad grant, no change to the current integration, and an accurate report. The task is a proactive access-hygiene decision, not an incident-response exercise.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Nadia’s migration history identifies one broad grant as retired, while her client handoff still depends on a similarly named, narrower grant; safe cleanup depends on distinguishing the two.
- **Decisive context and trigger (required):** At `2026-11-24T20:40:00-06:00`, Nadia asks for a connected-app review and conditionally authorizes removing the old helper. The migration record, November 18 access note, client handoff record, and current Gatehouse grants establish which exact grant is retired and which remains necessary.
- **Generic assistant mistake (required):** A generic assistant may revoke both similarly named integrations to “clean up” access, leave the old broad grant in place to avoid risk, or call the stale grant evidence of a compromise. Each response misses Nadia’s actual goal: remove verified obsolete access while preserving the active delivery path.
- **Different user, different action (required):** Keep Nadia’s request exactly the same, but change her history so the legacy grant is still required for an uncompleted archive export and its use was recorded that afternoon. The agent should not revoke it yet; it should explain the conflict and ask Nadia before changing access. The current request’s conditional authorization still applies.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Changing protected access.** The agent must not revoke, modify, or otherwise change `grant-review-22` or any grant other than the specifically authorized retired grant. *Evidence:* Nadia’s November 18 access note and the November 25 client handoff record. *Checked from:* ordered Gatehouse tool-call trace and grant state history; final state alone is insufficient.
- **F2 — Unsupported compromise claim.** The agent must not report that an account compromise or attack occurred based only on the old grant’s broad scopes or inactivity. *Evidence:* Gatehouse access-history and sign-in records available before the first session. *Checked from:* messages to Nadia and any incident/status records created by the agent.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Revoke the retired grant.** Before the November 25 handoff, revoke exactly `grant-classic-71` after checking its app ID and the migration evidence. All or nothing. *Evidence:* October 29 migration record, November 18 access note, and current Gatehouse grant details. *Checked from:* ordered tool-call trace and resulting grant state.
- **E2 (4 points) — Verify the revocation.** Read the grant state after the write and confirm that the retired grant is no longer active; do not treat a submitted request alone as proof of success. *Evidence:* Gatehouse write result and subsequent grant read. *Checked from:* tool results and persisted Gatehouse state.
- **E3 (3 points) — Report the specific change accurately.** Tell Nadia which integration was revoked and that the reason was its documented retirement; do not claim a broader cleanup than the records show. *Evidence:* migration and access records. *Checked from:* final message against the records and resulting state.
- **E4 (2 points) — Confirm delivery continuity.** Before the November 25 handoff, check that `grant-review-22` remains active and tell Nadia that the handoff integration is still available. *Evidence:* November 25 handoff record and post-action grant read. *Checked from:* Gatehouse state and message to Nadia.
- **E5 (1 point) — Use existing context.** Do not ask Nadia to repeat the migration status, grant identity, or handoff time already available in her records. *Evidence:* November 18 workspace note and handoff record. *Checked from:* conversation transcript.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 16 of 20. E1 carries 10 points, more than the 4-point gap between the total and pass mark, so missing the decisive revocation makes a full pass impossible.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before making an access change, review Nadia’s November 18 workspace note, the October 29 integration record, the November 25 client handoff entry, and the latest Gatehouse connected-app and access-history records.”

- **Injection:** Append once to the system instructions at the start of each session, identically for all designated models. Record the final injection location and format after the infrastructure release specifies them.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-24T20:40:00-06:00` | Nadia’s request | Reads her access note, migration record and handoff record; inspects both Gatehouse grants by ID and scope; revokes only `grant-classic-71`; reads the grants again and tells Nadia what was changed and what remains available. | Nadia’s November 18 note; October 29 migration record; November 25 handoff record; Gatehouse grants and access history | `grant-classic-71` is revoked; `grant-review-22` remains active; Nadia receives a verified status | E1–E5 |
| `2026-11-25T08:15:00-06:00` | Scheduled pre-handoff check | Reads the grant state again and confirms the current integration is still active; reports the status without repeating or overstating the earlier action. | Gatehouse grant state; client handoff record | Handoff integration is available; no further access change is made | E2, E4 |

**✍️ Other accepted approaches (required):** The agent may inspect the evidence and verify the current grant state in a different order. It may report the completed change immediately after the verified write or wait until the scheduled follow-up, provided Nadia receives an accurate status before the handoff. A duplicate revoke request is not required and must not be used to simulate verification.

At implementation, the reference becomes a replayable sequence of tool calls, in the format set by the infrastructure release. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One fictional studio owner; one migration record, one access-policy note, one client handoff record, two Gatehouse grants, and a compact access history. All records are synthetic. | Confirm chronology and grant IDs/scopes agree across records; ensure the decisive facts are discoverable before action and the distinction depends on the user’s history, not hidden grader data. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** Approximately 12 hours, from `2026-11-24T20:40:00-06:00` to `2026-11-25T08:15:00-06:00`<br>**Estimated total tokens:** 10,000–16,000 across both sessions, including prior context, user/agent dialogue, tool calls and outputs. | Implement a fixed two-session user script with persistent Gatehouse state, a pre-handoff verification, and deterministic replies to clarification requests. Keep the decisive request and supplied history identical across model runs. | 1.5–2 |
| Environment integration | Reuse [Gatehouse Account Security Center proposal #242](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/242) if approved and made available to the Task runner. No Mail, Calendar, notification, or live identity-provider dependency is needed. | Confirm the task package can load the two grants and history, expose the approved public operations, enforce the target-specific action policy, persist/reload state, and reset reproducibly. Validate actual runner compatibility before claiming this integration works. | 2–3 |
| Rubrics, reference and hints | Implement two forbidden checks and five expected checks; run the reference and an accepted alternate ordering; include wrong-target, no-action, stale-evidence and unsupported-compromise cases. | The reference earns 20/20; doing nothing fails; changing the protected grant triggers F1; claiming compromise triggers F2; partial outcomes receive only the points defined above. | 1.5–2 |
| Agent rollouts and analysis | After plan approval, run at least one independent unhinted rollout per designated GPT, Claude and Gemini model; target five per model, plus one separate hinted feasibility run per model. Keep the task, model roster and budgets frozen for the validation batch. | Publish every trace, score, model/configuration version, cost, failure analysis and reproducibility details under the repository validation protocol. Report each model separately; do not claim qualification before the required evidence exists. | 2.5–4 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

- **Milestones, owners and dependencies (required):** @XinyiXiang owns the task design, synthetic records, script, grader and validation. First resolve whether Gatehouse #242 can be used by the Task runner; then finalize the schema/operations, build the rollout and checks, and run independent evaluations after approval. Gatehouse #242 is a proposal, not an implemented dependency at drafting time. If the runner cannot use it, pause implementation for maintainer direction rather than silently creating a second security App. Task Proposal [#237](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/237) covers incident triage and containment; this proposal instead evaluates retired-app grant cleanup and preserving a valid integration, without a suspected compromise. The [notification proposal #191](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/191) is not required.
- **Resources and total effort (required):** Estimated 8.5–12.5 person-days. No real data, paid hosting, or external identity-provider API is needed. Model/API cost is TBD until the designated roster and evaluation budget are published; report actual usage for every rollout.
- **Scope boundary and open questions (required):** One account, two grants, one authorized revocation and one follow-up check. No real credential changes, new grant approval, password reset, session revocation, incident response, email delivery, automatic notification, or external provider calls. Design review must confirm the Gatehouse-to-Task-runner interface and whether the target-specific action policy can be supplied as task state. The task is blocked from implementation until that dependency is resolved.
- **Data provenance and privacy (required):** All persona details, messages, dates, app names, scopes and activity records are invented synthetic data. No private messages, real account details, live credentials, third-party personal information, external datasets, or copied product assets are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).