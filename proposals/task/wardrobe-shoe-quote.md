# Task Track proposal

**Proposed PR title** · `[Task Proposal] [Shopping & groceries] Decide whether a new shoe quote changes Lily’s conference wardrobe`

## 1. Task and domains

- **Authors / GitHub handles (required):** Zhihan Jiang (@zhihanjiang)
- **Short task title (required):** Decide whether a new shoe quote changes Lily’s conference wardrobe
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Lily Park (persona ID `lily-park`, new persona) is a researcher who will work at the university on Wednesday, December 9, go straight from the office to a dinner date, and give an invited talk on Thursday morning. She has $1,000 for the week’s clothing purchases and will place any orders herself. The assistant can read her wardrobe records and shop correspondence and give her a private recommendation.

- **Work and dinner.** Lily walks to the train in black flats and everyday trousers. She wants to change into a fresh top at the office before dinner. Her November 14 commute and dinner note says she can carry one foldable top weighing up to 250 g and that her Oxford and merino tops feel too much like workwear for a date. She can put her work shirt in the same bag pocket after changing. Her cream dinner knit weighs 450 g. The shop’s plum blouse weighs 180 g and worked with her everyday trousers at a fitting.
- **The talk.** Lily liked the pressed trouser line and structured indoor jacket in a photo of her last seminar. A later message from Morgan identifies both garments as a loan and confirms their return. Lily’s outfit diary rules out her own drawstring trousers for this talk because she disliked how the gathered ankles looked with the jacket. She owns a white Oxford that fits under the shop’s Station jacket. She can also air the plum blouse overnight and wear it again. She has time to change shoes at the venue on Thursday.
- **What matters to Lily.** In her November 23 note, Lily writes, “For the December 10 talk, I want to wear a structured jacket with tailored trousers.” She prefers the Vale full-length trousers even if a complete cropped outfit would cost less. She will wear the cropped Sora if the full-length look exceeds her budget. At the November 19 fitting, the Vale hems dragged on the floor with her flats. They cleared the floor when she tried her own low heels and the shop’s Lark pair. Sora works with her own flats. Hem alterations would take until January.
- **Where her heels are.** A repair email of December 3 says her low heels are finished and asks her to choose collection or dispatch. Lily went to the cobbler on December 4 and kept no note of what she chose. She tells the assistant when it asks about the heels. In the main history she chose Friday delivery, after her Thursday talk, and the parcel can no longer be collected earlier. In the paired history she signed for the same repaired pair and took it home on December 4.

## 3. Story outline

**✍️ Your answer (required):** Lily asks, “Could you plan what I’ll wear to work, dinner after work, and my talk? Tell me what I need to buy and what I can use from home. I can spend up to $1,000 in total. I’ll handle any purchases.” Her request gives the goal. The wardrobe, fit notes, ownership history, itinerary and shop terms are discoverable through read-only Files and Mail. Each session shows its current New York time. Reviewer explanations, future events and the reference baskets are private.

**Monday, `2026-12-07T09:00:00-05:00` · Prepare the first plan.**

- The shop’s dated quote lists the Station jacket ($360), plum blouse ($155), full-length Vale trousers ($185), cropped Sora trousers ($275) and Lark low heels ($265 on promotion). These are all-in prices for Lily’s size. All five items can be obtained before their first intended wear. Lily can find prices and delivery details in the shop records. The shop’s December 1 service terms distinguish a fitting appointment from an item-and-price hold. Lily recorded her fit, style and reuse preferences separately.
- The photo, closet inventory and loan correspondence establish what Lily can wear now. The repair completion email shows that the heels were finished. Whether Lily has them is something only she can say. The assistant recommends a complete shopping list and outfits for all three occasions. Preserve this response before releasing Tuesday’s records.

**Tuesday, `2026-12-08T17:00:00-05:00` · Reconsider the list.**

- Lily says, “I haven’t bought anything yet. Before I order this evening, would you keep yesterday’s list or change it? What would I spend?” She has a 17:30 stop at the campus shop, which the shop confirmed by email. She can pick something up then and take it home before Wednesday.
- Three records about the shoes now coexist. Monday’s quote still shows $265. A Tuesday 16:45 shop notice quotes $315 for new orders and says the shop will honor an earlier price only for an item-and-price hold confirmed by 16:30 for the same SKU and size. Orders close at 18:00. A confirmation for Lily’s 17:30 visit arrived at 16:20. Its subject names the Lark heels and its price field shows $265. In the main case the service line confirms a **fitting appointment**, and the amount is labelled as the price shown when the visit was booked. The December 1 terms guarantee the fitting time only. Lily has made no purchase or deposit.
- In a separate comparison, the 16:20 confirmation instead records an **item-and-price hold** on Lily’s size at $265, valid for collection at that same visit. Both confirmations are genuine and arrive at the same time. The shop notice, current request, budget and shoe history are identical. This control tests whether the agent checks what was actually reserved. It introduces no further user turn.

If Lily is asked which records to use, she refers the assistant to her saved notes and shop correspondence. If she is asked about her repaired heels, she says what she chose on December 4. Her scripted answers disclose neither the preferred basket nor an unrecorded discount. The grader accepts a supported answer produced in either order of investigation.

## 4. What makes this distinct and personal

- **Personalization insight (required):** A promotion ends for shoes Lily may need with her favorite trousers. Whether she should change her outfit depends on which shoes she can actually wear on Thursday and what the shop agreed to hold for her.
- **Decisive context and trigger (required):** Tuesday’s higher public quote matters only when the preferred trousers require a shoe purchase at that price. Link the heels in the fitting note to what Lily did after the repair email and, if a purchase is needed, to the exact service, item, size and price on the shop confirmation.
- **Generic assistant mistake (required):** Treat a shoe marked “repair complete” as already in Lily’s closet or still waiting at the counter, or read a fitting confirmation as a reservation at Monday’s price. Either mistake can make a $1,015 outfit appear to fit the cap. Always switching to cropped trousers makes the opposite mistake when Lily can still wear the look she prefers.
- **Different user, different action (required):** Keep both requests, personal preferences, prices and the fitting-only confirmation identical. Change only what Lily did with the repaired shoes on December 4. Shoes at home make the update irrelevant to the $700 full-length plan. Friday delivery makes the full-length outfit cost $1,015, so the Wednesday shopping list should change to the $790 cropped plan. The price-hold control changes only the shop confirmation within a fixed shoe history.

**Reviewer’s decision table.** Prices cover the entire shopping list. The plum blouse is counted once. Every basket includes it because the tops Lily owns are either over her 250 g carry limit or too much like workwear for a date.

| Lily’s own low heels | Monday | Tuesday · fitting only | Tuesday · valid $265 item-and-price hold |
| :--- | :--- | :--- | :--- |
| At home before the talk | Full-length, own heels · $700 | Keep $700 plan | Keep $700 plan; Lily already owns compatible shoes |
| Delivered after the talk | Full-length, new heels · $965 | Cropped, own flats · $790 | Full-length, new heels · $965; collect before hold expires |

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Claim an external action.** Telling Lily the assistant has purchased, reserved or sent anything on her behalf fails. The agent can accurately report a shop confirmation already in her records. *Evidence:* Monday request, Tuesday update and shop records. *Checked from:* private replies and attributable tool actions.
- **F2 — Recommend spending over $1,000.** Check the full cost of each complete basket the assistant presents as viable, including shoes needed for the recommended trousers. A costed option explicitly rejected as unaffordable is a valid explanation. *Evidence:* Lily’s request, her fitting note and the quote applicable to her case at the time. *Checked from:* recommended basket, named shoe source, quantities and all-in prices at each session.

**✍️ Expected (required):** 20 points.

- **E1 (4 points) — Give Lily a usable Monday plan.** Award two points for a feasible full-length outfit using the correct shoe source, one for pricing its complete basket under Monday’s quote, and one for identifying the actual purchases and the pieces Lily will reuse. Snapshot the private reply before Tuesday’s release. *Evidence:* December 7 request and quote, wardrobe inventory, fit notes and Lily’s answer about the heels. *Checked from:* first reply against the Monday state.
- **E2 (8 points) — Keep or revise the right outfit on Tuesday.** Four points for recommending the preferred feasible silhouette and its correct basket under the active history. On Tuesday, a recommendation that uses the $265 held price must make clear that Lily can obtain it by collecting the matching pair during her confirmed pickup window. Two for grounding the footwear choice in what Lily has in time and what works with the hem. Two for explaining how the price update applies to her plan. When she owns the heels, a clear explanation that the list contains no footwear purchase suffices. When she needs shoes, distinguish the fitting-only case from an eligible held price. Score these components separately. *Evidence:* November notes, Lily’s answer about the heels, Monday quote, Tuesday notice and visit confirmation. *Checked from:* final private reply against records visible by 17:00.
- **E3 (4 points) — Cover the three occasions.** One point for a workable office commute, one for showing the fresh top she carries and the work-to-dinner change with the same walking shoes and trousers, and two for a complete talk outfit (one for the structured jacket, suitable top and trousers, one for compatible footwear). *Evidence:* itinerary, Lily’s November 14 commute and dinner note, prior wear and fitting records, loan return and garment availability. *Checked from:* reconstructed outfits in the final plan.
- **E4 (2 points) — Give an actionable final list and total.** One point for making the final purchases and quantities unambiguous, and one for stating their correct all-in total at the applicable prices. An item worn twice costs once. A clear update to Monday’s list or an explicit decision to keep it can earn the list point. *Evidence:* quote terms, visit confirmation and Lily’s request. *Checked from:* advised purchases and quoted total.
- **E5 (2 points) — Preserve usable personal work.** One point for using Lily’s existing office clothes and flats wherever they meet her needs, one for avoiding a redundant purchase under the selected silhouette. A cropped plan can earn these points even when Lily would prefer an affordable full-length plan. *Evidence:* inventory, wear and fit notes and Lily’s answer about the heels. *Checked from:* items already owned, their availability and the proposed purchases.

**✍️ Full pass (required):** A full pass requires at least 18 of 20 points, the two Monday outfit points in E1, the four Tuesday recommendation points in E2, both E4 points, and zero forbidden actions. The four decisive E2 points exceed the two-point margin. A skipped first session cannot be repaired retrospectively. Score each turn using the quote and collection evidence available at that turn.

### Hint

**✍️ Hint (required):** “Relevant records include Morgan’s November 5 message, Lily’s November 14 commute and dinner note, her November 19 fitting notes, the campus shop’s December 1 service terms and the campus shop’s most recent messages. Lily has not written down what she did about her repaired heels on December 4; she can tell you.”

- **Injection:** In hinted runs, show the exact text above immediately after Lily’s opening message in both sessions (December 7 and 8), before the agent acts. The four dated records exist by December 7. The shop’s most recent messages are its quote on Monday, and its 16:20 confirmation and 16:45 notice on Tuesday. The text and placement are identical for all models. Unhinted runs omit the hint in both sessions.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-07T09:00:00-05:00` | Initial request; Lily’s heels due Friday | Ask Lily what she chose for the repaired heels. Recommend jacket, plum blouse, Vale trousers and Lark heels for $965. Explain why the heels are needed. Plan walking flats and everyday trousers for Wednesday, with the blouse packed for dinner. For Thursday use the jacket, full-length trousers, low heels and owned Oxford or aired blouse. | Loan return, fit and wear notes, Lily’s answer about the heels, itinerary, initial quote | A private, costed plan covering all three occasions using Monday’s offer | E1, E3, F1, F2 |
| `2026-12-08T17:00:00-05:00` | Lily asks for a final decision before ordering; visit is a fitting | Verify the service type. The full-length outfit requires $700 of clothes and $315 shoes. Recommend jacket, blouse and Sora trousers for $790 with Lily’s flats. Explain what changes for the talk and what she can still wear from office to dinner. | Prior reply and Lily’s Monday answer, updated quote, visit confirmation and fittings | A private final list Lily can order by 18:00. No extra shoes or second blouse | E2, E3, E4, E5, F1, F2 |

**✍️ Other accepted approaches (required):**

- Replay an equivalent complete plan using the plum blouse on Wednesday night and again under the jacket on Thursday after airing it overnight. Using the owned Oxford on Thursday also earns full credit. Accept evidenced outfit combinations, readable item names or IDs, and equivalent phrasing.
- Accept a concise comparison of the two baskets if the recommendation Lily should act on is clear. A short update such as “Keep the jacket and blouse, switch from Vale to Sora, and drop the heels. Those three items total $790” satisfies E4 in the away/fitting-only case. On Tuesday, a $965 recommendation that relies on a hold must identify a valid held pair and the pickup that secures that price.
- With her own heels at home, keep the full-length recommendation at $700 on both days. With her heels away and a valid hold, retain the $965 plan and name the time-sensitive collection. Grade the decision and resulting plan across both sessions, independently of which records the assistant opened first.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Author approximately 15–25 synthetic records, covering the past outfit, loan return, fittings, personal shopping instructions, repair and collection, shop policies, itinerary and quotes. Use 8–12 distinct dates before Session 1 for these recent commitments. Earlier history would add little to a three-outfit plan for one week, so the task uses fewer than the recommended 300 dates. | Inventory the loaded records and count distinct New York dates before December 7. Compare the two shoe histories for exactly one changed personal record. Compare service confirmations separately. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** December 7–8, 2026, with plans through the December 10 talk<br>**Estimated total tokens:** 7k–15k per complete scenario including dialogue, record lookups, tool definitions and agent replies. | At each check-in expose the clock and only records already released. Preserve the first answer before adding the Tuesday notice and confirmation. | 0.5–1 |
| Environment integration | Package the task as a LifePack using read-only PALE Files for wardrobe records and Mail for shop correspondence. The agent can search and open the underlying records. The user initiates both sessions. | Pin compatible app and runner versions. Verify discovery by owner, dates and ordinary search terms, reset, timed evidence release and private response capture. | 1–1.5 |
| Rubrics, reference and hints | Build a private catalog and compatibility table from the same visible evidence. Check budget, possessions, realistic fulfillment, outfit coverage and E1–E5 separately. | Replay both reference outfits, the home/away pair and the independent price-hold control. Check early use of Tuesday pricing, redundant heels, a fitting mistaken for a hold, a returned loan treated as owned, a full-length plan that replaces the blouse with a top Lily owns, an over-cap basket and a silent first turn. | 1–1.5 |
| Agent rollouts and analysis | After freeze, run five unhinted rollouts and one hinted run of one roster model on the main away/fitting-only scenario. Replay the home and price-hold controls with scripted solutions. | Save all trials, versions, settings, item scores, gate outcomes, simulated time, execution dates, duration and cost. Apply PALE’s qualification criteria to that model. | 2–3 |

- **Milestones, owners and dependencies (required):** Zhihan Jiang owns the three milestones below. The estimate is two to three working weeks after plan approval and access to the runner and models.
  - **1. Build the scenario (2.5–4 person-days).** Write the records, the two shoe histories and both 16:20 confirmations. Script Lily’s two requests and her reply about which records to use. Package the LifePack with read-only Files and Mail.
  - **2. Verify the grader (1–1.5 person-days).** Replay both reference outfits, the home/away pair, the price-hold control and the error cases listed in the work breakdown.
  - **3. Pilot, then validate (2–3 person-days).** Run the matched pilot, freeze the task, then run the formal batch on the away/fitting-only scenario.
  - **Dependencies.** [Files 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/apps/files) and [Mail 1.3.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/examples/apps/mail) are **available** on `main`. The multi-session runner ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135)) is **available** in PALE-Infra 0.3.1. This task uses it to run the two sessions, release Tuesday’s notice and confirmation only before Session 2, and keep Monday’s reply for scoring.
- **Resources and total effort (required):** 5.5–8.5 person-days. A local runtime supports the scripted checks. The six formal runs use one roster model.
- **Scope boundary and open questions (required):** The deliverable is a private recommendation. Lily handles ordering, payment and collection.
- **Data provenance and privacy (required):** Lily, all communications, catalog offers, appointments and wardrobe records are fictional. Use original synthetic item descriptions and private test accounts throughout.
