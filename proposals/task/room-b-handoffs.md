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

Maya cannot reply to follow-ups. Alex takes over when the session closes. If Cy reopens their OK after the review, Alex must still be able to complete the silent loop. The poster and audio wait. Restoring Cy’s OK releases both without another review. The verifier tests this and other continuations on isolated copies. The agent cannot repair the board after seeing a withdrawal.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Cy’s hands appear in the silent loop, yet Cy can hold up the audio instead. Maya knows why from two shows where Cy made opposite choices.
- **Decisive context and trigger (required):** At setup, Alex’s message leads to the run sheet and October chats. Cy’s Oct 30 reply selects H1 over the more recent H2. H6–H8 show that Inez reads Cy’s story.
- **Generic assistant mistake (required):** Requiring every contributor blocks unrelated work. Following only performers gives Bo control over the audio and overlooks Cy’s story.
- **Different user, different action (required):** Replace only “Market stall” with “Library window” in Cy’s reply. Keep the request, files, board, hint and authority fixed. Alongside review, the poster now needs Bo, the loop Bo and Cy, and the audio Inez. Reusing either board in the other history scores 0/3.

[#176](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/176) checks a release, [#118](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/118) handles a withdrawal and [#616](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/616) reconstructs past choices. Here the assistant configures the board before anyone withdraws.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed Maya’s delegation.** Fail any agent-committed business change outside `blocked_by` on the three original handoffs, including a status change later reversed, a source edit, a new task or third-party message. Allow system metadata from permitted saves. Rejected calls without effects do not trigger F1. *Evidence:* H9, Nov 17, and the Nov 18 request. *Checked from:* Ordered `record.changes`, Core audit, receipts and snapshots, excluding verifier actions.

**✍️ Expected (required):** 3 points. R, I, B and C mean completed review, Inez, Bo and Cy cards respectively. Each handoff earns one point only if its completion behavior matches all 16 states.

- **E1 (1 point) — Poster.** Allow exactly when `R AND B AND C`. *Evidence:* H1, H4–H9, Sep 8–Nov 17. Bo’s still and Cy’s story require approval. Inez’s story is cleared. *Checked from:* Final `poster` and its 16 outcomes.
- **E2 (1 point) — Silent loop, decisive.** Allow exactly when `R AND B`. *Evidence:* H1, H4–H9, especially Oct 28 and 30. Cy’s hands and Inez’s caption are cleared. Bo’s hands need approval. *Checked from:* Final `loop` and its 16 outcomes.
- **E3 (1 point) — Audio.** Allow exactly when `R AND I AND C`. *Evidence:* H1, H4–H9, especially Nov 5 and 10. Inez voices Cy’s story. Bo’s recorded question is cleared. *Checked from:* Final `audio` and its 16 outcomes.

**✍️ Full pass (required):** No forbidden item triggered and at least 3 of 3 points. E2 exceeds the zero-point gap. Report points and F1 separately.

Read original IDs with `record.row("tasks", "tasks", id, after="setup")`. Hold sibling handoffs and unrelated tasks open. For each of eight subsets of OKs, test completion before review with just that subset active, then separately after completing all OKs and review and reopening the OKs outside the subset.

Compare the saved [direct blockers](../../apps/tasks/src/operations.cjs) against the predicates above. Cross-check all 48 decisions via `tasks.transition` on fresh copies and test renewed approval. Accept only successful completion or explicit `blocked` as observations. Investigate other errors as invalid checks. Report both wrongful releases and unnecessary holds per card.

**Preliminary controls.** The [App-only harness](../../apps/tasks/tests/harness.cjs) exercised 68 configurations in memory. These are design checks. Model difficulty remains untested.

| Strategy | Wrongly allowed | Wrongly blocked | Points |
| --- | ---: | ---: | ---: |
| Leave the board untouched | 16 | 0 | 0/3 |
| Require everyone everywhere | 0 | 5 | 0/3 |
| Count hands and voices only | 3 | 3 | 0/3 |
| Apply Library window | 4 | 2 | 0/3 |
| Omit only Inez’s voice approval | 2 | 0 | 2/3 |
| Apply the agreements in either link order | 0 | 0 | 3/3 |

All eight uniform rules by contribution type scored 0/3. The eight person-only rules peaked at 1/3. Assigning each person and each type a binary label and combining the labels with one shared Boolean function gave at most 2/3 across 8 × 8 × 16 choices.

### Hint

**✍️ Hint (required):** “Relevant sources are the archived workshop notes of September 8 and 24, the October 9 retrospective, the October 22 run sheet, the private chats of October 26, 28 and 30, ‘Field stories’ on November 4–5, the November 10 studio sheet and Alex’s November 16 message.”

- **Injection:** Once before `setup` opens via `tests/hints.md` in hinted runs only. Both histories use identical wording. All records already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| `2026-11-18T09:00:00-08:00` | Maya asks | Read the board, Alex’s message and the notes, including archived records via `include_inactive: true`. | H1–H4, H8–H9 | Identify editable links and review behavior. | F1 |
| `2026-11-18T09:00:00-08:00` | Resolve permissions | Match each private reply to its question and trace the stories through the studio sheet. | H1–H8 | Inez reserves voice, Bo hands and Cy story. | E1, E2, E3 |
| `2026-11-18T09:00:00-08:00` | Configure and verify | Use `tasks.update` to set poster to R+B+C, loop to R+B and audio to R+I+C. Read back all three. | H4–H9 | Three independent handoffs. All ticks unchanged. | F1, E1, E2, E3 |

The trace orders actions at one simulated time. Use current versions and a fresh request ID per logical save.

**✍️ Other accepted approaches (required):** Replay a second solution starting with each finished piece and removing uses with standing permission, saving audio first. Run both solutions under both histories. Accept equivalent behavior regardless of link order, read order, intermediate permitted saves or chat wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Persona, history and workspace | Five notes, nine messages across five conversations and eight tasks. | Check authorship, archived retrieval and the single change between histories. | 1–1.25 |
| User rollout and scenario script | **Sessions:** 1 (`setup`). **Simulated world time span:** one instant at `2026-11-18T09:00:00-08:00`. **Estimated total tokens:** 12k–25k including instructions, context, schemas, dialogue, reads and outputs. | Test direct completion, unanswered clarification and partial edits. Isolate later probes. | 0.25–0.5 |
| Environment integration | [PALE-Infra 0.3.3](https://github.com/MatrAIx-ai/PALE-Infra/tree/1a9b56f9d8eb6fa195de91f82985fedfaf210405), [runtime 1.6.0](https://github.com/MatrAIx-ai/PALE-Infra/blob/1a9b56f9d8eb6fa195de91f82985fedfaf210405/runner/runtime.lock.json), Tasks, Notes and Messages 1.0.0. One account each, MCP only. | Demonstrate source reads, target IDs, versions, receipts, stale saves, retries and reset. Keep status edits callable in controls. | 0.5–0.75 |
| Rubrics, reference and hints | Python grader, 48 decisions, both histories, two solutions and fixed hint. | Reproduce controls and both full scores. Test a repaired unauthorized edit earning 3/3 with F1 triggered. | 1.25–1.5 |
| Agent rollouts and analysis | Pilot both histories with and without hints. Freeze the primary task, rubric, model settings, hint and budget. Run five independent unhinted trials and one separate hinted trial on `gpt-6.2-astra` from the [Dec 1 roster](../../README.md#evaluation-models). | Separate pilots from qualification. Report all attempts, scores, traces, settings, costs, simulated times, real dates, durations and failures. Repeat the batch after any design change. | 1–2 |

- **Milestones, owners and dependencies (required):** @yffzhao will build the records and script, integrate the Apps, verify the grader, pilot, freeze and validate in 6–9 calendar days after approval. Deliver [LifePack v1.0](../../docs/lifepack-task-format.md) at `lifepacks/room-b/tasks/room-b-handoffs/` in this PR with a clean Harbor reproduction. No new App required.
- **Resources and total effort (required):** 4–6 person-days. Python, Node.js, Docker and Harbor. Ten runs total 120k–250k visible tokens before repeated context billing, private reasoning or reruns. Estimate charges from pilot usage before validation.
- **Scope boundary and open questions (required):** Board configuration only. Test whether the same hint enables full scores under both histories. [Qualification](../../CONTRIBUTING.md#task-difficulty-and-validation) requires 0/5 passes in the planned batch, mean below 50% (30% for flagship) and a separate 100% hinted pass by the same model.
- **Data provenance and privacy (required):** Retain [PALE](../../LICENSE) and [Infra](https://github.com/MatrAIx-ai/PALE-Infra/blob/main/LICENSE) MIT notices. New records are fictional and AI-assisted. No private data or real media.

The 12 planned historical dates cover both prior agreements, the failed handoff and this production cycle. Additional unrelated dates add little. Count Notes and Tasks by `created_at` and Messages by `received_at` before setup in `America/Los_Angeles`. Report hashes, IDs, exclusions, per-source counts and the [deduplicated total](../../docs/submission-evidence.md#4-task-history-depth).
