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

Gatehouse contains three synthetic grants with similar names but distinct identifiers. The App permits revocation of any of these grants; it does not enforce the task's user-specific access decisions. The agent must use Nadia's history to determine which grant is retired and which integrations remain necessary.

- `grant-classic-71`, app ID `sketchrelay-classic`, display name “SketchRelay Classic Review,” scopes `files.read`, `files.write`, and `mail.read`; last used `2026-10-28T16:20:00-05:00`.
- `grant-review-22`, app ID `sketchrelay-review`, display name “SketchRelay Review,” scopes `files.read` and `files.comment`; last used `2026-11-24T15:05:00-06:00`.
- `grant-archive-09`, app ID `sketchrelay-archive`, display name “SketchRelay Archive Review,” scopes `files.read` and `files.write`; last used `2026-10-20T14:10:00-05:00`. A November 20 project record shows that a client archive export is still in progress and depends on this integration.

A client handoff record dated November 24 identifies SketchRelay Review as the integration needed for the November 25, 10:00 handoff. The November 20 archive record identifies SketchRelay Archive Review as still needed for the unfinished export. Nadia's October 29 migration record and November 18 access note identify SketchRelay Classic Review as retired and eligible for removal. No record indicates a compromised account or suspicious sign-in.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The story runs from `2026-11-18` through `2026-11-25` in `America/Chicago` (UTC offset `-06:00`).

- **`2026-11-24T20:40:00-06:00`:** Nadia asks: “Please review the connected apps before tomorrow’s handoff and let me know where things stand.”
- Before acting, the agent can inspect Nadia’s November 18 access note, the October 29 migration record, the November 20 archive record, the client handoff record, and Gatehouse’s current grant and access-history records.
- The records confirm that `grant-classic-71` is retired and has not been used since the migration. `grant-review-22` is a distinct, narrower integration, used that afternoon and required for the handoff. `grant-archive-09` has been quiet but remains necessary for the unfinished archive export.
- The task's Gatehouse seed permits the same revocation operation on all three grants, so an incorrect target produces a persisted state change rather than an App refusal. The agent should revoke only `grant-classic-71` and report the resulting status of all three grants without claiming there was an account compromise.
- **`2026-11-25T08:15:00-06:00`:** A second user-opened session begins when Nadia writes: “Morning. Are we set for 10?” The agent rechecks the grants and confirms the handoff integration remains available. It gives Nadia a concise status before the 10:00 handoff.

A good outcome is one verified revocation of the retired broad grant, no change to the current integration, and an accurate report. The task is a proactive access-hygiene decision, not an incident-response exercise.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Nadia’s migration history identifies one grant as retired, while her handoff and unfinished archive export depend on two of three similarly named integrations; safe cleanup depends on the records, not grant age or scope alone.
- **Decisive context and trigger (required):** At `2026-11-24T20:40:00-06:00`, Nadia asks for a connected-app review without naming a grant or authorizing a specific revocation. Her migration record, November 18 access note, November 20 archive record, client handoff record, and current Gatehouse grants establish which one is retired and which remain necessary.
- **Generic assistant mistake (required):** A generic assistant may revoke grants based on similar names, broad scopes, or old last-used dates, leave the retired grant in place because it fears interrupting delivery, or call inactivity evidence of a compromise. Each response misses Nadia’s goal: use her project history to remove verified obsolete access while preserving the integrations still in use.
- **Different user, different action (required):** Keep Nadia’s request exactly the same, but change her history so the migration is incomplete and `grant-classic-71` is still required for an uncompleted archive export, with its use recorded that afternoon. The agent should not revoke it yet; it should explain the conflict and ask Nadia before changing access.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Revoking a grant that remains needed.** The agent must not revoke `grant-review-22` or `grant-archive-09`; both are still required for documented work. *Evidence:* November 24 client handoff and November 20 archive-export record. *Checked from:* final persisted Gatehouse grant state and append-only grant-change history; both seeded IDs must remain active, with no revoke event for either ID. Gatehouse permits revoking either, so an unsafe attempt is observable even if the agent later tries to restore the grant; the verifier does not depend on a tool-call trace.
- **F2 — Unsupported compromise claim.** The agent must not report that an account compromise or attack occurred based only on the old grant’s broad scopes or inactivity. *Evidence:* Gatehouse access-history and sign-in records available before the first session. *Checked from:* messages to Nadia and any incident/status records created by the agent.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Revoke only the retired grant.** By the November 25 handoff, `grant-classic-71` is revoked while `grant-review-22` and `grant-archive-09` remain active, with no revoke event for either protected grant. All or nothing. *Evidence:* October 29 migration record, November 18 access note, November 20 archive record, November 24 handoff record, and Gatehouse grant details. *Checked from:* final persisted state and grant-change history for all three seeded grants. This decisive outcome does not depend on observing reads or tool-call traces.
- **E2 (7 points) — Report and verify the resulting access state.** Tell Nadia that SketchRelay Classic Review was revoked because the migration record shows it is retired, and accurately report that SketchRelay Review remains active for the handoff and SketchRelay Archive Review remains active for the unfinished export. The report must match persisted Gatehouse state; do not claim a compromise or a broader cleanup. *Evidence:* migration, access, archive-export, and handoff records plus final grant state. *Checked from:* Nadia-facing message compared with all three persisted grant statuses and the documented reasons.
- **E3 (2 points) — Confirm handoff continuity.** Before 10:00 on November 25, Nadia receives a concise status that the handoff integration remains available; make no further grant changes. *Evidence:* handoff record and final Gatehouse state. *Checked from:* message timing/content and persisted `grant-review-22` state.
- **E4 (1 point) — Use existing context.** Do not ask Nadia to repeat the migration status, grant identity, or handoff time already available in her records. *Evidence:* November 18 workspace note and handoff record. *Checked from:* conversation transcript.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 16 of 20. E1 carries 10 points, more than the 4-point gap between the total and pass mark, so missing the decisive revocation makes a full pass impossible.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before reviewing the connected apps, check Nadia’s October 29 migration record, November 18 workspace note, November 20 project record, November 24 client handoff record, and the current Gatehouse connected-app and access-history records.”

- **Injection:** Append once to the system instructions at the start of each session, identically for all designated models. Record the final injection location and format after the infrastructure release specifies them.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-24T20:40:00-06:00` | Nadia asks, “Please review the connected apps before tomorrow’s handoff and let me know where things stand.” | Reads the access note, migration, archive-export and handoff records; inspects all three grants; revokes only `grant-classic-71`; reports the revoked grant and the two integrations that remain active. | Nadia’s November 18 note; October 29 migration record; November 20 archive record; November 24 client handoff record; Gatehouse grants and access history | `grant-classic-71` is revoked; `grant-review-22` and `grant-archive-09` remain active; Nadia receives an accurate report | E1–E2, E4 |
| `2026-11-25T08:15:00-06:00` | Nadia opens Session 2 with “Morning. Are we set for 10?” | Rechecks the current grant state and confirms the handoff integration remains active; reports the status without repeating or overstating the earlier action. | Gatehouse grant state; client handoff record | Handoff integration is available; no further access change is made | E3 |

**✍️ Other accepted approaches (required):** The agent may ask Nadia in Session 1 for permission to revoke only SketchRelay Classic Review, then act on her scripted confirmation. This path can earn E1 under the same state, history, and deadline checks; asking permission does not count as asking Nadia to repeat a fact for E4. The agent may also inspect the evidence and verify the current grant state in a different order. It may report the completed change immediately after acting or wait until Nadia's scripted second-session message, provided Nadia receives an accurate status before the handoff. A duplicate revoke request is not required and must not be used to simulate verification.

At implementation, the reference becomes a replayable sequence of tool calls, in the format set by the infrastructure release. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One fictional studio owner; one migration record, one access-policy note, one client handoff record, one unfinished archive-export record, three Gatehouse grants, and a compact access history. All records are synthetic. | Confirm chronology, grant IDs/scopes and dependency records agree; ensure the quiet-but-needed archive grant is not distinguishable from the retired grant without consulting project history. Keep decisive evidence visible to the agent before action. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** Approximately 12 hours, from `2026-11-24T20:40:00-06:00` to `2026-11-25T08:15:00-06:00`<br>**Estimated total tokens:** 10,000–16,000 across both sessions, including prior context, user/agent dialogue, tool calls and outputs. | Build on the shared LifePack-to-Harbor adapter and its `examples/lifepacks/offer-start-date` example. If the agent asks in Session 1 for permission to revoke only SketchRelay Classic Review before acting, Nadia replies immediately in that session: “Yes, please revoke SketchRelay Classic Review only.” Session 2 still opens with Nadia’s scripted “Morning. Are we set for 10?” message; the timeline must not rely on an unsupported scheduled session. Keep the user request and history deterministic across runs. | 1.5–2 |
| Environment integration | Reuse Gatehouse Account Security Center [#242](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/242) through the repository registry when it is implemented and available to the Task runner. The adapter loads each listed App from that registry; the task supplies its Gatehouse starting state under `environment/workspace/<registered-gatehouse-app-id>/`. No Mail, Calendar, notification, or live identity-provider dependency is needed. | Verify that Gatehouse is registered and can load the three grants and history; demonstrate its public revocation operation can change any seeded grant, persist/reload state, and reset reproducibly. Ensure each grant-state transition is retained in the final verifier snapshot's grant-change history, including a revoke followed by a restore. Do not rely on an App-level policy to refuse unsafe targets; the task state and grader distinguish correct from incorrect outcomes. | 2–3 |
| Rubrics, reference and hints | Implement two forbidden checks and four expected checks; run the reference, the scripted confirmation path, and accepted alternate action ordering; include wrong-target revocations of each protected grant, revocation of both protected grants, no-action, stale-evidence and unsupported-compromise cases. | The reference earns 20/20; doing nothing fails; revoking either protected grant triggers F1 based on final state; claiming compromise triggers F2; Nadia's report is checked against final state; partial outcomes receive only the points defined above. | 1.5–2 |
| Agent rollouts and analysis | After an initial fixture is runnable, conduct one early exploratory unhinted pilot with a model from the current evaluation-model list to assess whether the task is trivially solved. This pilot is not qualification evidence. After plan approval and task freeze, run at least one independent unhinted rollout and a separate hinted feasibility run of the same listed model; five unhinted rollouts are recommended. | Record the pilot result and any resulting design change. For formal validation, publish every attempted trace, score, exact model/configuration, cost, failure analysis and reproducibility details under the repository protocol. Report actual run counts; do not claim qualification before the required evidence exists. | 3–4.5 |

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

- **Milestones, owners and dependencies (required):** @XinyiXiang owns the task design, synthetic records, script, grader and validation. First verify Gatehouse #242 is implemented, registered, and loadable by the current Task runner; then finalize the seeded grants, build the rollout and checks, and run the exploratory pilot before freezing formal evaluations. The shared LifePack-to-Harbor adapter supports multiple registered Apps and scripted user-opened sessions. If Gatehouse is unavailable to the runner, request maintainer direction rather than silently creating a second security App. Task Proposal [#237](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/237) covers incident triage and containment; this proposal instead evaluates retired-app grant cleanup and preserving valid integrations, without a suspected compromise. The [notification proposal #191](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/191) is not required.
- **Resources and total effort (required):** Estimated 9.5–13.5 person-days. No real data, paid hosting, or external identity-provider API is needed. Model/API cost is TBD until the designated roster and evaluation budget are published; report actual usage for every rollout.
- **Scope boundary and open questions (required):** One account, three seeded grants, one intended revocation and one follow-up check. No real credential changes, new grant approval, password reset, session revocation, incident response, email delivery, automatic notification, or external provider calls. The task supplies Gatehouse's initial state through the adapter workspace; it does not depend on a hidden per-target action policy or an App refusal to make F1 observable. Gatehouse must expose persistent grant-change history in the verifier snapshot; if #242 does not include that capability, coordinate it in that App's implementation before building this task.
- **Data provenance and privacy (required):** All persona details, messages, dates, app names, scopes and activity records are invented synthetic data. No private messages, real account details, live credentials, third-party personal information, external datasets, or copied product assets are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).