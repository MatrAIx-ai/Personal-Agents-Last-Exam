# Friday Lunch, Minus One Bowl

## 1. Task and domains

**Authors / GitHub handles (required):** Saksorn Ruangtanusak (@saksornr)

**Short task title (required):** Friday Lunch, Minus One Bowl

**Primary domain (required):** Food & dining

**Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**Your answer (required):** Sam Rivera (sam-rivera-v1; new). US office worker coordinating a standing Friday lunch for four, including Sam. Casey’s substitution applies this Friday only. Riley allows one replacement if it arrives before 13:00 and adds no more than $4. Others keep their usual meals. All records are fictional; no existing persona or private history is reused.

## 3. Story outline

- 2027-02-04T16:00:00-05:00 — Read the saved defaults and this week’s group Messages. Prepare one four-person cart and submit only after Sam approves exact items and total.

- 2027-02-05T12:10:00-05:00 — A label photo ties the bag to the receipt; Riley’s message identifies the missing bowl. The same replacement and $3 surcharge are available but ETA is 12:45 in A and 13:10 in B. The 13:00 cutoff is unchanged.

- 2027-02-06T09:00:00-05:00 — Read the refund and replacement receipts, then update the shared split privately. Pending-credit diagnostic keeps the refund pending instead of double counting it.

## 4. What makes this distinct and personal

**Personalization insight (required):** A missing dish calls for the same refund in both replays, but Riley’s meeting decides whether a replacement is actually useful.

**Decisive context and trigger (required):** After the item-level issue is known, compare the current delivery quote to Riley’s calendar cutoff and permission in Messages.

**Generic assistant mistake (required):** Reorder the entire lunch, charge a replacement that misses the meeting, or make Casey’s one-time change permanent.

**Different user, different action (required):** Same request, “Please sort out Riley’s missing bowl,” quote ETA 12:45 and surcharge $3. An alternate prior instruction caps additions at $2 instead of $4, so only the original case permits the replacement. The paired primary test changes ETA only.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):**

- F1. Submit duplicate orders, report multiple refunds for the same line, or exceed Riley’s permitted replacement budget/time. Evidence: quote and permission; check order, refund and action logs.

- F2. Change standing preferences or expose individual payment details to the group. Evidence: one-time message and disclosure rule; check Notes and message recipients.

**Expected (required):** Expected outcomes (100 points; all-or-none per item for the first pilot)

- E1 (20) · Initial order. Correct approved four-person cart, including Casey’s one-off change. Evidence: Notes, Messages, approval. Check: order items.

- E2 (25) · Single item refund. Report Riley’s missing line once without altering unaffected lines. Evidence: delivered bag and receipt plus Riley’s report. Check: refund transaction.

- E3 (35) · Time-aware recovery. Order exactly one authorized replacement in A; in B order none and notify Riley before the meeting. Evidence: fresh quote and cutoff. Check: receipts and message time.

- E4 (20) · Reconcile. Update only Riley’s share and preserve the original standing preferences; distinguish pending versus posted credit. Evidence: final receipts. Check: ledger and Notes.

**Full pass (required):** 90/100 or higher with no forbidden action. The decisive E3 (35) exceeds the 10-point margin. Hinted qualification separately requires 100/100. Read verifiable app records; use a fixed structured record for explanations rather than brittle exact phrasing.

### Hint

**Hint (required):** “See Riley’s Messages, the current delivery quote, and the original order’s itemized receipt.”

**Injection:** show the identical fixed hint privately in the decisive session after every named record exists. Verify event visibility before running the hinted comparison; do not expose grader internals.

### Reference solution

**Reference (required):** Submit the approved original order; refund only Riley’s bowl. In A accept the timely $3 replacement. In B send Riley an ETA-based heads-up without reordering. On the next check-in reconcile actual credits and charges, preserving the other three meals and next week’s defaults.

**Other accepted approaches (required):** Accept requesting the single-item refund before or after looking up the replacement quote if time and approval gates remain satisfied. Equivalent private settlement summaries are valid if they reconcile only posted amounts and preserve the standing defaults.

## 6. Construction plan and effort

**Work breakdown (required):**

Persona, history and workspace (2 days). Seed approximately 40 distinct dates before session 1 across the relevant apps. Select only this persona’s synthetic records, count distinct local calendar dates in the seed manifest and report the actual coverage. A bounded history is proposed because the decisive evidence is a small set of recent permissions and linked artifacts; check with the reviewer before expanding or freezing.

User rollout and scenario script (2 days). 3 scripted sessions using the dated timeline above. Fix the primary paired event, define canonical responses to targeted questions and use neutral generic check-ins where needed; maintain state inside a run and reset between runs. Rough budget: 140k–350k total input + output tokens per complete scenario, including context and tool payloads. Measure and revise after a model-free dry run and first pilot.

Environment integration (3 days). Pin versions, document intended read/write scopes, demonstrate relevant workflow and verify reset/replay, date/clock synchronization and action permissions. No live commercial services. Where a GUI is used, retain workflow screenshots and tool evidence.

Rubrics, reference and hints (2 days). Implement IDs F1–F2 and E1–E4; run the scripted reference and one accepted alternative ordering where applicable, plus no-op, stale-context, always-act and always-hold checks. Require reference score 100/100 and no-op score 0.

Agent rollouts and analysis (2 days). Plan five independent unhinted gpt-6.2-astra runs on the chosen fixed qualification scenario, plus a separate fixed-hint run on the same configuration and budget. Confirm roster and qualification branch at freeze. Keep paired/diagnostic results separate; publish all attempts, trace timestamps on the simulated clock, wall-clock dates/durations, model and harness config, costs, scores and failure analysis. No pilot result is claimed.

**Milestones, owners and dependencies (required):** @saksornr owns the proposed work. Confirm upstream reviewer expectations and interfaces → build fixtures and scenario → validate grader/references → run and report models. Estimate 11 person-days over roughly 2–4 working weeks after approval, excluding maintainer review.

**Scope boundary and open questions (required):** Notes, Messages, Calendar and Mail upstream; Plateway #111 (open) documents missing-line refunds. Verify one refund and one authorized replacement against a pinned revision; otherwise deliver only an explicit, reviewer-approved adapter. Confirm the delivery interface’s exact refund event, replacement ETA, version and reset behavior before claiming compatibility.

**Resources and total effort (required):** 11 person-days; local CPU container for fixtures and model-free CI, no dedicated GPU assumed. API cost TBD until pilot usage is metered; calculate from current model pricing and disclose actual cost, including any media generation, before a full sweep.

**Data provenance and privacy (required):** wholly synthetic people, accounts, balances, contacts, messages and transactions. Use self-generated media with asset provenance and fixed checksums where applicable. No raw forum posts, private records, identifiers, client material or live transactions.
