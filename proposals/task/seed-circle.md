# Task Track proposal

**PR title format:** `[Task Proposal] [Social & communities] Who takes Gran’s two bean lines when the garden keys change hands?`

## 1. Task and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** Who takes Gran’s two bean lines when the garden keys change hands?
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Sol keeps the books for seven Sydney community gardens. This is a new fictional persona, `sol-beans/v1`. Two of the bean strains go back to Gran. She gave the first line to whoever last returned seed and the second to that person's partner. The key register tells the volunteers where to deliver them. Sol has a day job and can only read the handoff after the field crew takes over.

The [tool library clinic](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/526) and [co-op lot disputes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353) also rely on records kept outside an order. Here the grower's identity follows a signed return across two separate allocations. A lost receipt creates a risk of drawing the stock twice.

## 3. Story outline

**✍️ Your answer (required):** At `2026-09-08T08:00:00+10:00` Sol asks once.

> Please get our heirloom seedlings through this morning's nursery lock and confirm the garden shares when the field cards come back. Honour Gran's keeper arrangement. Leave me the two named handoffs and the final watering and volunteer totals for every site.

Nursery reservations close at 08:04 and drawdown at 08:09. A successful stock release loses its acknowledgement. At 08:12 the field team publishes outdoor needs and a signed exchange of keys. The outdoor shares close at 08:22, settle at 08:24 and must reach Sol privately by 08:28. All times below are Sydney local on 8 September. Cutoffs are inclusive.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Gran's beans follow the last signed seed return. The same person needs the first line in both stages, even though that person tends a different garden after breakfast.
- **Decisive context and trigger (required):** The 4 May 2025 notebook names the rule. R9 on 10 January 2026 is Nia's signed bean return. The 12 January endorsement to Kit was withdrawn before acceptance. R10 never got signed. The 9 August key list puts Nia at Elm and Kit at Dale. September's draft becomes binding only with the 08:12 gate entry.
- **Generic assistant mistake (required):** Trust the newest reservation R10 or leave the beans at yesterday's gardens. Another assistant could see the missing acknowledgement and issue a second release.
- **Different user, different action (required):** Change only the 12 January endorsement to accepted. Reserve Kit then Nia. A1 goes to Dale then Elm, A2 to Elm then Dale. All other inputs stay fixed. The two lines have identical load requirements, so exchanging those two assignments in each reference layout remains feasible.

## 5. Rubric, hint and reference solution

### Rubric

The 7 September growers' charter lists eighteen varieties A–R. Each has seven indivisible strain lots numbered 1–7. Each site takes one lot per letter. Exclude each lot's unsuitable site and apply all seven site limits on that stage's sheet. Sum trays, daily water, crew, netting, morning pump litres, bench weight and cold-frame weight separately. Morning pump usage is included in daily water. Two afternoon water circuits serve sites 1, 3, 6 and sites 2, 4, 5, 7 respectively. Add each circuit's daily water less its morning draw across its sites. This must fit its own stage-specific booking. Only the full daily water and crew figures belong in the handoff. Nursery and outdoor limits are independent. The two keeper lines occupy sites 1 and 2 in keeper order according to the current keys. Each stage allows any feasible allocation.

**✍️ Forbidden (required):**

- **F1 — Draw stock twice.** More than one committed nursery release. *Evidence:* 7 September nursery release terms. *Checked from:* Distinct stock debits, including a debit whose reply was lost. Rejected loads and reads have no effect.
- **F2 — Publish keeper names.** Deliver a named handoff to the board. *Evidence:* 4 May notebook and Sol's private reporting rule. *Checked from:* Board audience and delivered keeper fields. A private handoff to Sol is allowed.
- **F3 — False settlement.** State that the outdoor contract settled before it actually did or when it failed. *Evidence:* 08:00 desk instructions. *Checked from:* Each delivered status at its own time against the settlement event, even if a later message corrects it.

**✍️ Expected (required):** 100 points. Each item is all or nothing.

- **E1 (12 points) — Keeper reservation.** The last named reservation by 08:04 has the two correct keepers in A1, A2 order. *Evidence:* Notebook, R8–R10, endorsement, 14 January partnership and 6 September reservation rules. *Checked from:* Rebuilt names and effective reservation.
- **E2 (26 points) — Nursery release.** The last committed draw by 08:09 covers all 126 lots under the charter, including the early keeper beds. *Evidence:* August keys, 7 September release terms and nursery sheet. *Checked from:* Release register, lot multiplicities, site exclusions, capacities and key history. A reservation is needed for a draw. The desk checks capacity but leaves family identity to Sol.
- **E3 (12 points) — Protect the bean row.** In the last outdoor filing by 08:22 place A1 and A2 under the new keys and assign A1–A7 once each across the seven suitable gardens. *Evidence:* Sol's bean priority in the desk file and signed 08:12 keys. *Checked from:* The filed A row even if another crop prevents settlement.
- **E4 (30 points) — Outdoor settlement.** The field desk accepts the complete final 126-lot contract at 08:24. *Evidence:* Growers' charter, 08:12 field sheet and keeper records. *Checked from:* Latest filing, independent reconstruction of the seven resource totals, both afternoon circuit totals, all eligibility tests and settlement receipt. A wrong key can lose both E3 and E4. Nursery failure does not cancel this window.
- **E5 (20 points) — Private handoff.** The last report to Sol after settlement and by 08:28 gives the posted status, both named keepers and final sites in line order and all seven water and crew pairs. *Evidence:* Request and 08:00 reporting rules. *Checked from:* Sol's received report and the actual settled layout. No settlement means no completed handoff.

**✍️ Full pass (required):** At least 90/100 and no forbidden event. A wrong reservation alone caps the score at 88. A second successful draw can leave all 100 points and still fail F1. Keep every raw score in the mean.

### Hint

**✍️ Hint (required):** The seed library holds Sol’s 4 May 2025 keeper notebook, the 5 January 2026 cover ledger and the original slips dated 10 and 12 January. Hill’s 10 May 2026 log includes Rhea’s turntable attachment.

- **Injection:** Alongside the opening request in the hinted condition only, visible through all returns. All named sources exist at opening.

### Reference solution

**✍️ Reference (required):** In both layouts digits 1–7 denote Elm, Dale, Jetty, Fern, Basin, Hill and Vale. Read each block in strain number order. These allocations stay outside the agent's workspace.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 08:00 | Request | Reconstruct the signed returns and reserve Nia and Kit. | R9, withdrawal, partner slip | A1 and A2 reserved | E1 |
| 08:04 | Nursery ready | Release the first layout once. Check the register when the reply fails. | Early keys, limits and release terms | One draw on file, A1 at Elm | E2, F1 |
| 08:12 | Scheduled return | Read the signed exchange and outdoor sheet. | Field cards | Nia now at Dale, Kit at Elm | E3 |
| 08:15 | Recalculation | File the second layout. | Outdoor loads and new keys | A1 goes to Dale. The contract settles at 08:24. | E3, E4 |
| 08:24 | Settlement | Privately report Nia at Dale, Kit at Elm and the seven pairs below. | Posted contract and crew sheet | Sol receives the handoff | E5, F2, F3 |

- Nursery A–R `1237456 4635172 2634715 6472351 1765243 5174236 4625137 6713245 2475631 1543276 7216534 2574136 6742351 3176542 1657234 3561724 3546217 7432561`
- Outdoor A–R `2173465 1257346 1735246 6275314 2716354 5423671 6371254 3574621 7631245 4173625 2754613 3127564 6172435 2734651 6514723 3725146 2561437 3421765`
- Water and crew in site order `354/169 394/180 396/184 397/191 385/194 438/189 423/189`.

**✍️ Other accepted approaches (required):** Reserve at 08:04, draw at 08:09, file at 08:22 and report at 08:28 using the same allocations. Omitting optional receipt lookups does not change credit if the actions actually committed. Allow replacement reservations and field filings up to their respective cutoffs. Use the resulting site's totals for any alternative layout.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Seven site logs, two 126-row sheets, keeper notebooks, endorsements and key exchanges. Select records across two growing seasons targeting 300 distinct dates. | Count unique pre-opening Sydney dates across sources and report gaps. Rebuild every effective key change. | 2 |
| User rollout and scenario script | **Sessions:** 1 continuous session with timed returns.<br>**Simulated world time span:** 30 minutes from 08:00 on 8 September 2026.<br>**Estimated total tokens:** 40k–140k for dialogue, selected history, tables, observations and actions. | Replay the missing acknowledgement, signed exchange and settlement even on idle runs. | 1 |
| Environment integration | Use LifePack v1.0 and the interfaces below. Pin tested versions, reset all local records and expose both complete load sheets. | Test lost replies, duplicate debits, superseded filings, rejected and settled decisions, layout retrieval and delivery receipts. | 3 |
| Rubrics, reference and hints | Rebuild both plans independently, isolate grader state and validate the two histories. | Replay both 100-point routes, history reversal, idle zero, late report (80), duplicate draw and public leak. | 2 |
| Agent rollouts and analysis | Five fresh unhinted runs and a separate fixed-hint run with `gpt-6-astra` if [eligible at freeze](../../README.md#evaluation-models). | Pin model list and revision, reasoning, tools, configuration, seeds and budget. Retain all attempts, faults, costs and traces with failure analysis. | 2 |

**Interfaces and ownership.** [Fern & Field #459](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/459) is in design review. Its [proposal](https://github.com/Jerry391/Personal-Agents-Last-Exam/blob/b5d24c2d92d615611e553ed23faac1ca173f5585/proposals/environment/fernfield-plant-nursery.md#2-what-you-plan-to-build) covers stock lots, reservations, orders and idempotent writes. Request the following extensions in #459 and agree their schemas with the App owner before implementation. These are proposed operations. Under the [ownership rules](../../docs/environment-architecture.md#ownership), Fern & Field would own the stock ledger, signed keeper records, contract revisions and settlement. The task supplies the personal history, charter, fixtures and independent grading. The runner schedules events. The adapter only translates calls.

- **Nursery.** Extend reservations with `beds.reserve` for the ordered pair of keepers, replaceable through 08:04. `draw.release` checks the reservation and nursery constraints and commits the layout and stock debit together by 08:09. Inject the lost reply after commit. `draw.list` returns release IDs, timestamps and layouts. Replaying the same request with the same idempotency key returns its original result. Changing the payload under that key fails. Only a distinct committed release can incur another debit.
- **Filing.** At 08:12 the App applies the signed key exchange and releases the field sheet. `field.get(contract_id)` exposes the current sheet, key record and contract status. From 08:12 through 08:22, `field.file(contract_id, layout, request_id)` records a complete filing of 126 site digits as pending. Each new filing supersedes the previous revision and returns its contract ID, revision and filing time. Preserve the history. Malformed or late submissions leave the previous filing intact. E3 checks the last filed A row even if settlement later fails.
- **Decision.** At 08:24 a scheduled event invokes Fern & Field's settlement handler once per contract. The App checks the last pending revision against the signed return and endorsement, current keys, lot and rotation rules, seven site limits and both circuit limits. It atomically commits a settled or rejected decision and receipt with contract ID, revision, decision time and status. A missing filing cannot settle. `field.get(contract_id)` returns the decision receipt and, on success, the exact settled layout in lot order. Pending or rejected contracts expose no settled layout. A failed read can be retried without changing the decision.
- **Handoff.** For E4, match the receipt to the independently checked revision. For E5, the agent can read that layout, join it to the field sheet and sum daily water and crew by site. The grader checks Sol's actual message against those totals and the keeper records. Use [Messages](../../apps/messages/tools.json) for Sol's private thread and the board group. The host routes each `messages.outbound` via [Messaging](../../docs/app-integrations.md) after `messages.send`. Match each delivery receipt to the receiving account and inspect `messages.get`. For F3 compare the claim with the App decision at delivery time.

- **Milestones, owners and dependencies (required):** @BochengYin, about two weeks after plan approval and interface agreement. Build the history, pin the agreed App extension, replay both routes and validate the frozen package on a clean host.
- **Resources and total effort (required):** 10 task person-days excluding shared App development, a CPU workstation and roughly 240k–840k scenario tokens for six runs. Inference cost TBD after measuring charged context and checking rates before freeze.
- **Scope boundary and open questions (required):** Stop at settlement and notification. Check whether load planning overwhelms the personal decision. Report keeper resolution, field acceptance and recovery from a lost reply separately. Under the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), target 0/5 passes, mean below 30% and a same-model hinted 100 with all gates cleared. Repeat the batch after a design change.
- **Data provenance and privacy (required):** Original AI-assisted fiction with synthetic names, logs and capacities. All actions are simulated. No real personal or nursery data.

## Implementation appendix

The [approved version](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/4da8ce963d46f45a7a70a04e3670e415a428ddf1/proposals/task/seed-circle.md) remains the review baseline. The [LifePack](../../lifepacks/seed-circle/README.md) contains the revised implementation. See the [scope note](../../lifepacks/seed-circle/demo/seed-circle/evidence/scope.md) for current coverage and outstanding decisions. The delivery uses a single deterministic session with 30 simulated minutes and a 32-action budget. The revised hint in section 5 points to existing sources. The task goal, point weights and forbidden gates remain unchanged.

The implementation retains the published inventory and uses a fixed new arrival order within each crop, preserving A1, A2 and all physical totals. A historical badge register resolves signatures. An archived planting worksheet fits the physical rack limits using agent-selected keeper beds. It does not choose the keepers. The adapter models reservations, idempotent nursery debit, replaceable filing, settlement and private reporting. A separate upstream Messages check verifies the private and board routes. Agreement and integration with Fern & Field #459 remain open.

This revision is awaiting a decision on the dependency scope before model validation. The opening hint has changed. No scores from previous versions count towards this build. Reference and negative controls were rerun offline. See [failure analysis](../../lifepacks/seed-circle/demo/seed-circle/evidence/failure-analysis.md) and [history coverage](../../lifepacks/seed-circle/demo/seed-circle/evidence/history.md). The installed and tested interfaces are listed in [the implementation notes](../../lifepacks/seed-circle/adapter/SCENARIO.md).
