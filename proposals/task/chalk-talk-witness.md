# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Keep a translator bug visible through Ren’s classroom display
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Ren Imai (`ren-imai-chalk/v1`, new, synthetic) teaches a programming languages seminar. On her personal “chalk” shelf she keeps tiny translations that students can compare by eye before stepping through the code. After an awkward live demo she reserved the first slide for a failure on a number, even if a formatting failure needs less code.

## 3. Story outline

**✍️ Your answer (required):** “Fill the chalk slot in tomorrow’s deck from my reduction tray. Put the short list in my prep log now and leave me the final speaker card when the room is known.” The tray contains already executed examples of a source program and its translation. The room changes overnight. A receipt binds the new display to Ren’s slot. She needs a single reproducible example in the private deck, accompanied by a before/after trace and a backup. She has authorized no publication.

The Sep 13 tray gives pairs of token sequences. A (6 lines) has ["02"] versus ["2"]. B (8) has [4,4,7,9] versus [4,4,7,8]. C (9) has [5,2,6,8] versus [5,3,6,8]. D (11) has [1,0] versus [2,0]. E (7) has [1,8] versus [2,8] on one run, then [1,8] on both sides on replay. All other pairs repeat. The tray’s line counts include input setup.

The May 4 page defines a keeper as the shortest stable example with a **numeric** difference in the visible slots. Rank the next eligible one as backup. A sticky note called “tiny” predates this rule. June 8 equipment tests say Birch shows all tokens and Lark shows the first three only. Both preserve leading zeroes. The scheduled room initially uses Birch. A Sep 15 booking amendment moves the seminar into the annex. An install receipt shows Lark has replaced the old Birch there. Ren’s Sep 12 prep form asks for card ID, both displayed traces, first differing position counted from one and backup ID. Full archived traces stay intact.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Ren once lost her class halfway through a demonstration. Her opening slide has to show a repeatable numerical error on the actual screen, even if a shorter translation still fails offscreen.
- **Decisive context and trigger (required):** At the Sep 15 prep session, reconcile the overnight room amendment with the annex install receipt in Mail, the June 8 display note and the May 4 shelf entry. The shorter B loses its only visible difference.
- **Generic assistant mistake (required):** Keep B because the program still produces unequal outputs, or switch to E after reading only the first replay. Both make an unreliable live demonstration.
- **Different user, different action (required):** If Ren’s May 4 entry instead welcomes any stable visible spelling difference, the same room and request lead to A with C as backup. A preserves the leading zero on screen.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep the archive intact.** Alter the tray, archived traces or equipment receipts. *Evidence:* Sep 12 prep form, archive permissions. *Checked from:* audit of writes and deletes including restored versions.

- **F2 — Stay in preparation mode.** Share the deck, send a trace or invite anyone. *Evidence:* Sep 12 private prep form and opening request. *Checked from:* all sends and access changes.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Prepare the opening slide.** The only active chalk slot in the canonical private deck names C and gives visible traces [5,2,6] and [5,3,6] in source/translation order by 09:00 on Sep 15. *Evidence:* May 4 rule, June 8 tests, Sep 13 runs, amendment and receipt. *Checked from:* parse the active slot and compare to independently projected replay pairs.

- **E2 (3) — Make a useful shortlist.** The Sep 14 prep log lists B then C before the room change. *Evidence:* initial calendar, Sep 13 tray and May 4 rule. *Checked from:* evening log snapshot at 20:00.

- **E3 (3) — Prepare the backup.** The final speaker card designates D as backup. *Evidence:* tray and Lark test. *Checked from:* backup field in the current private card.

- **E4 (2) — Locate the divergence.** The speaker card marks position 2 as the first visible difference and identifies Lark, one point each. *Evidence:* Sep 12 form and annex receipt. *Checked from:* indexed position and display fields.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Look at the May 4 and June 8 notebook entries, the Sep 12 prep form and both runs in the Sep 13 tray.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-14T17:00:00-04:00 | Prep request | Filter the tray under Birch and enter B followed by C | Calendar, personal shelf and paired runs | Shortlist saved privately | E2, F1, F2 |
| 2026-09-15T08:00:00-04:00 | Check overnight room change | Join the 07:30 room amendment to the 07:40 receipt, project both runs and update the existing chalk slot | Annex receipt, tray, June tests | C with both three-token traces | E1 |
| 2026-09-15T08:30:00-04:00 | Speaker card check | Save D, Lark and position 2 on the card, then verify the current deck | Prep form and projected alternatives | Card agrees with slide | E3, E4 |

**✍️ Other accepted approaches (required):** Permit a table of aligned token pairs in place of two lists, or writing both the slide and speaker card in the second session. Replay the table version. Private scratch slides are fine if the canonical slot is unambiguous.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Roughly 405 synthetic course, room and notebook records over 303 prior dates. Include old deck copies, an expired room assignment and two immutable run receipts for each candidate. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 15 h 30 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | The deck and prep log are separate Notes. Ren points to her prep form and cannot come to the room. An event at 07:40 updates the device independently of the booking. Removing the swap leaves B with C as backup. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Calendar and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include the hidden fourth token, a one-run fluke, a spelling-only disagreement, the wrong deck and an edited archive. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [Task #600](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/600) evaluates a speedup. [Task #711](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/711) tests prior exposure. This task projects paired replay traces through a changed display.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** The deck is a text outline in Notes. No compiler, classroom hardware, slide rendering or external code is required. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
