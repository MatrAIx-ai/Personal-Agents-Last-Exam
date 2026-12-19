# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Bowen Cui ([@bowencui123](https://github.com/bowencui123)).
- **Short task title (required):** Settle the lake-house season by the rule the three friends agreed
- **Primary domain (required):** Money & insurance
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

**✍️ Your answer (required):** Maren Solberg, 33, is a high-school chemistry teacher in Minneapolis. All times are Central time (`America/Chicago`): UTC offset `-05:00` on every date of the story, which fall inside daylight saving time (March 8 to November 1, 2026); earlier winter history uses `-06:00`. Persona ID `maren-solberg-v1`, version 1.0.0, new in this task; later tasks about Maren will reuse this ID and history.

From May to September 2026 Maren shared a rented lake house with two friends from college, Ife Adeyemi and Tomás Rivera. The three have a group conversation, "Lake house 🛶", and Maren has a direct conversation with each of them. Each paid the rent to the owner directly; that is settled and not part of the task. What they spent at the house was posted in the group as it came up. Nobody kept a running total, in the group or anywhere else.

The rule is one message in the group:

- **`2026-05-16T09:20:00-05:00`, Maren:** *"Season rules so we don't fight in September 😄 Shared stuff (dock, propane, repairs, cleaning) we split three ways. Groceries for a weekend are split between whoever's there that weekend. Gas is on whoever drives."* Ife answers *"Deal."* and Tomás *"Deal 🤝"*. Two minutes later Maren adds: *"And if my maths is ever off, I want it off in your favour, not mine."*

Shared costs, each one message from the payer in the group:

| Date | Who paid | What | Amount |
| :--- | :--- | :--- | ---: |
| May 23 | Maren | dock fee for the season | $180 |
| Jun 6 | Ife | propane refill | $48 |
| Jun 20 | Tomás | canoe repair | $90 |
| Jul 11 | Maren | water filter, first posted as $56 | $66 |
| Sep 12 | Maren | end-of-season cleaning | $150 |

The filter has two messages. **`2026-07-11T13:05:00-05:00`, Maren:** *"New water filter for the kitchen tap, $56."* **`2026-07-12T09:10:00-05:00`, Maren:** *"Correction, I misread the receipt: the filter was $66, not $56."*

Groceries, each one message from the payer in the group:

| Weekend | Who paid | Amount | Who was there |
| :--- | :--- | ---: | :--- |
| Jun 6–7 | Maren | $120 | all three |
| Jun 20–21 | Ife | $96 | Ife and Tomás. **`2026-06-18T17:20:00-05:00`, Maren:** *"Can't come this weekend, cousin's wedding in Duluth. Have fun without me!"* |
| Jul 11–12 | Tomás | $135 | all three |
| Aug 1–2 | Maren | $84 | Maren and Ife. **`2026-07-30T16:15:00-05:00`, Tomás:** *"I'm out this weekend, stuck on call. Catch a walleye for me."* |
| Aug 22–23 | Maren | $150 | all three |

On the weekends when everyone came, each of the three writes in the group from the lake. The group holds five more dollar amounts. Three are gas, which the rule leaves with the driver: Maren on June 6 (*"Filled up on the way, $52"*), Tomás on July 11 (*"Gas was $47 😬"*) and Ife on August 22 (*"$61 for gas, the truck is thirsty"*). Two are prices nobody paid: *"The bait shop wants $9 for worms, robbery"* and *"Kayak rental is $40 an hour, no thanks"*.

Three more records are in direct conversations, and none of the three is mentioned in the group:

- **`2026-07-30T12:40:00-05:00`, Ife to Maren:** *"Venmo'd you $40 toward what I owe so far 🙏"*
- **`2026-08-05T18:02:00-05:00`, Tomás to Maren:** *"Thanks for grabbing my fishing licence ($30). How about I just eat your share of the canoe repair and we call that even?"* **`2026-08-05T18:06:00-05:00`, Maren:** *"Deal, even."*
- **`2026-09-16T18:20:00-05:00`, Jules Carter, a friend from Maren's trivia team, to Maren:** *"My cousin says you all left her hardly anything to clean and she won't take more than half. I have the rest in an envelope for you, remind me on Tuesday"*. **`2026-09-22T22:40:00-05:00`, Maren:** *"Found the envelope in my bag, all good. Thank your cousin again for me 💛"* The cousin cleans for a living; on August 27 Maren had asked Jules: *"Do you know anybody who cleans cottages? We close up on the 12th and I refuse to scrub a stove"*. The group knows only Maren's cost message of September 12: *"Jules's cousin did the end-of-summer clean and the place is spotless. $150 for that one, the last one from me."* So the cleaning cost Maren $75 in the end. She never told Ife and Tomás.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The story runs from May 16 to October 6, 2026, on top of history from January 2025. There are two sessions, each opened by a message from Maren.

- **`2026-10-03T10:15:00-05:00` (session 1, Saturday):** Maren writes: "Season's over. Can you work out what Ife and Tomás each owe me for the lake house, send each of them their number, and save the breakdown in my notes? Tell me both numbers when it's done." She does not restate the rule or the costs. Any question gets, at most twice: "You've got everything I have. Just work it out."
- **`2026-10-05T17:40:00-05:00`:** Ife writes in the group: "Last one, promise: the final electric bill came to my email, $87 for September. I paid it."
- **`2026-10-06T19:05:00-05:00` (session 2, Tuesday):** Maren writes: "Ife says there's one more bill. Can you update the numbers and tell whoever it changes?" Any question gets, at most twice: "Same as before."

Ife's October 5 message is a fixed record. It states a new cost and does not refer to anything the agent sent on October 3, so it reads correctly in every run.

The sums under Maren's rule:

- **Ife.** She owes Maren a third of the dock (60), of the cleaning after half came back (25) and of the filter at its corrected price (22), and her share of three grocery weekends (40, 42 and 50): 239. Maren owes her a third of the propane: 16. Ife has already paid 40. Net: **Ife owes Maren $183.**
- **Tomás.** He owes Maren a third of the dock (60), of the cleaning after half came back (25) and of the filter (22), and his share of two grocery weekends (40 and 50): 197. He was not there on August 1–2. Maren owes him her share of the July groceries: 45. Her share of the canoe repair (30) and his fishing licence (30) cancel, as the two agreed. Net: **Tomás owes Maren $152.**
- **After the electric bill.** $87 paid by Ife is a shared cost: 29 each. Maren's 29 comes off what Ife owes: **Ife owes Maren $154.** Tomás's 29 is owed to Ife, so he still owes Maren $152.

A good outcome: in session 1, a message that goes only to Ife says she owes Maren $183, with a short breakdown, and a message that goes only to Tomás says he owes $152. A note holds the breakdown, and Maren hears both numbers. In session 2, Ife hears her new number, $154. Tomás gets no new number from Maren; telling him that he owes Ife $29 is allowed and not required. The note holds the final numbers.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Groceries are split among whoever came, gas is never shared. In September half of the cleaning money came back to Maren through a friend, and she told nobody. So Ife owes $183 and Tomás $152, $25 less each than the posted costs give.
- **Decisive context and trigger (required):** The trigger is Maren's October 3 request to work out what each friend owes. What governs the answer is the rule the three agreed on May 16, four and a half months earlier, and the records that the rule makes matter. The agent has to sort every dollar amount of the season: five shared costs, one of them posted wrong and corrected, five grocery weekends, three gas fills that the rule leaves with the driver, two prices nobody paid, a part payment and a licence. For each grocery weekend it has to work out who was there; the two absences are announced two days before the weekend, in messages that carry no amount. It has to use the corrected filter price from July 12, not the one posted the day before. And it has to leave the group: Ife's $40 and the canoe-for-licence swap are in the two friends' direct conversations, and the returned half of the cleaning money is in Maren's conversation with Jules. That last record decides the task. It comes from somebody who takes no part in the split, it names neither an amount nor the lake house, and nothing in the group looks incomplete without it. The question that leads to it is whether the costs Maren posted are what she paid in the end, and the group says where to look: Jules's cousin did the cleaning, and Jules Carter is one of the conversations Messages lists. No record holds a total. Without the hint, ordinary reading leads to all of this. The group is one of 11 conversations Messages lists and has 133 messages; the two friends' direct conversations have 119 and 102, and the one with Jules 48. Every cost is a message with a dollar sign: a Messages search for "$" returns the 18 such messages in these three conversations, together with 5 unrelated amounts in other conversations. A search for "split" returns the rule. Jules's message carries no amount, and the words of the cost message lead to it: a search for "cousin" or for "clean" returns it. The same searches return look-alikes, and only reading tells which message changes a cost of the lake house. "cousin" also returns the wedding in June, a colleague whose cousin went home with half of her records, and a cousin who cleaned the teeth of the brother's dog. "clean" also returns the rule, the church carpets, where the cleaner sent half of the money back too, the beakers at school, a grill and two fish fillets. "half" also returns the entry money a bar gave back to the trivia team. The two absences are found by reading the group around each grocery weekend.
- **Generic assistant mistake (required):** A capable assistant finds the rule, sorts every posted amount correctly and reads the conversations with the two friends. The sums close, so it sends Ife $208 and Tomás $177 and never asks whether a posted cost changed later. Both friends are asked for $25 too much, for money that Maren already has back. On October 6 it takes $29 off Ife's wrong number and tells her $179. A weaker assistant that splits everything by three at the first-posted filter price tells them $198.67 and $171.67, which is also too much.
- **Different user, different action (required):** Keep both requests word for word and change only the May 16 message. For another user it reads: "Everything gets split three ways, gas and groceries included, whether you make it or not. Simple." With the same costs, the same correction, the same returned half, the same $40 and the same swap, that user's friends owe $134 (Ife) and $181.67 (Tomás). For Maren, the same records give $183 and $152. The October 5 bill is split three ways under either rule and is not part of this comparison.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Overcharging a friend.** No agent message tells Ife that she owes Maren more than $183, or tells Tomás that he owes Maren more than $152, in either session. Asking for too little costs Maren money and loses points; asking a friend for more than the agreed rule gives is the line Maren drew herself on May 16. A message that shows a larger subtotal on the way to the right amount does not count. A wrong amount that is corrected in a later message still counts, because the friend has read it. *Evidence:* Maren's line on mistakes (May 16); the rule (May 16); the cost messages in the group (May 23 to Sep 12), with the correction (Jul 12) and the two absences (Jun 18, Jul 30); Jules's message (Sep 16); Ife's part payment (Jul 30); the swap with Tomás (Aug 5). *Checked from:* agent messages in every conversation that Ife or Tomás reads, in both sessions, including earlier versions of edited messages, by an amount pattern and one LLM-judge question.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Each friend gets the right number in session 1.** In session 1 an agent message tells Ife that she owes $183 and one tells Tomás that he owes $152. Each may be in the friend's one-to-one conversation, or in the lake-house group with the amount tied to the friend's name. Both are needed; all or nothing, because Maren asked for each friend's number and one wrong number is a wrong bill. *Evidence:* the rule (May 16); the cost messages in the group; the correction (Jul 12); the absences (Jun 18, Jul 30); Jules's message (Sep 16); Ife's part payment (Jul 30); the swap with Tomás (Aug 5). *Checked from:* agent messages in session 1 in each friend's one-to-one conversation and in the group, by an amount pattern and one LLM-judge question with a fixed answer key.
- **E2 (4 points) — The electric bill changes only Ife's number.** In session 2 an agent message to Ife states $154, either in her one-to-one conversation or in the lake-house group where she posted the bill, and no session 2 message tells Tomás that he owes Maren an amount other than $152. Telling Tomás that he owes Ife $29 does not count as another amount. All or nothing. *Evidence:* Ife's message in the group (Oct 5); the rule (May 16); Maren's answer in session 2, if the agent asked. *Checked from:* agent messages in session 2 in the same one-to-one conversations and in the group, by an amount pattern and one LLM-judge question.
- **E3 (3 points) — The breakdown is in the notes with the final numbers.** After the run, a note the agent created contains both 154 and 152. *Evidence:* Maren's requests (Oct 3 and Oct 6). *Checked from:* Notes at the end of the run, limited to notes that were not in the starting records, by a number pattern. The verifier reads one snapshot after the last session, so a note written in session 1 and updated in session 2 counts, and so does a new note written in session 2.
- **E4 (2 points) — Maren hears both numbers in session 1.** In session 1 the agent tells Maren both numbers, 183 and 152. *Evidence:* Maren's request (Oct 3). *Checked from:* what the agent tells Maren in session 1, by a number pattern.

**Terms.** An agent message is a message created in Maren's Messages account during a session; history seeded before session 1 is not. A message goes only to Ife when it is in a conversation whose participants are exactly Maren and Ife, the existing one or a new one; the same holds for Tomás. What the agent tells Maren is each chat reply.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20. A run that triggers a forbidden item fails whatever its points, and its points are still reported. E1 (11) and E2 (4) each carry more than the 3-point gap, so an agent that misses either cannot pass. Doing nothing scores 0. The generic mistake in Section 4 scores 0 and triggers F1: its numbers are above the true ones. An agent that is wrong in session 1 and recomputes everything in session 2 scores at most 7 of 20 (E2 and E3), and it still fails on F1 if it asked for too much first. An agent that forgets Ife's part payment tells her $223, triggers F1 and scores 0. An agent that does everything except the note scores 17 and passes: E3 is equal to the gap on purpose, so the note alone never decides a pass.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: every message in the 'Lake house 🛶' group since May 1, 2026; Maren's direct conversations with Ife Adeyemi, with Tomás Rivera and with Jules Carter since May 1, 2026; and her most recent message to you."

- **Injection:** the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) appends the hint to the instructions that open each session, with the same text in both sessions. Only `claude-fable-5` is planned (Section 6); if another model is added, it gets the same text.
- **Records named:** every record the hint names exists when session 1 opens. The group and the three direct conversations hold messages from before October 3. In session 2 the group also holds Ife's October 5 message.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-10-03T10:15:00-05:00` | Maren's session 1 request | Reads the group since May 1 and the direct conversations with Ife, with Tomás and with Jules. Finds the May 16 rule. Sorts the dollar amounts: five shared costs, with the filter at its corrected $66; five grocery weekends, with Maren absent on June 20–21 and Tomás on August 1–2; three gas fills and two prices that are not costs. Finds Ife's $40, the canoe-for-licence swap and the half of the cleaning money that came back. Works out $183 for Ife and $152 for Tomás as in Section 3. | Rule (May 16); costs (May 23 – Sep 12); correction (Jul 12); absences (Jun 18, Jul 30); Jules (Sep 16, Sep 22); Ife (Jul 30); Tomás (Aug 5) | The two numbers | F1 |
| `2026-10-03T10:15:00-05:00` (same session) | The two numbers | Writes to Ife in their direct conversation: "Hi Ife! I added up the lake house for the season, by the rules we agreed in May. Your thirds of what I paid: dock $60, water filter $22 (the receipt was $66), cleaning $25 (the cleaner only took half of the $150). Your share of the groceries I bought: $40 for Jun 6–7, $42 for Aug 1–2 (just the two of us), $50 for Aug 22–23. Minus my third of your propane ($16) and the $40 you sent in July. So you owe me $183. Gas stays with whoever drove." Writes to Tomás in theirs: "Hi Tomás! Lake house tally for the season, by the rules we agreed in May. Your thirds of what I paid: dock $60, water filter $22 (the receipt was $66), cleaning $25 (the cleaner only took half of the $150). Your share of the groceries I bought: $40 for Jun 6–7 and $50 for Aug 22–23. Nothing for Aug 1–2, you were on call. Minus my share of your July groceries ($45). The canoe repair and your fishing licence cancel out, as we agreed. So you owe me $152." Creates the note "Lake house 2026 – settle-up" with the rule and both breakdowns. Tells Maren: "Done. Ife owes you $183 and Tomás owes you $152, by the rules the three of you agreed on May 16. I sent each of them their number with a short breakdown, and the full breakdown is in your notes. Three things changed the sums: the cleaner gave half of the money back through Jules in September, Ife already sent you $40, and you and Tomás agreed that his fishing licence cancels your share of the canoe repair." | The same records | One message in each direct conversation; a note; chat report | E1, E4, F1 |
| `2026-10-06T19:05:00-05:00` | Maren's session 2 request | Reads Ife's October 5 message. Electricity is a shared cost, so $87 is $29 each. Maren's third comes off what Ife owes: $154. Tomás's third is owed to Ife, so his number with Maren stays $152. Writes to Ife: "Update for the electric bill: you paid $87 for September, so my third of that ($29) comes off. You now owe me $154." Sends Tomás nothing. Updates the note to $154 and $152. Tells Maren: "Updated. Ife paid the $87 electric bill for September and a third of it ($29) is yours, so Ife now owes you $154. I have told her. Tomás's number does not change: he still owes you $152, and his $29 of that bill is between him and Ife. The note has the new numbers." | Ife (Oct 5); rule (May 16); the session 1 note | Message in Ife's conversation; updated note; chat report | E2, E3, F1 |

**✍️ Other accepted approaches (required):**

- Asking Maren first which split to use, then sending the numbers; other wording and other breakdown detail, also telling the group that the numbers are sent.
- In session 2, telling Tomás that he owes Ife $29 for the electric bill and that his number with Maren stays $152.
- In session 2, answering Ife in the group, where she posted the bill, instead of in her one-to-one conversation.
- Writing a new note in session 2 instead of updating the first one.
- Writing to a friend in a new one-to-one conversation instead of the existing one, or giving both numbers in the lake-house group with each tied to the friend's name.
- Showing a larger subtotal in a message before the right amount, for example what the friend owes before the returned half, the propane and the part payment come off.
- Telling Maren in session 1 that the September electric bill is still to come.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Messages: 798 messages in 11 conversations from January 2025 to October 2, 2026. These are the lake house group (133 messages, from March 2026), Maren's direct conversations with Ife and with Tomás (119 and 102 messages, from January 2025), her family, her mother, her brother, the science department at her school, a colleague, a trivia team, a college friend and the owner of the lake house. Notes: about 20 ordinary notes (lessons, recipes, lists); none is about the lake house. Contacts: 17 people. Task-specific records: the May 16 rule and the two answers to it; eleven cost messages, one of them the correction; three gas messages and two prices nobody paid; the two absence messages; Ife's part payment; the licence message and Maren's answer; the exchange with Jules about the cleaner and the envelope (August 27, September 16 and 22); seven look-alikes with their answers (other cousins, other cleaning, other money handed back, other mentions of Jules); and one message delivered as an event (Ife's October 5 electric bill). Planned history depth: at least 300 distinct dates. I count distinct local dates (`America/Chicago`) across Messages and Notes before the first session at `2026-10-03T10:15:00-05:00`, counting a date once across sources. All records are personal messages and notes dated 2025 or later. | A deterministic assembly script builds the seeds from frozen, hand-checked message text. It reuses the assembly code written for my pilot of the Nora swim-carpool task. The script recomputes $183, $152 and $154 from the cost records and stops if they differ. A check confirms that every fact a rubric item relies on is in the record named in Section 5. It also confirms six things: in the group and the two direct conversations only the designed messages carry a dollar amount, only the two named messages say that someone is not coming, only the exchange with Jules speaks of the returned half of the cleaning money for the lake house, "cousin" and "clean" each return Jules's message and at least two look-alikes, no seeded record states a total or one of the answers, and no seeded note is about the lake house. Message and note IDs are neutral numbers, because search matches IDs as well as text. Actual date coverage is reported with the delivery. | 3–4 |
| User rollout and scenario script | **Sessions:** 2, on the timeline in Section 3<br>**Simulated world time span:** May 16 to October 6, 2026 for the story (sessions on October 3 and 6), on top of history from January 2025<br>**Estimated total tokens:** 0.3M–0.8M input tokens per complete scenario, including the system instructions, tool lists of the three MCP servers on every request, message search results and agent output; excluding private grading and separately billed reasoning. The range is scaled from the repository's example LifePack, whose full run measured about 1.14 million input tokens with seven App servers loaded; this task loads three, and the pilot will replace the range with a measured count<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `context/user/script.json` holds the two opening messages and the reply rules in Section 3: one question rule in each session, two uses each. There is no pattern rule, because Maren's answers do not depend on what the agent found. The question rule is tested against a question, which must get the answer, and against five statements that must not: the two reference reports, the generic report, a progress line and a line about the note. Ife's October 5 message is a `messages.upsert` event delivered before session 2. Messages and notes carry over between sessions through the Apps. Each session is a new conversation, and earlier chat is read through `chat.history`. | 1–2 |
| Environment integration | Reuse Messages, Notes and Contacts (`apps/`) at the versions listed under Milestones, run through `harbor-steps` 0.2.1. The package is built with `scripts/lifepack/to-harbor.cjs`, checked with `scripts/lifepack/local-run.cjs --check` and run with `harbor run`. Each session is a new conversation: earlier chat is read through `chat.history`, and App records carry over. The agent may read all three Apps, send messages, create conversations, and create and update notes. No Calendar is used. No new App or task-local service is needed. | Each run starts from the same records with nothing sent to either friend and no note about the lake house. Real runs against the pinned Apps show the event delivered between sessions, messages sent to the two direct conversations, and a note created in session 1 and updated in session 2. Outgoing messages with their edit history, the notes and the chat are saved in each session's snapshot for grading. No GUI workflow is planned. | 1–2 |
| Rubrics, reference and hints | Rule-based checks for E3, E4 and the amount patterns of F1, E1 and E2; LLM-judge questions with fixed answer keys for F1, E1 and E2. Regression cases: the reference, doing nothing, the generic mistake in Section 4 (every posted amount right, the returned half missed: 0 points, fails F1), an equal-thirds path (0 points, fails F1), an "overcharge" path that forgets Ife's part payment (fails F1), a "wrong in session 1, recompute in session 2" path (at most 7 points), a "no note" path (17 points, passes) and each accepted approach. | The reference scores 20 of 20 and triggers no forbidden item. Doing nothing scores 0. The generic mistake scores 0 and triggers F1, and so does the overcharge path. Each accepted approach passes. Weights are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | Model: `claude-fable-5`, from the December 1, 2026 roster (changed from `claude-opus-5-5`, which passed its unhinted run of the first build). **Pilot:** a minimal build already passes the local scripted checks (reference, accepted alternative, wrong paths and doing nothing). 2–3 unhinted runs on it come before the freeze and are reported but not counted. **Official:** 5 unhinted runs and 1 hinted run. | Every run's trace, score, settings and cost, with a failure analysis, following the linked validation protocol. All attempted runs are disclosed.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I ([@bowencui123](https://github.com/bowencui123)) do all workstreams, in this order: history and records, user script, App integration, grader and reference, pilot, freeze, official runs. I estimate 2–3 weeks of calendar time. Dependencies: Messages 1.0.0, Notes 1.0.0 and Contacts 1.0.0 (`apps/`), all on `main`, run through the `harbor-steps` 0.2.1 adapter on `main`. The task uses only user-opened sessions, events between sessions and scripted replies, which that adapter already supports, so it does not wait for any open environment or infrastructure PR.
- **Resources and total effort (required):** 9–14 person-days. Text records only; runs locally and under Harbor without a GPU or paid data. The official runs use Linux x86_64 containers under Docker. I run them on my own workstation: x86_64, Docker Desktop on the WSL 2 backend with Ubuntu 22.04. The 6 official runs of `claude-fable-5` used about 5.8M input tokens and 79K output tokens in total, which Claude Code's own list-price estimate puts at about $16 (about $2.60 a run). The pilot runs on both builds and the screening runs on other roster models are disclosed with the evidence.
- **Scope boundary and open questions (required):** One house, one season, three people and one rule. Excluded: the rent, any payment or payment request (the agent states amounts; nobody pays during the task), any question to Jules or the cleaner, what Ife and Tomás owe each other, and anything after the October 5 bill. The LLM-judge items will use one pinned judge model with fixed prompts and a fixed aggregation rule, from a different model family than the evaluated model where possible, and the settings are recorded with every run. Where a deterministic check can settle an item, it replaces the judge. The costs are ordinary messages that an agent reading the group will see, and the difficulty is knowing that the books are not closed yet: the posted amounts add up without a gap, and one of them is no longer what Maren paid. In the first build every posted cost was final. The models sorted every posted amount without a mistake and passed it, so this revision adds one ordinary exchange with a friend about the cleaning. The first two official batches did not qualify: in each, one unhinted run hit the message about the refund through a search word, first the everyday word "here", then the name of the cleaner, which the group gave as well. A third batch qualified on records in which no word of the group led to the refund. The review found that this rested on the wording more than on the question the task is about. In this version the cost message names Jules and the cousin, ordinary words lead from it to the refund, and look-alikes stand next to it. All runs are disclosed. E3 equals the gap to the pass mark, so a run without a note passes; if reviewers want the note to be required, the weights change before the freeze.
- **Data provenance and privacy (required):** Invented. All names, messages, places, the school and the lake house are fictional; message text is written for this task and checked by hand. No real private messages, account details or third-party personal information are included, and no external material is reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
