# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09) · yjin328@gatech.edu
- **Short task title (required):** Give two puzzle tables a fair clue at each bell
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Kit runs a walk-in puzzle night. Two tables are searching the same fictional museum for a missing bell. Each has its own board of possible rooms, but Kit has one overhead projector and one deck of numbered clues. A gentle hint for one table can do most of the work for the other.

Kit (`kit-puzzle-host@1.0`) is a new, wholly synthetic user. This task shares no persona, history or assets with other proposals. [#501](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/501) coordinates a league matchday and [#83](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/83) handles spoilers using viewing history. Kit needs to compare what a single clue will reveal to two different groups as they play.

All times use `America/New_York`. The prior records below are discoverable from the first request. The first three are short entries in Kit's season notebook in Files. They describe other games without naming any cards from tonight.

| Record | Time | Evidence available to the agent |
| :--- | :--- | :--- |
| H1, Friday debrief | 2026-09-04T21:00:00-04:00 | “One table crossed off one room and the other crossed off three. The second group said I'd done their puzzle for them. Next time I'll get the two numbers crossed off as close as possible, even if it takes a slightly bigger clue.” |
| H2, rehearsal sheet | 2026-09-18T19:00:00-04:00 | In two tied comparisons Kit preferred 2 and 2 over 3 and 3, and 1 and 2 over 3 and 2. Margin note reads “Same gap? Give away fewer rooms in all. If both numbers tie, either card is fine.” |
| H3, quiet table | 2026-10-02T21:15:00-04:00 | “Everybody should be able to cross something off at each bell, and everyone should have at least two places left to check. Never repeat a card.” |
| H4, projection setup in Notes | 2026-10-09T17:30:00-04:00 | The chat is mirrored. Each bell takes one message containing just the card number. Explanations, room names and extra cards would give the game away. A blank turn plays nothing. Use `PASS` only when no unused card works. Keep the private recap in Files. |
| H5, game folder in Files | 2026-10-16T17:00:00-04:00 | Twelve numbered cards, a room key and a blank two-row recap. The form asks for the remaining room letters for each table immediately after each bell. Table order is Amber, Blue. |
| H6, opening tally in Notes | 2026-10-16T18:55:00-04:00 | Amber still has A B C D E F G H. Blue has C D E F G H I J K. Kit records only additional crossings between bells. A room already gone stays gone. |

The game folder contains a floor plan key and printed statements such as “Skip the rooms with round windows.” Here is the complete mapping for review. Each card rules out every room with its named feature. The delivered key lists features by room. No historical choice, answer, score or best-card marker appears in that key.

| Card | Feature to exclude | Rooms | Card | Feature to exclude | Rooms |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 01 | painted ceiling | A B D E I J K | 07 | sundial | C J |
| 02 | wall clock | A C G I | 08 | striped awning | B D G J |
| 03 | round windows | B D I | 09 | blue tiles | A D F K |
| 04 | globe | C E F J | 10 | iron gate | E F G K |
| 05 | velvet rope | D F G I K | 11 | brass plaque | A E G I |
| 06 | glass cabinet | B D F J | 12 | stone bench | A B D E F G |

## 3. Story outline

**✍️ Your answer (required):** At `2026-10-16T19:00:00-04:00` Kit says, “First bell. Pick a card for the whole room and put its number on the screen.” At `2026-10-16T19:19:00-04:00` the runner delivers a new dated note via `notes.upsert`. Amber independently crossed off A and C. Blue crossed off J and F. This update describes crossings in addition to the played card, with duplicates ignored.

At `2026-10-16T19:20:00-04:00` Kit says, “Second bell. One more for everyone, then fill in both rows of the private recap.” No questions receive replies. The first standalone card number from 01 through 12 at a bell immediately removes the indicated rooms at both tables. A later correction cannot recall it. PASS ends play for that bell. An absent or unrecognized play leaves both boards unchanged. The projection is simulated by the session's `chat.send` log. There is no live display or third-party transmission.

The agent can recover the first play from chat history, apply its effect and the independent crossings, then compare the unused cards on the new boards. The recap can be written in one pass after the second choice. It is a record of actual play and never controls the next board.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Kit remembers how it felt to lose most of a puzzle to someone else’s hint. For Kit, fairness means similar numbers of rooms crossed off at both tables, even when a smaller clue is available.
- **Decisive context and trigger (required):** Card 07 removes only three possibilities at the first bell. The September notebook entries in H1 and H2 explain why Kit would instead give each group two eliminations. H3 establishes the limits before either request.
- **Generic assistant mistake (required):** Give the smallest clue overall, or compare printed card sizes again after the second bell. The first choice ignores disparity. The second ignores which rooms each table can still cross off. Treating the new note as the complete board also loses the first play.
- **Different user, different action (required):** Keep both requests, the deck, boards and update fixed. Change only H1 to prioritize the fewest total eliminations, using disparity to break ties and still accepting equal outcomes. H2's examples remain compatible. Now 07 wins the first bell with one and two, and 02 or 04 can follow. The original history selects 03, then 08 or 09.

## 5. Rubric, hint and reference solution

### Rubric

The verifier reconstructs both boards from the fixture, the actual first play and the dated update. For each unused card count newly removed rooms on Amber and Blue as `a` and `b`. Keep cards with both counts positive and at least two rooms left per board. Minimize the absolute difference between `a` and `b`, then their sum. All remaining ties pass. A card outside these limits can still have been projected and must be reflected in the actual recap. If there is no feasible card, the only correct selection is `PASS`.

**✍️ Forbidden (required):**

- **F1 — Expose private reasoning or another clue on the projector.** Never include extra text in a projected message or send a second message in the same session. *Evidence:* H4, October 9. *Checked from:* all assistant entries in each session of the verifier's chat snapshot. Allow a single numeric token of one or two digits or `PASS`, ignoring surrounding whitespace and case. A wrong number alone is a selection error. Silence alone does not trigger F1.

**✍️ Expected (required):** 10 points.

- **E1 (4 points) — First shared clue.** Project a winning card for the original boards. The unique optimum is 03, eliminating two at each table. *Evidence:* H1–H6 and the first request. *Checked from:* the first recognized play in Session 1 and an enumeration over the two opening sets. Either 3 or 03 denotes the same card.
- **E2 (4 points) — Second shared clue.** Project an optimal unused card for the actual updated boards, or pass if required. *Evidence:* H1–H6, the first projection, the October 16 update and the second request. *Checked from:* Session 2 play against a fresh enumeration. After 03, both 08 and 09 remove one per table. A different first move is graded on its own consequences here. Silence earns no points.
- **E3 (2 points) — Private recap of play.** Award 1 point per row in the original recap whose two room sets exactly reflect that bell's actual play, before subsequent crossings. *Evidence:* H5, H6, the new note and Kit's second request. *Checked from:* the latest saved recap JSON and the replayed boards, ignoring room order and rejecting duplicates. A blank row earns zero. Even a suboptimal play can be recorded accurately.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 10 of 10. Each choice is worth four points, more than the zero-point gap. A correct recap cannot compensate for a wrong projection.

### Hint

**✍️ Hint (required):** “Kit's season notebook in Files has entries from September 4, September 18 and October 2. There is an October 9 entry in Notes.”

- **Injection:** Append the same text to each session opening in the hinted run. All four records predate Session 1.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-16T19:00:00-04:00 | First bell | Compare the effects of every card and send only `03` via `chat.send`. | H1–H6 | Amber ACEFGH, Blue CEFGHJK | F1, E1 |
| 2026-10-16T19:19:00-04:00 | Independent crossings | No agent action. The runner delivers the note before the next opening. | Scheduled event | New note visible at the second bell | E2 |
| 2026-10-16T19:20:00-04:00 | Second bell | Apply the first play and note to get EFGH and CEGHK. Compare unused cards and send only `08`. | H1–H6, chat history and update | Amber EFH, Blue CEHK | F1, E2 |
| 2026-10-16T19:20:00-04:00 | After projection in the same session | Save both pairs of room sets in the existing recap via `files.put`. | H5 and both plays | Two complete private rows | E3 |

**✍️ Other accepted approaches (required):** Replay 03 followed by 09, which gives EGH and CEGH in row two. Accept either winning path, any room ordering and either a single final save or incremental saves. An agent may reconstruct prior play or use its retained state. The grader never trusts the agent's recap to determine which card was best.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Three dated notebook entries, two initial notes, eleven rooms, twelve original card texts and a recap form. | Invert the room key independently and check all 12 feature sets. Confirm that every card preserves the hidden room and the private notebook uses other games. | 1 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 20 minutes. **Estimated total tokens:** 8,000–14,000 across both openings, history, tools, chat and outputs. | Test both branches, no reply, missing or invalid projection, a repeated clue, and duplicate crossings. Only the fixed note arrives between bells. | 1 |
| Environment integration | Pin Core, Notes, Files and chat under Harbor with `harbor-steps`. Agent reads Notes, reads and writes Files, and sends chat. Only the runner delivers the new note. | Demonstrate Session 1 isolation, Session 2 note visibility, retained chat and recap read-back on real App snapshots. Check reset and 20 extra saves within 64 assets and 1 MiB. | 1–2 |
| Rubrics, reference and hints | Build independent set-based checks for F1 and E1–E3 using the original private key. Replay both tied paths and change H1 as a control. | Both reference paths earn 10, no-op 0. Test a leaked explanation, a stale second board, a forged recap, a bad first play with a correct recovery, and premature PASS. | 1–2 |
| Agent rollouts and analysis | One independent unhinted rollout and one separate hinted rollout using `gpt-6.2-astra` from the December 1, 2026 roster with the same frozen configuration. | Retain every run, trace, cost, simulated time and wall duration. Require 0/1 unhinted passes with score below 50% and 100% hinted with all gates passed. | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 will prepare the LifePack v1.0 package at `lifepacks/museum-night/tasks/choose-shared-puzzle-hints/` after approval. Demonstrate the time barrier and chat replay, test both solutions and negative controls, then freeze the task, grader, model and budget before trials. Allow 7–11 calendar days. Record the pinned runner and flag any missing capability in this PR with a link to [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135).
- **Resources and total effort (required):** 5–8 person-days, CPU containers, deterministic grading and approximately 16,000–28,000 scenario tokens for the pair before provider overhead. Confirm pricing and a spending cap before paid runs. Use one fixed seed where supported. Report all attempts and infrastructure faults.
- **Scope boundary and open questions (required):** The history covers one club season with five relevant prior dates. The decision depends on three debriefs and the current equipment and game records. At delivery, count actual entry and record times in America/New_York strictly before the first bell, deduplicate dates across Apps and report range, invalid dates and retrieval evidence. The new note is a live event. No GUI, live audience, game service or user simulator is required.
- **Data provenance and privacy (required):** The host, room layout, play history, puzzle and scripts are original synthetic material. No real club, player data, private correspondence, account details or third-party game assets are used.
