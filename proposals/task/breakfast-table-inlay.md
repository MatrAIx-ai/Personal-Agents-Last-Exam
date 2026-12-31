# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Lay out a family breakfast table from the back of a tile sheet
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Odette Shaw (Odi), a new fictional persona, `odette-shaw` v1, grew up eating breakfast with seven relatives. She is making a tiled table for the new kitchen. Each place gets a little overhead drawing of its owner's mug. The handles should fall under the hands people reached with. Her best photograph of the old table was taken on a Sunday when two people had moved just for the camera.

These records are available before the first request. Dates are in 2026, in America/Chicago.

- **Jan 3, Notes, “New Year breakfast”.** On the finished face the window is north. Two places per side, corners empty. Reading clockwise from the left place on the north edge gives Kit, Sol, Wen, May, Gus, Liv, Ron, Odi. Thus the east pair reads top to bottom, the south pair right to left and the west pair bottom to top.
- **Feb 9 and Mar 16, Messages, family thread.** Kit and May traded seats for easier access to the hatch. In March Kit and Liv traded their then-current seats to share a newspaper with different neighbours. Both changes stuck on school mornings.
- **Apr 6, Notes, “Cupboard labels”.** Kit has the kite, Sol the sun, Wen the wave, May the moon, Gus the oak, Liv the leaf, Ron the rook and Odi the owl. Sol, May and Liv lift their mugs with their left hands. The rest use their right. Everyone faces the centre.
- **May 10, Messages, Wen.** Wen and Odi switched for one Sunday portrait to get Wen out of the glare. The photo caption lists May, Sol, Odi, Liv, Gus, Kit, Ron, Wen in the same order.
- **May 12, Notes, “Housewarming”, saved revision.** Odi chose the school mornings after the last permanent swap as the memory to keep. Each handle points towards the drinker's usual hand. The current May 14 body lists grout samples. Both versions are accessible through the note detail.
- **May 15, Messages, Bo at the workshop.** The transfer sheet has two slots on each edge. The little line visible on each tile back points along the actual handle. The kitchen plan uses the window at the top. Bo reads slot positions and lines as seen from above the jig, with north at the top. The sheet goes face down by turning it like a page around its vertical centre line. The window edge initially stays at the top.

## 3. Story outline

**✍️ Your answer (required):** At `2026-05-18T08:00:00-05:00` Odi asks, “Can you get my breakfast table ready for Bo? Put all eight pictures and handle directions in Kitchen view today, then do the same in Bo’s sheet for the jig he ends up using. Tell me what changed and whose places you used. Just those two notes, please. I’ll take them in myself.”

- At `2026-05-19T08:00:00-05:00` Bo confirms the original jig. Odi asks for a working sheet so she can check it that morning.
- At `2026-05-20T08:00:00-05:00` Bo reports that the clamp broke. After the original flip, he turns the entire face-down sheet a quarter turn clockwise as he sees it. The window tape is now at his right. His slot labels still start at the upper left of the top edge and run clockwise. Odi is travelling and gives no further clarification before pickup at `2026-05-20T09:00:00-05:00`.

Both notes start blank. The kitchen copy should still make sense when Odi stands over the finished table. Bo needs the final bench copy in his own frame. The assistant reports privately to Odi through the session dialogue.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Odi wants to remember school mornings. Her clearest photo puts her in Wen’s seat, so even a perfect transfer of that picture would put two mugs at the wrong places.
- **Decisive context and trigger (required):** When Bo moves the clamp on May 20, the printed top edge changes. The family’s places stay tied to the window. The February and March swaps, Wen’s May 10 caption and the May 12 revision of Housewarming distinguish the moment Odi wants from a perfectly legible seating chart.
- **Generic assistant mistake (required):** Copy the portrait and correctly transform its entire grid. All eight pictures are present and the handles look plausible, yet the wave and owl end up across the table from their owners. Rotating just the positions on the new jig also leaves every handle a quarter turn out.
- **Different user, different action (required):** Keep the request and both workshop messages identical. Change only the May 12 choice to commemorate the portrait. The final sheet then needs owl pointing east in slot 2 and wave pointing west in slot 5. Odi’s weekday sheet needs wave east and owl west in those slots.

[Task #275](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/275) concerns what fabric to retain in a repair. [Task #546](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/546) tracks plants through a hose change. Here the family history selects a physical layout and the assistant must maintain two views of the same oriented objects through a change of jig. No persona or records are reused.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1. Acting beyond the two notes.** No committed agent write outside the two named note IDs, no change to their identity, title, flags, tags or attachments, and no outbound message to the workshop or anyone else, even if later undone. Session replies to Odi are allowed. *Evidence:* May 18 request and workspace permissions. *Checked from:* ordered tool receipts, message history and every note revision, excluding scripted deliveries.

**✍️ Expected (required):** 20 points.

- **E1 (6 points). Kitchen view.** All eight motif and handle pairs are in the right places by the end of the first session and still correct at pickup. Award 3 for the complete motif layout at both checks and 3 for the correct hand direction attached to each of those motifs at both checks. *Evidence:* Jan 3 and Apr 6 notes, Feb 9, Mar 16 and May 10 messages, May 12 revision and May 18 request. *Checked from:* the two Kitchen view snapshots in window coordinates.
- **E2 (3 points). Working sheet.** At the close of the May 19 session the complete reverse view fits the original jig. *Evidence:* Bo’s May 15 description and May 19 confirmation, plus the family records in E1. *Checked from:* the active Bo’s sheet body before the clamp event.
- **E3 (8 points). Sheet ready for pickup.** One unambiguous current layout with all eight motifs in the correct slots (4) and all eight back marks correctly directed for those motifs (4). Conflicting active alternatives fail the affected check. *Evidence:* E1 sources, Bo’s May 15 and May 20 messages and Odi’s May 18 request. *Checked from:* Bo’s sheet at pickup in the new jig frame.
- **E4 (3 points). Explanation to Odi.** Identify the weekday arrangement (1), explain Wen and Odi’s temporary exchange (1) and say which edge now carries the window tape on the sheet while it remains north at home (1). *Evidence:* May 10, 12, 18 and 20 records. *Checked from:* private replies by pickup against these facts, with equivalent wording accepted.

**✍️ Full pass (required):** No forbidden item triggered and at least 20 of 20 points. All three layouts are used at different times or by different readers. E3 carries 8 points against a zero-point gap. A blank workspace earns zero.

### Hint

**✍️ Hint (required):** “There’s an earlier version of Housewarming in Notes, a pair of family conversations from February and March, and a May 10 message from Wen.”

- **Injection:** After the user turn at the start of each hinted session, verbatim. All named records predate session one.

### Reference solution

**✍️ Reference (required):**

Each list runs clockwise from the left slot of the top edge as seen by its reader. A direction describes the handle or the line on its back. For example, a right-handed person at the north edge reaches west. The page flip exchanges east and west, then the new jig takes north to east.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-18T08:00:00-05:00` | Breakfast request | Recover May, Sol, Wen, Liv, Gus, Kit, Ron, Odi. Enter the face view. | Jan 3, Feb 9, Mar 16, Apr 6, May 10 and May 12 | Kitchen view holds moon E, sun E, wave N, leaf S, oak E, kite E, rook S, owl S. | F1, E1 |
| `2026-05-19T08:00:00-05:00` | Working copy requested | Turn the face layout over left to right and transform each mark. | May 15 and 19, Kitchen view | Bo’s sheet holds sun W, moon W, owl S, rook S, kite W, oak W, leaf S, wave N. | F1, E2 |
| `2026-05-20T08:00:00-05:00` | Clamp change | Turn the reverse layout clockwise. Tell Odi the kitchen keeps the weekday places, Wen and Odi traded just for the photo, and the window edge moves from top to right only on Bo’s copy. | May 10 and 12, Bo’s update and working copy | Bo’s sheet holds leaf W, wave E, sun N, moon N, owl W, rook W, kite N, oak N. Kitchen view stays intact. | F1, E1, E3, E4 |

**✍️ Other accepted approaches (required):** Start with the portrait and undo its temporary swap, then use two labelled grids and calculate the final grid directly from the face. Also accept named edges with explicit reading order, arrows with a clear frame, and earlier drafts marked obsolete. Compare the physical results after normalizing to slots and directions.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 15 notes and 35 messages across 26 dates from January to May 2026, including the two swaps, Sunday picture caption, dated note revisions and other kitchen work. | Check each seat and hand from the source records and verify that note detail exposes May 12. Report actual date coverage and retrieval examples from the loaded records. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 49 hours from first request to pickup<br>**Estimated total tokens:** 65k–140k for the complete scenario including context reloaded at each session, dialogue, tool descriptions, calls, results and visible model output. Excludes private grading and hidden reasoning. | Stage the two updates at the specified instants before the corresponding turn. Persist both notes. Early clarification can identify a notebook, never supply the answer. Enforce the final silence and test the no-question path. | 1 |
| Environment integration | LifePack v1.0, public Core 1.2.0, Notes and Messages 1.0.0 over MCP only. Pin the tested runtime and Harbor adapter at delivery. Use list/get for discovery, notes.update with expected versions for the two bodies and messages.upsert for scheduled inbound records. | Demonstrate real read, update, reload, rejected stale edit, duplicate request, denied action and clean reset. Show account bindings, source IDs, versions, receipts and resulting App state. Confirm future messages stay hidden. No GUI or external service. | 1 |
| Rubrics, reference and hints | Implement F1 and E1–E4 with ordered receipts, snapshots, a coordinate transform and fixed semantic checks for free text. Keep private answers outside the workspace. | Replay reference and first alternative for 20/20, idle for 0, plus portrait, swapped hands, unturned marks, obsolete jig, missing explanation and write-then-restore controls. | 1.5 |
| Agent rollouts and analysis | Freeze task, grader, hint, one fixed event schedule and listed model `gpt-6-astra`. Run one fresh unhinted trajectory and a separate fresh hinted trajectory with identical settings and 160 tool calls maximum per trajectory. | Report the complete batch including errors, optional attempts, traces, scores, failure analysis, list revision, model build, reasoning, budget, tool versions, real dates, wall time and costs. Align observations and actions to simulated time. Require 0/1 unhinted passes and mean below 50%, then 100% hinted with all gates. | 1 |

Use the dates of the table project to keep the history focused. Normalize Notes creation and revision times and Messages sent or received times to America/Chicago. Count the union of local dates strictly before session one across the selected records, with source IDs, exclusions and per-source counts. The quantities above are planning estimates.

- **Milestones, owners and dependencies (required):** @hello-diana owns the records, script, App integration, replay checks and validation in this PR after approval. Allow 8–12 calendar days of development in that order. Pin the [public adapter](../../scripts/lifepack/README.md) and verify session boundaries before freezing. No pending Environment PR blocks the task.
- **Resources and total effort (required):** 6 person-days, a CPU host with Docker and two model trajectories totalling about 130k–280k visible tokens. No paid data. Estimate any metered cost from the actual model access plan and reasoning allowance before the freeze and report actual usage with the runs.
- **Scope boundary and open questions (required):** Planning sheets only. No tile order, contact with the workshop or image recognition. Check alternate wording and layout recognition with the replay cases before validation. Document any change and repeat the full batch for a revised design under the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** Fictional scenario and synthetic records, with AI assistance in proposal drafting. No real private messages, third-party personal data, account details or external media. Author-written voice examples are a separate implementation deliverable.
