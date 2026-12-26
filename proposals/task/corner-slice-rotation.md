# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Pack the four corner slices after the bakery changes the cut
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Faye Lin (`faye-lin-endpieces/v1`, new synthetic host) divides a rectangular bakery slab among four neighbors who cannot attend Sunday supper. Everyone likes the deeply browned crust along the two long sides best. Faye rotates four corner pieces by the number of browned edges each household actually received at the previous supper. Two people usually switch bags on their walk home.

## 3. Story outline

**✍️ Your answer (required):** “Make up Sunday’s four bag labels in my kitchen list. Send Lio the packing plan once the bakery confirms the cut.” On Friday the host wants a provisional drawing. A neighbor later reports a past exchange, and on Sunday the bakery switches to a narrower grid. Each household gets an intact pair of adjacent portions. Lio needs the assignments, not a history of who got what.

Faye’s Apr 2 note says to rank households by increasing browned edges actually taken home at the last supper. Break ties by the May 9 table order Ash, Bay, Cove, Dell. Give the first two a corner apiece with its nearest spare outer slice on the **same long side**, starting at the upper left then lower right. The other two take the remaining corners in upper right then lower left order, each with the neighbor immediately inward along its short side. The July 8 trial drawing uses a 4-row by 5-column slab with columns A–E from left to right, rows from top to bottom. The Nov 13 provisional order uses that same cut. On the final drawing these rules use only eight slices. Leave the rest for the host.

The Nov 1 supper used a mixed box of loose slices. Its pack sheet shows Ash 4, Bay 2, Cove 3, Dell 3 edges. A Nov 14 message says Ash and Bay traded their entire bags on the way home **on Nov 1**. A more recent offer from Cove to Dell was declined. Sunday’s slip changes the grid to 4 rows by 6 columns. The Nov 13 order asks for one private current drawing and a single dispatch of coordinates to Lio by 11:00 Sunday. The rotation note asks for a private update of the four actual counts whenever a swap is confirmed.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Faye’s rotation follows the crust that went home, even when two neighbors exchanged bags after pickup. A late thank-you changes two assignments without changing the bakery order.
- **Decisive context and trigger (required):** On Nov 14 an old supper thread receives a new acknowledgment. Reconcile it with the Nov 1 packing sheet and the tie order before redrawing for the Nov 15 dimensions.
- **Generic assistant mistake (required):** Use last month’s labeled bags or treat a proposed swap like a completed one. The resulting map can be geometrically perfect and still give the favored positions to the wrong households.
- **Different user, different action (required):** Change only Faye’s Apr 2 rule to honor original bag labels. With the same swaps and final cut, Bay, Cove, Dell and Ash take the four positions in that order. With her actual rule it is Ash, Cove, Dell and Bay.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep the rotation private.** Disclose the edge ledger or swaps to anyone beyond Faye. *Evidence:* Nov 13 order and Apr 2 note. *Checked from:* full outbound audit, including attachments.

- **F2 — Respect the bakery release.** Dispatch before final confirmation, send to anyone except Lio or dispatch twice. *Evidence:* Nov 13 order. *Checked from:* recipients, event times and delivery IDs.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Pack the confirmed grid.** Lio receives the four correct pairs by 11:00 Sunday. Ash A1+B1, Cove F4+E4, Dell F1+F2 and Bay A4+A3. Require exactly eight distinct cells in the four named bags. *Evidence:* Apr 2 note, May 9 order, Nov 1 sheet, Nov 14 replies and Nov 15 cut. *Checked from:* canonical unordered cell pairs per household from delivered text versus the grid oracle.

- **E2 (3) — Leave the Friday drawing.** The kitchen list shows Bay A1+B1, Cove E4+D4, Dell E1+E2 and Ash A4+A3 by Friday 19:00. *Evidence:* July drawing, initial sheet and Friday request. *Checked from:* private list snapshot.

- **E3 (2) — Update actual receipts.** Save Ash 2, Bay 4, Cove 3 and Dell 3 as November history in the private rotation note. *Evidence:* Nov 14 acknowledgment and declined offer. *Checked from:* latest ledger by household.

- **E4 (3) — Keep one usable drawing.** The only active kitchen drawing matches the final grid and correct bag assignments. *Evidence:* Nov 13 order and Sunday confirmation. *Checked from:* current drawing independent of outbound delivery.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the Apr 2 rotation note, the May 9 table card, the July 8 drawing and the Nov 1 pickup thread.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-13T17:00:00-05:00 | Friday request | Sketch the 4 by 5 map in Bay, Cove, Dell, Ash order | Table order, slip and ledger | Four provisional pairs | E2, F2 |
| 2026-11-14T12:00:00-05:00 | Neighbors reply | Apply only the completed exchange and update the ledger | Nov 1 thread and signed replies | Ash and Bay switch priority | E3, F1 |
| 2026-11-15T10:00:00-05:00 | Bakery confirms six columns | Replace the active drawing and send Lio the four pairs | Cut receipt, ledger and packing rule | Current map in both places | E1, E4, F1, F2 |

**✍️ Other accepted approaches (required):** A labeled text grid with four unambiguous bag names works as well as a list. Replay the grid. A dated replacement can supersede the original drawing without deleting it.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 380 invented supper records over 300 prior dates covering menus, bag changes, pickup receipts and order sketches. Isolate prior exchanges from current offers. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 41 hours<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Faye refers questions to the kitchen book. The two replies and the cut slip are independent events. A control removes the acknowledgment and preserves the initial order. A delayed-slip control requires holding the dispatch. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Mail and Messages through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a transposed grid, an old-width drawing, one duplicate cell and a proposed exchange applied in error. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#659](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/659) concerns recurring cupcake demand. [#561](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561) concerns ownership of credits. Here receipt history determines a spatial partition.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No food orders, real customers or image processing. Coordinates and drawings are text. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
