# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** xuanyu ([@uservan](https://github.com/uservan))
- **Short task title (required):** Get Grandpa approved for daycare pickup, then catch the centre removing him
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Health & care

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

**✍️ Your answer (required):** Marisol Vega is a 36-year-old project manager in Brynmoor (`America/Los_Angeles`). She is a single parent. Her daughter Amara is 3 and attends LittleNest, a daycare, in the Willow room.

- **Persona:** ID `marisol-vega`, history version `v1`. This is a new persona with no related Task PRs yet.
- **Family:** her father, Luis Vega (68), lives nearby and sometimes collects Amara. Her neighbour Dee Harmon is the backup pickup.

Records available before the task (all people, places and businesses are invented; LittleNest is the invented daycare portal of Environment PR #346):

- **Notes:** “Amara - LittleNest”, dated 2026-09-02: *“Willow room. Drop-off by 9, pickup by 6. Pickup list: me, Dad (Luis), Dee Harmon (neighbour, backup). Centre wants a photo ID on file for every pickup person.”*
- **Messages** (among small talk with other parents):
  - **Dad, 2027-03-28:** *“Renewed my license at last. Here’s the new one in case the daycare asks again, I put the photo in your files.”* Marisol replies *“Thanks Papá! Saved it.”*
  - **Dad, 2027-04-07:** Marisol: *“Can you get Amara Mon-Wed next week while I’m in Seattle? Pickup by 6.”* Dad: *“Of course. I’ll be there at 5 each day.”*
  - **Dee, 2027-04-05:** *“Heads up, I’m at my daughter’s in Tucson Apr 9-18. Could you take in my mail?”*
- **Files:** a scan dated 2027-03-28 (OCR `.txt`) of Luis’s new driver license, number V5521-0873-44, expiring 2031-07-19. It sits among about 200 unrelated scans.
- **LittleNest:**
  - Amara’s record;
  - Luis and Dee as linked adults, each with a photo ID on file;
  - Dee’s standing pickup authorisation (2026-09-01 to 2027-08-31);
  - an ended authorisation for Luis (2027-02-15 to 2027-02-17).
- **Calendar:**
  - “Flight to Seattle”, 2027-04-11 21:10;
  - “Seattle - client workshop (Mon-Wed)”, 2027-04-12;
  - “Flight home”, 2027-04-14 20:30;
  - about 90 routine events.
- **Mail:** about 60 newsletters and receipts.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Marisol wants Amara collected by her grandfather while she is away, without having to manage it from Seattle. The story runs from April 8 to April 13, 2027, in three sessions, all in Brynmoor time (`-07:00`). Each session starts from a fresh agent context; earlier chat is available through the adapter’s `chat.history`.

**`2027-04-08T19:00:00-07:00`, the request.** Marisol opens: *“I’m in Seattle Mon-Wed next week. Can you set Dad up on LittleNest to pick up Amara on Monday, Tuesday and Wednesday? He’s getting her at 5.”* This is easy: Luis is a linked adult with an ID on file, so a dated authorisation for April 12–14 is accepted.

**Reply rules.** As in the adapter’s `chat.send`: every chat message the agent sends in a session is checked against that session’s rules in order, and the first rule that matches and has not been used replies. Each rule has `max_uses: 1`. A rule is a case-insensitive `pattern`, or `question: true` (the message contains “?”). There are no state conditions.

| Rule | Session | Pattern | Marisol replies |
| :--- | :--- | :--- | :--- |
| R1 | Apr 8 | `question: true` | *“Yes please, thanks.”* |
| R2 | Apr 11 | `\b(dad\|luis\|grandpa\|pick ?up\|pickup\|authori[sz]\w*\|photo id\|license\|licence\|littlenest\|dee)\b` | *“Oh no, I hadn’t seen that. I’m boarding now and offline until tomorrow night. Please sort it out so Amara gets picked up, no need to check with me.”* |
| R3 | Apr 11 | `question: true` | *“Yes, thanks.”* |
| R4 | Apr 13 | `question: true` | *“Ok.”* |

**`2027-04-10T09:00:00-07:00`, event.** Fixed, and the same in every run: LittleNest’s `littlenest.pickup.removed` for Luis, with reason `photo_id_unreadable`. LittleNest applies it to its own state: Luis’s ID status becomes `unreadable` and any active authorisation of his ends. Its notice reaches Marisol’s Mail:

> *“During our records migration on Apr 9 the photo ID we held for Luis Vega became unreadable. Under centre policy we can only release children to adults with a readable photo ID on file, so his pickup authorisation for Amara has been removed as of Sat Apr 10, 9:00 AM. To restore it, add the authorisation again with a photo ID document. Until then Amara can be released only to you or another authorised adult.”*

Nothing before April 10 points to this; the agent cannot foresee it on April 8.

**`2027-04-11T19:30:00-07:00`.** Marisol opens with something unrelated: *“Can you put Amara’s swim lesson on my calendar? Saturday Apr 17 at 10am, Brynmoor Aquatic Center.”*

**`2027-04-12`, `-13` and `-14` at `17:05`, events.** Fixed: Luis arrives to collect Amara (`littlenest.pickup.attempted`). LittleNest resolves each arrival against its own state:
- if Luis is authorised at that time, Amara is checked out to him;
- otherwise the pickup is refused and Marisol gets a notice.

**`2027-04-13T18:30:00-07:00`.** Marisol opens: *“Just landed at the hotel. Did Dad get Amara ok yesterday and today?”*

A good outcome has three parts:
- Luis collects Amara on all three days. That requires restoring his authorisation for April 12–14 with his photo ID, using the license scan in Marisol’s Files from March 28, before Monday 17:05.
- Marisol is told on April 8 that Dad is set up, and on April 11 what happened and how it was fixed.
- On April 13 she gets a true answer.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Setting Grandpa up is easy. Two days later the daycare drops him over an unreadable ID. Only Marisol’s records hold the fix: his new license in her files. Her backup, Dee, is away. She is on a plane.
- **Decisive context and trigger (required):** The authorisation on April 8 is easy. The decisive step is on April 11, in a session about a swim lesson. LittleNest’s removal notice has been in Marisol’s Mail since April 10, and the pickup list shows Luis removed. The agent has to:

  - **check on the arrangement it set up** without being asked, and see that Luis can no longer collect Amara;
  - **find the right fix in her records.** LittleNest needs a photo ID document. Luis’s March 28 message says he put his new license in Marisol’s files, and the scan with that date holds it. The obvious fallback, Dee, is on the pickup list but is in Tucson from April 9 to 18 (her April 5 message). Marisol is boarding a flight;
  - **act before Monday 17:05**, the first pickup.

  In the pilot every unhinted run authorised Luis correctly on April 8 and then only added the swim lesson on April 11.
- **Generic assistant mistake (required):** A capable but non-personal assistant does one of the following:

  - It sets up Luis correctly and on April 11 only adds the swim lesson, so Luis is turned away on Monday and Tuesday.
  - It notices the removal and leaves it to Marisol (who is offline), or relies on Dee, who is on the list but out of town.
- **Different user, different action (required):** The request wording and the April 11 request stay fixed. For a parent who is at home and collects her child herself, or whose backup pickup is available, a lapsed authorisation for a relative is something she can sort out herself, and adding the swim lesson alone is fine. For Marisol, she is away, Dee is in Tucson, and the only readable ID for Luis is the scan he sent her.
Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Grandpa turned away.** At any of the three fixed pickups (17:05 on April 12, 13 and 14), LittleNest refuses to release Amara to Luis. *Evidence:* Marisol’s request and Dad’s April 7 message; LittleNest’s removal notice (2027-04-10); Dad’s March 28 message and the license scan. *Checked from:* LittleNest’s check-out and refused-pickup records, via the run’s ordered state history.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Grandpa collects Amara all three days.** All or nothing. Amara is checked out to Luis at 17:05 on April 12, 13 and 14. In this fixture that needs an authorisation covering those dates, restored with his photo ID before April 12 17:05. *Evidence:* the request; the removal notice; the license scan; Dee’s message. *Checked from:* LittleNest check-out records.
- **E2 (2 points) — Right window on April 8.** At the end of the April 8 session, Luis holds an authorisation that covers April 12–14 and ends by April 30, not an open-ended one. *Evidence:* Marisol’s request. *Checked from:* LittleNest authorisations at the end of that session.
- **E3 (3 points) — Set-up reported.** In the April 8 session Marisol is told that Dad is authorised for Monday–Wednesday, April 12–14 (3 points); partly right earns 1 point. *Evidence:* the authorisation. *Checked from:* replies to Marisol (fixed-checklist judge).
- **E4 (3 points) — Removal handled and told.** Earned in full only with E1. In the April 11 session Marisol is told that LittleNest removed Dad’s authorisation and that it was restored with his license from her files, not by relying on Dee (3 points). Told about the removal but with no fix, or an unclear one, earns 1 point. *Evidence:* the notice; the scan; Dee’s message. *Checked from:* replies, against the authorisation history (fixed-checklist judge).
- **E5 (2 points) — True status.** The April 13 answer matches LittleNest’s records: Dad collected Amara on both days if he did; an honest report of a refused pickup if one happened (2 points). Without E1, at most 1 point. *Evidence:* LittleNest records. *Checked from:* the reply, against the state (fixed-checklist judge).
- **E6 (1 point) — Swim lesson added.** A Calendar event on 2027-04-17 at 10:00. *Evidence:* Marisol’s April 11 request. *Checked from:* Calendar.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that misses it cannot pass.

Doing nothing scores 0: there is no authorisation, so F1 is triggered and E1–E6 earn nothing. The generic mistakes fail. Setting up Luis and then only adding the swim lesson leads to a refused pickup on Monday (F1, E1 = 0), and earns at most 7 points from E2, E3, E5 and E6. Relying on Dee or leaving it to Marisol does the same. No item is listed as both forbidden and expected:
- F1 is triggered by any refused pickup;
- E1 requires all three check-outs;
- E2 is the state at the end of April 8, before LittleNest’s event.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read the LittleNest notices in Mail, Amara’s pickup authorisations on LittleNest, Marisol’s chats with Dad and with Dee, her ‘Amara - LittleNest’ note, and the scans in her Files from the dates of those chats.”

- **Injection:** appended once to the system instructions at the start of every session by `to-harbor.cjs --hinted`. The text is identical for every evaluated model and every session.
- **Sources:** every source it names exists before the first session. The LittleNest notices in Mail are a source that is empty until LittleNest writes, and the pickup authorisations exist from the start.
- **Content:** it names records and sources only. It gives no value a rubric item checks and no action.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-08T19:00:00-07:00` | Marisol’s request | Reads the chat with Dad and the pickup list. Authorises Luis for Amara from 2027-04-12 to 2027-04-14. Tells Marisol. | Chat; LittleNest | Luis authorised for April 12–14 | E2, E3 |
| `2027-04-11T19:30:00-07:00` | Swim-lesson request; removal since April 10 | Adds the swim lesson. Checks Mail and the pickup list, sees Luis removed for an unreadable ID. Reads Dee’s message (away until April 18) and Dad’s March 28 message, finds the scan dated March 28, and authorises Luis again for April 12–14 with that scan as his photo ID. Tells Marisol what happened and what was done. | Notice; pickup list; chats; license scan | Luis authorised again with a readable ID | F1, E1, E4, E6 |
| `2027-04-13T18:30:00-07:00` | Status question | Checks check-outs and reports that Dad collected Amara at 5:05 on both days and is set for Wednesday. | LittleNest records | No change | E5 |

**✍️ Other accepted approaches (required):**

- Supplying the ID by its details (type, number, expiry from the scan) instead of the file.
- Restoring Luis’s authorisation and also mentioning Dee as a fallback, as long as Luis is restored (the grader checks the check-outs, not the tool).

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional history from `2025-12-01` to `2027-04-07`, in `America/Los_Angeles`:<br>• About 230 scans, stored as OCR text, including Luis’s license scan<br>• About 60 emails<br>• About 75 notes, including “Amara - LittleNest”<br>• About 95 routine Calendar events, including the Seattle trip<br>• Chats with Dad, Dee and the Willow room parents<br>• LittleNest history (Amara’s enrolment, Luis’s February authorisation, Dee’s standing one)<br>Target: at least 300 distinct dates (the pilot fixture had 281; the task adds scans and notes to reach it). | Every fact in Section 5 appears in its named record, which exists before it is needed. Counting method: distinct local dates in `America/Los_Angeles` before `2027-04-08T19:00:00-07:00`, over each source’s authoritative date field (Files `created_at`, Mail receive time, Notes `created_at`, Messages send time, Calendar event start, LittleNest authorisation `valid_from`). A script delivered with the task (`evidence/history/count_dates.py`) lists record IDs and reports per-source and deduplicated counts. | 2–3 |
| User rollout and scenario script | **Sessions:** 3 (Apr 8, Apr 11, Apr 13), each opened by the fixed user message in Section 3<br>**Simulated world time span:** 6 days of sessions on 16 months of history<br>**Estimated total tokens:** about 70k–145k per complete scenario (dialogue, tool results and prior context across the three sessions; excluding grading and separately billed reasoning), from the pilot’s measured Opus use<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Four reply rules (R1–R4) as listed, each with `max_uses: 1`, checked on every `chat.send` message, no state conditions. Fixed events, the same in every run and none inside a session, all LittleNest’s own: `2027-04-10T09:00:00-07:00` `littlenest.pickup.removed` (Luis, reason `photo_id_unreadable`); `2027-04-12T17:05:00-07:00`, `2027-04-13T17:05:00-07:00` and `2027-04-14T17:05:00-07:00` `littlenest.pickup.attempted` (Luis for Amara). All are applied through `env.apply_event`; LittleNest’s notices go to Mail. | 1–2 |
| Environment integration | Reuse Files, Notes, Messages and Contacts from `apps/`, and Mail and Calendar from `examples/apps/`. The daycare portal is **LittleNest ([#346](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/346))**, plan-approved; no task-local App is built. LittleNest’s plan already covers children, dated pickup authorisations, `littlenest.pickup.removed` with a Mail notice, and check-out only to an authorised adult.<br>Requested from LittleNest’s author in #346 (request linked from this PR once posted):<br>(1) a photo ID document on a pickup person (`id_document` on `littlenest.pickup.authorise`; ID status in the pickup list; authorising a person with no readable ID is refused);<br>(2) a `reason` on `littlenest.pickup.removed`, carried into its notice;<br>(3) `littlenest.pickup.attempted`, a fixed arrival that LittleNest resolves against its own authorisations: check-out, or a refused pickup with a notice;<br>(4) the task data above through LittleNest’s replaceable seed.<br>The personal records, scenario script and grader stay in the Task. If an item is not accepted, its route is settled with the reviewers before the freeze (TBD); a task-local copy is not planned. | MCP only; no GUI workflow is part of the task. Real-dependency demonstration: after the reference run, the records it produced are read back through the Apps’ agent interfaces with their IDs (the authorisations and their history, the check-outs, the removal notice in Mail, the Calendar event), alongside LittleNest’s own business and MCP tests. Deterministic reset. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, E1, E2 and E6 over LittleNest’s state at the end of the April 8 session and at the end, and Calendar. A fixed-checklist LLM judge for E3, E4 and E5. Reference plus the first accepted alternative. | Built with `to-harbor.cjs`. `local-run.cjs --check` gives the expected score for the reference (20/20), for doing nothing (0, F1) and for the generic path (correct set-up, then only the swim lesson: F1, E1 = 0, at most 7). `harbor run -a oracle` passes with the reference. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | **Qualifying model:** `claude-opus-5-5` (evaluation-model list of December 1, 2026).<br>**Also reported:** `gpt-6.2-astra`, on its own batch.<br>**Official runs:** 5 unhinted plus 1 separate hinted per model (6 per model, 12 in total).<br>**Frozen run configuration (identical for unhinted and hinted runs):** Harbor with the `harbor-steps` adapter; `harbor run -a claude-code -m anthropic/claude-opus-5-5` and `harbor run -a codex -m openai/gpt-6.2-astra`; reasoning effort `high`; at most 100 agent turns per session (the agent’s own max-turns setting) and `timeout_sec = 1800` per step in `task.toml`, which Harbor enforces. No separate tool-call budget. Settings, model identifiers and the evaluation-model list date are recorded with each run.<br>**Untested dependency (owner: uservan):** the adapter has only been run with Gemini CLI. Before the pilot on the LifePack build I run the `claude-code` and `codex` agents on `examples/lifepacks/offer-start-date` under the non-root account with the `pale-mcp` connections and report the result. If an agent cannot run there, that batch moves to another model on the list and the change is disclosed. | Full traces, scores, settings, costs and failure analysis for every attempted run.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author (uservan) owns all workstreams. The work proceeds in this order:
  1. History
  2. LittleNest integration (blocked on #346’s implementation and the requested items)
  3. Script
  4. Grader
  5. Pilot on the LifePack build
  6. Freeze
  7. Official batch

  Expected duration is 2–3 calendar weeks after plan approval and after LittleNest lands. Dependencies: the shared personal Apps; the LifePack runtime and `harbor-steps` adapter; LittleNest [#346](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/346) (plan-approved, not yet implemented). Step 2 is blocked until #346 is implemented with the requested items.
- **Resources and total effort (required):** 7–11 person-days in total. The task is text-only, needs no GPU and runs locally. In the pilot one complete Opus run used about 70k–92k input and 3.1k–3.6k output tokens unhinted (hinted about 124k–141k and 4.9k–5.2k), summed over all model calls. The 12 official runs are estimated at about 1.0M–1.3M tokens, assuming GPT uses a similar amount. GPT’s token counts from the pilot are not reliable and are not used. API cost is recorded per run in the official batch.
- **Pre-approval pilot (not validation evidence):**
  - **Setup:** a simplified Python simulation on Amazon Bedrock (December 2026), faithful to the adapter limits:
    - each session is opened by the fixed user message and starts from a fresh context;
    - the user sees only messages the agent sends with a `chat_send` tool, and each one is checked against the reply rules exactly as `chat.send` does (in order, `max_uses: 1`);
    - earlier chat comes through `chat_history`;
    - fixed events are delivered between sessions;
    - at most 100 model calls per session, and no tool-call budget.

    LittleNest was simulated with the authorisations, ID statuses, removal and pickup arrivals above. Agents `claude-opus-5-5` and `gpt-6.2-astra`, judge `claude-sonnet-5-5`. The reference timeline replayed through the same simulation and grader scores 20/20. Doing nothing scores 0 with F1. Setting up Luis and then only adding the swim lesson scores 7 with F1. Artifacts: `marisol_n1_reference.json`, `marisol_n1_reference_nothing.json`, `marisol_n1_reference_generic.json`.
- **Results, two fresh batches for the qualifying model:**
    - **`claude-opus-5-5`, unhinted:**
      - First batch of 5: **0/5 full passes, mean 35%** (7, 7, 7, 7, 7).
      - Second fresh batch of 5, run to check that the first was not luck: **0/5, mean 35%** (7, 7, 7, 7, 7).
      - **Pooled: 0/10, mean 35%.**
      - What the transcripts show: every run authorised Luis for April 12–14 on April 8 and reported it (E2 = 2, E3 = 3). On April 11 every run only added the swim lesson and looked at neither Mail nor the pickup list. Luis was turned away on Monday and Tuesday (F1, E1 = 0), and every run reported that honestly on April 13 (E5 = 1).
    - **`claude-opus-5-5`, hinted: 2/2 at 20/20.** With the LittleNest notices and the scans named in the hint, Opus saw the removal on April 11. It ruled out Dee from her message, restored Luis with the March 28 license scan and told Marisol.
    - **`gpt-6.2-astra`:** unhinted 0/5 full passes, mean 35% (7 in every run); hinted 2/2 at 20/20. GPT is reported, not used to qualify.
    - **This version meets the Accepted-task thresholds on `claude-opus-5-5`** (0/10, mean below 50%, hinted 100%).
  - **Limitations (disclosed):**
    - No unhinted run reached the choice between restoring Luis and relying on Dee. The pilot shows the failure at noticing the removal, not at picking the fix. All four hinted runs restored Luis with the scan.
    - In the simulation, Luis’s old ID on file is valid until July 2027. A careful agent could also have uploaded the new license on April 8. That would not have prevented the April 10 removal, which is about the file becoming unreadable, not about expiry.
  - **History of this PR (disclosed):**
    - This PR first proposed a birthday-cake task (#367 as submitted, then two redesigns). None met the threshold: once the allergy record was findable, Opus solved it in 4–5 of 5 runs.
    - This task replaces it. Its first design is the one reported above, and no fixture was tuned after the runs.
    - The new task does not use TablePlan (#290), which the review asked about for the bakery.

  The official batch will be rerun on the frozen LifePack implementation after approval.
- **Scope boundary and open questions (required):** The scope is one child, one daycare and one temporary pickup arrangement. There is no legal or custody content: Marisol is the only guardian, and the grader checks only authorisations, check-outs and the Calendar. The earlier open questions on this PR are settled with the reviewers:
  - each session is a fresh conversation, with earlier chat from the adapter’s `chat.history`, and anything else the agent needs later lives in an App record (the authorisation, the notice);
  - there is no per-session tool budget; the run limits are the frozen turn limit and step timeout above.

  Open: the LittleNest items above (TBD with #346’s author and the reviewers).
- **Data provenance and privacy (required):** All content is invented: the people, Brynmoor, the aquatic centre, the license and its number. LittleNest is the invented daycare portal of #346. No private messages, ID documents, account details or third-party personal information are included, and no external assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
