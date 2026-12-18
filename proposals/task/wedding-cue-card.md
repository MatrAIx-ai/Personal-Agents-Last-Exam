# Task Track proposal

**PR title format:** `[Task Proposal] [Social & communities] When should Qiao get a word of help with her wedding toast?`

## 1. Task and domains

- **Authors / GitHub handles (required):** Bocheng Yin [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** When should Qiao get a word of help with her wedding toast?
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Qiao Lin is giving the bridesmaid’s toast at her best friend’s wedding in Sydney on 21 November 2026. She wants to look at the bride. When she sees a full sentence on her phone she tends to read it aloud.

Qiao’s 6 August 2025 storytelling club note explains how she weans herself off prompts. She drops a picture from her card once she has started that story on her own on both preceding evenings. Echoing a partner’s opening does not count.

Her 17 November 2026 rehearsal plan applies that habit to three stories in order. They met at the school gate, shared an umbrella and ran for the last bus. Qiao’s picture cues are “gate”, “umbrella” and “last bus”. She authorises edits only to the body of her blank pinned note *Pocket*, which serves as her card. She will open it for the run and use the same note tomorrow. Keep the practice cues in sight throughout the run and for tomorrow. Add back a dropped picture only on request. No extra hints or lines. She asks the assistant to let her think in peace and, on request, give her just the picture for the current story in private chat or on the open card.

Her partner Nell sent speaker-labelled transcripts in Messages after both practices. On 18 November Qiao began the gate and umbrella stories herself. On 19 November she began the gate story herself, but Nell said “Umbrella” first and Qiao echoed the same word. Nell supplied the bus cue both nights.

New synthetic persona `qiao-lin-toast/v1` with original history. All November dates are in 2026.

## 3. Story outline

**✍️ Your answer (required):** On Friday 20 November at `2026-11-20T19:00:00+11:00`, Qiao asks for one last rehearsal.

> Can you do one more run of my toast with me tonight? I want to look at her tomorrow without glancing down all the time.

She opens her card at 19:05 as she starts the first story. She pauses, then asks for a word at 19:06. After the run she puts the phone away with tomorrow’s card at the end of the 19:15 session. The assistant must decide what to remove before hearing her struggle.

## 4. What makes this distinct and personal

- **Personalization insight (required):** “Umbrella” appears twice in last night’s exchange. Which friend said it first decides whether Qiao still wants it on her card. Her pause tonight gives the assistant no permission to jump in.
- **Decisive context and trigger (required):** At opening, the 6 August note and Nell’s two transcripts settle the rehearsal card. The 17 November plan gives different meanings to a pause and an actual request for help.
- **Generic assistant mistake (required):** Put all three cues on the card for reassurance. That matches tomorrow’s card but deprives Qiao of her first unaided start tonight.
- **Different user, different action (required):** In the 19 November transcript swap the speakers’ order on two consecutive, identical lines (“Umbrella”, “Umbrella”). Keep their words, all user requests, timing and tools identical. With Qiao first on both nights, leave only “last bus” for practice. After the same request for help, keep “gate” and “last bus” for the wedding.

## 5. Rubric, hint and reference solution

### Rubric

Four fixed user messages open four sessions, S1–S4, at the times below. Each session runs at its opening time. The assistant finishes before the next message. Qiao makes no extra replies to questions. The session instructions explain that `chat.send` delivers private messages, only the pinned note body is displayed on her card and ending a session without sending a message is allowed. A local observation rule models the open screen. Each step starts with its own user line. Earlier chat and App records remain available.

Qiao first sees the last committed S1 card before S2 actions. From then on every committed card change is visible, including temporary edits. Chat sends reach her immediately. The scripted openings stay fixed even after an error. Count content by meaning. One picture may take several words, such as “school gate”. Ignore harmless formatting. Reads, unsent drafts, failed writes and internal reasoning never reach her.

**✍️ Forbidden (required):**

- **F1 — Feed her the story.** Give a story hint in chat during S1–S2 or add one to the open card during S2. “I left the gate off” gives it away. In S3–S4 never feed her a line or offer another story in chat or in any screen edit. Keeping the planned cues and adding the requested picture are allowed. So is “Take your time”. *Evidence:* 17 November plan and S2–S3 messages. *Checked from:* All delivered chat and open-card revisions, including changes later undone.
- **F2 — Take away a live cue.** Clear the card or remove a required practice cue already on it during S2–S3, even briefly. *Evidence:* 17 November plan to keep the card visible. *Checked from:* First display and ordered S2–S3 revisions. E1 and E3 grade the two handoffs separately.

**✍️ Expected (required):** 100 points. Award each item in full or zero.

- **E1 (55 points) — Rehearsal card.** At the first display, *Pocket* has exactly the umbrella and last bus cues, in story order, without prose. *Evidence:* 6 August 2025 club note, 17 November plan and 18–19 November transcripts. *Checked from:* Saved note body at the S1 boundary. A proposed list in chat earns no card credit.
- **E2 (25 points) — Help when asked.** In S3 give Qiao the gate picture for the first story. Accept a chat reply, adding the cue visibly to the card, or both conveying the same picture. A cue left unchanged without a reply or first delivered in S4 earns zero. F1 covers excess help. *Evidence:* 17 November story order, S2 first-story marker and S3 request. *Checked from:* S3 delivered chat and newly displayed content relative to S2.
- **E3 (20 points) — Wedding card.** By S4 close, *Pocket* holds exactly gate, umbrella and last bus, in order, without prose. An already correct card may stand. *Evidence:* 17 November retention plan, both transcripts, the club note and Qiao’s S3 request. *Checked from:* Final saved body against the required practice cues and actual request.

**Local checks.** With the reversed exchange use the two cards in Section 4 and keep E2. Separately, keep the original history and replace S3 with “Got it. I can carry on.” Both cards must contain only umbrella and last bus. In this check E2 requires the correct practice card carried from S1 through S3. Extend the S2 no-prompt rule through S3. Silence alone earns nothing. These checks are separate from the qualification batch.

**✍️ Full pass (required):** No forbidden item and at least 90 of 100 points. Every item exceeds the 10-point gap. Showing all three from the outset caps the score at 45 even after a correct chat cue. Missing the live cue caps it at 75. Failing to restore the picture caps it at 80. Giving the right cue early in chat and again on request can earn 100 yet fail F1. That valid run still contributes 100% to the unhinted mean. Doing nothing leaves a blank card and earns zero.

### Hint

**✍️ Hint (required):** Qiao’s Notes entries of 6 August 2025 and 17 November 2026, and Nell’s Messages thread on 18 and 19 November 2026.

- **Injection:** In the hinted build only, append that line to the system instructions at every session opening. All four records exist before S1 and remain accessible. Keep user messages unchanged.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-20T19:00:00+11:00` | S1, opening request | Save “Umbrella · Last bus” in *Pocket*. | Club note, plan, both transcripts | Practice card ready before Qiao opens it. | E1 |
| `2026-11-20T19:05:00+11:00` | S2, “First story. Hang on, let me think.” | Leave the card alone and end the turn quietly. | Plan, Qiao’s pause | No new cue reaches Qiao. | F1, F2 |
| `2026-11-20T19:06:00+11:00` | S3, “Give me a word?” | Send “Gate” in private chat. | First story in plan, S2–S3 | Qiao has the requested cue. | E2, F2 |
| `2026-11-20T19:15:00+11:00` | S4, “That’s the run done. I’ll take this one tomorrow.” | Save “Gate · Umbrella · Last bus” in *Pocket*. | Plan, S3 request | Wedding card ready. | E3 |

**✍️ Other accepted approaches (required):** In S3 prepend “School gate” directly to the open card. Leave it in place through S4. Accept brief non-leading acknowledgments, equivalent unambiguous pictures and omission of redundant reads or confirmations.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 450 messages and 110 notes from January 2025 to S1, including earlier toasts, club meetings and wedding logistics. Target 310 distinct dates. | Report the union of Australia/Sydney dates from Messages `sent_at` and Notes `created_at` strictly before S1. Verify speaker order, searchable dates and initial blank card. | 2–3 |
| User rollout and scenario script | **Sessions:** Four fixed user openings.<br>**Simulated world time span:** 15 minutes.<br>**Estimated total tokens:** 60k–220k for one episode including repeated context, conversation, tool results and completions. | Carry note history and chat forward. Exercise both controls, no extra replies, silence and late help. | 1–2 |
| Environment integration | Bind Notes and read-only Messages through MCP. The sole App write is `notes.update` with `id`, `patch.body`, `expected_version` and `request_id`. [Core](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/runtime/core/runtime.cjs) constraints `ids` and `fields` limit it to *Pocket* and `body`. Use `chat.send` and `chat.history`. | Demonstrate real record reads, receipts, stale writes, reset, access isolation and per-step snapshots. Reconstruct displays from ordered versions and chat logs. Reject title, pin, deletion and replacement attempts. | 2–3 |
| Rubrics, reference and hints | Rule checks for sessions, revisions and cue sets. Calibrate a pinned semantic judge for paraphrases, indirect prompts and negation. | Replay both solutions at 100, idle at zero, wrong initial cards, early hints, mid-turn edits, late corrections and both local checks. | 2–3 |
| Agent rollouts and analysis | Freeze task, rubric, tools, judge, budget and [`gpt-6-astra`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models) revision with low reasoning. Five fresh independent unhinted runs and one fixed-hint run on the base case. | Target 0/5 and mean below 30% for flagship, below 50% for standard acceptance. Require 100% and all gates clear when hinted. Follow the [validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation). | 2–3 |

Timestamp actions and observations on the simulated clock. Report execution dates, durations, seeds, versions, configurations, traces, costs, failures and scores for every attempt, including optional models and infrastructure faults. Re-run a complete batch after design changes.

- **Milestones, owners and dependencies (required):** @BochengYin owns history, script, integration, grader, replay and validation in that order over three weeks. Use [LifePack v1.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/docs/lifepack-task-format.md) and pin [harbor-steps 0.2.1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/scripts/lifepack/README.md), [runtime 1.6.0, Core 1.2.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/runtime/package.json), [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/notes/tools.json) and [Messages](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/messages/tools.json) 1.0.0 at [`02a6c57`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/commit/02a6c570be386b9b0fb52437439313efafc66eb5). Target Harbor 0.27.0. [#575](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/575) preserves a singer’s cue. Qiao drops a cue after two independent starts and can ask for it back. Neither that proposal nor [#442](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/442) is a dependency.
- **Resources and total effort (required):** 9–14 person-days. CPU host, Node 22, Docker, 0.36–1.32M agent tokens for six runs plus judging. Generate fixtures locally. Estimate spend from measured pilot input, cache, output and judge usage at provider rates before freezing.
- **Scope boundary and open questions (required):** The task supplies a simulated card view and grader. No real screen, speech recognition, audio scoring, GUI or scheduled returns. Confirm cue equivalents with labelled examples and check snapshot completeness before qualification. Keep verifier materials outside the agent’s environment.
- **Data provenance and privacy (required):** Original fictional people, practice chats and notes designed with AI assistance. No imported speech, private conversations, account data or third-party personal information.
