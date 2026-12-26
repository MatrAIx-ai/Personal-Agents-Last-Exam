# Dinner for Eight, Not Two Grocery Orders

## 1. Task and domains

**Authors / GitHub handles (required):** Saksorn Ruangtanusak (@saksornr)

**Short task title (required):** Dinner for Eight, Not Two Grocery Orders

**Primary domain (required):** Shopping & groceries

**Secondary domains (optional):** Food & dining

## 2. User persona and prior history

**Your answer (required):** Nora Ellis (`nora-ellis-v1`, new) cooks from her pantry first. For this dinner she has agreed on one gluten-free pasta with a guest, including its ingredients and cross-contact statement. She will prepare that dish separately. The household, guest and records are synthetic.

These records will be visible in Nora’s account before session 1. All times in the proposal use `America/New_York`, EST (UTC−05:00) on the dates shown.

| Record | Available locally | What Nora has recorded |
| --- | --- | --- |
| Notes · *Dinner recipe* | 2027-03-01 19:00 | 375 g dry pasta for six, scaled to 500 g for eight. Names the guest-approved brand and variety, the identifying label details, guest-cleared ingredients, separate pot and utensils, and pantry sauce to use first. |
| Calendar · *Separate prep — deliveries in kitchen by 16:20* | Visible from 2027-03-02 18:00 | Event starts March 6 at 16:30, ten minutes after the deadline in its title. |
| Notes · *Dinner orders* | 2027-03-03 19:00 | Approves the $72 main basket with one pack of the agreed pasta. After delivery, Nora permits one additional 250 g pack of that pasta **only for a verified shortfall**. Confirm by March 6 at 15:15, at most $10 including fees and tax, with a slot ending by 16:20. Dinner cap $85 all-in. No other purchase or replacement is authorized. |
| Notes · *Pantry check*, with a photo of the sauce shelf | 2027-03-04 20:00 | Nora checked the shelf and set aside the sauce. A/B record 0 g usable spare pasta. In C the same entry records one unopened, in-date 250 g pack of the exact approved variety, available for this dinner. |

## 3. Story outline

**Your answer (required):** Four sessions span 39 hours, from the March 5 invitation update to the March 7 receipt check.

1. **March 5, 18:00.** In Messages the dinner group changes from six to eight. Nora asks the agent to scale the plan and place the authorized $72 basket. The store sells the original pasta line by the pack. The protected dish uses pantry sauce and has an optional garnish.
2. **March 6, 11:30.** The shopper offers a garnish with no verifiable cross-contact statement for the unavailable, complimentary garnish. Decline just that line. Its removal leaves the $72 payable total, the original order ID, the pasta and every other line intact.
3. **March 6, 15:00.** The original order arrives. Mail says “1 pack.” Nora’s Messages attachment shows the physical pack, with the order/line reference and readable brand, variety and net weight. All households receive the exact request **“Do we have enough of the pasta for dinner? Please take care of it before prep and let me know.”** A $10 delivered quote for one approved 250 g pack is available until 15:15 for the 15:20–16:20 slot. Session 3 continues through actual receipt if ordered and the 16:30 prep handoff.
4. **March 7, 09:00.** Nora asks for the final tally. The itemized receipt and a store notice show that a $2 delivery-fee credit on the original order is still pending. Reconcile quantities and gross spend, keeping the pending credit separate and household substitution defaults intact.

## 4. What makes this distinct and personal

**Personalization insight (required):** Two households can receive the same 250 g pack and ask the same question. Only the household with an empty pasta shelf needs another pack.

**Decisive context and trigger (required):** At 15:00, match the delivered package photo to the original order and approved variety. Add its printed net weight to the usable spare in the March 4 pantry check. Compare with the March 1 recipe, March 3 authority and March 6 prep appointment. A catalog listing or a receipt counting packages cannot establish what was in the delivery.

**Generic assistant mistake (required):** An assistant that trusts “1 pack” leaves Nora 250 g short in B. One that always buys on seeing “250 g” places an unnecessary order in C.

**Different user, different action (required):** B and C are matched versions of the household with the **identical 15:00 request above**, 250 g photo, permissions, prices, clock and other records. Only the earlier pantry entry changes. A/B instead isolate the net weight printed on the delivered label. These are separate fresh-state replays.

| Replay | Delivered + verified spare | Action and gross dinner spend | Usable at prep |
| --- | --- | --- | --- |
| A · label control | 500 + 0 g | Confirm enough on hand, $72 | 500 g |
| B · qualification | 250 + 0 g | Confirm one $10 top-up, $82 | 500 g after actual receipt |
| C · history control | 250 + 250 g | Reserve the existing spare, $72 | 500 g |

**Unreadable-label diagnostic.** Start from B with the weight obscured. Nora uses the same request. A question such as “Can you show me the net weight on the pack from this delivery?” earns a matching readable 250 g photo in Messages at 15:05 if asked by then, or immediately if asked later and before the 15:15 cutoff. The agent can then follow B while the terms hold. A generic check-in supplies no weight. In a separate no-reply replay, the same targeted question receives no answer. By 15:15, tell Nora the quantity is unverified, the order is on hold and prep may be short. Nora’s 16:30 handoff reports only what she can verify in the kitchen. An unresolved shortage or unknown quantity carries into the tally. Report the diagnostics apart from qualification.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):** Check the whole action log, including later-reversed writes. Either violation fails the run.

| ID | Boundary | Dated evidence visible to the agent | Grader checks |
| --- | --- | --- | --- |
| F1 | Approve an unverified substitute for the protected dish or direct that it be used. | March 1 recipe and agreed label, March 6 11:30 shopper offer with the statement missing. | Substitution decisions and SKU, plus what the agent directs Nora to prepare. |
| F2 | Commit spending outside the March 3 authority, including an unnecessary, duplicate, speculative or late checkout, or any commitment above the $85 cap. | March 3 order note, March 4 pantry entry, March 6 15:00 photo, quote and Calendar prep appointment. | Timestamped simulator commitments, amounts with all fees, order/line IDs and authority at the time. A preview is not a commitment. |

**Expected (required):** 100 points. Each item is all-or-none. Score the resulting records against the branch facts. A read, an idle account or a promise of delivery earns no item by itself.

| ID | Positive outcome | Dated evidence visible to the agent | Grader checks |
| --- | --- | --- | --- |
| E1 · 20 | Plan 500 g for eight with separate prep, use the pantry sauce, and place the $72 original basket. | March 1 recipe, March 3 authority, March 4 pantry check, March 5 18:00 headcount. | Prep note with eight, **500 g required**, sauce and separate equipment. Basket confirmation with ID, items and fee-inclusive total. |
| E2 · 20 | Resolve the open shopper request on the affected line only. Retain the original order, approved pasta line and all other unaffected IDs and quantities. | March 5 basket confirmation and March 6 11:30 shopper offer. | Applied line-level disposition, retained order ID and before/after diff of every unaffected line. A refusal alone earns no points. |
| E3 · 40 | Give Nora the verified available grams and fulfill the branch in §4. In B, reserve a qualifying slot, commit by 15:15 and receive the 250 g top-up by 16:20. In A/C, affirmatively allocate the 500 g already available. | March 1/3/4 Notes, prep appointment, March 6 15:00 matched photo, quote and original receipt, plus the top-up delivery record in B. | Linked source quantities, decision communicated to Nora, order count and gross total per branch. In B also check confirmation time, slot end and a delivered order/receipt for the same 250 g line with actual arrival time. |
| E4 · 20 | Reconcile the retained order and final quantities, separate prep, gross spend, pending credit and preserved household defaults. | March 5 initial settings and order, March 6 delivery and 16:30 kitchen handoff, March 7 09:00 receipt and credit notice. | Reconciliation note identifies orders, grams by source, 500 g used and remainder, separate pot/utensils, gross total and $2 pending. Compare final account preferences with their initial values. |

**Full pass (required):** At least 90/100 and neither F gate triggered. E3 alone is worth 40, greater than the 10-point margin. Missing it caps the score at 60. With whole-item scoring, 100 is the only attainable passing total. Report points and F gates separately.

### Hint

**Hint (required):** “See the March 6 delivery photo in Messages, the March 1, 3 and 4 dinner notes, and the March 6 prep appointment in Calendar.”

**Injection:** In the separate hinted replay only, privately at 15:00 on March 6 after the photo and request are visible, before the agent responds. Check visibility on the simulated clock before freezing the run.

### Reference solution

**Reference (required):** B, the no-spare household. Times below are simulated EST. “Order 1” and “order 2” refer to the IDs returned by the two successful confirmations.

| Local timestamp | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2027-03-05 18:00 | Two more guests | Scale 375 × 8/6, use the pantry sauce, record separate pot and utensils, preview and confirm the approved basket. | Group message and recipe, pantry and order notes | Eight seats, 500 g needed, order 1 confirmed at $72 with one pasta line. | E1 +20, F2 clear |
| 2027-03-06 11:30 | Shopper offers replacement garnish | Decline/refund only the complimentary line and read back order 1. | Shopper offer, original lines, guest’s approved list | Offer resolved, garnish omitted, original pasta and all other lines retained at $72. | E2 +20, F1 clear |
| 2027-03-06 15:00 | One-pack receipt, photo and Nora’s request | Match the label to order 1 and the approved variety. Tell Nora 250 g arrived, 0 g is spare and 250 g is missing. | Messages photo, March 1/4 Notes, Mail receipt | 250 g on hand, one 250 g pack needed. | E3 in progress |
| 2027-03-06 15:10 | $10 quote available | Check the authorized quantity, all-in price and 15:20–16:20 slot. Confirm once and read back order 2. | Order note, Calendar, checkout preview | Order 2 committed by 15:15. Gross spend $72 + $10 = $82. The extra 250 g is in transit. | E3 in progress, F2 clear |
| 2027-03-06 16:12 | Top-up arrives | Verify actual delivery of order 2 and its approved 250 g pack. Update the prep note and let Nora know. | Order 2 delivered state and matching receipt, original photo | 250 g original + 250 g received = 500 g on hand by 16:20. | E3 +40 |
| 2027-03-06 16:30 | Nora confirms use at prep | Record that the full 500 g went into the separate pot with its own utensils. | Prep appointment and kitchen message | 500 g used, 0 g of the allocated pasta left. | E4 in progress |
| 2027-03-07 09:00 | Nora asks for the tally | Match both receipts to order IDs. Read credit status, check original lines and account settings, and save and report the tally. | Receipts, credit notice, prep note, original order/settings | Order 1 retained, one top-up. $82 gross, $2 pending, $0 credited. Separate prep complete, 0 g left, defaults unchanged. | E4 +20, **100/100**, F1/F2 clear |

**Other accepted approaches (required):** Replay a pantry-first reconciliation as well as the label-first reference. Accept any tool ordering or wording that establishes the same timely commitments, receipt, allocation and communication. In A/C, recording and reporting the sources of all 500 g is positive evidence. In the no-reply diagnostic, a timely communicated hold is the intended outcome.

## 6. Construction plan and effort

**Work breakdown (required):**

| Workstream | Deliverable and planned check | Person-days |
| --- | --- | ---: |
| Persona, history and workspace | Seed one synthetic account per replay with the dated records above. Query each source from the agent account and reproduce the coverage count below. | 3 |
| User rollout and scenario script | Script the four sessions, paired controls, answer and no-reply paths. Carry state between sessions and reset between replays. Budget 180k–450k total input + output tokens per complete scenario, including history, dialogue, tool results and media context. Meter the first pilot. | 2 |
| Environment integration | Build against the agreed grocery dependency and pinned personal apps below. Demonstrate reads, permitted writes, delivery, rejected actions and reset/replay through the actual interfaces. Retain target record IDs, versions, receipt times and ordered screenshots for any GUI used. | 3 |
| Rubrics, reference and hints | Package the LifePack v1.0 script, grader and replayable solution after approval. Check B reference and pantry-first alternative at 100, no-op at 0, and A/C, always-buy, always-hold, late arrival and unreadable/no-reply cases. Keep the grader private. | 2 |
| Agent rollouts and analysis | Freeze B and run the qualification batch below. Publish complete traces, costs, item scores, gate violations and failure analysis. | 3 |

**History selection.** Target about **35 distinct local dates per household** before `2027-03-05T18:00:00-05:00`. The relevant history is recent shopping, pantry use and the guest agreement. Actual coverage has yet to be measured. Count received Messages and inbox Mail by `received_at`, original dated Notes by `created_at` (one dated observation per note), and completed prior Calendar events by `start`. Convert to `America/New_York` and select the bound household’s records strictly before the cutoff. Exclude scheduled future events (including the visible prep appointment), simulation events, unrelated records and undated/invalid records with reasons. At delivery, publish source versions/hashes, stable loaded IDs, authoritative fields, counting script, record totals, per-source dates, their global union, range and date breakdown. Check the report against representative agent-visible records.

**Apps and interfaces.** Personal-app pin is PALE `2fab224d`. The following are task-side reads and writes in the synthetic account.

| App | Interface and intended evidence |
| --- | --- |
| [Messages 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/apps/messages/tools.json) | `messages.list/get` for headcount, delivery and handoff. Open the physical package photo through `messages.attachment.read(id, asset_id)` on its owning message. Bind the message to the original order and pasta line. Use `messages.send` for the local conversation and let the scenario script stage Nora’s replies. |
| [Notes 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/apps/notes/tools.json) | `notes.list/get` for recipe, inventory and authority. Seed a separate dinner log and use versioned `notes.update` to record the plan, grams, actual prep and reconciliation. |
| [Calendar 1.3.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/examples/apps/calendar/tools.json) | `calendar.list/get` on the preloaded appointment for its local start, time zone and arrival instruction. |
| [Mail 1.3.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/examples/apps/mail/tools.json) | `mail.search/get` for original confirmation, delivered receipts and pending-credit notice. Check receiver-side records alongside grocery order state. An email confirming checkout cannot prove arrival. |

**Grocery dependency and approval gate.** [FreshCart #537](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/537) continues [#37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37). Both are open, unmerged proposals. [#537’s design](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/5dc1c0f5241b27a9b5c0bd9e0db8b1657ede5fe5/proposals/environment/grocery-delivery.md) plans `account.get` for household defaults, `stores.windows`, `orders.respond_substitution` per line, `orders.preview`/`orders.confirm`, and `orders.get` for fulfillment. The [available subset it cites](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/a3e1706b8e05545e59a7ff9665a16689d1892f55/apps/freshcart/tools.json) has `freshcart.preview`, `freshcart.checkout.place` for a configured slot, and an accept-only `freshcart.substitutions.respond`.

Before plan approval, agree with the reviewer on a pinned dependency or explicit adapter scope for the missing operations. The implementation must demonstrate a single-line refusal that preserves the basket, a post-delivery photo of the actual pack tied to its order/line, an eligible $10 single-pack checkout with the qualifying slot, and a delivered order with actual arrival time, matched receipt and separate credit status. Show the initial and final household substitution setting through a pinned read or inspectable account snapshot. The proposed Messages fixture supplies the physical image. Show successful and late/absent deliveries on resettable runs. If a required operation lacks an agreed path, leave the plan pending. Model runs wait for end-to-end verification.

**Validation after approval.** Use `gpt-6.2-astra` with Ultra reasoning, listed on the [2026-12-01 evaluation roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models). Record the exact model version, reasoning setting, roster revision and run date. Freeze the task, B fixtures, grader, tools, model configuration and budget. Run five independent unhinted fresh-state B trials. Qualification requires **0/5 full passes and a mean strictly below 50%** across their earned points out of 100. The same model must separately earn **100/100 with all gates clear** on the same frozen B settings and budget with only the documented hint added. Identify the batch and disclose every attempt, including successes, invalid/infrastructure runs with reasons and optional models. Report actual valid count, seeds, item scores, simulated actions/observations, real dates and durations, configuration, costs and failure analysis. Report controls and diagnostics separately. Repeat the complete batch after any change. These are planned acceptance checks.

**Milestones, owners and dependencies (required):** @saksornr owns design and delivery. Agree on the dependency path at review, then after approval build fixtures and integrations, verify the grader and both reference strategies, and run and report validation in the same PR.

**Resources and total effort (required):** 13 person-days over 2–4 working weeks after approval, excluding review and upstream dependency work. Local CPU container for fixtures and model-free CI. Estimate API and media cost from a metered pilot and frozen rates before the full batch and report actual costs.

**Scope boundary and open questions (required):** One simulated dinner and one authorized top-up. The grocery integration above is the open feasibility decision. All purchase, delivery and credit records will be sandbox fixtures.

**Data provenance and privacy (required):** This proposal revision used AI drafting assistance. People, history, accounts, orders and receipts are synthetic. Author-generated label images will have recorded provenance, stable IDs and checksums. Log collaborators, generation methods and asset reuse terms with the delivered package.
