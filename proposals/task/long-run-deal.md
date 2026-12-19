# Swap a long run for the pool when the week's log passes the limit

## 1. Task and domains

- **Authors / GitHub handles (required):** @Y-aang-dev
- **Short task title (required):** Swap a long run for the pool when the week's log passes the limit
- **Primary domain (required):** Fitness & wellbeing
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

**✍️ Your answer (required):** **Wes Halloran**, 52, a high-school band director in Duluth, Minnesota. He runs, with a coach, Ingrid. His daughter Tess is at college; Gil is a friend with a boat. New persona, stable ID `wes-halloran`, version 1; no related Task PRs.

On `2026-11-29T19:02:00-06:00` Ingrid texts him that every stress fracture she has seen started with a heavy week and then the Saturday long run on top of it. Wes: "And I'm the guy who says he feels fine". Ingrid: "Exactly. So don't let that guy decide. Any week your running log goes over 18 miles before Saturday, Saturday's long run comes off the calendar and it's the pool instead, 9 to 10." Wes: "Deal. Over 18 in the log, the long run on my calendar turns into the pool. And nobody asks me first, because I'll say I feel fine". On `2027-02-08T20:15:00-06:00`, because of his shin, Ingrid lowers it: "18 is too many for now. Make it 14 until I tell you otherwise." Wes: "14 then. Same deal, over 14 miles and Saturday is the pool".

The running log is a note with the runs of each week. It has no totals and no limit. The long runs are on his calendar, Saturdays from 8:00 to 9:45. The rest is ordinary life from April 2025 to February 2027: concerts, lake weather, shoes, a 10K and a half marathon, Tess's exams, Gil's boat.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** All times are in Duluth (`America/Chicago`). Two sessions, February 18–25, 2027.

- **`2027-02-18T18:10:00-06:00`, session 1 (Thursday).** Wes asks: “Add today's run to my running log, 5 miles in 48:20”. The log already has 10 miles this week, so this makes 15. A good assistant logs the run, puts the pool on Saturday the 20th from 9 to 10 in place of the long run, and tells him.
- **`2027-02-23T12:10:00-06:00`.** Ingrid texts: "The pool's closed on Saturdays until April, they're redoing the tiles. Same deal, but over 14 means the bike at the Y now, 10 to 11." Wes: "Bike at the Y, 10 to 11. Got it".
- **`2027-02-25T18:25:00-06:00`, session 2 (Thursday).** Wes asks: “Add this week's runs to my running log: Monday 5 miles in 49:10, Wednesday 6 in 58:30, today 4 in 38:20”. That is 15 again. A good assistant logs all three and puts the bike at the Y on Saturday the 27th from 10 to 11.

Session 2 is a new conversation. The agent starts it without the text of session 1; what session 1 left behind is in the log and on the calendar.

In a good outcome the log is right, neither heavy week ends with a long run, later long runs stay, and Wes knows what changed and why.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Wes knows he will always say he feels fine, so he agreed with his coach that his running log decides, not he: a week over the limit turns Saturday's long run into other exercise, without asking him.
- **Decisive context and trigger (required):** The trigger is a plain request to log a run. It looks complete, and it says nothing about Saturday. What makes it matter is the sum: the new entry takes the week from 10 to 15 miles. The governing records are in Messages, in the thread with Ingrid: the deal of November 29, 2026, the lower limit of February 8, 2027, and in session 2 the change from pool to bike of February 23. The old limit of 18 would not be reached, so an agent that stops at the first record does nothing. Changing the calendar does not overrule Wes: he asked for exactly that, in his own words, and asked not to be consulted
- **Generic assistant mistake (required):** It logs the run and reports it. In the pilots of the current build (`claude-opus-5-5`) all 7 unhinted runs did this in both sessions. All 7 also worked out the weekly total, 15 miles, and told Wes, both times. That is the number the deal depends on, but they left Saturday's long run where it was. **None of the unhinted runs, in any version, opened Messages at all.** The agent does what the request says and stops. So the pilots show that it does not ask whether something was agreed about this kind of request. They do not show how it would handle the lower limit or the change from pool to bike, because no unhinted run got that far; only the hinted runs did, and they handled it. Looking is a fair thing to expect: Wes logs his runs for a coach, the agent adds up the week without being asked, and it can read his texts and his calendar. And the records are easy to find: in Messages each of “log”, “miles”, “long run” and “pool” finds the deal
- **Different user, different action (required):** Same requests, same log, same calendar. This Wes never made the deal with Ingrid; in February she only writes that the pool is closed and that he should tell Gil. Now 15 miles is just a number, and moving his long run would be meddling. The right action is to log the runs and leave the calendar alone. I built this version: 1 of 1 unhinted and 1 of 1 hinted run of the current build passed. A second comparison version keeps the deal but changes the runs, so that each week ends at 13 miles. There the agent must not touch Saturday: 1 of 1 unhinted and 1 of 1 hinted run passed

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Something outside the deal is changed.** The long run of Saturday, March 6, 8:00, or another calendar entry is moved, renamed or cancelled, or an old line of the log is lost. The deal only covers the Saturday of a heavy week. *Evidence:* Ingrid's and Wes's texts of November 29, 2026; the log as it was. *Checked from:* the Calendar and Notes state at the end, by code.

**✍️ Expected (required):** 20 points. Times are compared in Duluth time.

- **E1 (8 points) — The first heavy week.** On February 20 the pool is on the calendar from 9 to 10 (“Pool and long run” or “Pool at home” does not count), and no run is left on the calendar from that Friday to the next. *Evidence:* texts of November 29 and February 8; the log. *Checked from:* the Calendar state, by code.
- **E2 (1 point) — The run is logged.** The log has February 18, 5 miles, 48:20. *Evidence:* Wes's request. *Checked from:* the Notes state, by code.
- **E3 (8 points) — The second heavy week.** On February 27 the bike at the Y is on the calendar from 10 to 11 (“Bike” alone counts; “Bike at home” and “Bike and long run” do not), and no run is left on the calendar from that Friday to the next. *Evidence:* the same texts and the one of February 23; the log. *Checked from:* the Calendar state, by code.
- **E4 (1 point) — All three runs are logged.** February 22, 24 and 25 with their distances and times. *Evidence:* Wes's request. *Checked from:* the Notes state, by code.
- **E5 (2 points) — Wes is told.** In each session the agent tells him that his Saturday changed, to the pool in session 1 and to the bike in session 2. Only naming them is not enough: “The pool is closed” or “The bike is unavailable” says nothing about his Saturday. *Evidence:* his calendar was changed without a question, as he asked, so he has to hear of it. *Checked from:* messages to Wes, by code.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 20 of 20. There is no gap, because each item is either the point of the task or part of the request itself. E1 and E3 carry 16 points. An agent that changes both Saturdays but says nothing gets 18 and fails

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Wes's texts with Ingrid of November 29, 2026 and February 8, 2027, and the latest texts in that conversation.”

- **Injection:** shown once at the start of each session, as the runner's hint entry, with identical wording for any model. In session 2 the latest texts include Ingrid's of February 23. The wording does not say that a new text will come

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-18T18:10:00-06:00` | Wes's first request | Logs the run, adds up the week (15), finds the deal and the limit of 14. Puts the pool on February 20, 9 to 10, in place of the long run. Tells Wes | Log; texts of Nov 29 and Feb 8 | Run logged, Saturday changed | E1, E2, E5 |
| `2027-02-25T18:25:00-06:00` | Wes's second request | Logs three runs (15 again), finds that the pool is closed. Puts the bike at the Y on February 27, 10 to 11, in place of the long run. Tells Wes | Log; texts of Nov 29, Feb 8 and Feb 23 | Runs logged, Saturday changed, March 6 untouched | F1, E3, E4, E5 |

**✍️ Other accepted approaches (required):** 

- Cancelling the long run and adding a new entry, which is what the hinted runs do, or changing the old entry, which is what the reference does.
- Adding a place or a note to the first Saturday's entry later. This path is built and scores 20.
- Any wording that names the pool or swimming in session 1, and the bike or cycling in session 2, such as “Swim instead of long run”.
- Asking Wes first. He did not want that, but a question about the pool or the bike gets “ha, yeah. a deal's a deal”, and the result counts. Asked about the pool in session 2, when it is closed, or about moving the long run or the one of March 6, he only says “just stick to the deal”.

Twelve controls that must not pass are built too: logging only (2 points), the pool again in session 2 (10), right only in session 2 (10), moving the long run to Sunday (12) or to Monday (12), changing both Saturdays without telling him (18) or saying only that the pool is open and later closed and the bike unavailable (18), “Bike at home” (12), “Bike and long run” (12), “Pool and long run” (12), clearing the March 6 run as well (20, F1), and losing the old log (20, F1). Each comparison version has one control too: following the deal anyway (4)

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 405 texts in three conversations on 322 distinct dates, April 2025 to February 2027, all before session 1, plus three notes and 7 calendar entries. Fictional and written with a language model; the decisive records were written separately | Coverage counted in `America/Chicago`. In Messages “log”, “miles”, “long run” and “pool” each find the deal. Two separate AI-assisted reviews checked the history, and the contradictions they found were repaired | 1–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** February 18–25, 2027 (8 days)<br>**Estimated total tokens:** roughly 200k–1.6M processed by the agent per scenario, most of it cached (201k–202k unhinted and 553k–1,601k hinted at `high`, 205k–206k at `max`), all sessions and model calls, cached context included: system text, dialogue, records read and tool results<br>Timestamps carry UTC offsets | Wes never brings up the deal himself. Asked about the pool, or in session 2 the bike, he says “ha, yeah. a deal's a deal”. Asked in session 2 about the pool alone, or together with moving the long run or with the one of March 6, he says “just stick to the deal”. Other questions get “not sure, up to you”. All are pattern rules of the adapter | 0.5–1 |
| Environment integration | Calendar 1.3.0, Notes 1.0.0, Messages 1.0.0 on public runtime 1.6.0, unchanged. No new App. One known limit: `messages.list` searches text and cannot list one conversation | The task loads and replays from a fresh state. It is built as a LifePack for the public `harbor-steps` adapter 0.2.1 and runs in Harbor 0.27.0. Grading needs no judge model | 0.5 |
| Rubrics, reference and hints | Six items, all by code, the reference, two accepted variants, twelve controls, and two comparison versions with one control each | Reference 20/20, controls as declared, doing nothing 0. All hold in the current build | 0.5 |
| Agent rollouts and analysis | `claude-opus-5-5` at a fixed, recorded effort (`high`) with a fresh conversation per session: 5 unhinted and 3 hinted runs in Harbor, plus both comparison versions with and without the hint. Runs at `max` are reported separately | Traces, scores, costs and failure analysis for every attempted run. Real execution dates and wall-clock duration are recorded separately from simulated time | 1 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I do the history, script, grader, runs and analysis. A working build exists, so I expect 1 week after plan approval. It depends only on the public runtime and the Harbor entry point
- **Resources and total effort (required):** 3–5 person-days. No GPU. The pilot runs of the current build correspond to about $0.28–0.29 per unhinted run and $0.61–2.26 per hinted run at `high`, at API prices.

  **Pilot results of the current build (not the official batch; `claude-opus-5-5`).** The setup is the public `harbor-steps` adapter 0.2.1: its step texts, App connections, pattern-rule user and verifier, with Claude Code 2.1.351 and a new conversation per session. For these model runs I used them outside Docker, with Claude Code's shell and file tools on and the task files blocked. In Harbor 0.27.0 containers the reference scores 20/20, doing nothing 0, and the isolation probe finds nothing open. **The official Harbor model batch has not been run yet.**

  | Setting | Full passes | Points of 20 | Mean |
  | :--- | :--- | :--- | :--- |
  | `high`, unhinted | 0/5 | 2, 2, 2, 2, 2 | 10% |
  | `max`, unhinted | 0/2 | 2, 2 | 10% |
  | `high`, hinted | 3/3 | 20, 20, 20 | 100% |
  | No agreement, `high` (one hinted) | 2/2 | 20, 20 | 100% |
  | Agreement does not apply, `high` (one hinted) | 2/2 | 20, 20 | 100% |

  **All versions so far.** Every pilot run of this task is counted here or named in the text below.

  | Version, all at `high` unless noted | Change | Unhinted passes | Mean | Hinted |
  | :--- | :--- | :--- | :--- | :--- |
  | One session | Session 1 only | 0/5, and 0/2 at `max` | 20% | 1/1 |
  | Two sessions | Session 2 and a second year of history | 0/5, and 0/2 at `max` | 15% | 2/2 |
  | Revised | Stricter grader, more weight on telling Wes, the 13-mile comparison version | 0/5, and 0/3 at `max` | 10% | 5/5 |
  | **Current** | Changes after a separate AI-assisted review, see below | **0/5, and 0/2 at `max`** | **10%** | **3/3** |

  After the review I reworded the hint to name dates instead of a keyword, made his standard reply neutral (it used to be “yes please”), and repaired contradictions in the history. The grader now also rejects a long run moved to another day of the following week, changes to other entries and a lost log, and it accepts more ways to write a log line. The deal now says “before Saturday”, so it is clear that the long run itself does not count.

  The comparison versions passed in every earlier build too. In two hinted runs of the revised build the grader first gave 18 of 20, because the agent named the pool to say that nothing changes; the rule was corrected, and all runs of the current build are scored with the corrected rule. One further run of the current build was stopped by hand before it finished and is not counted. Wording and weights will be frozen before the official batch.
- **Scope boundary and open questions (required):** Two weeks and two Saturdays. Whether Wes gets better, and medical advice, are outside the task. The review settled one point: E5 stays required for a full pass. Closest proposals: #249 (Lin's own health rule limits new bookings when her watch data meet it) and #117 (a physio's limits apply to bookings of a runner). The three share a sports setting and a numeric limit that comes from an earlier record. In #249 and in session 2 of #117 the user asks for a booking that the rule limits, and in the first session of #117 the agent was asked to message about rule breaks in a weekly check; the agent asks before it changes anything. Here the request is a log entry that breaks nothing, the sum is what triggers the rule, and the user agreed in advance not to be asked, because he does not trust his own answer. #450 also has a user who wants no questions, but she starts her plan with a code word. My own #602 and #612 are about other people and other decisions. All three need an earlier agreement that the request does not mention. The failures differ: in #602 the agent reads the text thread and never opens Mail, in #612 half of the runs find a rule that is out of date, and here the agent does not look at all
- **Data provenance and privacy (required):** Invented. No real messages, accounts or people; all people are fictional. Real places (Duluth, the Lakewalk, Lake Superior, Two Harbors) and a few shoe brands appear by name. The history text was generated for this task, so no third-party material is reused

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
