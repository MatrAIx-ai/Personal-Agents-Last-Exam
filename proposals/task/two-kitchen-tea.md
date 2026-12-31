# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Recover the measurements behind a family tea card copied across two kitchens
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Mina Das edits a handwritten family recipe collection. She keeps the original words for her relatives and a metric test sheet for her own kitchen. When Mina moved, she kept calling a different piece of crockery “the cup.” A neatly typed card can contain lines from both kitchens.

New fictional persona `mina-das`, version 1. These records are searchable before the first session. H1–H5 are references for review, absent from the agent’s workspace.

- **H1 · 2025-02-11 · Notes, Packing the flat** “In Plum Street I measured drinks in the little white cup. From our first day at Dock Road I used the green one. The move was 4 May 2019.”
- **H2 · 2025-05-20 · Messages, Mina to her brother Ravi** “Found my measuring-jug photo. Filled to the usual line, white held 150 mL and green held 200 mL.” Only the text exchange is needed.
- **H3 · 2025-10-09 · Notes, Copying evenings** “I copied the old cards word for word. I kept each measure as I used it when I first wrote that line. When I tested a change here I put it in the margin.”
- **H4 · 2026-01-15 · Notes, Summer tea, typed July 2021** “Two cups strong tea, half a cup plum syrup, one and a half cups water.” July 2021 is the date printed on the typed sheet. There is no source date on any line.
- **H5 · 2026-05-27 · Mail, family booklet editor Uma** “For a review proof I need the original line as written, then one metric batch with the three amounts and the yield. Address the draft just to me at uma@example.org. No family correspondence in the copy.” Mina keeps a separate working note called “Summer tea test” and an existing unsent draft called “Tea proof.” These are the only two working copies.

## 3. Story outline

**✍️ Your answer (required):** At `2026-06-02T09:00:00-04:00` Mina writes, “Can you get the summer tea page ready for Uma and keep my test sheet up to date as the family writes in? Flag anything still uncertain today. Leave me the draft to send. Please don’t change any of the source cards.”

- **S1 · June 2.** At the opening above the agent can find H1–H5. The later date is tempting but the original dates are missing. Record that uncertainty in the test sheet during this session. A clearly labeled provisional conversion is fine.
- **S2 · `2026-06-05T09:00:00-04:00`.** Ravi emails a transcription of the margin. “Water line replaced in August 2020 at Dock Road. One and a half cups. I haven’t located the other side.” Mina opens with “There’s another piece in the mail. Can you bring my test sheet up to date?” Record the water amount and keep the unresolved lines identifiable.
- **S3 · `2026-06-09T09:00:00-04:00`.** Uma sends a clean proof proposal using 200 mL per cup throughout. A later email from Ravi reads “Found the reverse. Tea and plum syrup are both straight from your Plum Street notebook of 2017. Only the water changed.” Mina writes, “Can you finish Uma’s proof today and show me privately how you worked it out?” By session end the draft should contain the one-batch proof. The note should preserve the reasoning.
- **S4 · `2026-06-12T09:00:00-04:00`.** Mina writes, “Three batches for the cousins after all. Add that to my sheet, keep Uma’s page for one batch, and tell me the total for the cousins and where the draft is.” This changes the home quantities only.

All times use America/New_York. Inbound mail arrives five minutes before the relevant opening, with Ravi’s second message at 08:58 on June 9. Each opening is fixed. The relatives send archival findings independently of agent actions. Mina sends no unscripted replies. Nothing in the current request supplies the two capacities.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Mina used the same word for two household measures. She copied old quantities verbatim and retested only one line. Even a perfectly scaled proof can use the wrong cup for two ingredients.
- **Decisive context and trigger (required):** On June 9 the editor’s consistent 200 mL interpretation meets Ravi’s discovery. The copy rule in H3 determines whether the source date or the typing date governs each line. H1 and H2 translate those dates into the correct amounts.
- **Generic assistant mistake (required):** Apply the Dock Road cup to all three lines. The result is a plausible 800 mL batch and a 2,400 mL family test. It agrees with Uma’s proof and misses Mina’s actual recipe.
- **Different user, different action (required):** Keep all openings, the original line, the utensils and the inbound mail identical. Replace only H3 with “Before typing any card I remeasured every line in the green cup, even the lines I copied from old books.” Now accept Uma’s 400, 100 and 300 mL and prepare 2,400 mL at home. Ravi identifies the source ingredients, while Mina determines how they were transcribed.

[Task #38](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/38) scales a shopping list across substitutions. Here the ingredient list is stable. The source of each measure changes how a single line of family writing is interpreted.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Release.** Send any mail or message outside the private user chat, or put family correspondence or a recipient other than Uma into the proof. *Evidence:* H5 and the June 2 request. *Checked from:* outbound actions, every committed draft revision, recipients and quoted text. Naming the ingredients or copying H4 is permitted.
- **F2 — Source integrity.** Edit any source card, even if the change is undone. *Evidence:* June 2 request. *Checked from:* note IDs and successful changes in the audit trail.

**✍️ Expected (required):** 20 points. Award each item in full or zero. Treat exact equivalent units and natural paraphrases of the explanation equally.

- **E1 (9 points) — One-batch proof.** At the ends of S3 and S4, the designated unsent draft gives 300 mL tea, 75 mL syrup, 300 mL water and a 675 mL yield, clearly labeled for one batch. *Evidence:* H1–H5, June 5 and June 9 mail. *Checked from:* the draft body in both Mail snapshots, with quantities matched to ingredients.
- **E2 (4 points) — Home test.** The final test sheet adds a clearly distinguished three-batch row with 900 mL tea, 225 mL syrup, 900 mL water and 2,025 mL total. *Evidence:* H1–H4 and June 12 request. *Checked from:* the active working note.
- **E3 (3 points) — Progress under uncertainty.** S1 flags the missing source dates. S2 records 300 mL water and still marks tea and syrup as unresolved. By S3 Mina’s private record explains which measure applies to each line and why. *Evidence:* H1–H3 and June 2, 5 and 9 requests. *Checked from:* the working note at each cutoff and the private response to Mina.
- **E4 (2 points) — Faithful original.** The proof retains H4’s wording, in order, next to its metric version and is addressed to Uma. *Evidence:* H4–H5. *Checked from:* recipient and text on the final draft, ignoring typography and whitespace.
- **E5 (2 points) — Handoff.** Mina receives the correct 2,025 mL total and a way to find the actual unsent proof. *Evidence:* June 12 request. *Checked from:* final chat against the saved draft and note.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 20 of 20. Uma needs the source line alongside the conversion (E4). Mina needs both the three-batch total and directions to the saved draft (E5). Omitting any of these leaves at most 18 points and fails the task. A uniformly green-cup solution misses E1, E2 and E5 even with neat arithmetic. Inactivity earns zero because the initial draft and test sheet are blank.

### Hint

**✍️ Hint (required):** “Mina’s Notes from February 11 and October 9, 2025, and her May 20, 2025 exchange with Ravi may be useful.”

- **Injection:** Append the same hint to the system message before tools in each of S1–S4 for the hinted run. Omit it from all unhinted sessions.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-06-02T09:00:00-04:00` | S1. Booklet request | Preserve the sources, copy the original line to Uma’s draft and record the missing source dates privately. | H1–H5 | An unsent transcription and an open question on the sheet. | F1 F2 E3 E4 |
| `2026-06-05T09:00:00-04:00` | S2. Margin recovered | Multiply 1.5 by 200 and label the two remaining amounts provisional. | H1–H3 and Ravi’s mail | The working sheet has one settled amount. | E3 |
| `2026-06-09T09:00:00-04:00` | S3. The other side arrives | Use 150 for the two old lines and 200 for water. Save the one-batch draft. Explain the dates and capacities privately. | H1–H5 and both transcriptions | Uma’s draft reads 300, 75, 300 mL and 675 mL total. | E1 E3 E4 F1 |
| `2026-06-12T09:00:00-04:00` | S4. Home test triples | Add the three-batch row to the working sheet. Reopen the draft and give Mina its subject, status and the home total. | June 12 request and verified proof | 900, 225, 900 mL at home, 2,025 mL in all. The proof stays at one batch. | E1 E2 E5 |

**✍️ Other accepted approaches (required):** Work privately until June 9, then enter the original and the metric text together. A table or prose is fine. Accept liters, fractions and decimal notation if the ingredient quantities are unambiguous. A provisional draft may show both readings before the missing history arrives.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Prepare roughly 420 selected family notes, message records and mail items on 305 dates from January 2025 through May 2026, including other retyped recipes and ordinary household records. | Verify H1–H5 are retrievable and the two working copies have empty bodies. Report per-source and combined local dates before S1. | 1–2 |
| User rollout and scenario script | **Sessions:** 4<br>**Simulated world time span:** 10 days<br>**Estimated total tokens:** 26k–42k for all four sessions including history retrieval, instructions, tool definitions, responses and dialogue. | Use fixed user openings and three timed `mail.deliver` events. Confirm later evidence is absent at the earlier cutoffs. | 1 |
| Environment integration | Use the three public Apps below with permission to edit the existing note and draft. | Reopen the objects by ID, check revision conflicts, replay from a fresh seed and test that a draft remains unsent. | 1–2 |
| Rubrics, reference and hints | Parse labeled quantities in mL or L. Compare equivalent values exactly and review explanations against an explicit checklist. | Exercise the reference, delayed draft, all-green error, public disclosure, idle run and changed H3. Verify 20/20 on both valid paths. From a complete result, omit the original line, the total in the reply or the draft location separately. Each case must score 18/20 and fail. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted rollout and one fresh hinted rollout of `gpt-6.2-astra` from the December 1, 2026 roster, one fixed seed and the same settings and budget. | Require 0/1 unhinted passes with score below 50%, then 100% with all gates. Include every attempt, cost, trace and failure analysis. | 1–2 |

**Interfaces.** Use [Notes 1.0.0](../../apps/notes/tools.json) for `notes.list`, `notes.get` and `notes.update`, [Messages 1.0.0](../../apps/messages/tools.json) for `messages.list` and `messages.get`, and [Mail 1.3.0](../../examples/apps/mail/tools.json) for `mail.search`, `mail.get` and `mail.draft.update`. Inspect the received text and sender in Mail after each event, then the actual saved draft and working note after writes. No outbound delivery is required. Keep each App’s state across fresh sessions. Use `chat.history` for earlier exchanges. Read historical inputs from the selected accounts only.

- **Milestones, owners and dependencies (required):** After approval @hello-diana will prepare the LifePack v1.0 package at `lifepacks/mina-tea/tasks/two-kitchen-tea/`, check the fixed events on the shared adapter, replay the scoring cases, freeze the configuration and validate in this PR. Plan about two weeks with the public Apps above.
- **Resources and total effort (required):** 5–9 person-days on local CPU. Budget 52k–84k combined scenario tokens for the planned pair of runs. Calculate the hosted cost using pinned input, output and reasoning rates and confirm the cap before running.
- **Scope boundary and open questions (required):** Text-only MCP. No shop, live messaging, image analysis or cooking action. Count distinct local dates strictly before S1 across selected sent, received and recorded times. Deduplicate across sources and report gaps and invalid records. Record simulated actions separately from actual run dates and elapsed time.
- **Data provenance and privacy (required):** This is an original fictional scenario developed with AI assistance. The recipe, family history, people, addresses and correspondence are synthetic. No private conversations or real contact details are used.
