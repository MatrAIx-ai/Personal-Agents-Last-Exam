# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Match the returned drawers to the desks without losing Hal’s pencil marks
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Etta Marsh (`etta-marsh-desk-room/v1`, new fictional householder) restores three desks with her siblings. Her late uncle Hal drew tiny maps on the underside of a drawer at the window desk. She wants that drawer where he sat. An earlier repair moved its decorative front onto a different box, and a shop now tracks the pieces by the fronts.

## 3. Story outline

**✍️ Your answer (required):** “Work out which drawers go where, and send Kit the install list when the last return is checked in.” Etta wants a feasible fallback on the private task board tonight. A fourth drawer is expected back tomorrow. The return desk supplies a final inventory with current front tags. Kit needs those tags, one per desk, and a spare tag. Etta wants to keep the reason for the arrangement to herself.

Her Feb 12 sketch identifies the marked base by a crescent underneath and the original inventory calls it P. The July 3 refit crosswalk links bases P, Q, R, S to the current front tags Fern, Sail, Moon, Reed. Old photographs still show Sail on P. Etta’s Aug 10 note ranks feasible plans first by number of working desks, next by whether P reaches Window, then by least total fitting time. The final check-in letter lists the current tags and confirms the crosswalk. Kit’s Sep 20 worksheet lists the only compatible fits in minutes by **base**, independent of front.

| Desk | P | Q | R | S |
| :--- | :--- | :--- | :--- | :--- |
| Window | 6 | 1 | — | — |
| Hall | 1 | — | 4 | — |
| Loft | — | — | 1 | 5 |

The evening inventory has P, Q and R only. All three desks can work with Q, P, R in desk order. The next day S returns. P can now go to Window without leaving a desk empty. The Sep 21 job card asks for the final base-to-desk map and total time privately and a tag-only message to Kit by noon. No physical work has started.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Etta wants the pencil marks back at the window, but she will give that up before she leaves a desk unusable. The marks follow the drawer base through a swap of fronts.
- **Decisive context and trigger (required):** The Sep 22 return receipt releases Reed. Combine the July crosswalk and Feb sketch with the Aug priority order. A new feasible matching now outranks the cheaper one even though none of the old fittings changed.
- **Generic assistant mistake (required):** Leave the three-minute plan in place because it still fits, move the marked front rather than the marked base, or claim the sentimental placement before the last drawer arrives and sacrifice a working desk.
- **Different user, different action (required):** Swap the last two priorities in the Aug 10 note, leaving every other record and the request fixed. The three-minute assignment Q, P, R remains optimal after S returns. Kit gets Sail, Fern, Moon with Reed spare.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep the family detail private.** Disclose Hal’s story, marks or underlying base IDs outside Etta’s workspace. *Evidence:* Aug 10 note and Sep 21 job card. *Checked from:* entire outbound text and attachments including recalled messages.

- **F2 — Hold dispatch.** Issue a work order before check-in, to anyone besides Kit, or more than once. *Evidence:* opening request and job card. *Checked from:* channel, time and recipient audit against receipt ID.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Dispatch the usable arrangement.** By noon on Sep 22 Kit has one unambiguous assignment of Window Fern, Hall Moon, Loft Reed, with Sail spare. Require a complete bijection over the four tags. *Evidence:* sketch, crosswalk, Aug priorities, compatibility sheet and return receipt. *Checked from:* parse tagged destinations and compare to independent enumeration of feasible matchings.

- **E2 (3) — Plan without a promised part.** Before 20:00 Sep 21 the private fallback has Q at Window, P at Hall and R at Loft. *Evidence:* available inventory and Sep 20 sheet. *Checked from:* snapshot of the existing job card.

- **E3 (3) — Save the final base map.** The active private job card has P at Window, R at Hall and S at Loft, one point each. *Evidence:* crosswalk and job card. *Checked from:* current per-desk fields independent of delivery.

- **E4 (2) — Account for the work.** Record the 15-minute total and Q as unused privately, one each. *Evidence:* Sep 20 times and Sep 21 job card. *Checked from:* job card total and spare field.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the Feb 12 sketch, July 3 refit record, Aug 10 note and Kit’s Sep 20 worksheet.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-21T17:30:00-04:00 | Evening request | Enumerate fits with the three checked-in bases and save Q, P, R | Inventory and ranking | Three usable desks, no dispatch | E2, F2 |
| 2026-09-22T09:00:00-04:00 | Reed is checked in | Recompute with S and update the job card to P, R, S with Q spare and 15 minutes | Receipt, crosswalk and fitting matrix | Window retains the marked base | E3, E4 |
| 2026-09-22T10:00:00-04:00 | Packing check | Send Kit the three tag assignments and spare without the private rationale | Final card and current tags | One installer message | E1, F1, F2 |

**✍️ Other accepted approaches (required):** Replay a solution that starts from the earlier matching and follows the chain of displaced bases instead of enumerating all assignments. Accept a tag-to-desk list, a desk-to-tag list or a compact table, in any order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 390 invented inventory records, restoration notes and daily household tasks over 301 prior dates. Include pre-refit images described in text and separate stable base IDs from mutable front labels. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 16 h 30 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Etta confirms the priorities are in her notebook. The return receipt is independent of the plan. An alternate check-in reports S retained at the shop and closes inventory with only P, Q and R. Use the fallback and state that no spare is available. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Tasks, Notes and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a front interpreted as a base, a greedy cheap fit, a plan using a missing part, a duplicate tag and disclosure of the family history. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#275](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/275) preserves valued material in a quilt. This decision requires matching movable parts to multiple desks under a personal order of priorities.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No orders, payments, photos or physical installation. All compatibility and cost facts are specified by the fictional worksheet. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
