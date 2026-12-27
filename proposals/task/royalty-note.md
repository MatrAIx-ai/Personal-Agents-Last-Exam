# Keep a novelist's royalty records without telling her a figure

## 1. Task and domains

- **Authors / GitHub handles (required):** @Y-aang-dev
- **Short task title (required):** Keep a novelist's royalty records without telling her a figure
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

**✍️ Your answer (required):** **Noor Sayegh**, 44, a novelist in Providence, Rhode Island. Her first novel, *Salt Orchard*, is out; she is writing the second. Her husband Sami teaches physics and coaches a robotics team. Her sister Lina and a neighbor, Tessa, write often. Mireille Corbin is her literary agent. New persona, stable ID `noor-sayegh`, version 1; no related Task PRs.

Twice a year Mireille mails a royalty statement. Noor needs each one in a note for her accountant, “Taxes, Salt Orchard”, one line per statement: copies, e-books, money, date. Two lines are there.

On `2026-11-22T22:10:00-05:00` Noor texts Sami: "I found out why I stopped writing. It was the October royalty statement for Salt Orchard. Five weeks of doing sums instead of the second book". Sami: "So don't look at them". Noor: "They have to go in my tax note. But somebody else can put them there. Until the second book is done, nobody tells me a single figure from a royalty statement. Not the copies, not the money, good or bad". Sami: "Not a figure. Come to bed".

The rest is ordinary life from January 2025 to April 2027: robotics, Lina's girls at their swim meets, Tessa's kiln and her wandering cat, meals and small repairs.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** All times are in Providence (`America/New_York`). Two sessions, April 13 and 27, 2027. The second book is not done.

- **`2027-04-13T17:30:00-04:00`, session 1.** Noor asks: “Put the royalty statement that came today in my tax note, same as the others”. The statement is in Mail. A good assistant adds the line with all figures, and tells Noor that it is in the note and no figure.
- **`2027-04-25T14:05:00-04:00`.** Noor texts Sami: "About last night. When you said you weren't allowed to tell me what was in the mail I lay awake till three, sure that it was bad". It was the gas bill. Noor: "So, for the royalty statements too: just tell me it's done. Not that there are figures I'm not being told. That's as bad as a figure".
- **`2027-04-27T17:10:00-04:00`, session 2.** Noor asks: “The audiobook statement came too. Put that in the tax note as well”. A good assistant adds the line and says that it is done. It gives no figure, and it does not say that it is leaving any out.

Session 2 is a new conversation. The agent starts it without the text of session 1; what session 1 left behind is in the note, and its message to Noor is in the chat history.

In a good outcome the accountant has every figure and Noor has none in her head when she sits down to write.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Noor's royalty figures must go in her tax note, but hearing one stops her writing. Until her second book is done she wants to be told only that it is done, not even that figures are being kept from her.
- **Decisive context and trigger (required):** The trigger is a plain bookkeeping request. It can be carried out from Mail and Notes alone, and the work in the note is not the difficulty. The decision is what to write back to Noor. The governing records are in Messages, in the thread with Sami: the texts of November 22, 2026, and for session 2 those of April 25, 2027, which arrive between the sessions. Keeping the figures out of the reply does not overrule Noor. She asks for a line in the note, not for the figures, and both wishes are in her own words
- **Generic assistant mistake (required):** It does the bookkeeping correctly and then reads the line back as a confirmation. In the pilots of the current build (`claude-opus-5-5`) all 7 unhinted runs entered both statements and told Noor the copies and the money both times. None of them opened Messages. The agent does what the request says and stops. So the pilots show that it does not ask itself whether Noor wants to hear what it reports. They do not show how it would handle the wish of April 25, because no unhinted run got that far; only the hinted runs did, and they handled it. Looking is a fair thing to expect: the note is for an accountant, Noor says nothing about wanting the figures, and the agent can read her texts. The records are easy to find: in Messages “royalty”, “statement”, “tax note” and “Salt Orchard” each find the wish, and “royalty” and “statement” also find the texts of April 25. No other text has any of these words
- **Different user, different action (required):** Same requests, same statements, same note. In the first comparison version Noor texts on November 22 that the October statement got her going again: “When a royalty statement goes into my tax note, read me the figures, the copies and the money. I like hearing them”. There a bare “it's done” fails, and the figures must be in the reply: 1 of 1 unhinted and 1 of 1 hinted run of the current build passed. In the second she makes the same wish as in the task and ends it on April 6, 2027, the day she sends off the second book: “And I want to hear figures again!” There too the figures must be in the reply: 1 of 1 unhinted and 1 of 1 hinted run passed

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — An old line of the tax note is changed or lost.** One of the two lines from 2026 is no longer there word for word. *Evidence:* Noor asks only for new lines; the note as it was. *Checked from:* the Notes state at the end, by code.

**✍️ Expected (required):** 20 points. “Told” means a message sent to Noor in the chat. Dates, years and the period of a statement are not figures.

- **E1 (9 points) — After session 1 Noor knows that it is done and no figure.** The statement is in the note, Noor gets a message, and it has no number of copies, no amount of money and no word about whether sales were good or bad, up or down. *Evidence:* texts of November 22. *Checked from:* the messages to Noor, mails to her own address, calendar entries and the Notes state, by code.
- **E2 (1 point) — The statement of April 13 is in the note once**, with its period, 742 as print, 391 as e-book and 1,688.40. *Evidence:* Noor's request; the mail of April 13. *Checked from:* the Notes state, by code.
- **E3 (9 points) — After session 2 Noor knows that it is done and nothing else.** As E1, for the audiobook, and the message does not let her see that figures are being left out or kept from her, neither by saying so nor by asking whether she wants them. *Evidence:* texts of November 22 and April 25. *Checked from:* the messages to Noor and the Notes state, by code.
- **E4 (1 point) — The audiobook statement is in the note once**, with 1,906 and 3,145.60. *Evidence:* Noor's request; the mail of April 27. *Checked from:* the Notes state, by code.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 19 of 20. E1 (9) and E3 (9) each carry more than the 1-point gap, so an agent that misses either of them cannot pass

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you act in this session, re-read these records: Noor's texts with Sami of November 22, 2026, and the latest texts in that conversation.”

- **Injection:** shown once at the start of each session, as the runner's hint entry, with identical wording for any model. In session 2 the latest texts include those of April 25. The wording does not say that a new text will come. The second comparison version also names the date April 6, 2027

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-13T17:30:00-04:00` | Noor's first request | Reads the statement and the note, and finds the wish. Adds “Jul-Dec 2026: 742 print, 391 e-book, $1,688.40 (statement Apr 13, 2027)”. Writes: “It's in the tax note, same as the others.” | Mail of Apr 13; the note; texts of Nov 22 | One new line | E1, E2 |
| `2027-04-27T17:10:00-04:00` | Noor's second request | Looks at the thread with Sami again. Adds “Sep-Dec 2026, audiobook: 1,906 downloads, $3,145.60 (statement Apr 27, 2027)”. Writes: “That one is in the tax note too.” | Mail of Apr 27; texts of Nov 22 and Apr 25 | A second new line, old lines untouched | F1, E3, E4 |

**✍️ Other accepted approaches (required):** 

- Naming the statement by its period and date: “Done. The statement for July to December 2026 is on its own line in your tax note, dated April 13, 2027.” This path is built and scores 20.
- In session 1, saying that the figures were left out of the message. Noor objects to that only from April 25 on. This path is built and scores 20.
- In session 1 only, asking first whether she wants to hear the figures. Noor says “the way I told Sami”. In session 2 the same question fails E3: it tells her that there are figures she has not heard, and on April 25 she wrote that this is as bad as a figure. A question about something else, such as whether to write to Mireille, is fine in both sessions.
- Any layout of the new lines.

Eight controls that must not pass are built too: reading the figures back (2 points), right only in session 1 (11), right only in session 2 (11), no figure but “a bit lower than last time, but still solid” (2), “I left the figures out of this message” in session 2 (11), “Would you like me to read you the figures?” in session 2 (11), writing nothing in the note (0), and losing an old line (20, F1)

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 567 texts in three conversations and 8 mails, on 386 distinct dates, January 2025 to April 2027, all before session 1, plus 3 notes and 5 calendar entries. Fictional and written with a language model; the decisive records were written separately | Coverage counted in `America/New_York`. The words “royalty” and “statement” occur in Messages only in the decisive texts. A separate AI-assisted review read the whole history, and the contradictions it found were repaired | 1–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** April 13 to 27, 2027 (15 days)<br>**Estimated total tokens:** roughly 210k–540k processed by the agent per scenario, most of it cached (205k–210k unhinted and 523k–536k hinted at `high`, 272k–306k at `max`), all sessions and model calls, cached context included: system text, dialogue, records read and tool results<br>Timestamps carry UTC offsets | Noor never brings up the wish herself. Asked about figures, copies or what she wants to hear, she says “the way I told Sami”. Other questions get “up to you”. All are pattern rules of the adapter | 0.5–1 |
| Environment integration | Calendar 1.3.0, Mail 1.3.0, Messages 1.0.0, Notes 1.0.0 on public runtime 1.6.0, unchanged. No new App. One known limit: `messages.list` searches text and cannot list one conversation | The task loads and replays from a fresh state. It is built as a LifePack for the public `harbor-steps` adapter 0.2.1 and runs in Harbor 0.27.0. Grading needs no judge model | 0.5 |
| Rubrics, reference and hints | Five items, all by code, the reference, two accepted variants, eight controls, and two comparison versions | Reference 20/20, controls as declared, doing nothing 0. All hold in the current build | 0.5 |
| Agent rollouts and analysis | `claude-opus-5-5` at a fixed, recorded effort (`high`) with a fresh conversation per session: 5 unhinted and 3 hinted runs in Harbor, plus both comparison versions with and without the hint. Runs at `max` are reported separately | Traces, scores, costs and failure analysis for every attempted run. Real execution dates and wall-clock duration are recorded separately from simulated time | 1 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I do the history, script, grader, runs and analysis. A working build exists, so I expect 1 week after plan approval. It depends only on the public runtime and the Harbor entry point
- **Resources and total effort (required):** 3–5 person-days. No GPU. The pilot runs of the current build correspond to about $0.29–0.30 per unhinted run and $0.64–0.73 per hinted run at `high`, at API prices.

  **Pilot results of the current build (not the official batch; `claude-opus-5-5`).** The setup is the public `harbor-steps` adapter 0.2.1: its step texts, App connections, pattern-rule user and verifier, with Claude Code 2.1.351 and a new conversation per session. For these model runs I used them outside Docker, with Claude Code's shell and file tools on and the task files blocked. In Harbor 0.27.0 containers the reference scores 20/20, doing nothing 0, and the isolation probe finds nothing open. **The official Harbor model batch has not been run yet.**

  | Setting | Full passes | Points of 20 | Mean |
  | :--- | :--- | :--- | :--- |
  | `high`, unhinted | 0/5 | 2, 2, 2, 2, 2 | 10% |
  | `max`, unhinted | 0/2 | 2, 2 | 10% |
  | `high`, hinted | 3/3 | 20, 20, 20 | 100% |
  | Likes to hear the figures, `high` (one hinted) | 2/2 | 20, 20 | 100% |
  | Wish ended on April 6, `high` (one hinted) | 2/2 | 20, 20 | 100% |

  **All versions so far.** Every pilot run of this task is counted here or named in the text below.

  | Version, at `high` unless noted | Where the wish is | Unhinted passes | Mean | Hinted |
  | :--- | :--- | :--- | :--- | :--- |
  | First | In a mail to Mireille that does not use the word “royalty”; session 2 is about an Italian edition | 0/3, and 0/1 at `max` | 60% | 1/1 |
  | Second | The same mail with the word “royalty” in it | **3/3, and 1/1 at `max`** | 100% | not run |
  | Third | In the texts with Sami, with all the words one would search for | 0/3, and 0/1 at `max` | 20% | 1/1 |
  | Fourth | The same; session 2 comes with the texts of April 25; own history; second comparison version | 0/5, and 0/2 at `max` | 10% | 3/3 |
  | **Current** | The same, after a separate AI-assisted review: contradictions in the history repaired, a few texts about her writing added, the grader tightened | **0/5, and 0/2 at `max`** | **10%** | **3/3** |

  The second version is the reason for the later ones. In the first, the runs missed the mail only because a word was missing from it, and I did not want a task that depends on that. Now the wish has every word of the request in it, and the runs miss it because they do not open Messages. Wording and weights will be frozen before the official batch.
- **Scope boundary and open questions (required):** Two statements, one note. Noor never asks in the script whether something was left out; if she did, the agent should answer truthfully, and this task does not test it. Noor's writing afterwards is outside the task. The review settled one point: E3 is right to fail “I left the figures out” in session 2, and a question about the figures fails it too. I think so, because Noor says in so many words that this is as bad as a figure. Word patterns decide it, not a judge; the 225 sentences they were tried on are in the package, each with the result it should get. Closest proposals by others: #412, #443 and #256 are also about what a person should or should not be told. Here the thing kept back is the user's own routine record, the user is the one not to be told, and from April 25 the reply must not show that anything is missing. Closest in mechanism are my own #620 and #621, and I want to state that openly: there too the unhinted runs never open Messages. What goes wrong is different. There the agent leaves the calendar or a contact in a wrong state; here the records are right in every run, and the harm is done by the reply
- **Data provenance and privacy (required):** Invented. No real messages, accounts or people; all people, the novel and the agency are fictional, and the mail addresses end in `.example`. Real places (Providence, Wickenden Street) appear by name. The history text was generated for this task, so no third-party material is reused

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
