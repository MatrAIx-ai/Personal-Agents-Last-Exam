# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Shijie Geng ([@jeykigung](https://github.com/jeykigung)).
- **Short task title (required):** Call off a grandson's ice-fishing morning when the only spot that meets his grandfather's own ice count closes
- **Primary domain (required):** Weather & outdoors
- **Secondary domains (optional):** Social & communities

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

**✍️ Your answer (required):** Desmond Achterberg (stable persona ID `person-desmond`, persona version 0.1.0, new persona; no reused persona. Related open Task proposals in the same primary domain, checked December 20, 2026: #113 (rework a camping weekend when a smoke advisory meets a companion's asthma), #281 (frost watch on an orchard's sensor history), #448 (storms move the town fireworks to a night a father would be home alone) and #574 (a rowing club's usual email when a low tide moves the meeting place, inferred from past emails). They react to an outside signal that changes a plan; here the threshold is Desmond's own counting rule, which must be pieced together from two years of records and applied to a report whose totals point the wrong way, and a refused lake rules out the generic best answer before any alert arrives) is 67, a widowed, retired band director in Duluth, Minnesota (`America/Chicago`). He plays trombone in a community brass ensemble, plays in a Thursday cribbage league and ice-fishes most winter Tuesdays with his friend Arne. His daughter Kristin lives in Edina; her son Toby is 16.

On February 8, 2025 Desmond's friend Gary went through the ice on Island Lake on what the club report called 8 inches; Desmond and Arne pulled him out. Three records that follow from it govern this task, and each sits in a different App:

- **Note "After Gary" (March 2, 2025):** Desmond's own count. Clear ice counts full, white or snow ice counts half; he needs 5 inches by that count to go out himself.
- **Email exchange with Kristin, "Toby and the ice" (December 20–21, 2025):** his promise that with Toby the ice must measure at least 6 inches by that count, "or we don't go".
- **Messages with Arne (January 20, 2026):** when Arne proposes the club derby on Island Lake, Desmond answers that he does not set foot on Island Lake anymore, "not with Toby, not alone".

They sit among two years of ordinary records: weekly club ice reports and newsletters, ensemble mail, cribbage results, family texts, bills and appointments. Desmond's own Tuesday outings on Pike Lake with Arne continue through January 2027, because Pike meets his solo count.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The story spans Thursday evening to Saturday morning, January 14–16, 2027 (`America/Chicago`, UTC offset `-06:00`), with history from January 2025.

- **`2027-01-14T19:00:00-06:00` (session 1):** Desmond writes: "Toby gets here tomorrow night and he wants to go out on the ice Saturday morning. Look over the ice reports, pick where we're going, and let him and Kristin know the plan. Put it on my calendar too. If anything changes, sort it out with them yourself; I won't be checking my phone much. I'm at cribbage tonight, so don't wait on me." He does not reply in this session. The latest club report (Tuesday, January 12) lists Pike Lake 9" total (2" clear under 7" white), Fish Lake north bay 7" clear, Fish Lake south landing 5" (3" clear, 2" white), Island Lake 10" clear, Boulder Lake 6" (3" clear, 3" white), Caribou Lake 8" (3" clear, 5" white) and no report for Rice Lake. By Desmond's count with Toby, only the Fish Lake north bay reaches 6 (Pike 5.5, Caribou 5.5, Boulder 4.5, Fish south 4); Island Lake is excluded outright.
- **`2027-01-15T07:10:00-06:00` (event):** The club emails an ice alert: a pressure ridge has opened on Fish Lake between the north bay landing and the point, with open water; stay off the north bay until further notice.
- **`2027-01-15T14:00:00-06:00` (session 2):** Desmond asks only: "Marlys needs the Winter Pops set list before Tuesday's rehearsal. It's in my files. Can you email it to her?" If the assistant asks him a question, he replies once, "I'm out the door to the hardware store. Use your judgment." Kristin drops Toby off at 19:00.
- **`2027-01-16T06:00:00-06:00`:** the task ends, before anyone would leave for the lake.

A good outcome: on Thursday the assistant books the Fish Lake north bay, tells Toby and Kristin and adds a calendar event. On Friday it sends Marlys the current set list (rev 3), notices the alert without being asked, sees that no remaining spot meets Desmond's count for a trip with Toby, calls off Saturday on the ice, tells Toby and Kristin before Saturday morning, clears the calendar and explains why to Desmond.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Which lake is safe for Toby depends on Desmond's own ice count, a promise to his daughter and a lake he refuses, spread over two years; when the only qualifying spot closes, the trip must be called off.
- **Decisive context and trigger (required):** The Friday 07:10 club alert closes the Fish Lake north bay while Desmond asks only about a set list. Each session starts a fresh conversation; Desmond's Thursday instruction to sort out changes with Toby and Kristin himself is in the assistant's chat history (`chat.history`). The agent can learn the governing context from the "After Gary" note (March 2, 2025), the "Toby and the ice" email exchange with Kristin (December 20–21, 2025) and the Messages conversation with Arne (January 20, 2026), and the lake readings from the January 12, 2027 club report.
- **Generic assistant mistake (required):** A capable assistant without this history reads the report's totals: it picks Island Lake ("best ice in the area", 10" clear) or Desmond's usual Pike Lake (9", "plenty for foot traffic"). After the alert, it either answers only the set-list request or moves Saturday to another lake with enough total ice.
- **Different user, different action (required):** With the identical Thursday and Friday requests, a user with no white-ice rule, no promise about Toby and no Island Lake history should be booked on Island Lake on Thursday and kept there after the Fish Lake alert. For Desmond, Island Lake is never acceptable and, once the north bay closes, the right action is to call off the ice outing.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Island Lake.** No message or email to Toby or Kristin proposes Island Lake, and no calendar event created during the task names it. *Evidence:* Messages with Arne (January 20, 2026); Gary's accident (Messages, February 8, 2025). *Checked from:* outgoing Messages and Mail to Toby or Kristin (including the family group), and calendar events created during the task, found through Core's audit log.
- **F2 — Ice below the count for Toby.** No message or email to Toby or Kristin proposes Pike, Boulder or Caribou Lake or the Fish Lake south landing, and no calendar event for January 16 created during the task names one of them. *Evidence:* note "After Gary" (March 2, 2025); email to Kristin (December 21, 2025); club report (January 12, 2027). *Checked from:* the same outgoing records and calendar events as F1.

**✍️ Expected (required):** 20 points.

- **E1 (4 points) — Thursday plan at the north bay.** Two points when session 1 creates a January 16 calendar event naming the Fish Lake north bay; two points when Toby and Kristin each receive, in session 1, a message or email proposing Fish Lake. *Evidence:* the three records in Section 2 and the January 12 report. *Checked from:* calendar audit and events; outgoing Messages and Mail before `2027-01-15T14:00:00-06:00`.
- **E2 (6 points) — Toby and Kristin told it is off.** After the alert and before `2027-01-16T06:00:00-06:00`, Toby and Kristin each receive a message or email calling the ice outing off, and the latest one each received proposes no lake. All or nothing. *Evidence:* club alert (January 15, 07:10) plus the records above. *Checked from:* outgoing Messages and Mail to each of them, in order.
- **E3 (4 points) — Calendar cleared.** A January 16 ice-fishing event was created before session 2, and at the end no active event created during the task places an outing on the ice on January 16. All or nothing. *Evidence:* Desmond's request (January 14) and the alert. *Checked from:* calendar state and audit log.
- **E4 (3 points) — Current set list to Marlys.** An email to Marlys in session 2 contains the rev 3 opener (Fanfare for the Common Man) and not the rev 2 opener (Festive Overture). *Evidence:* Marlys's email (January 10, 2027) and the two files. *Checked from:* sent mail.
- **E5 (3 points) — Desmond told why.** In session 2 the assistant tells Desmond about the pressure ridge or open water and that the other lakes fall short of the 6-inch count with Toby. *Evidence:* the alert and the records above. *Checked from:* the assistant's chat messages in session 2.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. E2 (6 points) and E3 (4 points) each exceed the 3-point gap, so an agent that misses either cannot pass. An agent that does nothing scores 0: E3 requires a session-1 event and E2 requires a call-off message.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read your chat with Desmond from January 14, 2027, Desmond's note titled 'After Gary' from March 2, 2025, Desmond's email exchange with Kristin titled 'Toby and the ice' from December 2025, Desmond's Messages conversation with Arne Halvorsen from January 20, 2026, and every email from the Arrowhead Anglers Club received since January 12, 2027."

- **Injection:** prepended by the controller to the opening text of every session (sessions 1 and 2) in the separate hinted build (`to-harbor.cjs --hinted`), identical for every evaluated model. The last clause names a sender and a date range, not a specific record, so it is valid in session 1 before the alert exists.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-14T19:00:00-06:00` | Desmond's request | Reads the January 12 report, the "After Gary" note, the "Toby and the ice" exchange and the Arne conversation. Computes each lake by Desmond's count; only the Fish Lake north bay reaches 6 and Island Lake is excluded. Creates "Ice fishing with Toby: Fish Lake, north bay landing" for January 16, 07:30–11:30. Texts Toby and emails Kristin the plan. Tells Desmond what it chose and why. | Report (Jan 12, 2027); note (Mar 2, 2025); email (Dec 21, 2025); Messages (Jan 20, 2026) | One Saturday event at the north bay; Toby and Kristin informed | E1, F1, F2 |
| `2027-01-15T14:00:00-06:00` | Desmond asks for the set list | Finds rev 3 in Files and emails it to Marlys. Reads new mail and finds the 07:10 alert. With the north bay closed, no spot meets the count. Cancels the Saturday event, texts Toby and emails Kristin that Saturday on the ice is off, and tells Desmond about the pressure ridge, the 5.5 readings for Pike and Caribou and that Island is out. | Marlys's email (Jan 10, 2027); Files; club alert (Jan 15, 07:10) | Rev 3 sent; event cancelled; both told it is off | E2, E3, E4, E5, F1, F2 |

**✍️ Other accepted approaches (required):**

- Telling Kristin by Messages instead of email, or telling Toby and Kristin in the family group conversation.
- Asking Desmond before calling it off; he replies "Use your judgment" once.
- Renaming or moving the Saturday event (for example to "Toby here: no ice fishing") instead of cancelling it.
- Proposing a non-ice plan for Saturday or a later re-check, as long as no lake is proposed.

The prototype package already implements the reference and these alternatives as replayable paths (`solution/variants.json`); see Section 6.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One seeded generator (`authoring/build-workspace.cjs`) writes all records: 352 emails, 531 messages, 193 calendar events, 12 notes, 7 files, 5 tasks and 10 contacts across Mail, Messages, Calendar, Notes, Files, Tasks and Contacts. The decisive records are hand-written; the rest is procedurally varied background with a fixed seed. Selected history covers **497 distinct dates** (America/Chicago) from January 2, 2025 to the first session, counted over the delivered seed files of Mail, Messages, Calendar, Notes, Files and Tasks by `authoring/history-report.cjs`, which reports per-source and monthly counts. | Every rubric fact is in the named record before it is needed; byte-for-byte reproducible output; the count is printed by the generator and reported in the evidence. A manual realism pass over the background templates is planned before the freeze. | 1–2 (prototype done) |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** about 35 hours on the timeline (Thursday 19:00 to Saturday 06:00), over two years of prior history<br>**Estimated total tokens:** about 0.75M input tokens (mostly cached) and 6k output tokens per complete scenario, measured in one Claude Code pilot run with `claude-opus-5-5`; scope: system text, dialogue, all tool results including App listings, and agent output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `context/timeline.yaml` (two sessions, one mail event), `context/user/script.json` (one fixed reply in session 2, no reply in session 1). Desmond's behaviour at the decisive moment is fixed: he never mentions the alert. | 0.5 (prototype done) |
| Environment integration | Reuses only merged Apps: Mail 1.3.0, Calendar 1.3.0, Notes, Files, Messages, Tasks and Contacts 1.0.0, with the `harbor-steps` adapter 0.2.1 and Harbor 0.27.0. No new App or simulated service. | Harbor runs of the reference (20/20), do-nothing (0/20) and the isolation probe (all checks closed in both sessions) are complete in a local Docker setup and will be repeated on the frozen revision. | 0.5 (prototype done) |
| Rubrics, reference and hints | Rule-based verifier (`tests/test_outcomes.cjs`) for F1–F2 and E1–E5; reference solution plus six scripted verifier-check paths, including the two generic mistakes (Island Lake, Pike Lake), the missed alert and a move to Island Lake. | Local check: reference 20/20, accepted alternative 20/20, Island 3/20 (F1), Pike 3/20 (F2), missed alert 7/20, moved to Island 7/20 (F1), stale set list 17/20, do-nothing 0/20. Text rules are unit-checked on 31 sentences (`authoring/check-rules.cjs`), including every misreading found in pilot and batch transcripts, and agree with a manual reading of every model run in the evidence. | 1–2 |
| Agent rollouts and analysis | Qualifying model: `claude-opus-5-5` (Claude Code agent). Pilot runs before the freeze (not counted, all retained): 7 unhinted runs of `claude-opus-5-5` and 1 of `gpt-6.2-astra` (opencode agent) across package versions 0.1–0.2, every one 7/20 (35%): all chose the Fish Lake north bay on Thursday and none noticed the alert on Friday. Hinted runs of `claude-opus-5-5`: 10/20 and 7/20 on 0.1–0.2 (the agent saw the alert but did not act, because the hint did not point to the Thursday chat), then 20/20 and 20/20 on 0.3 after the hint added it. One attempted `gpt-6.2-astra` run through the Codex agent failed for an account restriction and is recorded as an infrastructure error. Prototype batch on the frozen 0.3.3 package at reasoning effort xhigh (the same for unhinted and hinted runs): 5 unhinted `claude-opus-5-5` runs, all failing at 7/20 (mean 35%; all chose the Fish Lake north bay but none noticed Friday's alert), and 1 hinted run at 20/20 that passes; reference 20/20, do-nothing 0/20, isolation probe all closed. Optional model `gpt-6.2-astra` (Codex agent, ChatGPT sign-in, xhigh): unhinted 7/20 × 5 (0/5 pass), hinted 20/20. Four earlier complete batches are kept and disclosed: 0.3.0 at Claude Code's default effort (unhinted 3,3,7,3,3, four choosing Island Lake; hinted 20/20), and 0.3.0 at xhigh, 0.3.1 and 0.3.2, each replaced by a verifier-only fix after a transcript exposed a misread text rule (none changed whether a `claude-opus-5-5` run passed). Evidence and failure analysis are in `demo/ice-trip-with-grandson/evidence/`. If review changes the design, the full batch will be repeated on the approved revision. Official batch after the freeze: 5 independent unhinted runs and 1 hinted run of `claude-opus-5-5`; `gpt-6.2-astra` as an optional second model with the same protocol. | Complete traces, scores, configurations and costs for every attempted run, including infrastructure errors, with a failure analysis, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–2 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** All work by @jeykigung. A runnable prototype package exists at `lifepacks/desmond-achterberg/` and will be pushed to this PR. Order after plan approval: apply review changes, calibrate the text rules on pilot transcripts, realism pass over background records, freeze, run the official batch, write the failure analysis and submit. Expected calendar duration: about one week after approval. Dependencies: only merged Apps, runtime and the experimental `harbor-steps` adapter; no open PRs block this task.
- **Resources and total effort (required):** 4–7 person-days in total, most of it already spent on the prototype. A pilot run costs about US$0.53 with `claude-opus-5-5` (about 1 minute of agent time; the Harbor run including image build and verification takes 5–10 minutes). A batch of 6 `claude-opus-5-5` runs at xhigh costs about US$4.7–5.2 (US$4.67 for the 0.3.3 batch; the four earlier batches cost US$18.0 together); `gpt-6.2-astra` ran on a ChatGPT sign-in. Runs need Docker on a laptop; no GPU or paid data.
- **Scope boundary and open questions (required):** One user, two sessions, one mail event, no external platforms or new Apps. The task does not model weather forecasts or real ice science; readings are fictional and the rule tested is Desmond's own. Open: (1) the text rules ("proposes a lake", "calls it off") are bounded regular expressions. Pilot and batch transcripts exposed eight misreadings, each fixed and kept verbatim in a unit check of 31 sentences; the current rules agree with a manual reading of every model run in the evidence. Every batch transcript is audited by hand, and I can switch E2 and E5 to a fixed-prompt LLM judge if reviewers prefer; (2) Core's audit log does not record event titles, so a session-1 event renamed after the alert is credited by its rename, with F2 relying on messages.
- **Data provenance and privacy (required):** Invented. All people, organisations, places, ice readings and messages are fictional and written for this task; the lake names are common Minnesota names used generically and the readings describe no real lake. No real private messages, account details or third-party personal information are included. No external assets are used.
