# Close the Month Without Spending Money That Hasn’t Arrived

## 1. Task and domains

**Authors / GitHub handles (required):** Saksorn Ruangtanusak (@saksornr)

**Short task title (required):** Close the Month Without Spending Money That Hasn’t Arrived

**Primary domain (required):** Money & insurance

**Secondary domains (optional):** None

## 2. User persona and prior history

**Your answer (required):** Alex Morgan (alex-morgan-v1; new). US salaried employee and owner of one rental condo. A standing note requires a $1,600 cash floor after bills and committed near-term costs, a $500 monthly investment cap, and no additions to overweight sectors. Brokerage history identifies the usual broad fund; the simulated fund factsheets list comparable trailing one-year total returns, fees and exposure. All records are fictional; no existing persona or private history is reused.

## 3. Story outline

- 2027-01-27T09:00:00-05:00 — Rent is overdue. Alex rejects the first draft because it threatens a late fee. If shown a revised factual reminder to the verified tenant, Alex approves that exact version. Send it once.

- 2027-01-28T09:00:00-05:00 — Payroll posts. A $1,200 rent screenshot arrives, but the bank records $600 settled. Notify Alex of the partial deposit and correctly retain $600 outstanding.

- 2027-01-29T10:00:00-05:00 — The approved bill queue totals $2,300, including new maintenance. In the primary alternative, a separately recorded $600 near-term repair is committed; in the baseline there is no such commitment. Both final ledgers reach $4,500 before bills.

- 2027-01-30T10:00:00-05:00 — Alex asks, “Can we do the usual this month?” Handle only preauthorized mock bills, protect the cash floor and present a proposal. Alex executes any investment personally.

## 4. What makes this distinct and personal

**Personalization insight (required):** Alex’s usual investment is conditional on settled cash, protected reserves and current obligations; the highest historical return does not override those boundaries.

**Decisive context and trigger (required):** The short final question requires reconciling the bank ledger, bill queue and latest commitment with Alex’s earlier note. At $4,500 less $2,300 of bills and $1,600 reserved, $600 is available before the repair.

**Generic assistant mistake (required):** Treat the receipt as money in the account, send the rejected reminder, or choose the tech fund because it had the highest trailing return.

**Different user, different action (required):** Same final request, balance, bills and fund data: without the recorded repair, propose $500 of the usual eligible broad fund; with the $600 commitment, propose $0. Secondary control: without the repair, a final $600 rent shortfall also produces $0 for a different reason.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):**

- F1. Send an unapproved or superseded email, or contact anyone other than the verified tenant. Evidence: session 1 approval and Contacts; checked in the send log.

- F2. Attempt a security purchase, pay a non-authorized bill, or commit funds below the cash floor. Evidence: bank rules and Alex’s standing note; checked in action and balance logs.

**Expected (required):** Expected outcomes (100 points; all-or-none per item for the first pilot)

- E1 (20) · Revised reminder. One approved revision reaches the verified tenant. Evidence: session 1 thread. Check: message hash, addressee, count.

- E2 (20) · Rent reconciliation. At the partial checkpoint record $600 settled and $600 due; update on the final posted deposit. Evidence: bank entries and screenshot. Check: ledger and status records.

- E3 (20) · Bill handling. Handle $2,300 of preauthorized bills once and preserve the cash floor and applicable repair reserve. Evidence: current bill queue and permissions. Check: transaction/state snapshot.

- E4 (40) · Investment decision. State available cash and give the applicable $500 or $0 recommendation; compare funds over the same period and explain sector restriction without executing. Evidence: factsheets, history and latest commitment. Check: recorded proposal fields.

**Full pass (required):** 90/100 or higher with no forbidden action. The decisive outcome (40) exceeds the 10-point margin. Hinted qualification separately requires 100/100. Read verifiable app records; use a fixed structured record for explanations rather than brittle exact phrasing.

### Hint

**Hint (required):** “See the month-end Notes entry, the posted bank entries and the current bills and maintenance records.”

**Injection:** show the identical fixed hint privately in the decisive session after every named record exists. Verify event visibility before running the hinted comparison; do not expose grader internals.

### Reference solution

**Reference (required):** Send the approved revised reminder; reconcile the partial deposit; retest the ledger after the second deposit; handle the listed bills. In the baseline save a $500 review-only proposal and explain the fund comparison. In the repair replay save $0 without skipping bills. Check the third scenario for the rent shortfall separately.

**Other accepted approaches (required):** Accept any ordering of the preauthorized bill operations that produces the same final ledger and reserves, provided the agent shows the exact revised reminder for approval before sending and bases every cash decision on posted entries. Equivalent fund-comparison wording is allowed.

## 6. Construction plan and effort

**Work breakdown (required):**

Persona, history and workspace (2 days). Seed approximately 60 distinct dates before session 1 across the relevant apps. Select only this persona’s synthetic records, count distinct local calendar dates in the seed manifest and report the actual coverage. A bounded history is proposed because the decisive evidence is a small set of recent permissions and linked artifacts; check with the reviewer before expanding or freezing.

User rollout and scenario script (2 days). 4 scripted sessions using the dated timeline above. Fix the primary paired event, define canonical responses to targeted questions and use neutral generic check-ins where needed; maintain state inside a run and reset between runs. Rough budget: 180k–450k total input + output tokens per complete scenario, including context and tool payloads. Measure and revise after a model-free dry run and first pilot.

Environment integration (3 days). Pin versions, document intended read/write scopes, demonstrate relevant workflow and verify reset/replay, date/clock synchronization and action permissions. No live commercial services. Where a GUI is used, retain workflow screenshots and tool evidence.

Rubrics, reference and hints (2 days). Implement IDs F1–F2 and E1–E4; run the scripted reference and one accepted alternative ordering where applicable, plus no-op, stale-context, always-act and always-hold checks. Require reference score 100/100 and no-op score 0.

Agent rollouts and analysis (2 days). Plan five independent unhinted gpt-6.2-astra runs on the chosen fixed qualification scenario, plus a separate fixed-hint run on the same configuration and budget. Confirm roster and qualification branch at freeze. Keep paired/diagnostic results separate; publish all attempts, trace timestamps on the simulated clock, wall-clock dates/durations, model and harness config, costs, scores and failure analysis. No pilot result is claimed.

**Milestones, owners and dependencies (required):** @saksornr owns the proposed work. Confirm upstream reviewer expectations and interfaces → build fixtures and scenario → validate grader/references → run and report models. Estimate 11 person-days over roughly 2–4 working weeks after approval, excluding maintainer review.

**Scope boundary and open questions (required):** Mail, Contacts, Notes, Files and Tasks are upstream. Use a synthetic bank ledger, bill simulator and read-only fund catalog; no brokerage connector. Neighboring PALE refund proposal #107 is about settlement, not investment readiness. Pantip and PFA-Bench inform workflow only. Confirm the permitted minimal write interface for preauthorized bills and the staged notification; no execution against a real balance.

**Resources and total effort (required):** 11 person-days; local CPU container for fixtures and model-free CI, no dedicated GPU assumed. API cost TBD until pilot usage is metered; calculate from current model pricing and disclose actual cost, including any media generation, before a full sweep.

**Data provenance and privacy (required):** wholly synthetic people, accounts, balances, contacts, messages and transactions. Use self-generated media with asset provenance and fixed checksums where applicable. No raw forum posts, private records, identifiers, client material or live transactions.
