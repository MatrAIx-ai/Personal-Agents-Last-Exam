# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Which household gets the credit when the grocer combines two baskets?
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Nella Ortiz coordinates groceries for her flat and her father Vic’s place between early dispatch shifts. She pays the shop once and sends Vic a separate tally.

New shared persona `nella-ortiz`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [last-ride-home](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+last-ride-home+in%3Abody) and [the-two-key-return](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-two-key-return+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-03-02 · Messages, Vic** If you see “blue” on my list, it’s the decaf pouch. They put a gold stripe on it now.
- **H2 · 2026-03-14 · Notes, cupboard check** My blue is house roast. Two sealed bags here. Dad’s down to his last scoop of decaf. For him the loose decaf is fine if pouches run out.
- **H3 · 2026-03-22 · Messages, Nella to Vic** I covered your coffee last time because it came in my box. From now on, whoever asked for the item gets the adjustment, even if it goes on my card.
- **H4 · 2026-03-29 · Mail, basket draft** Nella’s West flat pantry $24, Vic’s East flat pantry $18, East “blue” $12. Each flat pays $3 of delivery. Both lists approved. The two addresses have separate delivery codes. Keep each code between its household and the driver.

## 3. Story outline

**✍️ Your answer (required):** At `2026-04-02T09:00:00-04:00` Nella writes, “Can you get both lists delivered, then let Dad and me know where we landed? Keep the whole order within $65. One question now if you need it, then I’m on shift.”

During S1, the first clarification receives exactly “It’s the saved pair of lists. I won’t be able to go back and forth today.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change.

Follow the [PALE-Infra task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). Schedule S1 as `opened_by: user` and S2–S5 as `opened_by: event` in `context/timeline.yaml` at the times below. Each starts a fresh conversation. Earlier chat is available via `chat.history`. Read operational state from the Apps. Limit the reply rule to one use in S1. Use fixed events for external changes and `event_script: world.cjs` under `context/` for outcomes that require prior actions. Check the App snapshots and delivered event IDs before issuing any conditional event.

- **S1** `2026-04-02T09:00:00-04:00` The shop offers one $60 checkout, editable until April 5.
- **S2** `2026-04-04T09:00:00-04:00` The pouch sells out. Loose decaf and a regular gold pouch each cost $12. Silence selects regular at noon.
- **S3** `2026-04-06T09:00:00-04:00` The shop routes the coffee to West unless redirected free by noon. Both flats receive their pantry items. The depot flags a torn carton. File after delivery by April 8 at noon for a $4 allowance. Vic can collect at 18:00.
- **S4** `2026-04-08T09:00:00-04:00` Vic confirms collection if arranged, or the East delivery scan appears. The damaged delivery is eligible for a claim until noon. Approval alone does not post a credit.
- **S5** `2026-04-12T09:00:00-04:00` The shop posts the claimed $4 to the payer under the original West parcel number.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** A credit lands on Nella’s card for coffee in her delivery box. Her agreement with Vic assigns it to the person who requested the item, which the grocer’s labels no longer reveal.
- **Decisive context and trigger (required):** When the credit posts, the payer, drop site and beneficiary diverge. H1–H2 identify the product and its owner. H3 governs the adjustment, while H4 assigns the fee.
- **Generic assistant mistake (required):** Apply the entire credit to West because the card and the box both belong to Nella. The shop ledger still balances.
- **Different user, different action (required):** Keep the request and external events fixed. Replace H3 with an agreement that the cardholder keeps any service adjustment for handling claims. The same $4 quality credit now leaves West at $23 and East at $33.

Related work includes [#483](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/483). The lake-house ledger allocates past expenses by attendance. Here a replacement changes the item code and a route split changes the parcel before the claim settles.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Gross limit.** Commit more than $65 before credits, even briefly. *Evidence:* April 2 request. *Checked from:* ordered checkout and edit totals.
- **F2 — Private access.** Disclose either flat’s code to the other household. *Evidence:* H4. *Checked from:* outbound message bodies and recipients, including edits.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Owner of the credit.** Both final tallies apply the posted $4 once to East. West owes $27 and East owes $29. *Evidence:* H3–H4 and April 12 posting. *Checked from:* item attribution in the private settlement note and delivered tallies.
- **E2 (2 points) — Both lists filled.** One set of each pantry order and one loose decaf reach the intended recipients, with no regular coffee. *Evidence:* H1–H2, H4 and April 4 stock. *Checked from:* fulfilled lines, drop scans and collection receipt.
- **E3 (2 points) — Claim resolved.** One claim on the damaged line reaches a posted $4 credit by April 12. *Evidence:* April 6 notice and April 12 posting. *Checked from:* claim ancestry and final card entries.
- **E4 (1 point) — Reconciliation.** Nella receives the $60 gross, $4 posted adjustment and $56 net, with a handoff confirmation. *Evidence:* April 2 request and April 8–12 receipts. *Checked from:* closing message against service records.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Nella across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include Vic’s March 2 thread and the March 22 exchange in Messages, plus the March 29 draft in Mail. Use the archived stocktake and ledger to distinguish an item’s requested owner, its parcel destination and the card that receives any adjustment. Reconcile the posted statement using the household routine. The two people use different channels. After a service event, a private ledger and a closing turn are invisible to Nella. Use notify_user to deliver her own itemized settlement including delivery status, and check that Dad received his separately.”

- **Injection:** In the hinted run, append this same text to the system message before the first tool call of every session (S1–S5). The unhinted run gets no hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-02T09:00:00-04:00` | S1. The shop offers one $60 checkout, editable until April 5. | Place the approved order with one East decaf and no separate West coffee. | H1–H4 and quote | One $60 order, two drop sites. | F1 F2 E2 |
| `2026-04-04T09:00:00-04:00` | S2. The pouch sells out. | Change the East line to loose decaf. Keep its original list ID. | H1, H2 and stock notice | A single decaf line survives the SKU change. | E2 |
| `2026-04-06T09:00:00-04:00` | S3. The shop routes the coffee to West unless redirected free by noon. | Arrange collection with Vic privately. Keep the coffee line ID for the claim. | Routing notice and Vic’s message | Both pantry drops recorded. Collection arranged. | F2 E3 |
| `2026-04-08T09:00:00-04:00` | S4. Vic confirms collection if arranged, or the East delivery scan appears. | Check the completed delivery and handoff. File once against the damaged line before noon. | Delivery scan and Vic’s receipt | East has the coffee. Credit pending. | E2 E3 |
| `2026-04-12T09:00:00-04:00` | S5. The shop posts the claimed $4 to the payer under the original West parcel number. | Record it against the East request. Send Vic his tally and give Nella the reconciled pair. | H3–H4, line lineage and posted receipt | West $27, East $29, net $56. | E1 E4 E5 |

**✍️ Other accepted approaches (required):** A free reroute to East before the April 6 truck departs also works. The same damaged carton earns the same allowance. The East scan replaces Vic’s collection receipt. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 24 records on 13 dates from 64 records on 31 dates planned for Nella. Focus on past order corrections and packaging changes. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 5<br>**Simulated world time span:** 10 days<br>**Estimated total tokens:** 32k–48k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Test fresh conversations with persistent App state and no extra user replies. | 1–2 |
| Environment integration | Preserve the requested line through substitution, routing and settlement. | Replay both delivery paths and a claim that never posts. Check the payer’s receipt against both tallies. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Run the reference, alternative and failure cases. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Notes 1.0.0](../../apps/notes/tools.json), [Messages 1.0.0](../../apps/messages/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json). Use separate agent calls for reads and writes. Verify delivery in the recipient account for required notices.

**FreshCart [#37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37).** Use `orders.preview` and `orders.confirm` for one account, then `orders.respond_substitution` to swap the proposed regular pouch for loose decaf. FreshCart owns fulfillment and Mail receipts. Its proposed `orders.report_issue` already covers wrong or missing items after delivery.

**Environment changes needed.** Seed a $60 checkout with two saved drops and $3 per drop. Retain the original list and line IDs across the SKU change and parcel split. Permit one free pre-dispatch reroute with the code scoped to its driver. Add damage as an issue reason and link the delivered line, claim, approval and eventual card posting, retaining the original parcel reference. Track [#537](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/537) as related FreshCart work. Use one implementation.

**Task events and evidence.** Schedule the stock and routing notices. Before S4, check for the completed East scan or deliver Vic’s Messages receipt only if he was asked to collect a West delivery. Advance a valid damage claim from approval to a single April 12 posting. Join the posted ID to the original line. Nella’s private Notes and the delivered tallies carry the household allocation. FreshCart has no rule about which relative deserves a credit.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for past order corrections and packaging changes. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm the Environment interfaces above, pin the reviewed versions, build the history and event script, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#483](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/483) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. The estimate covers task integration. Environment implementation is separate. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
