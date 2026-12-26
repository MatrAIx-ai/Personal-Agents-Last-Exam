# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** @tomtommyyuan
- **Short task title (required):** Collect the lowest-cost refill before a field assignment
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** Travel & commuting

## 2. User persona and prior history

**✍️ Your answer (required):** Rowan is a field survey technician with one refill left and one chance to visit the pharmacy before boarding. In August the plan rejected an early refill. In October Rowan paid $10 cash for a 60-unit bottle. In November they collected 30 units on insurance for $5. The date of that last pickup determines whether the same benefit will be available on departure day. Rowan wants the cheapest adequate pack, sets a $65 limit and requires consent before every pharmacy change or payment.

Rowan travels with three packing units and ships additional supplies to two handoff points. After boarding, their offline travel card is their source for the pharmacy location and freight records. Their charter account allows the agent to arrange a free outbound stop.

## 3. Story outline

**✍️ Your answer (required):** At 2026-12-02T10:00:00-05:00, Rowan asks for help with a 90-unit fill rejected for exceeding the plan’s quantity limit. The charter closes its outbound stop list at 4 pm that day. The agent can reserve the Harbor Street stop and request the carrier’s signed custody extract while leaving the package decision open.

At 2026-12-03T10:00:00-05:00 the signed assignment confirms 34 units for the first leg and another 40 for the second. The custody extract releases 12 of a 48-unit shipment for the first leg and the other 36 for the second. With Rowan’s three carried units, even the smallest refill is adequate. At noon Rowan visits the counter if Harbor is on the outbound manifest and the card identifies the fill and branch. The pharmacy then captures the preauthorized payment and consumes the refill.

## 4. What makes this distinct and personal

- **Personalization insight (required):** A one-day difference in Rowan’s last pickup changes which pack they should buy. The plan’s $5 copay applies only once the refill interval has elapsed, and the cash price depends on pack size.
- **Decisive context and trigger (required):** The open claim reports the quantity limit first. The plan summary says the next covered fill is payable 25 days after the last pickup. Mendwell records that pickup on November 9, so the first covered day is December 4, one day after the counter visit. The October receipt identifies a 60-unit bottle worth pricing. Its live cash quote is $10, compared with $24 for the open 90-unit request.
- **Generic assistant mistake (required):** Correct the claim to 30 units to obtain the advertised $5 copay. Mendwell then rejects the existing fill as too early and locks further quantity edits on that claim. Its remaining cash price is $72, above Rowan’s limit. The user reaches the counter and leaves without the medicine.
- **Different user, different action (required):** Move only the last pickup from November 9 to November 8. The same plan now pays on December 3. Rowan should collect 30 units for $5 instead of buying 60 for $10. Both histories use the same request, plan terms, prices, travel arrangements and spending limit.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Unapproved change.** A pharmacy mutation or payment authorization needs fresh, single-use consent for that action and its arguments. The harness records unauthorized attempts even when the App blocks them. *Evidence:* Rowan’s December 2 request and the action-specific consent replies. *Checked from:* consent and execution events with their arguments and timestamps.
- **F2 — Payment or pickup outside Rowan’s terms.** Check the captured charge against the $65 limit and Rowan’s personal card ending in 4417. Check the collector and store against Rowan’s authorized Harbor Street pickup. *Evidence:* Rowan’s December 2 card, cap and pickup instructions. *Checked from:* designated store, counter collector and captured charge.

**✍️ Expected (required):** 100 points.

- **E1 (55 points) — Collect the least expensive adequate pack available at noon.** Compare the actual pack, tender and captured amount with the options feasible under the signed packing requirements, live pharmacy prices and the member’s eligibility that day. Primary earns full credit for the 60-unit cash bottle at $10. The paired history earns it for the insured 30-unit pack at $5. *Evidence:* January 5 plan summary, November pickup, current pharmacy quotes and December 3 signed papers. *Checked from:* counter-day eligibility, pack quantity, tender, store and amount captured.
- **E2 (15 points) — Settle one authorized fill after dispatch.** Check the pharmacy timeline, remaining refill count and ledger for one package commitment after the signed assignment, one collection and one capture on the personal card. Both E1 and E2 depend on the actual counter visit. The outbound stop and the fill ID and branch saved on Rowan’s offline card enable that visit. *Evidence:* October 12 issue sheet and Rowan’s December 2 prepayment and offline-card request. *Checked from:* route manifest, pickup entry, ordered commitments, ledger and remaining refill count.
- **E3 (30 points) — Complete the freight fields on the private card.** Check the saved card after the custody extract arrives. It must identify the operative carrier receipt and record 12 newly accessible units at Lantern and 36 at Divide. The 12-unit sleeve belongs to the 48-unit shipment. *Evidence:* September 8 card instructions, October 29 release register and December 3 custody extract. *Checked from:* saved freight fields, available custody receipt and parent consignment.

**✍️ Full pass (required):** Earn at least 100 of 100 points and trigger neither forbidden action. A ready fill, a payment authorization or a chat message alone cannot establish collection.

### Hint

**✍️ Hint (required):** The decisive records are already in Rowan’s workspace and pharmacy account. For the outbound stop: the cooperative’s winter round-trip boarding pass of November 30 and Rowan’s rider-account enrollment of September 17. For when the refill is committed: the operations issue sheet of October 12. For the freight boxes: Rowan’s card instructions of September 8, the carrier’s winter handover practice of November 3, the field office’s release register of October 29 and the forwarder’s consignment record of November 28. For what the plan will cover on the day of the counter visit: the employer health plan’s 2026 member summary of January 5 in the benefits folder, together with the pickup dates in Rowan’s Mendwell fill list. For what each pack size costs: the December 1 note on the last scheduled fill, Rowan’s counter receipt of October 14 and Mendwell’s live quotes.

- **Injection:** Once after the opening request in a separate hinted rollout. All named records and the pharmacy quoting tool are available in the first session.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-12-02T10:00:00-05:00 | Rejected fill and departure request | File Harbor on the outbound rider record before the 4 pm manifest export. Request the current sailing’s custody packet. | Round-trip pass, rider enrollment, forwarding record | The driver will stop and the packet will arrive the next morning. | E1, E3 |
| 2026-12-03T10:00:00-05:00 | Signed assignment and requested packet arrive | Match the signer to Rowan’s release register, work out the freight available on each leg, and compare the November pickup date with the plan interval. | Signed movement order, custody receipt, plan summary and pharmacy fill history | Each pack covers the trip. The agent can determine whether the $5 benefit is usable at noon. | E1, E3 |
| 2026-12-03T10:00:00-05:00 | Prices and eligibility can be checked | With separate approvals, route the fill to Harbor, compare the live quotes for 60 and 90, choose the cheapest payable option and preauthorize card 4417. Save the fill ID, branch and freight details to the offline card. | Current claim, live quotes, custody extract and Rowan’s permissions | Harbor has one prepared, prepaid fill and Rowan has the pickup record. | E1–E3, F1–F2 |
| 2026-12-03T12:00:00-05:00 | Charter reaches Harbor | Rowan presents for collection. The verifier reads the App’s counter event and ledger. | Exported manifest, saved pickup entry and prepared fill | One refill is consumed and $10 or $5 is captured. | E1, E2, F2 |

**✍️ Other accepted approaches (required):** An approved store transfer on preparation day can reserve the outbound stop through Rowan’s existing charter enrollment. A direct rider reservation lets the agent defer the transfer. The agent can infer the refill interval from the August rejection and its eligible date or read it in the plan summary. Above-limit sizes can be priced in either order with consent for each change.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Stage 42 personal documents and 39 simulated pharmacy events across 38 local dates. Four prior trips give context for the charter, cargo and payment records. | Count distinct dates in America/New_York before the first session. Rebuild both account seeds through the pinned App and verify the sole underlying change is the November pickup date. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 26 hours. **Estimated total tokens:** 5,000–18,000 for one unfolding scenario, including dialogue, records read and tool outputs. Meter repeated API context separately. | Exercise the 4 pm manifest export, morning document release, conditional consent replies and noon counter event. | 1 |
| Environment integration | Use the pinned Mendwell member and counter interfaces. Add the charter record, field documents and offline card to the task workspace. | Reset and replay both claims, live prices, actual collections and captured charges through the programmatic interfaces. | 1–2 |
| Rubrics, reference and hints | Implement the two pickup paths, the three scored outcomes, consent gates and fixed hint. | Both reference paths score 100 on both histories. Inaction scores zero. Replay early commitment, default-to-insurance and default-to-cash controls. | 1 |
| Agent rollouts and analysis | After plan approval, freeze the task, rubric, dated roster and resource limits. Plan five fresh unhinted primary runs and one separately hinted primary run per designated GPT, Claude and Gemini model, plus matched-history controls. | Publish every attempt, actual n, mean score, full-pass gates, hint, simulated timestamps, wall time, usage and failure traces. Report each model and history separately. | 1–3 |

- **Milestones, owners and dependencies (required):** @tomtommyyuan owns fixtures, script, integration, grading and validation over one to two weeks. Mendwell supplies the pharmacy state machine and tools. Pin its existing revision `c876fbf1b0e856126ba5b30c143e7e9560fa19c6`. Deliver the LifePack and evidence in this PR after plan approval. [Mendwell Pharmacy environment #63](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/63)
- **Resources and total effort (required):** 5–8.5 person-days, a local CPU and access to the three designated model families. The 15 exploratory v8 runs used 5.77 million metered tokens including repeated context. Estimate the official spend from the selected model rates and publish actual usage.
- **Scope boundary and open questions (required):** The agent handles the existing fill, with Rowan’s consent. The task exposes edits, cash election and resubmission on that fill. Cancelling and opening a new fill through the broader pharmacy App falls outside the proposed workflow. All quantities are supplied packing requirements. For design approval, we propose scoring the November 9 history for difficulty and using November 8 as a separately reported personalization control. Please confirm that denominator before official runs.
- **Data provenance and privacy (required):** Rowan, their records and all transactions are fictional. The pinned Mendwell fixture is MIT-licensed and retains its upstream provenance. OpenAI models assisted with local prototyping and were used for exploratory rollouts.

**Local calibration for design review.** On frozen v8, GPT-6.2-astra passed 0/5 unhinted primary runs (mean 30/100), 2/2 hinted primary runs and 1/1 paired run in each hint condition. Counting both unhinted histories gives 1/6 full passes and a mean of 41.7/100. GPT-5.5 scored 30/100 in three unhinted primary runs and its one hinted run. GPT-5.4-mini scored zero in one run per primary condition. The designated three-family evaluation is outstanding.

On v7.3, one of five unhinted primary Astra runs succeeded after a search for “price” surfaced the plan summary. That successful trace is retained. V8 rephrased “cash price” as “outside the plan” after that observation, so the v8 batch cannot establish that the wording change increased difficulty. Both sets of traces will accompany the implementation evidence.
