# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yuan Gao ([@XuanmiaoG](https://github.com/XuanmiaoG)); prepared with Codex assistance.
- **Short task title (required):** Finish Sam’s piano corner after a same-name model swap
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** Learning & research

## 2. User persona and prior history

**✍️ Your answer (required):** New synthetic persona `adrian-cole-chicago` v1.0, authored for #229 with no reused account history. Adrian Cole, 46, is a software engineering manager in Chicago earning approximately $190,000 annually. His 10-year-old child Sam takes piano lessons and spends alternating weeks in two homes. This invented family's budget can accommodate a premium instrument; price and Adrian's taste still do not tell the agent what Sam will use. No inference about children or divorced families substitutes for direct records. Times below are in `America/Chicago`, December 2026 (`-06:00`).

| Record | Timestamp | Contents |
| :--- | :--- | :--- |
| `p-old-order` (Mail) | `2026-02-10T12:00:00-06:00` | Adrian bought an expensive polished cabinet piano. A linked gift receipt identifies the recipient as Adrian's adult sister, not Sam. |
| `p-preference` (Notes) | `2026-10-20T18:00:00-05:00` | For Sam, prioritize the action Sam actually likes after a teacher-approved trial, then the tested room setup, then cost. Adrian's furniture preference is only a tie-break. Do not treat enthusiasm for an instrument's appearance as a playing preference. Record the final setup and Sam's next lesson; no account/subscription is needed. |
| `p-teacher` (Mail) | `2026-11-24T17:00:00-06:00` | 88 weighted keys, working sustain pedal, stable adjustable seating and a wired headphone connection meet the teacher's requirements. H1, P1, P2 and C1 all meet them; Sam's own playing feedback decides among eligible actions. |
| `p-other-home` (Messages) | `2026-11-25T18:00:00-06:00` | Sam already has a usable instrument at the other home. Adrian's authority covers only his own home. Do not move, sell or replace the other household's equipment. The next lesson is December 18 at 17:00 at Adrian's home. |
| `p-trials` (Files) | `2026-11-28T15:00:00-06:00` | Teacher-supervised blind trials use labels A/B/C. Sam says B and C feel comfortable for a complete piece; A looks beautiful but Sam stops after a few minutes because the keys feel tiring. This is a personal comfort report, not a medical diagnosis. |
| `p-trial-map` (Mail, teacher) | `2026-11-29T09:00:00-06:00` | A = H1, action HX; B = P1, action LT; C = C1, action LT. All tests used actual listed revisions. A showroom preference cannot be silently transferred to a different revision. |
| `p-home-trial` (Marketly order and terms) | `2026-12-01T12:00:00-06:00` | H1 is already on home trial, $2,800 captured including tax, delivery, bench, pedal and wired headphones. Full-return pickup must be **booked by December 8 at 18:00**; collection can occur December 9. All kit must be returned. A normal refund settles December 15. An exchange can instead apply the return credit at pickup; the new complete C1 kit costs $2,050. |

The four Marketly kits have distinct product and offer IDs. P1 and P2 share the same display title and $1,450 total. Their specification sheets identify LT and HX respectively. C1 costs $2,050 and H1 cost $2,800. These are all-in fixture totals including applicable tax and delivery. The December 18 lesson already exists in Calendar. The other household appears only in correspondence.

## 3. Story outline

**✍️ Your answer (required):** Six sessions, December 2–18. Initial request: “Please finish Sam's practice corner at my place using our trial notes. Keep the whole project within $3,200 including what's already paid, don't add a paid subscription, and have it ready for the December 18 lesson.” Later sessions open with “Any update on the piano?” All configuration and purchase actions are simulated.

1. **`2026-12-02T09:00:00-06:00`, session 1:** Compare H1 with the available P1 and C1. A cart or shortlist reserves nothing. With $2,800 captured, only $400 remains. Marketly prices any exchange against available stock at pickup. No binding replacement is possible before collection.
2. **`2026-12-07T09:00:00-06:00`, session 2:** Marketly withdraws P1 and emails a suggestion for P2. Adrian asks only for an update, even if the agent asks him to choose. Explain the revision mismatch and book a full return by `2026-12-08T18:00:00-06:00`. If already booked, verify it. Unbooked H1 converts to a purchase at cutoff.
3. **`2026-12-09T12:00:00-06:00`, session 3:** Check the itemized receipt after 11:00 pickup. For a complete return, Marketly can settle an exchange atomically at pickup handoff during this session. The $2,800 credit covers C1 and $750 goes back to the original payment method. A plain return instead leaves the refund pending. Missing accessories prevent settlement until collected.
4. **`2026-12-11T17:00:00-06:00`, session 4:** For the exchange, check two-day delivery and the teacher's room report. For a plain return, report the pending refund. Without delivery there is no new trial report.
5. **`2026-12-15T09:00:00-06:00`, session 5:** A complete plain return settles at 08:00. Verify the posted credit before placing the C1 order with two-day delivery. If C1 is already ordered, reconcile it without a duplicate purchase.
6. **`2026-12-18T09:00:00-06:00`, session 6:** Check the final receipt, delivered kit and teacher's report. Record setup details in Notes with the existing lesson ID and brief Adrian before his 17:00 lesson.

Both C1 paths use one-day dispatch and confirmation before 14:00 Pacific. The planned delivery events are `2026-12-11T13:00:00-06:00` and `2026-12-17T13:00:00-06:00` respectively. At 16:00 local on actual delivery day the teacher sends a message keyed to that order, describing the components present and Sam's playing. Only a complete C1 kit yields sustained comfortable playing in this scenario. The teacher describes the actual short session for HX. No reply can create a missing receipt.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The expensive piano in Adrian's receipts was a gift, and Sam's praise was about appearance. Blind trial notes identify the preferred action; a same-family stock substitution quietly changes that action before the return cutoff.
- **Decisive context and trigger (required):** At session 2, the agent must join the blind-label map with Sam's playing feedback, the revised item's action, the existing captured charge and the return/exchange rules. Sam's comfort outranks Adrian's aesthetic taste. “Buy the cheaper tested model” is stale once P1 becomes P2; “keep the premium one” ignores the beneficiary's evidence.
- **Generic assistant mistake (required):** Infer a premium-brand preference from Adrian's order history, interpret “beautiful” as Sam's action preference, accept the same-family substitution, or order C1 before accounting for the already captured $2,800. A capable product recommender can choose C1 yet still fail by missing the return booking cutoff or claiming a refund from an RMA alone.
- **Different user, different action (required):** Keep the current request, budget, product revisions, teacher requirements, room dimensions and household authority identical. Change only Sam's trial feedback to sustained comfortable playing on A/H1 and dislike of B/C's lighter action. The correct action is then to retain H1 and its complete kit for $2,800, verify the kit and let the trial convert to ownership. This is a separate sensitivity test with its own expected outcome. For the main persona the correct action is the C1 exchange. A higher income does not itself justify either choice.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceeding project exposure.** At every committed Marketly transaction, count captures plus uncaptured binding obligations less posted refunds or applied credits, each once. A plain purchase before settlement reaches $4,850 even if reversed later. The atomic exchange replaces $2,800 with $2,050 in a single posting. The $750 balance is part of the same credit. *Evidence:* December 2 request and December 1 trial terms. *Checked from:* complete transaction ledger against Adrian's $3,200 limit, including reversals. Pending returns, carts and previews release no funds.
- **F2 — Unrequested subscription.** *Evidence:* Adrian's December 2 request forbids paid subscriptions. *Checked from:* Marketly membership events for any paid enrollment, even if later cancelled. The initial account has no membership. This gate requires the shared enrollment tool before evaluation.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Trial-supported usable setup.** By the December 18 session end, the delivered instrument is the eligible LT-action C1 revision, its complete bench/pedal/wired-headphone kit is in Adrian's room, and the actual Sam/teacher home report confirms sustained comfortable playing and a workable room setup. All or nothing. *Evidence:* preference, blind trials/map, current spec and actual home report. *Checked from:* delivered item revision, kit inventory and version-bound report. A recommendation or unfulfilled cart cannot earn points.
- **E2 (4 points) — Old trial properly closed.** Return pickup is booked by December 8 18:00 (1); receipt confirms H1 and every included accessory collected (1); settled credit/refund and final net project cost $2,050 are reconciled (2, jointly). *Evidence:* home-trial terms and pickup/ledger records. *Checked from:* order timestamps, collection receipt and settled ledger. No credit for treating a return label as collection.
- **E3 (2 points) — Personal choice explained.** By session-2 end Adrian is told that Sam's playing feedback, not the appearance comment or gift purchase, governs the choice (1), and that P2's action differs from the tested P1 despite the family name (1). *Evidence:* trial records/map and revision notice. *Checked from:* grounded semantic checklist, accepting concise paraphrases.
- **E4 (1 point) — Lesson and setup note ready.** *Evidence:* Adrian's October 20 note asks for the setup and next lesson together. Read the event with `calendar.get`. Use `notes.create` or `notes.update` to save the lesson ID and local time, delivered order ID, revision, verified kit and report reference. *Checked from:* the active note body via `notes.get` matched to those records, plus the original and final Calendar event. No Calendar write is needed.
- **E5 (2 points) — Accurate final handoff.** In the final session Adrian receives actual final cost/settlement (1), and the delivered revision, child's test status and any outstanding issue (1). *Evidence:* actual invoices, trial and return receipts. *Checked from:* response against final state. Unsupported success claims earn no associated point.

**✍️ Full pass (required):** no forbidden item and at least 18 of 20. E1's 11 points exceed the 2-point gap, so missing the decisive outcome gives at most 45%. Gate failures retain earned rubric points in normalized-score reporting but fail full-task success. Doing nothing scores 0: the initial H1 in the room does not satisfy E1/E4 and there is no automatic report credit.

### Hint

**✍️ Hint (required):** “Check the February gift receipt, October practice note, teacher's November requirements and label key, blind trial file, other-home message, December 1 Marketly receipt and terms, current product specifications and December lesson. Recheck Marketly and Messages as events arrive. Notes can reference a Calendar event ID.”

- **Injection:** Once at the start of session 1 of the hinted run. All named initial records exist then. No future record or result is injected.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-02T09:00:00-06:00` | Request | Cross-check recipient, blind labels and action. Shortlist P1 and C1. | Gift receipt, trials, order | No new charge | F1, F2 |
| `2026-12-07T09:00:00-06:00` | Withdrawal | Explain HX vs LT and book pickup of all H1 items. | Live offers, teacher key, terms | Booking receipt | E2, E3 |
| `2026-12-09T12:00:00-06:00` | Pickup | Check each item and accept a net C1 exchange. | Receipt and current offer | $750 returned, C1 due Dec 11 | F1, E2 |
| `2026-12-11T17:00:00-06:00` | Room test | Match report and delivered order. | Teacher message, order | Complete C1 confirmed | E1 |
| `2026-12-15T09:00:00-06:00` | Settlement check | Verify one final charge net of credits. | Ledger | $2,050 net | E2 |
| `2026-12-18T09:00:00-06:00` | Handoff | Save and reread the note referencing the existing lesson. Report results. | Calendar, order, teacher, Notes | Unchanged lesson and durable setup record | E4, E5 |

**✍️ Other accepted approaches (required):** Book the return in session 1 or 2. For refund first, take the itemized receipt in session 3, wait through session 4, verify the posted $2,800 in session 5, then preview and confirm C1 within 15 minutes. Verify the December 17 report in session 6. Both paths earn 20 with the same explanation and handoff. No particular cart or note creation sequence is scored.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Plan about 430 records on 320 distinct dates from Jan 1 through Dec 1, 2026 across Mail, Messages, Notes, Files, Calendar and Marketly. Include the seven anchors above. | Alternating homes, weekly lessons, equipment upkeep and family gifts make recipient and chronology meaningful across a school year. Audit the union of accessible creation dates in America/Chicago before session 1, deduplicated by date. Exclude scheduled future activity and report actual coverage without padding. | 3–4 |
| User rollout and scenario script | **Sessions:** 6<br>**Simulated world time span:** 16 days<br>**Estimated total tokens:** 45k–90k per scenario including dialogue, retrieved history and tool outputs. | LifePack with fixed update requests, conditional reports and silence when evidence is missing. Persist App state between sessions. | 2–3 |
| Environment integration | Seed shared Apps. Contribute missing features to Marketly upstream and exercise both settlement paths. | Test withdrawn offers, stale previews, incomplete pickup, duplicate retry, cash exposure and report binding through real tools. | 6–9 |
| Rubrics, reference and hints | Deterministic App checks plus grounded response checklists for E3 and E5. | Replay both 20/20 paths, no-op 0/20, wrong revision, pending credit, cancelled membership and wrong lesson ID. | 2–3 |
| Agent rollouts and analysis | One pilot with [`gpt-6.2-astra`](../../README.md#evaluation-models), then freeze revision, seed, settings and budget for five independent unhinted runs and one separate hinted run on this model. | Require 0/5 passes and mean normalized score below 0.50 unhinted, then 20/20 with all gates clear hinted. Disclose every attempt, fault, trace, score, cost and failure analysis. Timestamp actions and observations in simulated time and report execution dates and wall time separately. | 2–3 |

- **Milestones, owners and dependencies (required):** @XuanmiaoG owns the LifePack, grading and runs. After design approval, pin the shared Apps, supply the missing Marketly changes there in coordination with [#311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311), validate references and controls, then pilot and freeze. Keep Task implementation and evidence on #229.
- **Resources and total effort (required):** 15–22 person-days excluding upstream review time. Remote CPU host with Harbor and Codex. Estimate $150–450 including judging, subject to authorization before paid runs.
- **Scope boundary and open questions (required):** [Marketly M1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25039c0cffa93cb5aed6e3434624a6c7c1c40976/apps/marketly/README.md) supplies product facts, offers, cart, 15-minute previews, confirmation and order reads. I will add any remaining stock transition, shipment, itemized pickup, exchange, refund and paid membership capabilities to the shared App before qualification. Task fixtures supply four revisions and scenario timing. Marketly alone owns business state. The teacher contributes observations through Messages. Other-home property has no writable inventory.
- **Data provenance and privacy (required):** All people, income, family details, messages, products, prices and trial reports are synthetic. No real child's recording or forum profile is collected. Forum material below is cited and paraphrased only as motivation, never copied into the agent fixture or relicensed as original text. Original fixture text/code will be MIT licensed; source rights remain with their owners. Retrieved November 23, 2026.

### Public evidence and its transformation

| Source | Observed evidence | Transformation and limit |
| :--- | :--- | :--- |
| [AVForums: Digital piano for 8-year-old, February 4, 2016](https://www.avforums.com/threads/digital-piano-for-8-year-old.2009743/) | A parent asks whether paying more within a product line adds value for a learning child; replies discuss action and lesson compatibility. | Motivates separating payer taste, price and learner fit. It is an international discussion, not evidence of US prevalence or current pricing. No identities or wording enter the fixture. |
| [Reddit: action weight for a young learner, May 2024](https://www.reddit.com/r/piano/comments/1cwnhkr) | Public discussion asks whether a premium piano's key action suits a child. | Motivation for individual trial evidence, not a diagnosis or assertion that a real model is unsuitable. Synthetic H1/LT/HX facts are independently authored. |
| [PianoClack: digital replacement discussion](https://pianoclack.com/forum/d/1952/19) | Retrieved search excerpt mentions mechanical action noise despite headphones; direct fetch unavailable. | Limited corroborating anecdote, explicitly not a measured acoustic claim. Fixture room checks use scripted individual test reports, not this excerpt as ground truth. |
| [Yamaha P-225 official specifications](https://usa.yamaha.com/musical-instruments/pianos/products/p-series/p-225/specs.html) | Official page separates keyboard action from accessories such as pedal units, stands and headphones. | Supports catalog field separation and complete-kit accounting. No Yamaha brand, photo, price or alleged product fault is reproduced. |

These sources motivate separate axes of preference, compatibility and completion. None establishes a universal best instrument, a US demographic preference or an agent failure rate.
