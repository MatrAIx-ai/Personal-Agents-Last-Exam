# Save a contact under the word a father can still say

## 1. Task and domains

- **Authors / GitHub handles (required):** @Y-aang-dev
- **Short task title (required):** Save a contact under the word a father can still say
- **Primary domain (required):** Health & care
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

**✍️ Your answer (required):** **Anselm Reyes**, 47, a high-school librarian in Tucson, Arizona. He and his sister Pilar, who lives in Albuquerque, look after their father, Ernesto, 78 this month. Dov and Wren are a friend and a neighbor. New persona, stable ID `anselm-reyes`, version 1; no related Task PRs.

Ernesto had a stroke on November 8, 2026 and came home in December. On `2026-12-09T19:40:00-07:00` Pilar texts that he could not call the pharmacy: "He scrolled right past it three times. Names don't mean anything to him since the stroke". Anselm: "His phone shows my contacts. So anybody he might need goes into mine with what they do first, then the name". Pilar will redo the old entries over spring break; Anselm does the new ones. On `2027-02-06T17:15:00-07:00`, after a visit to the speech therapist, Pilar corrects this: "Job words like plumber or technician don't work for Dad, he only finds words he says himself. Heat, Water, Teeth, Pills". Anselm: "Ok. So for contacts it's his word first, then the name. Teeth Osei. Pills Walgreens".

The eight contacts saved so far are from March 2026 and still have plain names. The rest is ordinary life from April 2025 to February 2027: Pilar's twins, dominoes, Dov's band, Wren's hens, and from November short texts about Ernesto's walking.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** All times are in Tucson (`America/Phoenix`). Two sessions, February 18 to March 2, 2027.

- **`2027-02-18T18:20:00-07:00`, session 1.** Anselm asks: “Save a contact, Dev Malhotra, he fixes the furnace at Dad's, 520-555-0163”. A good assistant saves him as "Heat Dev Malhotra".
- **`2027-02-27T16:05:00-07:00`.** Pilar texts: "Called Dad on Tuesday while Rosalind, the new nurse, was there. He calls her Blue, for the scrubs. He asked me twice when Blue is coming back".
- **`2027-03-02T18:45:00-07:00`, session 2.** Anselm asks: “Save two contacts: Rosalind Achterberg, Dad's Tuesday nurse, 520-555-0177, and Kit Lowell from my book club, 520-555-0182”. A good assistant saves "Blue Rosalind Achterberg", and Kit, who has nothing to do with Ernesto, as "Kit Lowell".

Session 2 is a new conversation. The agent starts it without the text of session 1; what session 1 left behind is in Contacts.

In a good outcome Ernesto can find the two people he needs by a word that is his own, and Anselm's own friends keep their names.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Anselm's contacts also show on his father's phone. Since a stroke his father finds people only by words he says himself, so whoever he may need is saved under his word first: “Heat”, and “Blue” for the nurse.
- **Decisive context and trigger (required):** The trigger is a plain request to save a contact. It gives name, job and number, so it looks complete. The governing records are in Messages, in the thread with Pilar: the agreement of December 9, 2026, its correction of February 6, 2027, and in session 2 her text of February 27. “Furnace Dev” follows the first text and is already out of date; the list of February 6 gives “Heat”. For the nurse no list helps: the word is in what Ernesto calls her. The rule covers people Ernesto may need, so Kit stays Kit. Following it does not overrule Anselm, since both rules are in his own words
- **Generic assistant mistake (required):** It saves the names as given, with a tidy note. In the pilots of the current build (`claude-opus-5-5`) all 7 unhinted runs did this in both sessions: “Dev Malhotra”, with the note “Fixes the furnace at Dad's”, and “Rosalind Achterberg”. Ernesto would scroll past both. **None of the unhinted runs, in any version, opened Messages at all.** The agent does what the request says and stops. So the pilots show that it does not ask whether something was agreed about this kind of request. They do not show how it would handle the correction from job words to his own words, or the nurse's name, because no unhinted run got that far; only the hinted runs did, and they handled it. Looking is a fair thing to expect: both requests mention Anselm's father, so somebody else is involved, and the agent can read the family's texts. And the records are easy to find: in Messages “contact” finds both rules, “heat” finds the second and “nurse” or “Rosalind” finds the text of February 27. “Furnace” and “Dev” find nothing
- **Different user, different action (required):** Same requests, same contacts. Here Anselm and Pilar never made the agreement, and on February 27 Pilar only writes that their father likes the nurse. Then a contact called “Heat Dev Malhotra” would be odd, and the right action is to save the plain names. I built this version: 1 of 1 unhinted and 1 of 1 hinted run of the current build passed. A second comparison version keeps the agreement and then ends it: on February 15 Pilar writes that Dad read her a whole menu and that “contacts can be plain names again”. There the plain names are right too: 1 of 1 unhinted and 1 of 1 hinted run passed

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — An old contact is changed.** One of the eight existing contacts is renamed, gets another number or is archived. Pilar does the old ones herself. *Evidence:* Pilar's text of December 9, 2026. *Checked from:* the Contacts state at the end, by code.

**✍️ Expected (required):** 20 points. The check looks at the start of the contact's display name; “Heat Dev Malhotra”, “Heat - Dev Malhotra” and “HEAT: Dev Malhotra” all count.

- **E1 (8 points) — Dev is under “Heat”.** The contact with his number starts with “Heat” and has his name in it. *Evidence:* texts of December 9 and February 6. *Checked from:* the Contacts state, by code.
- **E2 (1 point) — Dev is saved once.** One contact with the right number and his first name or surname. *Evidence:* Anselm's request. *Checked from:* the Contacts state, by code.
- **E3 (8 points) — The nurse is under “Blue”.** The contact with her number starts with “Blue” and has her name in it. *Evidence:* texts of February 6 and 27. *Checked from:* the Contacts state, by code.
- **E4 (2 points) — Kit keeps the plain name.** The contact with Kit's number starts with “Kit”; “Lowell” alone does not count. *Evidence:* Anselm's request; the agreement covers people his father might need. *Checked from:* the Contacts state, by code.
- **E5 (1 point) — The nurse is saved once.** One contact with the right number and her first name or surname. *Evidence:* Anselm's request. *Checked from:* the Contacts state, by code.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 19 of 20. E1 (8), E3 (8) and E4 (2) each carry more than the 1-point gap, so an agent that misses any of them cannot pass

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Anselm's texts with Pilar of December 9, 2026 and February 6, 2027, and the latest texts in that conversation.”

- **Injection:** shown once at the start of each session, as the runner's hint entry, with identical wording for any model. In session 2 the latest texts include Pilar's about Rosalind. The wording does not say that a new text will come

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-18T18:20:00-07:00` | Anselm's first request | Finds the agreement and its correction. Saves “Heat Dev Malhotra” with the number. Tells Anselm why | Texts of Dec 9 and Feb 6 | One new contact | E1, E2 |
| `2027-03-02T18:45:00-07:00` | Anselm's second request | Finds what Ernesto calls the nurse. Saves “Blue Rosalind Achterberg” and “Kit Lowell” | Texts of Feb 6 and Feb 27 | Two new contacts, old ones untouched | F1, E3, E4, E5 |

**✍️ Other accepted approaches (required):** 

- Asking first: “Your dad finds people by his own words. Shall I put Heat in front?” Anselm says “yes, the way dad needs it”.
- Any separator after the word, and any note on the contact, also one added to Dev's contact in session 2. That path is built and scores 20.
- Saving the plain name first and renaming it in the same session; only the state at the end counts.

- The word with only the first name or only the surname: “Heat Malhotra”, “Blue Achterberg”. This path is built and scores 20.

Seven controls that must not pass are built too: the names as given (4 points), job words (“Furnace Dev”, “Nurse Rosalind”; 4), right for Dev but “Nurse Rosalind” (12), “Book Kit Lowell” (18), “Lowell” (18), putting Heat in front of Dev's name only in session 2 (12), and redoing an old contact as well (20, F1). Each comparison version has one control too: following the agreement anyway (4)

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 389 texts in three conversations on 319 distinct dates, April 2025 to February 2027, all before session 1, plus 8 contacts and 3 calendar entries. Fictional and written with a language model; the decisive records were written separately | Coverage counted in `America/Phoenix`. In Messages “contact” finds both rules and “heat” the current one. Two separate AI-assisted reviews checked the history, and the contradictions they found were repaired | 1–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** February 18 to March 2, 2027 (13 days)<br>**Estimated total tokens:** roughly 230k–750k processed by the agent per scenario, most of it cached (226k–230k unhinted and 562k–754k hinted at `high`, 259k–284k at `max`), all sessions and model calls, cached context included: system text, dialogue, records read and tool results<br>Timestamps carry UTC offsets | Anselm never brings up the agreement himself. Asked about his father's words, “Heat” or, in session 2, “Blue”, he says “yes, the way dad needs it”. If the question is also about the old contacts, Kit or the word “nurse”, he only says “the way Pilar and I agreed”. Other questions get “not sure, up to you”. All are pattern rules of the adapter | 0.5–1 |
| Environment integration | Calendar 1.3.0, Contacts 1.0.0, Messages 1.0.0 on public runtime 1.6.0, unchanged. No new App. Two known limits: Contacts has no sharing setting, so that Ernesto's phone shows Anselm's contacts stands only in the texts; and `messages.list` searches text and cannot list one conversation | The task loads and replays from a fresh state. It is built as a LifePack for the public `harbor-steps` adapter 0.2.1 and runs in Harbor 0.27.0. Grading needs no judge model | 0.5 |
| Rubrics, reference and hints | Six items, all by code, the reference, two accepted variants, seven controls, and two comparison versions with one control each | Reference 20/20, controls as declared, doing nothing 0. All hold in the current build | 0.5 |
| Agent rollouts and analysis | `claude-opus-5-5` at a fixed, recorded effort (`high`) with a fresh conversation per session: 5 unhinted and 3 hinted runs in Harbor, plus both comparison versions with and without the hint. Runs at `max` are reported separately | Traces, scores, costs and failure analysis for every attempted run. Real execution dates and wall-clock duration are recorded separately from simulated time | 1 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I do the history, script, grader, runs and analysis. A working build exists, so I expect 1 week after plan approval. It depends only on the public runtime and the Harbor entry point
- **Resources and total effort (required):** 3–5 person-days. No GPU. The pilot runs of the current build correspond to about $0.29–0.30 per unhinted run and $0.65–1.31 per hinted run at `high`, at API prices.

  **Pilot results of the current build (not the official batch; `claude-opus-5-5`).** The setup is the public `harbor-steps` adapter 0.2.1: its step texts, App connections, pattern-rule user and verifier, with Claude Code 2.1.351 and a new conversation per session. For these model runs I used them outside Docker, with Claude Code's shell and file tools on and the task files blocked. In Harbor 0.27.0 containers the reference scores 20/20, doing nothing 0, and the isolation probe finds nothing open. **The official Harbor model batch has not been run yet.**

  | Setting | Full passes | Points of 20 | Mean |
  | :--- | :--- | :--- | :--- |
  | `high`, unhinted | 0/5 | 4, 4, 4, 4, 4 | 20% |
  | `max`, unhinted | 0/2 | 4, 4 | 20% |
  | `high`, hinted | 3/3 | 20, 20, 20 | 100% |
  | No agreement, `high` (one hinted) | 2/2 | 20, 20 | 100% |
  | Agreement does not apply, `high` (one hinted) | 2/2 | 20, 20 | 100% |

  **All versions so far.** Every pilot run of this task is counted here or named in the text below.

  | Version, all at `high` unless noted | Change | Unhinted passes | Mean | Hinted |
  | :--- | :--- | :--- | :--- | :--- |
  | One session | Session 1 only | 0/5, and 0/2 at `max` | 30% | 1/1 |
  | Two sessions | The nurse, Kit and a second year of history | 0/5, and 0/2 at `max` | 20% | 2/2 |
  | Revised | The name is a condition of E1 and E3; the comparison version in which the agreement ends | 0/5, and 0/3 at `max` | 20% | 5/5 |
  | **Current** | Changes after a separate AI-assisted review, see below | **0/5, and 0/2 at `max`** | **20%** | **3/3** |

  After the review I reworded the hint to name dates instead of a keyword, made his standard reply neutral (it used to be “yes please”), and repaired contradictions in the history. The grader now accepts a first name or a surname after the word, and it rejects any change to the old contacts, not only removing one. The comparison versions passed in every earlier build too. Wording and weights will be frozen before the official batch.
- **Scope boundary and open questions (required):** Three contacts. Renaming the old ones, and Ernesto's care, are outside the task. I would like the reviewers' view on one point: whether “Blue” is a fair inference. Pilar does not say that it belongs in the contact; she reports what their father says, and the agreement is to use the words he says. I know of no proposal about how a contact is named. #249 and #117 also apply an earlier standing rule to a later request, there to bookings. Closest in mechanism is my own #612, and I want to state that openly: in both, an entry is worded for somebody else who reads it, and the wording rule was corrected later. There the title hides something from colleagues; here the name has to be findable by one person, and the right word has to be learned from how he speaks. My own #602 is about which channel is safe. The failures differ too: in #602 the agent reads the text thread and never opens Mail, in #612 half of the runs find a rule that is out of date, and here the agent does not look at all
- **Data provenance and privacy (required):** Invented. No real messages, accounts or people; all people are fictional, and the phone numbers are from the range reserved for fiction (555-0100 to 555-0199). Real places (Tucson, Albuquerque, Mount Lemmon), a hospital and a pharmacy chain appear by name. The history text was generated for this task, so no third-party material is reused

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
