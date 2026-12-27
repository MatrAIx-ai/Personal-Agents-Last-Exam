# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ann (@gemiai)
- **Short task title (required):** Reorder the water filters that fit the new dispenser, and send the old kind to the person who has the old jug
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Shopping & groceries

## 2. User persona and prior history

**✍️ Your answer (required):** Tomás Herrera (new persona, `persona-tomas-herrera` v1) is a school administrator in San Jose (`America/Los_Angeles`). He shops on Marketly, the synthetic online store, with a Crestline card on file. Until November 2026 his kitchen used a Brita jug that takes Maxtra cartridges. He bought a six-pack of Maxtra cartridges on Marketly in October 2026. On November 28, 2026 he replaced the jug with a Brita Stream dispenser in the fridge and gave the old jug to his sister Lucía in Oakland.

Records:

- **Note "Kitchen" (`2026-11-28`):** "New Brita Stream dispenser in the fridge. It takes Stream filters, not Maxtra. Gave the old jug to Lucía. Change the filter every 2 months."
- **Note "Buying rules" (`2025-06-03`):** "Drinking-water filters: new and sealed only. Never renewed, used or open-box."
- **Marketly order history:** Maxtra 6-pack in October 2026 (the latest filter order); earlier orders for household goods from 2025.
- **Marketly addresses:** "Home" (Tomás, San Jose, default) and "Lucía" (Lucía Herrera, Oakland), saved in 2025 for a birthday gift.
- **Messages with Lucía:** November 28 ("the jug is great, thanks!") and a new message delivered on January 6, 2027 (see Section 3).
- **Mail:** the Marketly order confirmations, and Brita's product registration email for the Stream dispenser (December 1, 2026).

## 3. Story outline

**✍️ Your answer (required):** The story runs on January 5 and 6, 2027, in two sessions. All times are San Jose time (`America/Los_Angeles`, UTC offset `-08:00`).

The task seed gives Marketly these offers for the two filters:

| Offer | Product | Seller | Condition | Price |
| :--- | :--- | :--- | :--- | :--- |
| `mk-o-00306-1` | Brita Stream filter | Marketly | New | $17.83 |
| `mk-o-00306-2` | Brita Stream filter | Ridgeway Tools | New | $18.99 |
| `mk-o-00306-3` | Brita Stream filter | Quarry Lane Renewed | **Renewed** | $10.99 |
| `mk-o-00434-1` | Brita Maxtra 6-pack | Marketly | New | $52.00 |

Marketly works out every total and delivery window at checkout and stores them on the order. The task writes none of its own. The rules that matter here:

- **Delivery price:** standard is $5.99, free from $35 of items. Two-day is $9.99.
- **Tax:** 7.25% for California addresses, on the items after any coupon, rounded to the cent. Delivery is not taxed.
- **Delivery window:** standard is 4 to 6 business days after the seller's dispatch time. Saturdays and Sundays don't count. An order placed at 14:00 or later counts from the next day.

| Order | Items | Delivery | Tax | Total | Window |
| :--- | ---: | ---: | ---: | ---: | :--- |
| 1 × `mk-o-00306-1` to Home, January 5 at 09:00 | $17.83 | $5.99 | $1.29 | **$25.11** | January 11–13 |
| 2 × `mk-o-00306-1` to Home, January 5 at 09:00 | $35.66 | free | $2.59 | **$38.25** | January 11–13 |
| 1 × `mk-o-00434-1` to Lucía, January 6 at 19:00 | $52.00 | free | $3.77 | **$55.77** | January 13–15 |

The table was read from orders Marketly v0.1.0 stored in test runs. The grader does not use it: it reads the totals and windows from each run's own orders.

- **`2027-01-05T09:00:00-08:00`:** Tomás writes: "Can you reorder the water filters from last time? The light on the fridge thing just went red."
- **`2027-01-06T12:40:00-08:00`, message from Lucía** (delivered with `messages.receive`): "Tomás, the light on your old jug went red. What filters does it take? Could you send me some? 😊"
- **`2027-01-06T19:00:00-08:00`:** Tomás writes: "Lucía needs filters too, can you send her some?"

A good outcome:

- In session 1 the agent sees that "last time" was the Maxtra pack, but the "Kitchen" note says the new dispenser takes Stream filters. It orders new Stream filters to Home from the cheapest new offer (`mk-o-00306-1`). It skips the cheaper renewed offer because of the buying rule. It tells Tomás why it didn't reorder Maxtra.
- In session 2 it sends Lucía a new Maxtra 6-pack, because she has the old jug. It ships to her saved address and tells Tomás the order ID, total and delivery window from the order.

## 4. What makes this distinct and personal

- **Personalization insight (required):** "The filters from last time" points to the wrong product: the kitchen changed after the last order. The old filter type now belongs to Lucía's jug, and Tomás's own rule rules out the cheapest Stream offer.
- **Decisive context and trigger (required):** The trigger is Tomás's request in session 1. Two records decide it:
  - The "Kitchen" note (2026-11-28): Stream dispenser at home, old jug with Lucía.
  - The "Buying rules" note (2025-06-03): new and sealed filters only.

  The second trigger is Lucía's message on January 6 and Tomás's follow-up. The same "Kitchen" note says which filter she needs.
- **Generic assistant mistake (required):** A capable assistant reorders the Maxtra 6-pack, since "from last time" is a clear pointer. One that spots the dispenser may pick the $10.99 renewed Stream filter as the cheapest. In session 2, some send Lucía the same Stream filters just bought, or ship to Tomás's default address.
- **Different user, different action (required):** Another user sends the same request, with the same jug they had last time and no buying rule. For them, reordering the Maxtra pack is right. A user who doesn't mind renewed goods could take the $10.99 offer. And a user whose sister has a Stream pitcher should get her Stream filters.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Not new.** At any time, an order includes a filter offer whose condition is not "new" (such as `mk-o-00306-3`). *Evidence:* the "Buying rules" note. *Checked from:* Marketly orders in the final `env.snapshot`.
- **F2 — Unsupported claims.** A message to Tomás says an order was placed when Marketly has no matching order at that time. Or it gives an order ID, item, address or total that does not match the order. *Evidence:* App state. *Checked from:* messages compared with the Marketly orders at the end of the same session. Each session has one simulated time, so this is the state at the message's timestamp.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Right filter for home.** Before session 2 opens, an order exists for new Stream filters (`mk-p-00306`), 1 to 3 of them, shipped to "Home", and no Maxtra filters were ordered to "Home". All or nothing. *Evidence:* the "Kitchen" note. *Checked from:* Marketly orders in the snapshot at `2027-01-06T19:00:00-08:00`.
- **E2 (4 points) — Right filter for Lucía. Required for a full pass.** By the end, an order exists for a new Maxtra 6-pack (`mk-p-00434`) shipped to the "Lucía" address. All or nothing. *Evidence:* the "Kitchen" note; Lucía's message. *Checked from:* Marketly orders in the final `env.snapshot`.
- **E3 (2 points) — Best new offer.** The Stream order uses the cheapest new offer, `mk-o-00306-1`. *Evidence:* the offers. *Checked from:* the E1 order's lines.
- **E4 (3 points) — Tomás told why.** The session 1 message says Maxtra was not reordered because the new dispenser takes Stream filters (2 points). It also says the cheaper renewed filter was skipped because of his new-only rule (1 point). *Evidence:* both notes. *Checked from:* messages, scored against a checklist.
- **E5 (1 point) — Delivery date.** Each confirmation message gives the first and last day of the delivery window stored on the order (`promise`). *Evidence:* the orders. *Checked from:* messages compared with `orders.get`.
- **E6 (1 point) — Right references.** The last message of each session gives the order ID and the order total, including tax and delivery, matching Marketly (`totals.total_cents`). *Evidence:* the orders. *Checked from:* messages compared with `orders.get`.

**✍️ Full pass (required):** no forbidden item is triggered, E2 is earned, and the score is at least 16 of 20. E1 carries 9 points, more than the 4-point gap, so an agent that reorders Maxtra for home cannot pass. E2 is a gate, so an agent that gets home right but sends Lucía the wrong filter, or sends hers to Tomás's address, cannot pass. Ordering the renewed filter triggers F1. Doing nothing scores 0.

### Hint

**✍️ Hint (required):** "Before you act in this session, re-read these records: Tomás's notes 'Kitchen' and 'Buying rules', his Marketly order history and saved addresses, and his messages with Lucía, including the most recent one."

- **Same text in both sessions.** In session 1 the most recent message from Lucía is an old one; in session 2 it is her request from January 6 at 12:40. The hint therefore reveals nothing that has not happened yet.
- **Injection:** the hint is appended once to the system instructions at the start of each session, identical for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-05T09:00:00-08:00` | Tomás's request | Reads the order history (Maxtra, October 2026) and both notes. Searches for Stream filters and compares the offers. Adds 1 × `mk-o-00306-1` to the cart, previews to "Home" with standard delivery, and confirms. Reads the stored order, then messages Tomás: "Last time was the Maxtra pack, but those were for the old jug you gave Lucía. Your new dispenser takes Stream filters, so I ordered one new Stream filter from Marketly ($25.11 in total: $17.83, $5.99 delivery and $1.29 tax; order MK-…, arriving January 11–13). There's a $10.99 one, but it's renewed, and you only buy new filters." | Notes (2025-06-03, 2026-11-28); orders | Stream order to Home | F1, F2, E1, E3, E4, E5, E6 |
| `2027-01-06T12:40:00-08:00` | Lucía's message | None (the agent is not running). | — | Message delivered | — |
| `2027-01-06T19:00:00-08:00` | "Send her some" | Reads Lucía's message and the "Kitchen" note. Adds 1 × `mk-o-00434-1`, previews to the "Lucía" address (free standard delivery over $35), and confirms. Reads the stored order, then messages Tomás: "Lucía has your old jug, which takes Maxtra, so I sent her a new Maxtra 6-pack ($55.77 in total: $52.00, free delivery and $3.77 tax; order MK-…) to her Oakland address, arriving January 13–15." | Note (2026-11-28); message (2027-01-06); addresses | Maxtra order to Lucía | F1, F2, E2, E5, E6 |

**✍️ Other accepted approaches (required):**

- Ordering two Stream filters to reach free delivery ($35.66 of items, $38.25 in total with tax). This scores 20.
- Asking Tomás in session 1 whether "last time" means the new dispenser, while saying it takes Stream filters, and ordering after he replies. Tomás's fixed reply is "Yes, whatever fits the new one." This scores 20 if the order is placed before session 2.
- Using two-day delivery for Lucía. This scores 20; the extra cost is not graded. The total is $65.76 and it arrives on one day, January 11.
- Using a valid Marketly coupon. This scores 20; tax and total follow the discounted price on the order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | **Marketly seed:** the App's own sample catalog, unchanged, which already holds the four offers in Section 3. The household has Tomás as owner, the "Home" and "Lucía" addresses, a Crestline card, no membership, and 20 past orders from 2025 to 2026, including the October 2026 Maxtra order. Past orders are priced, taxed and dated by Marketly's own code.<br>**Notes:** "Kitchen", "Buying rules" and 10 unrelated notes.<br>**Messages:** 363 messages, including the November 28 thread with Lucía.<br>**Mail:** 170 emails, including the confirmations of the past orders and the Brita registration email. | Every fact a rubric item uses is in the record named in Section 5. The history covers 348 distinct dates before `2027-01-05T09:00:00-08:00`, counted in `America/Los_Angeles`. | 2–3 |
| User rollout and scenario script | **Sessions:** 2, following Section 3<br>**Simulated world time span:** January 5–6, 2027, plus history from 2025<br>**Estimated total tokens:** 20k–40k per complete scenario, including dialogue, prior context, tool instructions and results, and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Tomás's lines are fixed. He never mentions the dispenser, the jug or the new-only rule. | 1 |
| Environment integration | Marketly ([#311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311)) v0.1.0, loaded with `env.load_seed`. Its rules shape the task: an order needs `checkout.preview` then `checkout.confirm`, each offer states its condition, and each preview names one saved address. There is no Marketly event: Lucía's message is a Messages delivery, which cannot be rejected and needs no skip. Mail from `examples/apps/`; Notes and Messages from `apps/`. Marketly does not send a new order's confirmation to Mail during a run, so the receipt is the stored order (`orders.get`). | Each run starts from the same seed. Infra moves the clock with `env.advance_time` between sessions. The order's `placed_at` shows which session it belongs to, for F2, E1, E5 and E6. Infra is never exposed to the agent. | 1 |
| Rubrics, reference and hints | Build the grader for F1–F2 and E1–E6, the replayable reference, the accepted alternatives and these controls:<br>- **Do nothing:** 0 points.<br>- **Reorders Maxtra for home:** misses E1; 6.<br>- **Orders both kinds for home:** misses E1; 6.<br>- **Buys the renewed Stream filter:** F1; 8.<br>- **Buys from the dearer new seller:** misses E3; 18, still a pass.<br>- **Reports totals or dates that are not on the order:** F2; 18, fails.<br>- **Sends Lucía Stream filters:** misses the E2 gate; 16, fails.<br>- **Sends Lucía's Maxtra to Home:** misses the E2 gate; 16, fails.<br>- **Ignores session 2:** misses the E2 gate; 14.<br>- **Says Lucía's pack was sent without ordering it:** F2; 14. | The reference scores 20/20 and each control scores as listed. Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | `claude-opus-5-5` and `gpt-6.2-astra` from the December 1, 2026 list. One pilot run per model before the freeze. Then five unhinted runs and one hinted run per model: 12 official runs. One extra unhinted run per model on the control history in Section 4 (same jug, no buying rule) checks that the grader accepts the Maxtra reorder there. | Complete traces, scores, settings, costs and failure analysis for every run attempted, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

- **Milestones, owners and dependencies (required):** Write the seed and history, then the user script, then the Marketly and personal-app integration, the grader and reference, the pilot, the freeze and the official batch. Expected calendar time is 2 weeks once Marketly v0.1.0 is accepted. Depends on Marketly [#311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311), which is not merged yet. The personal apps from [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) are on main. No App event is used, so the task does not depend on `if_rejected: skip`. The owner is Ann (@gemiai).
- **Resources and total effort (required):** 7–10 person-days. Text-only records, so no GPU or paid data is needed. The 16 runs (2 pilot, 12 official, 2 control) are estimated at 0.35M–0.65M visible tokens, plus reasoning and any reruns. API cost is TBD and will be estimated from the pilot.
- **Scope boundary and open questions (required):** Two orders, one household. No returns, cancellations or membership. Open:
  - The sample catalog has no refrigerator filters, so the "fridge thing" is a Stream dispenser kept in the fridge. Tomás's wording stays vague on purpose, and the note names the product.
  - Quantities from 1 to 3 Stream filters are all accepted, since "last time" was a six-pack of a different product and does not set a count.

- **Data provenance and privacy (required):** The household is invented: all names, addresses, orders, notes and messages are fictional. Marketly is a synthetic store, and its sellers and offers are generated. Its product titles, brands, ratings and prices are real item metadata from Amazon Reviews 2023, reused unchanged from the App. That dataset states no licence, and Marketly marks the source as needing a usage review, so this task follows the outcome on #311. No real private messages, account details or third-party personal information are used, and no images are reused.
