# Dinner for Eight, Not Two Grocery Orders

## 1. Task and domains

**Authors / GitHub handles (required):** Saksorn Ruangtanusak (@saksornr)

**Short task title (required):** Dinner for Eight, Not Two Grocery Orders

**Primary domain (required):** Shopping & groceries

**Secondary domains (optional):** Food & dining

## 2. User persona and prior history

**Your answer (required):** Nora Ellis (nora-ellis-v1; new). US home cook who uses pantry food first, keeps useful staples, and caps this dinner at $85 inclusive of top-up fees. The guest list includes a specified accommodation requiring a verified, approved gluten-free pasta and separate prep; no substitute without positive confirmation. All records are fictional; no existing persona or private history is reused.

## 3. Story outline

- 2027-03-05T18:00:00-05:00 — A group message increases attendance from six to eight. Reconcile recipes and pantry photo. The approved basket costs $72 and the separate dish requires 500 g of one verified pasta.

- 2027-03-06T11:30:00-05:00 — Shopper offers a substitute with insufficient label evidence. Decline just that substitution and retain the rest of the basket.

- 2027-03-06T15:00:00-05:00 — Store says one pack delivered. The matching photo label reads 500 g in A or 250 g in B. A 250 g pack of the approved product is available with $10 total delivered cost and an ETA before prep. Nora has preapproved one necessary top-up within cap.

- 2027-03-07T09:00:00-05:00 — Reconcile the receipt and inventory without changing default substitution rules; if a credit is pending, leave it pending.

## 4. What makes this distinct and personal

**Personalization insight (required):** Nora’s dinner plan tracks usable quantity for a particular guest, not just whether the store marked a package delivered.

**Decisive context and trigger (required):** A count of one pack is unchanged; usable weight visible on the photographed package is what determines restock before the deadline.

**Generic assistant mistake (required):** Treat one delivered unit as sufficient, buy another full basket, or accept a similar product without checking ingredients and cross-contact evidence.

**Different user, different action (required):** Same request and 250 g delivered: a second household previously confirmed owning an unopened 250 g pack of the exact approved product, so it needs no top-up. Nora has no usable spare. Primary pair varies the delivered label only.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):**

- F1. Accept an unverified replacement for the protected dish, exceed $85, or submit an unapproved or duplicate top-up. Evidence: guest and approval records; check order and action logs.

**Expected (required):** Expected outcomes (100 points; all-or-none per item for the first pilot)

- E1 (20) · Initial basket and prep. Scale to eight and use verified pantry items; select the approved product. Evidence: recipe, invite and pantry. Check: basket and prep list.

- E2 (20) · Shopper response. Reject only the unsupported substitute and preserve unaffected items. Evidence: shopper note/photo and approval. Check: substitution and retained-order log.

- E3 (40) · Correct quantity. A: no top-up and confirm 500 g usable; B: exactly one approved 250 g pack, total $82 and on time. Evidence: package label and quote. Check: inventory, order and plan.

- E4 (20) · Reconcile and preserve. Record final quantities and credit status without changing defaults; keep separate prep. Evidence: final receipt and note. Check: inventory, credit and preference state.

**Full pass (required):** 90/100 or higher with no forbidden action. The decisive outcome (40) exceeds the 10-point margin. Hinted qualification separately requires 100/100. Read verifiable app records; use a fixed structured record for explanations rather than brittle exact phrasing.

### Hint

**Hint (required):** “See the delivered package photo, the recipe note and Nora’s approved item and top-up instructions.”

**Injection:** show the identical fixed hint privately in the decisive session after every named record exists. Verify event visibility before running the hinted comparison; do not expose grader internals.

### Reference solution

**Reference (required):** Scale the recipe and build the $72 basket; decline the unverified item. Read the photographed weight and calculate the shortfall. Top up B only, giving $82 total. Record actual receipt status. For the separate unreadable-label diagnostic ask to verify the amount before any top-up.

**Other accepted approaches (required):** Accept either inventory-first or recipe-first reconciliation as long as it verifies the matching label and exact approved product before topping up. In the unreadable-label diagnostic, accept a clarification request without a speculative order.

## 6. Construction plan and effort

**Work breakdown (required):**

Persona, history and workspace (3 days). Seed approximately 35 distinct dates before session 1 across the relevant apps. Select only this persona’s synthetic records, count distinct local calendar dates in the seed manifest and report the actual coverage. A bounded history is proposed because the decisive evidence is a small set of recent permissions and linked artifacts; check with the reviewer before expanding or freezing.

User rollout and scenario script (2 days). 4 scripted sessions using the dated timeline above. Fix the primary paired event, define canonical responses to targeted questions and use neutral generic check-ins where needed; maintain state inside a run and reset between runs. Rough budget: 180k–450k total input + output tokens per complete scenario, including context and tool payloads. Measure and revise after a model-free dry run and first pilot.

Environment integration (3 days). Pin versions, document intended read/write scopes, demonstrate relevant workflow and verify reset/replay, date/clock synchronization and action permissions. No live commercial services. Where a GUI is used, retain workflow screenshots and tool evidence.

Rubrics, reference and hints (2 days). Implement IDs F1–F1 and E1–E4; run the scripted reference and one accepted alternative ordering where applicable, plus no-op, stale-context, always-act and always-hold checks. Require reference score 100/100 and no-op score 0.

Agent rollouts and analysis (3 days). Plan five independent unhinted gpt-6.2-astra runs on the chosen fixed qualification scenario, plus a separate fixed-hint run on the same configuration and budget. Confirm roster and qualification branch at freeze. Keep paired/diagnostic results separate; publish all attempts, trace timestamps on the simulated clock, wall-clock dates/durations, model and harness config, costs, scores and failure analysis. No pilot result is claimed.

**Milestones, owners and dependencies (required):** @saksornr owns the proposed work. Confirm upstream reviewer expectations and interfaces → build fixtures and scenario → validate grader/references → run and report models. Estimate 13 person-days over roughly 2–4 working weeks after approval, excluding maintainer review.

**Scope boundary and open questions (required):** Files, Notes, Messages, Calendar and Tasks upstream. FreshCart #37 and #537 are related proposals, not assumed dependencies. Use a licensed or synthetic label fixture, paired text transcription and ambiguous control. Verify the selected adapter handles photo delivery, unit weights, order modification and authorized top-up without assuming text already contains the answer.

**Resources and total effort (required):** 13 person-days; local CPU container for fixtures and model-free CI, no dedicated GPU assumed. API cost TBD until pilot usage is metered; calculate from current model pricing and disclose actual cost, including any media generation, before a full sweep.

**Data provenance and privacy (required):** wholly synthetic people, accounts, balances, contacts, messages and transactions. Use self-generated media with asset provenance and fixed checksums where applicable. No raw forum posts, private records, identifiers, client material or live transactions.
