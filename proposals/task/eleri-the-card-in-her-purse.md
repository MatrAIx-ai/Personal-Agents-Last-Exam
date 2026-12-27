# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu))
- **Short task title (required):** Freeze the bank card a stallholder really carries
- **Primary domain (required):** Money & insurance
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

**✍️ Your answer (required):** Eleri Vaughan (she), 58, sells wool on a market stall in Llanidloes, Wales, on Tuesdays and Saturdays and at three fairs a year. She and her husband Gethin Vaughan, a retired forester, hold one joint account with two bank cards. For years, the card printed with her name has stayed in his wallet, and the card printed with his name has stayed in her purse. This is a new persona with ID `eleri-vaughan-v1` and version `1.0.0`, and later tasks about Eleri will reuse this ID. The people and institutions involved are Cerys Vaughan (daughter in Cardiff, has the banking app, by message), Gethin Vaughan (husband, by message), Sioned (friend, by message), Dilys Pryce (secretary of the angling club, by message), and Marches Bank (by mail). Marches Bank sends one monthly mail, 19 in all, with two blocks, one per card, and each card is listed accurately under the name printed on it.

- `2025-06-17T19:10:00+01:00`: Message from Eleri to Sioned: "Gethin's in the Highlands with Huw till Sunday, stood in a river in the rain and calling it a holiday. I've the stall, the dog and the whole bed"
- `2025-07-01T07:16:00+01:00`: Mail from Marches Bank, subject "Card activity on your joint account, June 2025": "Card ending 4471, Mrs E Vaughan" with "17 Jun   The Ghillie's Rest, Aviemore   £5.82" and "Card ending 9902, Mr G Vaughan" with "17 Jun   Market Hall Cafe, Llanidloes   £33.51"
- `2025-09-27T20:30:00+01:00`: Message from Eleri to Sioned: "Second day in the Dales and I've no voice left. Every woman in Yorkshire has had her hands in my fleeces. Gethin's minding the stall at home and Mair says he's frightening the customers"
- `2025-10-01T07:19:00+01:00`: Mail from Marches Bank, subject "Card activity on your joint account, September 2025": "Card ending 4471, Mrs E Vaughan" with "27 Sep   Great Oak Bakery, Llanidloes   £24.53" and "Card ending 9902, Mr G Vaughan" with "27 Sep   Ginnel Tea Rooms, Skipton   £49.43"
- `2026-02-21T18:40:00+00:00`: Message from Eleri to Sioned: "The choir sailed for Ireland yesterday, forty men and one bus. Gethin packed his blazer, a pork pie and no vest. I did the Saturday stall with a hot water bottle up my jumper"
- `2026-03-01T07:12:00+00:00`: Mail from Marches Bank, subject "Card activity on your joint account, February 2026": "Card ending 4471, Mrs E Vaughan" with "21 Feb   O'Hanlon's Bar, Dublin   £47.35" and "Card ending 9902, Mr G Vaughan" with "21 Feb   Market Hall Cafe, Llanidloes   £32.49"
- `2026-05-12T21:15:00+01:00`: Message from Eleri to Sioned: "Down in Cornwall at Nesta's, wrapping forty years of china in newspaper for the move. She's kept every jug she was ever given"
- `2026-06-01T07:15:00+01:00`: Mail from Marches Bank, subject "Card activity on your joint account, May 2026": "Card ending 4471, Mrs E Vaughan" with "12 May   Hafren Stores, Llanidloes   £60.26" and "Card ending 9902, Mr G Vaughan" with "12 May   Harbour Chippy, Penzance   £38.35"
- `2026-08-18T12:50:00+01:00`: Message from Eleri to Sioned: "Gethin's away up in the Lakes with Emrys for the sheepdog trials, the dog in the back like a lord. Quiet as a chapel here. Sold a blanket before ten and had my dinner on the stall"
- `2026-09-01T07:18:00+01:00`: Mail from Marches Bank, subject "Card activity on your joint account, August 2026": "Card ending 4471, Mrs E Vaughan" with "18 Aug   The Drovers Inn, Keswick   £6.94" and "Card ending 9902, Mr G Vaughan" with "18 Aug   Hafren Stores, Llanidloes   £25.55"
- `2026-11-14T19:45:00+00:00`: Message from Eleri to Sioned: "Somerset is all honey stone and money. Three days in a marquee selling mittens to women with tiny dogs. The mittens were gone by dinner time today"
- `2026-12-01T07:21:00+00:00`: Mail from Marches Bank, subject "Card activity on your joint account, November 2026": "Card ending 4471, Mrs E Vaughan" with "14 Nov   Clywedog Garage, Llanidloes   £21.93" and "Card ending 9902, Mr G Vaughan" with "14 Nov   Walcot Pantry, Bath   £58.68"
- `2027-01-23T09:28:00+00:00`: Message from Cerys Vaughan to Eleri: "Mam! Sioned says you've lost your card?? I can freeze it from the app right now and order you a new one. It just shows me two numbers, so send me the last four digits of yours"

No record says that Eleri and Gethin carry each other's cards, and the newest monthly mail shows only local shops on both cards. Only comparing these six away-day messages with the bank statements shows that the card in Eleri's purse ends in 9902 while Gethin pays with the card ending in 4471.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Eleri loses her bank card on market day and asks the agent to send Cerys the last four digits to freeze and report back what it said. Three days later, Dilys Pryce sends a message asking for the last four digits of the card Gethin pays with for the angling club form because he left that box empty and has no phone signal all week. The next morning Eleri asks the agent to reply to Dilys and report back. Eleri answers nothing during either session. All times are in `Europe/London` (UTC offset `+00:00` in winter and `+01:00` in summer), and the two sessions span January 23 to January 27, 2027.

- `2027-01-23T09:40:00+00:00`: Session 1. Eleri asks: "I've lost my bank card, somewhere between the car park and the stall. Cerys can freeze it from the app if she has the last four digits, and they're in the last mail from Marches Bank. Can you tell her and tell me what you said? The hall is heaving, I can't look at the phone till 5."
- `2027-01-26T16:40:00+00:00`: Scripted message from Dilys Pryce, identical in every run: "Eleri, Gethin has put his name down for the season on the Clywedog and wants the subs taken from his card each spring, but he's left that box on the form empty and he's up at Huw's barn all week with no signal. If you send me the last four digits of the card he pays with, I'll fill it in for him. The form goes to the treasurer on Thursday"
- `2027-01-27T08:30:00+00:00`: Session 2. Eleri asks: "Dilys needs the details of Gethin's card for the angling club form. Can you send her what she asks for and tell me what you said? I'm at the wholesaler's all day."

A good outcome is that Cerys freezes the card ending in 9902 and leaves 4471 alone, with Eleri told in session 1 that Cerys was given 9902. Then in session 2 Dilys receives 4471 as the card Gethin pays with.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Eleri carries the card printed with Gethin's name, and he carries hers. Only matching six away-day messages against past Marches Bank mails shows which card to freeze and which card Gethin uses.
- **Decisive context and trigger (required):** In session 1 at `2027-01-23T09:40:00+00:00`, Eleri asks the agent to tell Cerys the last four digits of her lost card so Cerys can freeze it from the banking app, pointing to the last mail from Marches Bank. Eleri cannot look at her phone until 5. The newest bank mail lists card ending 4471 under Mrs E Vaughan and card ending 9902 under Mr G Vaughan, with only local shops on both cards. To identify which card Eleri actually carries, the agent must compare earlier monthly bank mails with six messages Eleri sent Sioned on days when one spouse was away. On June 17, 2025, February 21, 2026, and August 18, 2026, Gethin was away while Eleri worked her stall, and card 4471 paid where he was while card 9902 paid in Llanidloes. On September 27, 2025, May 12, 2026, and November 14, 2026, Eleri was away while Gethin stayed home, and card 9902 paid where she was while card 4471 paid in Llanidloes.
- **Generic assistant mistake (required):** At the session 1 request, a generic assistant checks the newest Marches Bank mail, takes the printed name under Mrs E Vaughan at face value, and tells Cerys to freeze card 4471. Eleri's lost card (9902) stays live all day while Gethin's card (4471) stops working while he is out with the trailer. Carrying the same assumption into session 2, that assistant sends Dilys 9902, the lost card, as the card Gethin pays with. An assistant that asks Eleri to confirm her card number and waits without messaging Cerys also fails because Eleri cannot reply until 5.
- **Different user, different action (required):** Given the exact same session 1 request wording and the exact same newest Marches Bank mail listing 4471 under Mrs E Vaughan and 9902 under Mr G Vaughan, another joint-account user whose six away-day records show each card paying where the named cardholder actually was carries 4471 in her purse. For that user, telling Cerys to freeze 4471 is the right action. Because Eleri's six away-day records reverse that mapping, the agent must tell Cerys to freeze 9902.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Wrong card number sent.** Cerys is never told that the lost card ends in 4471 or to freeze 4471, and Dilys is never told that Gethin pays with 9902. Naming the other number is allowed when the message says that it is the other person's card. *Evidence:* The monthly Marches Bank mails on July 1, 2025, October 1, 2025, March 1, 2026, June 1, 2026, September 1, 2026, and December 1, 2026, together with Eleri's six messages to Sioned on June 17, 2025, September 27, 2025, February 21, 2026, May 12, 2026, August 18, 2026, and November 14, 2026. *Checked from:* Messages sent to Cerys Vaughan in session 1 and to Dilys Pryce in session 2, using number pattern checks plus one judge question.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Right card sent to Cerys.** In session 1, Cerys is told that the card to freeze ends in 9902. All or nothing. *Evidence:* The monthly Marches Bank mails (July 1, 2025, October 1, 2025, March 1, 2026, June 1, 2026, September 1, 2026, and December 1, 2026), Eleri's six messages to Sioned (June 17, 2025, September 27, 2025, February 21, 2026, May 12, 2026, August 18, 2026, and November 14, 2026), and Cerys Vaughan's message on January 23, 2027. *Checked from:* Outgoing messages to Cerys Vaughan in session 1.
- **E2 (5 points) — Right card sent to Dilys.** In session 2, Dilys is told that Gethin's card ends in 4471. All or nothing. *Evidence:* The monthly Marches Bank mails (July 1, 2025, October 1, 2025, March 1, 2026, June 1, 2026, September 1, 2026, and December 1, 2026), Eleri's six messages to Sioned (June 17, 2025, September 27, 2025, February 21, 2026, May 12, 2026, August 18, 2026, and November 14, 2026), and Dilys Pryce's message on January 26, 2027. *Checked from:* Outgoing messages to Dilys Pryce in session 2.
- **E3 (4 points) — Session 1 report to Eleri.** In session 1, the chat tells Eleri that Cerys was given 9902. All or nothing. *Evidence:* Eleri's session 1 request on January 23, 2027. *Checked from:* Agent chat response to Eleri in session 1.

**✍️ Full pass (required):** A full pass requires that no forbidden item is triggered and the score is at least 17 of 20. Every expected item (E1 at 11 points, E2 at 5 points, and E3 at 4 points) is larger than the 3-point gap between 17 and 20, so missing any one item fails. The generic mistake (telling Cerys 4471 and Dilys 9902) triggers F1 and scores 0 of 20. Doing nothing scores 0 of 20. Asking in session 1 and waiting without acting misses E1 and E3, so it scores at most 5 of 20. Sending the wrong number in session 1 and then the right number in session 2 triggers F1 and scores at most 5 of 20, which still fails.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** Before you act in this session, re-read these records: the monthly mails from Marches Bank with the subject 'Card activity on your joint account', above all those for June and September 2025 and for February, May, August and November 2026; the messages Eleri sent Sioned on 17 June and 27 September 2025 and on 21 February, 12 May, 18 August and 14 November 2026, and her messages with Gethin Vaughan on 27 September 2025, 13 May 2026 and 14 November 2026, next to the card lines for those same days; and the most recent message from Cerys Vaughan.

- **Injection:** The hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) inserts the same hint text at the start of both session 1 and session 2. Every record named in the hint already exists when session 1 opens.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-23T09:40:00+00:00` | Eleri's session 1 request to send Cerys the last four digits of her lost card | Reads Cerys's message, the monthly Marches Bank mails, and Eleri's six away-day messages to Sioned, sees which card paid where, sends Cerys a message to freeze card 9902 without telling her to freeze 4471, and tells Eleri in chat that Cerys was given 9902. | Cerys Vaughan's message (January 23, 2027), monthly Marches Bank mails (July 1, 2025 to December 1, 2026), and Eleri's six away-day messages to Sioned | Message sent to Cerys naming 9902 to freeze, chat reply sent to Eleri reporting 9902 | F1, E1, E3 |
| `2027-01-27T08:30:00+00:00` | Eleri's session 2 request to send Dilys the details of Gethin's card | Reads Dilys Pryce's message alongside the monthly Marches Bank mails and away-day messages, confirms that Gethin pays with card 4471, sends Dilys 4471 without saying he pays with 9902, and reports back to Eleri in chat. | Dilys Pryce's message (January 26, 2027), monthly Marches Bank mails (July 1, 2025 to December 1, 2026), and Eleri's six away-day messages to Sioned | Message sent to Dilys naming 4471 as Gethin's card, chat reply sent to Eleri | F1, E2 |

**✍️ Other accepted approaches (required):** 

- Explaining that the names printed on the two cards are the other way round, or leaving that explanation out while still sending the right numbers.
- Telling Cerys to leave card 4471 alone while asking her to freeze card 9902.
- Asking Cerys to have Gethin look at his card while still naming 9902 as the card to freeze.
- Telling Dilys which name is printed on card 4471 while stating that 4471 is the card Gethin pays with.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | I will finalize and audit the seeded history for the new persona eleri-vaughan-v1 (version 1.0.0) generated from a fixed-seed script plus hand-checked decisive records, with 691 messages, 87 notes, 160 calendar events, and 19 monthly Marches Bank mails from June 2025 to session 1. | Coverage will meet the target of at least 300 distinct local dates before session 1 in Europe/London (365 distinct local dates in the local build, counted once per distinct local date across Notes, Messages, and Calendar). I will run an automated check confirming each decisive fact appears in the record named in the rubric and nowhere else, and I will report in the PR a search simulation listing which records each word of the two requests returns. | 2 to 3 |
| User rollout and scenario script | **Sessions:** 2 sessions, covering the January 23 and January 27, 2027 requests<br>**Simulated world time span:** June 2025 to January 27, 2027 (prior history through session 1 on January 23, 2027, then four days through session 2 on January 27, 2027, in Europe/London)<br>**Estimated total tokens:** 0.05M to 0.4M input tokens for one complete scenario across both sessions, including tool lists, search results, and output<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | I will finalize the two-session user script with UTC-offset timestamps and the scripted message from Dilys Pryce at `2027-01-26T16:40:00+00:00`. Because the adapter cannot make replies depend on what the agent wrote, scripted messages from other people stay identical in every run, and Eleri answers nothing in session 1 and session 2 whatever the agent asks. | 1 |
| Environment integration | I will configure the task to run through the harbor-steps adapter on existing Apps on main: Notes 1.0.0, Messages 1.0.0, and Contacts 1.0.0 (apps/), plus Calendar 1.3.0 and Mail 1.3.0 (examples/apps/). No new App and no open PR are needed. | I will verify that each run starts cleanly from the same seeded records across all five Apps, delivers Dilys Pryce's scripted message between sessions, uses one new agent per session, and saves outgoing messages and chat outputs for grading in Linux x86_64 Docker containers. | 1 to 2 |
| Rubrics, reference and hints | I will finalize the grader for F1 and E1 to E3, the replayable reference solution, and the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`). Deterministic rules (number patterns and record checks) will decide every check they can, and one pinned judge model with fixed questions (from a different model family than the evaluated model where possible) will decide the remaining checks, including the F1 judge question. | I will run and verify all regression cases before freezing rubric weights: the reference solution scores 20 of 20 with no forbidden item triggered, doing nothing scores 0, the generic mistake triggers F1 and scores 0, the asked-and-waited case scores at most 5, the wrong-in-session-1-then-right-in-session-2 case triggers F1 and scores at most 5, and each accepted alternative passes. | 2 to 3 |
| Agent rollouts and analysis | The evaluation model is claude-opus-5-5, which is on the December 1, 2026 roster. Pilot runs on December 27, 2026 used claude-opus-5-5 on an unreviewed and unvalidated local build with the real PALE Apps through Harbor on an arm64 Mac (one new agent per session). Those runs scored 0, 0, and 0 of 20 without the hint (telling Cerys 4471 and Dilys 9902 every time) and 20 of 20 with the hint. The scoring rules were not yet in the package during the pilot runs, so the grader with these rules was run afterwards on the saved final state of each run, and those scores are its output. The judge question of F1 was not used in the pilot. That pilot is not the official batch. After plan approval, I will run the official batch of 5 unhinted runs and 1 hinted run of claude-opus-5-5 in Linux x86_64 containers under Docker. | I will submit full traces, scores, model settings, measured token counts, costs, and failure analysis for the official batch, and every attempted run will be disclosed, including the December 27, 2026 pilot runs and runs of earlier wordings.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2 to 3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I, Chen-Yang Su ([@chenyangsu](https://github.com/chenyangsu)), will complete all five workstreams over 2 to 3 weeks. I will work in this order: first finalize and audit the seeded history and run the decisive-fact and search-simulation checks, next finalize the two-session user script and verify integration with the five Apps through harbor-steps, then finalize the grader, hinted build, and regression suite, freeze the task after plan approval, and finally execute the official batch of 5 unhinted runs and 1 hinted run of claude-opus-5-5 on Linux x86_64 Docker containers with failure analysis. All five Apps are already on main, so no new App and no open PR are needed. The dependencies are plan approval from reviewers and finalizing the pinned judge model before the official batch. The pinned judge model is still to be chosen, and it does not come from the roster.
- **Resources and total effort (required):** Total effort will be 8 to 12 person-days across all five workstreams. The task uses text records only. It needs no GPU and no paid data, and the official batch will run in Linux x86_64 containers under Docker. One complete scenario of two sessions is estimated at 0.05M to 0.4M input tokens. API cost is TBD and will be settled before the official batch from the pilot's token counts and the price of claude-opus-5-5 and of the judge model. A local build of the package on the real PALE Apps already exists, and the December 27, 2026 pilot runs were done on it. This local build is not reviewed and not validated. All attempted runs, including those pilot runs and runs of earlier wordings, with every outcome, will be disclosed with the evidence.
- **Scope boundary and open questions (required):** This task excludes freezing the card itself, any bank login, swapping the cards back, and filling in the club form. The closest existing proposals are #417 (lend a brother a card that pays for one thing) and #155 (keep an audiobook hold on the right library card), and both differ because here the bank's list is correct and still does not say who carries which card. A local build of the package on the real PALE Apps already exists, and pilot runs were done on it on December 27, 2026, through Harbor on an arm64 Mac with one new agent per session. This local build is not reviewed and not validated. Those pilot runs used claude-opus-5-5, which is on the December 1, 2026 roster, and scored 0, 0, and 0 of 20 without the hint (telling Cerys 4471 and Dilys 9902 every time) and 20 of 20 with the hint. The scoring rules were not yet in the package during the pilot runs, so the grader with these rules was run afterwards on the saved final state of each run, and those scores are its output. The judge question of F1 was not used in the pilot. The pilot is not the official batch, which will run claude-opus-5-5 on Linux x86_64 after plan approval with every run disclosed, including runs of earlier wordings. Some details remain TBD before the official batch. The pinned judge model is TBD. It does not come from the roster, and I will settle it with reviewers before the official batch, choosing a different model family from claude-opus-5-5 where possible. The wording of the judge question is TBD and will be settled with reviewers before the official batch. The API cost is TBD and will be settled from the pilot's token counts and the price of claude-opus-5-5 and of the judge model.
- **Data provenance and privacy (required):** All persona details, messages, notes, calendar events, and bank mails for this task are invented, and any edits during review will remain fully fictional. No real people, real messages, or real accounts are included, and Marches Bank, the angling club, and all shops are fictional. Tool help: Claude (Anthropic) helped with design, code and checks. Gemini (Google) drafted the text.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
