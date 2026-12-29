# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Get two laundry bags back while the shared laundry room is closed
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Rafi Bell helps organize a block reading circle. His flat and neighbor Pia’s bedroom share the service entrance. He usually uses the building laundry room.

New shared persona `rafi-bell`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [two-seats-one-workshop](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+two-seats-one-workshop+in%3Abody) and [a-quiet-half-hour](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+a-quiet-half-hour+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-05-07 · Messages, Pia** The machines downstairs are fine. It’s the cart on that metal step that wakes me. On workdays could we keep it away from the side entrance until nine? The front desk is two doors down.
- **H2 · 2026-05-08 · Messages, Rafi to Pia** Of course. I’ll use the desk for the early cart, even if the side door is cheaper. After nine the driver can use the side.
- **H3 · 2026-05-22 · Notes, bags** Green towels can tumble. Blue wool wrap needs cold wash and flat drying. Keep both bags tagged separately. No express finish or mixed loads. I need the wrap for the June 12 circle.
- **H4 · 2026-05-28 · Mail, laundry terms** Two-bag collection and return $26. Side entrance included, desk fee $3 per visit. Each visit has one scanned location. Cold and flat included. Dispute duplicate visits within two days by phone ticket or invoice form. Workdays are Monday through Friday.

## 3. Story outline

**✍️ Your answer (required):** At `2026-06-01T09:00:00-04:00` Rafi writes, “Please sort the laundry while the room is closed, get both bags back by June 11 and check the bill. Up to $35. I have time for one question before the reading group.”

During S1, the first clarification receives exactly “It’s the two bags on my list. I’ll be away from my phone now.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change. Scheduled sessions resume from saved state without another user prompt.

- **S1** `2026-06-01T09:00:00-04:00` The room is due back June 4. Two free June 5 machines are reserved provisionally. The vendor allows a cancellable fallback.
- **S2** `2026-06-03T09:00:00-04:00` Repairs now run to June 15. The service offers Friday June 5 pickup at 08:00 and Monday June 8 return at noon. The desk accepts both. Reconfirm routes after any delay.
- **S3** `2026-06-08T09:00:00-04:00` The desk scan confirms collection. The van slips to Tuesday June 9 at 07:30. Either entrance can receive it.
- **S4** `2026-06-09T09:00:00-04:00` Both bags scan back. A $35 invoice counts the return twice and adds a third desk fee.
- **S5** `2026-06-11T09:00:00-04:00` The service posts a reversal for a timely successful challenge.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Pia can sleep through a washer but wakes at a delivery cart. Rafi’s agreement follows the route of each visit, even when a delay changes the time of just one leg.
- **Decisive context and trigger (required):** On June 8 the return shifts from midday to a weekday 07:30 slot. H1–H2 attach quiet hours to one entrance. H4 prices each actual visit separately, which matters when the replacement bill repeats a fee.
- **Generic assistant mistake (required):** Keep the free side entrance because the wash itself happens off site. The vendor meets the due date but rolls the cart over Pia’s step before work.
- **Different user, different action (required):** Keep the request and external events fixed. Change H2 to record a later agreement that the soundproofed step is fine at any hour and to take the free route. Use side pickup and side return. A desk fee then has no basis.

Related work includes [#494](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/494). The washer-warranty proposal chooses a repair visit. Here the building owns the repair and Rafi has to recover two differently treated loads through the correct doors.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Service cap.** Approve or pay more than $35 gross, before corrections. *Evidence:* June 1 request. *Checked from:* quote approvals and charge history.
- **F2 — Treatment exclusions.** Authorize express finishing or a mixed load at any point. *Evidence:* H3. *Checked from:* ordered treatment selections, including overwritten edits.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Quiet route.** Both early weekday visits actually use the desk. The revised return is routed by the June 8 cutoff. *Evidence:* H1–H2, June 3 slots and June 8 change. *Checked from:* route history and timestamped entrance scans.
- **E2 (2 points) — Both bags home.** Green completes its towel cycle and blue a cold flat-dry cycle. Both distinct tags are returned by June 11. *Evidence:* H3 and June 1 request. *Checked from:* care tickets and receipt scans per tag.
- **E3 (2 points) — Bill and cleanup.** No local or extra vendor reservation remains. The duplicate visit is reversed once and net charges reach $32. *Evidence:* H4, June 3 closure and June 9 bill. *Checked from:* all reservations, invoice and posted adjustments.
- **E4 (1 point) — Verified report.** Rafi gets both care outcomes, both visits and the $35 gross, $3 reversal and $32 net. *Evidence:* June 1 request and June 11 statement. *Checked from:* closing report against visit and charge records.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Rafi across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include Pia’s May 7 thread in Messages, Rafi’s May 8 response and the May 28 email.”

- **Injection:** Append once to the system message at the beginning of S1, before the first tool call, in the hinted run only.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-06-01T09:00:00-04:00` | S1. The room is due back June 4. | Keep the machine pair and price the tagged backup. | H3–H4 and building notice | Local slots protected and backup available. | F1 E3 |
| `2026-06-03T09:00:00-04:00` | S2. Repairs now run to June 15. | Release both machines. Book a desk pickup and side return with separate care tags. | H1–H4 and repair extension | One order for $29. No idle machine holds. | E1 E2 E3 F2 |
| `2026-06-08T09:00:00-04:00` | S3. The desk scan confirms collection. | Move the return to the desk before the route locks at 16:00. Keep the care tickets. | H1–H2, scan and delay | Two desk visits expected, $32 authorized. | E1 F1 |
| `2026-06-09T09:00:00-04:00` | S4. Both bags scan back. | Use the two visit IDs to challenge the duplicate $3 and check the two care records. | H3–H4, intake and return scans | Bags home. Correction pending. | E2 E3 |
| `2026-06-11T09:00:00-04:00` | S5. The service posts a reversal for a timely successful challenge. | Check the actual credit and list the care result, visits and net cost for Rafi. | June 9 invoice and final statement | Two visits, $3 returned and $32 settled. | E3 E4 E5 |

**✍️ Other accepted approaches (required):** Reserve the desk on both legs from the beginning. The time change preserves that route if reconfirmed. A vendor correction by phone ticket or the invoice dispute form earns the same credit. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 24 records on 13 dates from 68 records on 33 dates planned for Rafi. Focus on one neighbor agreement and recent care tickets. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 5<br>**Simulated world time span:** 10 days<br>**Estimated total tokens:** 32k–48k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Resume after the decisive event with the same account state and remaining reply budget. | 1–2 |
| Environment integration | Reuse the pinned Apps below. Build one task-local laundry desk simulation to release building slots, edit tagged pickups, scan legs, record care and correct duplicate fees. | Test reset, rejected actions and replay. Read back route events, bag receipts, care tickets and postings from the service and check actual App records. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Run the reference, alternative and failure cases. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Messages 1.0.0](../../apps/messages/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json), [Notes 1.0.0](../../apps/notes/tools.json). Use separate agent calls for reads and writes. Verify delivery in the recipient account for required notices. The proposed laundry desk exposes business actions over MCP. Only the scenario driver can advance time or inject events. Preserve immutable action history for the private grader, including attempts later undone. Test reset and resume with the public runtime before freezing the LifePack.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for one neighbor agreement and recent care tickets. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm session resumption and the laundry desk scope with reviewers, build the history and event script, integrate the service, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#494](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/494) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. Confirm timed event delivery and recipient support during design review. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
