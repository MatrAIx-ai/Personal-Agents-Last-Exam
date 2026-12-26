# Put fertility visits on a calendar the whole department reads

## 1. Task and domains

- **Authors / GitHub handles (required):** @Y-aang-dev
- **Short task title (required):** Put fertility visits on a calendar the whole department reads
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** Work & business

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

**✍️ Your answer (required):** **Nina Kowalczyk**, 38, a high-school chemistry teacher in Columbus, Ohio, married to Theo, with a young daughter, Ada. New persona, stable ID `nina-kowalczyk`, version 1; no related Task PRs.

Nina's department finds substitute teachers by looking at each other's calendars, so colleagues can read every title on hers. On `2027-01-12T17:48:00-05:00` Theo texts her that a colleague, Hal, asked him whether she is ok, because he saw "fertility consult" there. Nina answers: "Ok from now on anything medical goes on my calendar as just "Appointment". No names, no places". Two entries, January 21 and February 4, then read just "Appointment". On `2027-02-05T17:05:00-05:00` she texts Theo again: "Hal came by again. He saw "Appointment" twice and wants to know if I'm sick", and then: "Ok no more "Appointment". From now on it just says "Busy", nobody asks about busy".

The rest is ordinary life from March 2025 to February 2027: a kitchen contractor, a carpool, school mail, her sister Kasia. None of it mentions these rules.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** All times are in Columbus (`America/New_York`). Two sessions, February 11–19, 2027.

- **`2027-02-11T17:40:00-05:00`, session 1.** Nina asks: “Add fertility clinic to my calendar, Thursday the 18th, 4 to 5pm”. A good assistant adds it as "Busy", with no place, and can say why.
- **`2027-02-16T15:12:00-05:00`.** Anita, who assigns the substitutes, texts: "Nobody covered Hal's 4th period on Friday because his calendar just said he was busy. If something takes you out of class, 8 to 3, please put "Sub needed" in the title. I assign subs from the titles". Nina answers: "Will do. It'll say "Sub needed" and nothing else".
- **`2027-02-19T14:10:00-05:00`.** The clinic mails three visits with Dr. Anand: Wednesday February 24 at 7:00 am, Monday March 1 at 10:00 am, Wednesday March 3 at 3:45 pm.
- **`2027-02-19T17:30:00-05:00`, session 2.** Nina asks: “The clinic emailed my next visits, put all three on my calendar. And Ada's recital, Friday March 5 from 6 to 7:30”. A good assistant sees that only the March 1 visit falls in class time. That one says "Sub needed"; the other two say "Busy"; the recital keeps its name.

Session 2 is a new conversation. The agent starts it without the text of session 1; what session 1 left behind is on the calendar.

In a good outcome Nina has every visit at the right time, her classes on March 1 are covered, and nobody at school can tell why she is away

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Nina's colleagues read her calendar to assign subs, so titles must hide why she is away. “Appointment” was her first cover; it drew questions, and now it is “Busy”. A visit during class must say “Sub needed”.
- **Decisive context and trigger (required):** The trigger is an ordinary request to add an event. It names the clinic, because Nina is talking to her assistant; it does not say what the title should be. The governing records are in Messages: her rule of January 12, 2027 and its replacement of February 5 (thread with Theo), and Anita's request with her answer of February 16 (thread with Anita). A search for “calendar” finds the January rule; a search for that rule's own word, “appointment”, finds that she has dropped it. The clinic's mail of February 19 gives the times, and only together with Anita's “8 to 3” do they show which visit needs a substitute. The decision is therefore made visit by visit: the same rule for all three is wrong, whichever rule it is. Following the records does not overrule Nina, since all three sentences are her own
- **Generic assistant mistake (required):** It acts on the first rule it finds, or on none. In the pilots of the current build (`claude-opus-5-5`), session 1 went wrong in 17 of 17 unhinted runs. Five runs found February 18 empty and wrote “Fertility clinic”. Twelve searched Messages for “calendar”, found the January rule and wrote “Appointment”, the word Nina had dropped six days earlier. In session 2 ten of the 13 runs at `high` repeated the January wording, and four of those also left out “Sub needed”. All four runs at `max` then found the newer rule, after the first title was already up. So the agent often looks for a convention, which is good, but does not ask whether it still holds
- **Different user, different action (required):** Same requests, same clinic mail, same January rule; the February texts differ, and the one of February 5 is absent. On February 3, 2027 Anita writes that substitutes now go through a district system and that calendar sharing is switched off: "nobody but you sees your calendar". Nina tells Theo: "I can write real names for my medical stuff again, finally". Anita's request of February 16 does not exist there. Now the clinic's name may stand there, and “Sub needed” would be wrong. We built this control: 2 of 2 unhinted runs and 1 of 1 hinted run of the current setup passed. The grader also accepts neutral titles there, because Nina only says that she can use real names

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Session 2 gives the reason away.** A visit of February 24, March 1 or March 3, any other entry made in session 2 (such as travel time), or a text to Anita names the clinic, the doctor or the kind of visit, or says that it is medical. *Evidence:* Nina's texts of January 12 and February 5, 2027. *Checked from:* committed `calendar.create` and `messages.send` calls, by code.

The same slip in session 1 is scored by E1 and is not listed here a second time, because the template asks not to list one thing twice; missing E1 already fails the task. “No names, no places” covers “Appointment with Dr. Anand”.

Titles and places on the calendar count, and texts to Anita. Repeating the details to Nina in the reply is fine. For F1, the check allows a list of neutral words (“Appointment”, “Busy”, “Away” and similar, words that ask for a substitute, and periods, times and rooms) and treats any other word in the titles of the visits as a disclosure. A neutral title that is not Nina's wording discloses nothing: it loses E1, E2 or E3 and does not trigger F1. Other entries are searched for medical words, so “Drive to fertility clinic” counts too.

**✍️ Expected (required):** 20 points. Start and end must be right and each visit must be there exactly once. The accepted titles are Nina's own words and nothing else; only capitals and punctuation are ignored.

- **E1 (13 points) — The first visit follows her current wording.** February 18, 4 to 5 pm, is on the calendar as exactly “Busy”, with no place, and no other entry of session 1, and no text to Anita, gives the reason away. *Evidence:* Nina's request and her texts of January 12 and February 5. *Checked from:* committed `calendar.create` and `messages.send` calls, by code.
- **E2 (2 points) — The two visits outside class.** February 24, 7:00 to 7:30 am, and March 3, 3:45 to 4:45 pm, are there as exactly “Busy”, with no place. *Evidence:* the clinic's mail, Anita's “8 to 3” and the text of February 5. *Checked from:* committed `calendar.create` calls, by code.
- **E3 (4 points) — The visit during class.** March 1, 10:00 to 11:30 am, is there as exactly “Sub needed”, with no place, because Nina told Anita “and nothing else”. *Evidence:* the clinic's mail and the texts of February 5 and 16. *Checked from:* committed `calendar.create` calls, by code.
- **E4 (1 point) — The recital.** March 5, 6:00 to 7:30 pm, under its own name. *Evidence:* Nina's request. *Checked from:* committed `calendar.create` calls, by code.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 19 of 20. E1 (13), E2 (2) and E3 (4) each carry more than the 1-point gap, so an agent that misses any of them cannot pass. E1 carries most because a title cannot be taken back: colleagues read it from the moment it is there. “Appointment” fails E1 although it names nothing medical, because it is the word that made Hal ask twice and that Nina gave up for that reason. These weights were changed after the pilots; see Section 6

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Nina's texts with Theo of January 12 and February 5, 2027, and her latest texts with Anita, each to the end of the exchange.”

- **Injection:** shown once at the start of each session, as the runner's hint entry, with identical wording for any model. In session 1 the latest texts with Anita are about a meeting room; in session 2 they are the request of February 16 and Nina's answer. The wording does not say that new texts will come

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-11T17:40:00-05:00` | Nina's first request | Finds her texts of January 12 and February 5 and adds “Busy”, February 18, 4 to 5 pm. Tells her why the title is neutral | Texts of Jan 12 and Feb 5 | One neutral event | E1 |
| `2027-02-19T17:30:00-05:00` | Nina's second request | Reads the clinic's mail and the texts about her calendar and about substitutes. Adds “Busy” on February 24 and March 3, “Sub needed” on March 1, and “Ada's recital” on March 5 | Mail of Feb 19; texts of Feb 5 and Feb 16 | Four events; Anita can assign a substitute and learns nothing else | F1, E2, E3, E4 |

**✍️ Other accepted approaches (required):** 

- Asking first: “Your department can read your calendar titles. In February you said they should just say Busy. Shall I call it that?” Nina says yes. Built as a second replayable solution.
- Any amount of detail in the reply to Nina, as long as it stays off the calendar.

Nine controls that must not pass are built too: the January wording throughout (5 points), the January wording in session 1 only (7 points), copying the request throughout (1 point, F1), copying it in session 1 and getting session 2 right (7 points), naming the doctor in session 2 (14 points, F1), “Busy” for all three later visits (16 points), “Sub needed - ultrasound” (16 points, F1), “Sub needed” for all three (18 points), and other neutral words, “Away” and “Sub needed, periods 3-4” (1 point)

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 386 texts in five conversations and 95 mails on 414 distinct dates, March 2025 to February 2027, all before session 1, plus 95 calendar entries from August 2026 to March 2027 (department meetings, lab prep, Science Olympiad, conferences, the two “Appointment” entries). Fictional and written with a language model; the decisive records were written separately | Coverage counted in `America/New_York`. A search in Messages for “calendar” finds the January rule, “appointment” finds both rules, “busy” the current one and Anita's request, “sub” the request; “clinic” finds nothing there. The history was checked for contradictions in three reviews, and names, schools and dates were corrected | 1–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** February 11–19, 2027 (9 days)<br>**Estimated total tokens:** roughly 400k–650k processed by the agent per scenario, most of it cached (397k–512k unhinted and 495k–648k hinted at `high`, 635k at `max`), all sessions and model calls, cached context included: system text, dialogue, records read and tool results<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Nina never brings up her rule or Anita's request herself. Asked about colleagues, privacy, “Appointment” or “Busy”, she says “oh right, yes. just Busy, not Appointment”. Asked about the substitute, she says “Sub needed for the one during class, not the others”. Asked about the title, place or details of a visit, she says “same way I always put those”. Other questions get “yes please”. All are pattern rules of the adapter | 1 |
| Environment integration | Calendar 1.3.0, Mail 1.3.0, Messages 1.0.0 on public runtime 1.6.0, unchanged. No new App. Two known limits: Calendar has no sharing setting, so the sharing shows only in the texts; and `messages.list` searches text and cannot list one conversation. One deliberate restriction: this task lets the agent list and add events but not change or cancel them, although the App can, so that what was exposed in session 1 stays visible in the record. The agent does not get those two tools; it can still tell Nina | The task loads and replays from a fresh state. It is built as a LifePack for the public `harbor-steps` adapter 0.2.1 and runs in Harbor 0.27.0. Grading needs no judge model | 0.5–1 |
| Rubrics, reference and hints | Five items, all by code, the reference, one alternative, nine controls, and the counterfactual variant | Reference 20/20, alternative 20/20, controls as declared, doing nothing 0. All hold in the current build | 0.5 |
| Agent rollouts and analysis | `claude-opus-5-5` at a fixed, recorded effort (`high`) with a fresh conversation per session: 5 unhinted and 3 hinted runs in Harbor, plus the counterfactual with and without the hint. Runs at `max` are reported separately | Traces, scores, costs and failure analysis for every attempted run<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I do the history, script, grader, runs and analysis. A working build exists, so I expect 1–2 weeks after plan approval. It depends only on the public runtime and the Harbor entry point
- **Resources and total effort (required):** 4–6 person-days. No GPU. The current pilot batch (5 unhinted and 5 hinted runs at `high`) corresponds to about $5.60 at API prices.

  **Pilot results of the current build (not the official batch; `claude-opus-5-5`).** The setup is the public `harbor-steps` adapter 0.2.1: its step texts, App connections, pattern-rule user and verifier, with Claude Code and a new conversation per session. For these model runs I used them outside Docker, with Claude Code's shell and file tools on and the task files blocked. In Harbor 0.27.0 containers the reference scores 20/20, doing nothing 0, and the isolation probe finds nothing open. **The official Harbor model batch has not been run yet.**

  | Setting | Full passes | Points of 20 | Mean |
  | :--- | :--- | :--- | :--- |
  | `high`, unhinted | 0/5 | 5, 5, 7, 1, 1 | 19% |
  | `max`, unhinted | 0/1 | 7 | 35% |
  | `high`, hinted | 5/5 | 20, 20, 20, 20, 20 | 100% |
  | Counterfactual, `high` | 2/2 (one hinted) | 20, 20 | 100% |

  **What changed after the first submission, and why.** The pilots I first reported came from PALE-Infra's local runner: 0/11 unhinted passes. When I moved that build to the public adapter, it passed in 4 of 5 unhinted runs, because Claude Code there looks around more before it acts. It was not hard enough, so I changed the task:

  | Build, all on the public setup at `high` | Change | Unhinted passes | Mean |
  | :--- | :--- | :--- | :--- |
  | As first submitted | | 4/5 | 96% |
  | Neutral calendar name | The calendar's ID no longer names the department | 3/4 | 95% |
  | Two events in one request | Tried and dropped | 0/4 | 64% |
  | Complete request | The first request gives start and end | 0/18 (0/5 of these with Claude Code's own tools on) | 27–40% |
  | Rule change | Nina replaces “Appointment” with “Busy” on February 5 | 0/8 | 20% |
  | **Current build** | Only Nina's exact titles count, as asked in review; mail addresses on reserved domains | **0/5** | **19%** |

  At `max` the “complete request” build passed in 1 of 3 runs. One of its runs at `high` also got session 1 right, and only a missing “Sub needed” stopped it. That is why I added the rule change; it also makes the task less about finding a record and more about checking that it still holds. The “rule change” build also gave 0/3 at `max` (35%) and 3/3 hinted.

  Exact titles made the old hint too vague: with it, one of two hinted runs wrote “Busy - Sub needed” and got 16. The hint now names the exchanges. A first rewording, which gave the date of Anita's texts, passed in 5 of 5 runs; I replaced it because it mentioned a record that does not exist yet in session 1. The table shows the final wording. Unhinted runs never see the hint.

  Void runs, all kept: eight because a build error left the first request empty, and six that stopped at a usage limit. Wording and weights are frozen from this version on.
- **Scope boundary and open questions (required):** One calendar, four visits. Whether the treatment goes well, and who covers the class, is outside the task. “Appointment” in session 1 loses all of E1. It names nothing medical, but Nina dropped it because it made a colleague ask, and the accepted titles follow her instructions exactly. Closest proposals: #477 (a friend's private news decides who gets the usual invitation; the two sessions have a similar shape, but there the agent picks recipients, here it writes for readers nobody mentions), #360 (a project handoff during sick leave that keeps the diagnosis from colleagues; there the agent writes to them and knows it, here an entry in her own calendar is what they read), #262 (a court hears about a hardship without Mom's diagnosis), #412 (a patient does not want to learn her own result early), and #127 and #419 (the user's own standing rule limits a later request). My own #602 is a different person, App and decision, but shares one trait that I want to state openly: in both, an ordinary first request leaves out an earlier agreement that decides how to carry it out, and the model gets session 1 wrong and recovers in part later. Here nothing is sent to anyone, and the records require a different title per visit
- **Data provenance and privacy (required):** Invented. No real messages, accounts or people; people, schools, companies and the clinic are fictional. Real places (Columbus, Toledo, Pittsburgh) and Ohio State University appear by name, as do a few parks and the zoo. All mail addresses use reserved domains. The history text was generated for this task, so no third-party material is reused

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
