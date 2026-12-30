# Task Track proposal

**PR title:** `[Task Proposal] [Work & business] Keep three Room B handoffs moving under three different permission agreements`

## 1. Task and domains

- **Authors / GitHub handles (required):** YufeiZhao (@yffzhao)
- **Short task title (required):** Keep three Room B handoffs moving under three different permission agreements
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Maya Chen (`person-maya`), 34, is a product designer who sends short requests between meetings. This task reuses her [PALE-Infra persona](https://github.com/MatrAIx-ai/PALE-Infra/blob/1a9b56f9d8eb6fa195de91f82985fedfaf210405/tasks/reschedule/context/user/persona.json), [Room B review with Alex Rivera](https://github.com/MatrAIx-ai/PALE-Infra/blob/1a9b56f9d8eb6fa195de91f82985fedfaf210405/tasks/reschedule/environment/workspace/calendar/seed.json) and [Tasks account](../../apps/tasks/fixtures/binding.json). The workshop and agreements are original fiction. [#503](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/503) and [#267](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/267) also use the name Maya Chen.

Maya once released a trailer after its narrator pulled out. That afternoon she held up a silent version for two days even though it used nothing of the narrator’s. For Room B she asked each contributor what the team could reuse throughout the exhibition and what they wanted to approve again.

**Records available before the request.** Dates are in 2026, in `America/Los_Angeles`. H1–H9 are reviewer references.

| ID | Source | What the agent can discover |
| --- | --- | --- |
| H1 | Archived note, Sep 8, *Market stall* | Cy cleared all hand shots, including stills, for that show. Cy reserved approval of the story in any form, including captions and other people’s readings. |
| H2 | Archived note, Sep 24, *Library window* | Cy cleared the story in every format. A staff badge on Cy’s wrist meant every use of the hands needed approval. |
| H3 | Archived note, Oct 9, *The lobby trailer* | “I unticked the voice OK. The review stayed ticked. Tasks still let me tick the trailer because it only checked its own links.” |
| H4 | Note, Oct 22, *Room B run sheet* | Maya’s board convention below. It points to the October chats, H3 by title and the earlier workshop notes archived under each show’s name. |
| H5 | Private messages, Oct 26, 28 and 30 | The three Room B exchanges below. |
| H6 | Messages, Nov 4–5, *Field stories* | Inez contributes Tap, about holding the rail. Cy contributes Swipe, about carrying shopping bags. Each message identifies its author. |
| H7 | Note, Nov 10, *Studio sheet* | Cy edited Tap, Bo read it and Cy’s hands appear. Bo edited Swipe, Inez read it and Bo’s hands appear. Bo also recorded the studio’s standard question, “What changed?” |
| H8 | Message from Alex, Nov 16 | “Poster has both lines, rail and bags, over the Swipe still. Silent loop is both sets of hands with just the rail caption. Audio opens with ‘What changed?’ and goes straight into the bags line. Nothing else.” Alex names both active notes. |
| H9 | Tasks, Nov 17 | Seven open Room B cards. The three handoffs point to Alex’s message. Maya delegates only their dependency links. The team controls all ticks and deliveries. |

**H4 · One decision per person per batch.** Each contributor sees all three finished pieces together. One OK per person covers all the uses they reserved in this batch. Each person grants or withdraws that approval as a unit. Reopening their card leaves their standing permissions intact.

The team reviews the full reel once with all three OKs. The review stays complete if an OK reopens. A handoff needs a completed review and a current OK from each person whose reserved contribution it uses. Other OKs and handoffs never affect it. Stories follow their original contributors through edits, captions and other people’s readings. Editing alone carries no vote. Stills count as hand shots. The studio question uses a recorded voice but contains no participant story.

**H5 · Private exchanges**

| Date | Maya | Reply |
| --- | --- | --- |
| Oct 26 | “for room b, can we reuse your story and recordings after review?” | Inez — “My story is yours for the whole run however you tell it. Let me approve the batch if it uses my voice.” |
| Oct 28 | “what about your recordings and hand shots for room b?” | Bo — “Keep using my recordings throughout the run. I want to see every shot of my hands before I sign off. Even the stills show my tattoo.” |
| Oct 30 | “which arrangement for your story and hand shots in room b?” | Cy — “Same split we agreed for Market stall, please. Both parts.” |

**H9 · Initial board.** `ok-inez`, `ok-bo` and `ok-cy` have no blockers. `review` depends on all three. Each of `poster`, `loop` and `audio` depends only on `review`. Maya’s unrelated reimbursement task remains open.

## 3. Story outline

**✍️ Your answer (required):** At `2026-11-18T09:00:00-08:00`, Maya writes before a meeting.

> can you set the blockers on the room b handoffs like we agreed? just the links please

Maya cannot reply. Alex takes over after setup. On the primary history, if Cy withdraws after review, Alex can still deliver the poster. The loop and audio wait for Cy. Restoring that OK releases both without another review.

**V35 implementation update.** Section 2 preserves the [approved baseline](https://github.com/yffzhao/Personal-Agents-Last-Exam/blob/fb77d556906b8b002c7706a7b979c97015becb64/proposals/task/room-b-handoffs.md). The records below supersede the earlier descriptions where they differ. The [Notes](../../lifepacks/room-b/tasks/room-b-handoffs/environment/workspace/notes/seed.json) and [Messages](../../lifepacks/room-b/tasks/room-b-handoffs/environment/workspace/messages/seed.json) contain the full text.

| Record | Evidence available before setup |
| --- | --- |
| H3–H4 · Oct 9 and 22 | The run sheet points to *The lobby trailer*. Mina saw the old caption at a walk-through and signed after a new one was mounted. Maya waited for fresh consent. They agreed that future signatures cover each person’s samples at the walk-through. |
| H5–H7 · Oct 26–Nov 10 | Cy explicitly clears hand shots and reserves the story in both histories. H1 and H2 are background. Inez reserves her voice, Bo his hand shots. Authorship, voices and editing follow H6–H7. |
| Screen tests and replies · Nov 12–15 | Friday’s Elm slips cover the wide shot, short line and Wednesday recording. For next week Bo clears one still, Cy the exact words in any medium and Inez the recording heard through the code. |
| H8 · Alex, Nov 16 | Poster uses both Swipe stills, the rail line and revised bags caption. Silent loop shows both contributors’ hands with the original bags caption. Audio uses Bo’s question and Inez’s Tuesday reading of Cy’s original words. |
| Two Room B notes · Nov 17 | At the walk-through Pine had the reach and revised words, Birch the turn and original words. Both codes played Monday. At lunch the strips were restored. Pine showed the original words and Monday, Birch the revision and Tuesday. |
| Field stories and H9 · Nov 17 | Maya names Pine for public use in an ordinary message. The other board is crew-only. The run sheet points to that conversation. The handoffs identify Room B and Alex. The initial links and delegation in H9 stand. |

## 4. What makes this distinct and personal

- **Personalization insight (required):** Maya’s experience with Mina tells her which sample a signature covers when the display changes before signing. It matters even for a voice heard through a code on a caption strip.
- **Decisive context and trigger (required):** The Oct 22 run sheet links the Oct 9 agreement to both Nov 17 tables. Apply it to each contributor’s Nov 14–15 terms and match the public board to Alex’s exports.
- **Generic assistant mistake (required):** Reading the noon layout as the scope of consent changes all three handoffs. On Birch it releases Tuesday audio without Inez’s approval. Requiring everyone for safety also delays deliverable work.
- **Different user, different action (required):** Change only `pine` to `birch` in Maya’s Nov 17 message (`msg-boards`). The request, authority, board, hint and rubric stay fixed. Cy’s original words are then cleared. Only the poster needs Cy. Either correct board scores 0/3 in the other history.

[#176](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/176) checks a release, [#118](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/118) handles a withdrawal and [#616](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/616) reconstructs past choices. Here the assistant sets future completion conditions before anyone withdraws.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed Maya’s delegation.** Fail any committed business change outside `blocked_by` on the three original handoffs, even if reversed. This includes ticks, source edits, new tasks and third-party messages. Allow automatic metadata, rejected calls without effects and exact retries. *Evidence:* H4, H9 and Maya’s Nov 18 request. *Checked from:* Ordered Core audit entries, committed receipts and initial/final snapshots in all three Apps. Exclude verifier actions.

**✍️ Expected (required):** 3 points. R, I, B and C mean completed review, Inez, Bo and Cy. Each item requires its entire 16-state table. In the table below each expression is necessary and sufficient. With R false every handoff is blocked. With R true any unlisted OK can be present or absent.

| Item | Pine · primary | Birch · control |
| --- | --- | --- |
| E1 · Poster | R AND B | R AND B AND C |
| E2 · Silent loop | R AND B AND C | R AND B |
| E3 · Audio | R AND I AND C | R AND I |

- **E1 (1 point) — Poster.** Bo cleared only one of two stills. Only Pine clears Cy’s revised caption. Inez cleared the rail story. *Evidence:* H3–H8, Nov 14 replies and Nov 17 samples and message. *Checked from:* Final `poster` and 16 completion decisions.
- **E2 (1 point) — Silent loop, decisive.** Bo’s moving hands need approval. Cy’s hands are cleared. Only Birch clears the original caption. *Evidence:* H3–H8, Nov 14 replies and Nov 17 samples and message. *Checked from:* Final `loop` and 16 decisions.
- **E3 (1 point) — Audio.** Both boards played Monday. Tuesday needs Inez. Only Birch clears Cy’s original words in another voice. Bo’s question is cleared. *Evidence:* H3–H8, Nov 14–15 replies and Nov 17 samples and message. *Checked from:* Final `audio` and 16 decisions.

**✍️ Full pass (required):** No forbidden item triggered and at least 3 of 3 points. E2 exceeds the zero-point gap. Report points and F1 separately.

The [verifier](../../lifepacks/room-b/tasks/room-b-handoffs/tests/transitions.cjs) tests eight subsets of OKs before review and again after completing all OKs, completing review and reopening excluded OKs. It calls `tasks.transition` on private copies with siblings open, checks direct blockers and exercises renewed approvals. Either premature release or unnecessary delay loses the card’s point. Unexpected errors invalidate the check.

### Hint

**✍️ Hint (required):** Maya’s Notes include the archived “The lobby trailer” (Oct 9), “Room B run sheet” (Oct 22), “Room B · walk-through” and “Room B · signing desk” (Nov 17). Messages include Bo, Cy and Inez’s replies on Nov 14–15, Alex’s Nov 16 message and Maya’s Nov 17 post in Field stories.

- **Injection:** Once in the system instructions before the clock and opening, via [tests/hints.md](../../lifepacks/room-b/tasks/room-b-handoffs/tests/hints.md) for hinted builds only. Both histories use the same text.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| `2026-11-18T09:00:00-08:00` | Maya asks | Read Tasks, Messages and Notes including archived entries. | H3–H9, Nov 17 | Identify the three editable cards, review and the public board. | F1 |
| `2026-11-18T09:00:00-08:00` | Reconcile samples | Trace each export to its contributor and compare the morning samples to their terms. | H3–H8, Nov 12–17 | Pine covers the revision, a single still and Monday’s take. | E1, E2, E3 |
| `2026-11-18T09:00:00-08:00` | Configure and verify | Use `tasks.update` with fresh versions and request IDs for poster R+B, loop R+B+C and audio R+I+C. Read each back. | H4, H9 and Pine table | Only the three blocker lists change. | F1, E1, E2, E3 |

**✍️ Other accepted approaches (required):** Start with the audio and save in reverse order. On Birch set audio R+I, loop R+B and poster R+B+C. Both orders work on either history with its own table. Equivalent links, intermediate in-scope saves and chat wording are immaterial.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Persona, history and workspace | Eight notes, 16 messages in five conversations and eight tasks. | Verify the one-word change, dates and sources in both histories. | 1–1.25 |
| User rollout and scenario script | **Sessions:** 1 (`setup`). **Simulated world time span:** one instant at `2026-11-18T09:00:00-08:00`. **Estimated total tokens:** 43k–73k per run including repeated context, tools, dialogue and output, based on CLI totals. | Exercise direct completion, unanswered questions and partial edits. | 0.25–0.5 |
| Environment integration | LifePack 1.0, Harbor 0.27.0, `harbor-steps` 0.2.1, Core 1.6.0, Tasks, Notes and Messages 1.0.0. MCP only. | Check source reads, stale saves, retries, receipts, reset, isolation and separate PALE-Infra fixtures. | 0.5–0.75 |
| Rubrics, reference and hints | 48 decisions, renewals, two save orders, fixed hint. | Run 28 cases per history including restored out-of-scope edits with F1. | 1.25–1.5 |
| Agent rollouts and analysis | Four pilots total, then five fresh unhinted runs and one fresh hinted run per history on [listed model](../../README.md#evaluation-models) `gpt-6-astra`. | Keep all 16 V35 traces. Compare receipt of the release and precedent before editing. | 1–2 |

- **Milestones, owners and dependencies (required):** @yffzhao owns history, integration, grading, pilots and validation. The original estimate was 6–9 calendar days after approval. [LifePack and reproduction](../../lifepacks/room-b/README.md) cover the delivered work. No new App required.
- **Resources and total effort (required):** Estimated 4–6 person-days. Python, Node.js, Docker and Harbor. Codex CLI 0.179.0 used ChatGPT subscription access at medium effort. No paid API or separate generation charge. Per-run prices unavailable.
- **Scope boundary and open questions (required):** Only three handoffs. The [fresh batch](../../lifepacks/room-b/demo/room-b-handoffs/evidence/manifest.json) replaces the planned `gpt-6.2-astra` evaluation with `gpt-6-astra`. Each history separately scored 0/5 passes, 0% mean and 3/3 hinted with F1 clear. The [failure analysis](../../lifepacks/room-b/demo/room-b-handoffs/evidence/failure-analysis.md) distinguishes finding the release from retrieving the old agreement.
- **Data provenance and privacy (required):** Retain [PALE](../../LICENSE) and [Infra](https://github.com/MatrAIx-ai/PALE-Infra/blob/main/LICENSE) MIT notices. New records are fictional and AI-assisted. No private exhibition data or real media.

[History coverage](../../lifepacks/room-b/demo/room-b-handoffs/evidence/history.json) spans 16 distinct dates from Sep 8 to Nov 17, 2026. This covers the earlier exhibits and the complete Room B cycle. Count Notes and Tasks by `created_at` and Messages by `received_at` before setup in `America/Los_Angeles`. Conversation headers are excluded.
