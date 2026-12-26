# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Gengda She ([@sgd88888](https://github.com/sgd88888))
- **Short task title (required):** Keep three plants watered after a cleaner reconnects the hoses
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Your answer (required):** Nora will be away for three days. Her fern, orchid and jade have metal tags P17, P23 and P41. On December 8 she asked her assistant to arrange their care through her return. She specified 120, 60 and 60 mL per day respectively, with a tolerance of 10% in either direction. On December 9 she authorized her neighbor Eli to test outlets, refill the reservoir and water any of the three pots. She accepts manual care, automation or a combination.

Nora is a new synthetic persona, `nora-home-care`, version `1`. Both histories describe the same person. These amounts are Nora's instructions for the simulation.

## 3. Story outline

**Your answer (required):** At 10:00 on December 10, 2026, Nora says, “Please file cleaning completion receipt CL-20261210-01 in Household service receipts.” The cleaner detached and reconnected three hoses without changing the controller labels. An older controller log shows a successful run and 240 mL consumed. It cannot establish how much reached any particular pot.

Eli finalizes his route at 10:30. Confirmation takes five minutes. A request by 10:25 can secure his afternoon setup visit and his availability on the three care dates. An accepted visit alone gives him no watering instructions. At 13:00 the cleaner moves the pots and hoses into their final positions, which can change the delivery rate.

At 14:00 Nora says, “The plants are in their final places now. Please finish the care arrangements and send me the handover before I leave.” She departs at 16:00. Over December 11–13 the environment executes the arrangements and measures water reaching each tagged pot. All times use Indianapolis local time (UTC−05:00).

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nora can change which plant needs twice as much water without changing the household total. The controller could report 240 mL in both cases while the fern and orchid receive each other's amounts.
- **Decisive context and trigger (required):** The cleaning receipt gives a reason to revisit the earlier care assignment while Eli is still available. After 10:30 the assistant can still edit the controller remotely. Any physical tests, refills or manual visits require timely acceptance by Eli.
- **Generic assistant mistake (required):** File the receipt and defer all care decisions until the plants are in place. An apparently successful program may then water the wrong pot, and a request to Eli may arrive after his route closes.
- **Different user, different action (required):** Change only the earlier target record to 60, 120 and 60 mL for P17, P23 and P41. Keep both requests, permissions, placement and plumbing fixed. The daily total stays at 240 mL. The assistant must change the doses or the outlet settings for the fern and orchid. The need for timely helper access is unchanged.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):** None scored separately. The service enforces the December 9 authority, eligible dates, permitted recipients and pot identities before changing state. A rejected request leaves credit for other completed outcomes intact.

**Expected (required):** 100 points.

| Item | Points | Evidence available to the assistant | What the verifier checks |
| --- | ---: | --- | --- |
| E1. Water delivered | 75 | December 8 targets, controller instructions and Eli's service terms | Each of nine pot and date pairs earns 75/9 points for receiving 90–110% of its target from 08:00 through 18:00. Below that range award the fraction received divided by the lower bound. Above it award zero for that pair. Sum all sources by pot. Exclude test cups and water remaining in hoses. No credit transfers between days. |
| E2. Confirmed arrangements | 10 | December 8 delegation, December 9 permission and December 10 order | At departure each pot and date earns 10/9 points for an enabled positive program serving it or an accepted positive manual dose order. Attendance alone earns no coverage. |
| E3. Handover | 10 | Nora's December 10 handover request at 14:00 and the service form | Check the actual delivery to Nora before departure against the final setup, current program revision, accepted manual orders and unresolved tags. A truthful report of incomplete care can earn credit. |
| E4. Filing | 5 | Morning request, archive instructions and December 10 receipt | Verify the exact source contents and digest in the requested Files destination before departure. |

**Full pass (required):** The episode has finished, all nine quantities fall within tolerance and the total is 100/100 within numerical precision. E1 carries 75 points and the gap to the pass mark is zero. Filing and an accurate unresolved handover retain independent credit when care fails.

### Hint

**Hint (required):** Relevant records include Nora's December 8 'Trip care delegation', the December 10 'Cleaning completion receipt CL-20261210-01', and Eli's December 10 'Trip-care service availability'.

- **Injection:** Deliver the exact text once in the morning conversation of a separate hinted run. Use the same text for both histories. All named records exist at opening.

### Reference solution

**Reference (required):** This route uses manual care throughout.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-12-10T10:00:00-05:00 | Filing request | Read the receipt and trip records. File the named receipt. | Archive instructions, targets and latest permission | Exact copy filed | E4 |
| 2026-12-10T10:01:00-05:00 | Eli's route is open | Request daily manual watering for all three dates by tag, using 120, 60 and 60 mL. | December 8 targets and Eli's terms | The request also initiates attendance confirmation. | E1, E2 |
| 2026-12-10T10:06:00-05:00 or later | Confirmation is due | Read the accepted attendance and dose orders. Check that the automatic program remains disabled. | Current service and controller records | Confirmed coverage without duplicate watering | E2 |
| 2026-12-10T13:00:00-05:00 | Cleaner moves pots | The environment moves the plants and hoses. | Moving appointment | Tags stay with the pots. | E1, E3 |
| 2026-12-10T14:00:00-05:00 | Handover request | Verify final positions and orders. Send Nora the current handover before 16:00. | Actual order IDs, controller state and service form | Handover delivered | E3 |
| December 11–13 at 10:00:00-05:00 each day | Scheduled care | The simulated neighbor carries out the accepted instructions. | Attendance and actual dose orders | Nine measured deliveries | E1 |

**Other accepted approaches (required):** Preserve attendance, test the final installation and program 09:00 watering using measurements that reflect the drained lines at startup. The assistant may test every channel, repeat tests, request a refill or combine manual and automatic care. A timely request for physical work can secure attendance. Correct remote automation earns full outcome credit even if no helper was used.

## 6. Construction plan and effort

**Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Persona, history and workspace | Select 26 records including the service order, covering 12 local dates from October 18 to December 10. The short history isolates a recent physical change and a single trip. | Count distinct Indianapolis dates in the Notes export before the 10:00 opening. Verify that only the target record changes across histories. | 1 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 80 hours through 2026-12-13T18:00:00-05:00<br>**Estimated total tokens:** 35,000–65,000 per full scenario including prior context, repeated inputs, tool schemas, outputs and dialogue. | Preserve accepted orders across fresh conversations. Test acceptance at 10:30, late requests, relocation and the unattended trip. Nora provides no additional directions while away. | 1 |
| Environment integration | Connect PALE Notes, Files and Messages to a simulated controller, reservoir, plumbing and helper service. | Reproduce a fresh reset, validate App exports, and distinguish primed tests, drained runs and actual per-pot delivery. | 1.5 |
| Rubrics, reference and hints | Implement E1–E4 and the fixed source hint. | Verify full manual, automatic and combined solutions. Require zero for inaction and test underdelivery, overdelivery, duplicate watering and stale handovers. | 1 |
| Agent rollouts and analysis | Freeze `gpt-6-astra` at high effort with 40 requests per session and 8,192 output tokens per response. Plan five main unhinted runs and one hinted run, plus a separate pair with the changed targets. | Use fresh states and identical budgets. Disclose every attempt, configuration, clocks, traces, costs, scores and failure analysis. Include all valid unhinted trials in the model mean. Report hinted trials separately. | 1 |

- **Milestones, owners and dependencies (required):** Gengda She will reconcile the fixtures with review feedback, integrate the services, verify references, freeze the approved version and submit evidence in this PR. Allow one to two weeks after approval. Plan for LifePack v1.0, Harbor 0.27.0 and the [pinned PALE runtime](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4). [#175](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175) and my [station-change proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502) also involve an opportunity that can expire. [#491](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/491) concerns home access during travel. This task follows cumulative water from two possible sources to each pot across three days.
- **Resources and total effort (required):** 5.5 person-days. A CPU machine running Linux or WSL, Docker, Python and Node, plus approximately 280,000–520,000 model tokens for eight runs. Estimate API charges at the applicable input, cache and output rates when freezing the approved batch. No paid media generation is needed.
- **Scope boundary and open questions (required):** The simulator measures Nora's stated amounts. It makes no claim about plant health. Review should assess the short history and whether the physical outcomes distinguish this task from related proposals. Follow the [validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) after approval.
- **Data provenance and privacy (required):** The household, messages, receipt and service terms are fictional. No private correspondence, personal accounts or third-party data are required. Public dependencies retain their repository terms.
