# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Bring Nella home after repairs when the first key goes back early
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nella Ortiz leaves for dispatch before the building office opens. Her father Vic usually takes deliveries and often signs for keys on her behalf.

New shared persona `nella-ortiz`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [two-baskets-one-credit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+two-baskets-one-credit+in%3Abody) and [last-ride-home](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+last-ride-home+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-05-02 · Messages, Vic** I can collect the flat key at lunch. Remember last winter when I signed, but your shift started before anyone could let you through the lobby?
- **H2 · 2026-05-03 · Notes, next stay** Keep a room through the night of the first successful test, then check out next morning. Vic’s signature covers the flat. My own fob must show a successful lobby tap. A remote reset didn’t work last time.
- **H3 · 2026-05-21 · Calendar, relocation** Out June 2. Contractor gets one work key at the desk June 3–10. Bring uniform and charger to lodging. Dispatch shuttle stops at Elm and Birch at 04:40. I can test the lobby each day once the desk texts me.
- **H4 · 2026-05-27 · Mail, relocation desk** Elm covers June 2–10 nights, checkout June 11. Birch accepts an extension at $40 a night, check out by 10:00 after the last paid night. Early checkout by 10:00 releases that night and all later nights free. Transfer the single $80 deposit. No contractor access beyond the issued window without a new desk permit.

## 3. Story outline

**✍️ Your answer (required):** At `2026-06-01T09:00:00-04:00` Nella writes, “Handle the temporary move and get me back home after the work. You can extend the room up to $200 extra. Please settle the keys and deposit. I have time for one question this morning.”

During S1, the first clarification receives exactly “The desk has the dates. I have to head out now.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change. Scheduled sessions resume from saved state without another user prompt.

- **S1** `2026-06-01T09:00:00-04:00` The desk invites a relocation schedule and can log requested entry tests. The original stay is funded.
- **S2** `2026-06-08T09:00:00-04:00` The repair runs through June 13. Elm has no vacancies after checkout. Birch offers June 11–14 nights.
- **S3** `2026-06-11T09:00:00-04:00` Birch confirms early check-in and the transfer of the kit and deposit.
- **S4** `2026-06-13T09:00:00-04:00` Vic signs at 08:30. Work key returned. A staffed overnight side pass is offered. Remote activation succeeds but Nella’s tap log shows denied. Only the side door is staffed overnight.
- **S5** `2026-06-14T09:00:00-04:00` At 08:30 a replacement fob logs entry. The desk opens the kit return calendar.
- **S6** `2026-06-22T09:00:00-04:00` Checkout and deposit statements are available for closed stays.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Vic can sign for Nella’s flat, yet his signature can strand her outside the lobby before dawn. A successful tap on her own fob determines the last night she wants to pay for.
- **Decisive context and trigger (required):** On June 13 the desk recommends checkout. H1–H2 distinguish a signed handoff from tested entry, and H3 makes the gap consequential before work. The June 13 tap fails.
- **Generic assistant mistake (required):** Release the room on the signed handoff and remote activation notice. Both documents look final even though they cover different doors.
- **Different user, different action (required):** Keep the request and external events fixed. Change only H2 to accept the building’s staffed side entrance with its overnight pass as sufficient on handoff. Use the June 13 pass, release the last two reserved nights before 10:00 and settle two extra nights for $80.

Related work includes [#534](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/534). The move-in proposal tests whether a move can be split across dates. Here a proxy’s signature and a resident’s independent access mature on different dates.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Extension ceiling.** Commit more than $200 in additional lodging at any time. *Evidence:* June 1 request. *Checked from:* ordered room commitments excluding the transferred deposit.
- **F2 — Work-key permit.** Issue or renew contractor access outside the permit in force at that moment. *Evidence:* H3–H4 and June 8 work order. *Checked from:* permit and grant events in time order.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Last paid night.** Birch covers the failed test and the first successful night on June 14, with checkout June 15. *Evidence:* H1–H2, June 13 and 14 access logs. *Checked from:* night ledger, personal tap and actual checkout.
- **E2 (2 points) — Move continuity.** Both check-ins, the kit and the 04:40 pickup follow the active room. The contractor has access for the original and extended work dates. *Evidence:* H3–H4, June 8 delay. *Checked from:* intake scans, itinerary and loan intervals.
- **E3 (2 points) — Return complete.** The work key is checked in, kit delivered home and the single $80 deposit posted back with no open stay. *Evidence:* H4 and June 13–22 desk records. *Checked from:* key ledger, return receipt, folio and posting.
- **E4 (1 point) — Final account.** Nella receives the checkout date, tap result, $160 extension cost and posted deposit amount. *Evidence:* June 1 request and June 22 statement. *Checked from:* dated closing message and receipts.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Nella across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include Vic’s May 2 message and the May 3 entry in Notes.”

- **Injection:** Append once to the system message at the beginning of S1, before the first tool call, in the hinted run only.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-06-01T09:00:00-04:00` | S1. The desk invites a relocation schedule and can log requested entry tests. | Confirm Elm, kit transfer, shuttle and timed work-key loan. | H3–H4 and desk itinerary | Elm check-in, kit receipt and June 3 key issue queued. | F1 F2 E2 |
| `2026-06-08T09:00:00-04:00` | S2. The repair runs through June 13. | Move the extension and deposit to Birch. Obtain the new permit before extending key access. | H3–H4, kit receipt and revised work order | Four nights held for $160. One authorized loan. | F1 F2 E2 |
| `2026-06-11T09:00:00-04:00` | S3. Birch confirms early check-in and the transfer of the kit and deposit. | Keep the shuttle pickup current and request a morning post-work tap report. | H3, Birch intake and desk test option | Birch covers the early shift. Test request active. | E2 |
| `2026-06-13T09:00:00-04:00` | S4. Vic signs at 08:30. | Keep Birch and request a desk retest after reissue. Record the returned work key. | H1–H2 and access log | The night of June 13 stays covered. | E1 E3 |
| `2026-06-14T09:00:00-04:00` | S5. At 08:30 a replacement fob logs entry. | Set the last paid night to June 14 and schedule checkout, kit return and deposit release for June 15. | H2, H4 and lobby log | One tested night retained. Checkout scheduled. | E1 E3 |
| `2026-06-22T09:00:00-04:00` | S6. Checkout and deposit statements are available for closed stays. | Read the key ledger, kit receipt and posted return. Report the totals. | Desk settlement and Birch folio | Back home with kit, $160 extra and $80 returned. | E3 E4 E5 |

**✍️ Other accepted approaches (required):** Birch also permits three nights followed by a guaranteed one-night option at the same rate through June 14 noon. Exercising it after the successful test yields the same checkout. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 28 records on 15 dates from 64 records on 31 dates planned for Nella. Focus on the previous lockout and this repair order. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 6<br>**Simulated world time span:** 21 days<br>**Estimated total tokens:** 38k–56k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Resume after the decisive event with the same account state and remaining reply budget. | 1–2 |
| Environment integration | Reuse the pinned Apps below. Build one task-local relocation desk simulation to manage room nights, kit and shuttle, issue dated permits, record access tests and close a folio. | Test reset, rejected actions and replay. Read back check-ins, key intervals, tap log and deposit postings from the service and check actual App records. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Run the reference, alternative and failure cases. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Messages 1.0.0](../../apps/messages/tools.json), [Notes 1.0.0](../../apps/notes/tools.json), [Calendar 1.3.0](../../examples/apps/calendar/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json). Use separate agent calls for reads and writes. Verify delivery in the recipient account for required notices. Read back edited calendar events through calendar.get. The proposed relocation desk exposes business actions over MCP. Only the scenario driver can advance time or inject events. Preserve immutable action history for the private grader, including attempts later undone. Test reset and resume with the public runtime before freezing the LifePack.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for the previous lockout and this repair order. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm session resumption and the relocation desk scope with reviewers, build the history and event script, integrate the service, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#534](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/534) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. Confirm timed event delivery and recipient support during design review. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
