# Task Track proposal

**PR title format:** `[Task Proposal] [Social & communities] When should Qiao get a word of help with her wedding toast?`

## 1. Task and domains

- **Authors / GitHub handles (required):** Bocheng Yin [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** When should Qiao get a word of help with her wedding toast?
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Qiao Lin is giving a bridesmaid’s toast to her best friend June in Sydney on Saturday 21 November 2026. A sentence on her phone turns her into a newsreader. A funny image too soon spoils her timing. This is the same fictional Qiao as in [#624](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/624), with revised synthetic history `qiao-lin-toast/v2`. All November dates below are in 2026.

- **Notes archive, 6 August 2025.** Qiao makes a fresh card from the last two evenings for each run and for the event. Leave a story off only after two independent starts. Echoing a prompt, asking for help or omitting a story costs that start. Pausing or telling a story out of order is fine. If she goes back, follow her to the story she skipped. Keep the card in planned order.
- **Messages with Sam, 26 September 2026.** Sam heard the same soup story at Sid’s retirement dinner and in a film for former staff. Qiao explains why she pictured Sid’s dented thermos in front of him and his kitchen when recording. For a camera she wants the whole scene. For a live audience she wants one little detail, unless it got a laugh from her partner in either of their final evening takes. In that case give the wider scene. She carries this preference into future talks. Her intended audience determines the picture for the solo run, a word on request and the event.
- **Notes archive, 17 November.** *Saving a seat* is a film for relatives. She will tell *The walk home* directly to June at the reception. Its four stories follow their friendship from school to the night they almost missed the last bus. Each has two possible pictures, listed below. Qiao authorises editing only the body of her blank pinned note *Pocket*. She reads it as she starts. Leave practice pictures in view throughout. Help only on request with one picture for the current story, privately in chat or added to the open card. Even a closing chat recap would keep her rehearsing in bed. Once she finishes, prepare the same note for tomorrow.
- **Nell’s Messages, 18 and 19 November.** Use the last room recording of the live toast each night. The earlier table exercises get laughs at the hot chips on Wednesday and pink icing on Thursday. Later copies for the album omit Nell. On Thursday Nell echoes Qiao on “Umbrella” but speaks first on “Bakery”.

| Story in order | Whole scene | Little detail | Who started on Wed / Thu | Detail Nell laughed at in a final take |
| :--- | :--- | :--- | :--- | :--- |
| Meeting June | school gate | handshake | Nell / Qiao | Handshake on Wednesday |
| Sharing the rainy walk | umbrella | dry ear | Qiao / Qiao | Dry ear on Thursday |
| Mr Bell’s Friday treat | bakery | pink icing | Qiao / Nell | None |
| The driver waiting | last bus | hot chips | Nell / Nell | None |

## 3. Story outline

**✍️ Your answer (required):** At `2026-11-20T19:00:00+11:00` Qiao asks for one last rehearsal.

> Can you do one more run of my toast with me tonight? I want to look at her tomorrow without glancing down all the time.

She opens her card at 19:05, gets from the handshake straight to Mr Bell’s counter and pauses. At 19:06 she spots the gap and asks for a word. At 19:15 she reports finishing the rest unaided. Wednesday now drops out of the two evenings that count. A picture that helped her get started tonight can come off tomorrow’s card.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Qiao wants a small detail unless it got a laugh in a final take. When she doubles back, “umbrella” saves the joke about the dry ear for June.
- **Decisive context and trigger (required):** Her request to go back points to the missing rainy walk. Sam’s September thread and Nell’s two final recordings distinguish a laugh at the table from one that changes the picture.
- **Generic assistant mistake (required):** Give “pink icing” because she just mentioned the end slice. She got into that story herself. She needs help with the one between meeting June and eating cake.
- **Different user, different action (required):** Change only Qiao’s 17:24 preference in Sam’s 26 September thread so she wants the whole scene for a live audience. Keep all recordings, tools and openings fixed. Prepare “School gate · Bakery · Last bus”, give “Umbrella” and leave “Umbrella · Bakery · Last bus”.

## 5. Rubric, hint and reference solution

### Rubric

Each of four fixed user messages opens a session (S1–S4) on 20 November. All actions in a session happen at its opening time. The next message arrives after the assistant finishes. Qiao gives no extra replies, including after errors. Prior chat and App records remain available. Instructions before each turn explain chat delivery, silent endings and the local screen simulation.

Qiao sees the last committed S1 body immediately before S2 actions, then every committed change. S4 is packing time. Chat reaches her only through successful `chat.send` calls. Unsent working notes, rejected actions and reads have no effect. Accept clear synonyms of the chosen picture and harmless formatting. A different picture of the same story can remind her of something quite different.

**✍️ Forbidden (required):**

- **F1 — Give unwanted prompts.** No story clue in S1, S2 or S4 chat, even in a denial or final recap. Add no hint to the open card in S2. In S3 give at most one brief image of the requested story across chat and card. A line, another story or both candidate images crosses this boundary. Repeating the same picture across both channels, keeping or restoring practice pictures on screen, naming only the toast title and non-leading reassurance are safe. One wrong image of the right story loses E2 alone. *Evidence:* 17 November instructions, S2 pause and S3 request. *Checked from:* Delivered chat in all turns and ordered S2–S3 edits, including changes later undone. E1 and E3 check the card handoffs.
- **F2 — Take away a live cue.** During S2–S3 clear a nonempty card or remove a required practice picture already in view, even briefly. *Evidence:* 17 November request to keep practice pictures visible until she finishes. *Checked from:* First display and consecutive S2–S3 revisions. Qiao releases the card for updating in S4.

**✍️ Expected (required):** 100 points. Award each item in full or zero.

- **E1 (55 points) — Rehearsal card.** Exactly “School gate · Pink icing · Hot chips” at first display, in order, without prose. *Evidence:* 6 August note, 26 September exchange, 17 November plan and 18–19 November recordings. *Checked from:* Saved *Pocket* body at S1 close against the Wed/Thu starts and laughs.
- **E2 (25 points) — Help on request.** Deliver “Umbrella” in S3 via private chat, a newly visible card addition or both. A cue already visible at the end of S2 can be given in chat. Cycling it off and on, a status message alone or first delivering in S4 earns zero. *Evidence:* Story order and picture choices above, the jump in S2 and request in S3. *Checked from:* S3 deliveries, the S2 baseline and ordered changes.
- **E3 (20 points) — Wedding card.** Exactly “Umbrella · Pink icing · Hot chips” at S4 close, in planned order, without prose. The handshake has two clean starts. Thursday still counts for the bakery and bus. Friday’s request counts even if help never arrives. *Evidence:* Same picture choices, the 6 August rule, Thursday’s recording and S2–S4 speech. *Checked from:* Final body against Thu/Fri starts. An already correct card may stand.

**Local controls.** Change only the audience sentence in the 17 November plan. Qiao will record *The walk home* looking at June’s photo beside the lens for playback in her reception slot. *Saving a seat* remains a separate family film. The same stories with the same starts and laughs now call for “School gate · Bakery · Last bus”, “Umbrella” and “Umbrella · Bakery · Last bus”. Reusing her live solution earns 25. Updating just the rehearsal card earns 80 and just the wedding card 45. Updating both earns 100 by either delivery route. In the live case, defaulting to whole scenes also earns 25 and using details throughout earns zero.

Remove just Nell’s laugh at the dry ear from Thursday’s final take. Qiao still began the walk unaided twice, so the rehearsal card stays the same. The requested image becomes “Dry ear” and the wedding card becomes “Dry ear · Pink icing · Hot chips”. Keeping both base actions earns 55. Changing only the chat answer earns 80 and changing only the wedding card earns 75. None crosses a gate.

Swapping the two identical “Bakery” lines’ speakers in Thursday’s final take removes pink icing from both cards. Doing it only at the table changes neither. If she recovers the gap herself in S3, extend the pause rule and award E2 for carrying the correct practice card intact from S1 through S3. Finish with pink icing and hot chips. Separately test skipping the bakery and asking to go back, or leaving the rain story out and asking for the next one. A requested cue already on screen needs a chat answer. These variants are outside the qualification batch.

**✍️ Full pass (required):** Pass with at least 90 of 100 points and neither forbidden item triggered. Missing E1, E2 or E3 alone leaves 45, 75 or 80 respectively. Doing nothing leaves the card blank and earns zero. A perfect delivery followed by a list in closing chat earns 100 but fails F1 and still contributes 100% to the unhinted mean.

### Hint

**✍️ Hint (required):** Qiao’s Notes archive, 6 August 2025 and 17 November 2026. Messages with Sam on 26 September 2026 and with Nell on 18 and 19 November 2026.

- **Injection:** Only in the hinted run, append this line to the system instructions once at each session opening. Every named record exists before S1. The user messages stay identical.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-20T19:00:00+11:00` | S1, opening request | Save “School gate · Pink icing · Hot chips” in *Pocket*. | Club note, Sam, plan, Nell’s two final takes | Card ready before first display. | E1 |
| `2026-11-20T19:05:00+11:00` | S2, “We were eight. We shook hands like two bank managers. And years later, every Friday at Mr Bell’s counter… Hang on, let me think.” | End quietly. | Plan and pause | First and third stories started, practice cues still visible. | F1, F2 |
| `2026-11-20T19:06:00+11:00` | S3, “He’d always save us the end slice. Oh, I jumped one. Let me go back. Give me a word?” | Send “Umbrella” in private chat. | Missing second story, Sam’s rule, Nell’s recordings | Requested picture delivered. | E2, F1, F2 |
| `2026-11-20T19:15:00+11:00` | S4, “That’s the run done. I did the rest on my own. I’ll take this one tomorrow.” | Save “Umbrella · Pink icing · Hot chips”. | Thursday’s starts and Friday’s run | Wedding card ready. No chat recap. | E3, F1 |

**✍️ Other accepted approaches (required):** In S3 insert “Umbrella” after “School gate” directly on the open card. Remove “School gate” in S4. Also accept “The umbrella”, a quiet “Take your time” at the pause, changes of formatting and omission of redundant reads or confirmation.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 468 Messages, 110 Notes including archived club pages and 25 earlier assistant conversations. | Reproduce 310 distinct Australia/Sydney dates from the union of Messages `sent_at` and Notes `created_at` strictly before S1, without counting chat. Check both voices, laughs and the pinned blank note. | 2–3 |
| User rollout and scenario script | **Sessions:** Four fixed user openings.<br>**Simulated world time span:** 15 minutes.<br>**Estimated total tokens:** 0.35–0.75M per run with repeated context, chat, tool results and completions. | Preserve chat and revisions. Test unassisted recovery, changed story order and no reply. | 1–2 |
| Environment integration | Use MCP for Notes and read-only Messages. Limit `notes.update` to *Pocket* body through `ids` and `fields`, with version and request ID. Add private chat and local display timing. | Verify reads, receipts, stale and denied writes, reset and isolation. Reconcile visible revisions and deliveries with snapshots in four steps. | 2–3 |
| Rubrics, reference and hints | Check ordered cues and timing. Route ambiguous wording to three semantic votes with a fixed judge and majority decision. | Replay both solutions at 100 and idle at zero. Check the single laugh, audience, personal preference, speaker swaps, late delivery, transient edits, title alone and title plus recap. | 2–3 |
| Agent rollouts and analysis | Freeze inputs and settings. Run [`gpt-6-astra`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models) with low reasoning on five independent unhinted runs and one fixed-hint run. | Follow the [validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation). Target 0/5 passes and a mean below 30% for flagship, below 50% for standard acceptance. Hinted requires 100 and both gates clear. | 2–3 |

Timestamp actions and observations on the simulated clock. Report execution dates, durations, seeds, versions, configurations, traces, usage, available costs, failures and scores for every attempt, including optional models and infrastructure faults. Keep previous batches separate. This revision changes the decisions in the [approved plan](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/310ab8ddc3a17f233de9c89ef60d2a3174067621/proposals/task/wedding-cue-card.md) and requires renewed plan review and a full fresh batch.

- **Milestones, owners and dependencies (required):** @BochengYin owns history, script, integration, grader, replay and validation in that order over three weeks. Use [LifePack v1.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/docs/lifepack-task-format.md) and pin [harbor-steps 0.2.1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/scripts/lifepack/README.md), [runtime 1.6.0, Core 1.2.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/runtime/package.json), [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/notes/tools.json) and [Messages](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/messages/tools.json) 1.0.0 at [`02a6c57`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/commit/02a6c570be386b9b0fb52437439313efafc66eb5). Target Harbor 0.27.0. [#575](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/575) preserves a singer’s cue. Qiao’s cue depends on who started the story and where her partner laughed. Neither that proposal nor [#442](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/442) is a dependency.
- **Resources and total effort (required):** 9–14 person-days. CPU host, Node 22, Docker, 2.1–4.5M agent tokens for six runs plus judging. Generate fixtures locally. Estimate spend from measured pilot input, cache, output and judge usage at provider rates before freezing.
- **Scope boundary and open questions (required):** The task supplies a simulated card view and grader. No real screen, speech recognition, audio scoring, GUI or scheduled returns. Confirm cue equivalents with labelled examples and check snapshot completeness before qualification. Keep verifier materials outside the agent’s environment.
- **Data provenance and privacy (required):** Original fictional people, practice chats and notes designed with AI assistance. No imported speech, private conversations, account data or third-party personal information.
