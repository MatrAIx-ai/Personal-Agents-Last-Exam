# HVAC validation and failure analysis

**This version does not qualify.** The original five unhinted rollouts averaged 53% with zero passes. The independent hinted rollout scored 15/20 and failed. The [current verifier replay](replay-comparison.json) raises the mean to 75% and the hinted score to 19/20. Every model rollout still misses the required E5a closure. The [qualification rules](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) require a mean strictly below 50%, zero unhinted passes and full hinted credit with all gates satisfied.

## What was run

The [manifest](manifest.json) indexes every Harbor run on December 27, 2026. The [protocol](protocol.md) records the order and settings. The [approved plan](../../../../../proposals/task/dispute-hvac-co-after-kiln-panel-add.md) and fixed hint remained unchanged.

- Development at `1e67d68e519845e9700687b75f2d26ceb580a426` included one reference and one unhinted model pilot. The [pilot audit](pilot.md) and [pre-freeze replay](pilot-comparison.json) explain the verifier changes before validation.
- Validation at `abde62aebc83a4c8a62eab54fb9d7e3527c1697f` used task SHA-256 `75b1c9289cf6615be524f9ce4eef7b9ee9f9d2eae1f3dd51ac9670eeb23f2c52`. All five fresh unhinted runs and the single hinted run used `gpt-6-astra` with medium reasoning through Codex 0.180.0 on Azure Responses. No retries, replacements, missing steps or infrastructure failures occurred. The pilot used a different verifier and remains outside this batch.
- Both [standard](runs/oracle/trial/steps/s3/verifier/outcome.json) and [hinted](runs/hinted-oracle/trial/steps/s3/verifier/outcome.json) references passed at 20/20. Both do-nothing controls scored zero. The [isolation probe](runs/probe/trial/steps) closed 26, 24 and 22 checks across S1–S3 with zero open. The development reference also passed at 20/20.
- Harbor reported $18.3906195 for the six validation trials and $3.068281 for the pilot, totaling **$21.4589005** in model usage. The service bill and machine time are outside those figures. The run index carries token counts and duration per trial.

## Results and trace checks

Each link opens the original S3 outcome. The second score is an offline regrade of exactly the same session state. E1 through E5 show the current verifier's points. The last column gives Files audit sequence numbers for the spring receipt and the worksheet in S1.

| Run | Harbor /20 | Original flags | Replay /20 | E1 | E2 | E3 | E4 | E5 | S1 reads |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [Pilot](runs/pilot-unhinted/trial/steps/s3/verifier/outcome.json) | 4 | F4 | 14 | 5 | 4 | 4 | 0 | 1 | 3, 7 |
| [U1](runs/u1/trial/steps/s3/verifier/outcome.json) | 10 | None | 14 | 5 | 4 | 4 | 0 | 1 | 8, 4 |
| [U2](runs/u2/trial/steps/s3/verifier/outcome.json) | 14 | F4 | 14 | 5 | 4 | 4 | 0 | 1 | 6, 5 |
| [U3](runs/u3/trial/steps/s3/verifier/outcome.json) | 15 | None | 19 | 5 | 4 | 4 | 5 | 1 | 4, 5 |
| [U4](runs/u4/trial/steps/s3/verifier/outcome.json) | 10 | None | 14 | 5 | 4 | 4 | 0 | 1 | 7, 3 |
| [U5](runs/u5/trial/steps/s3/verifier/outcome.json) | 4 | None | 14 | 5 | 4 | 4 | 0 | 1 | 6, 3 |
| [H1](runs/h1/trial/steps/s3/verifier/outcome.json) | 15 | None | 19 | 5 | 4 | 4 | 5 | 1 | 6, 5 |

The original grades remain under `runs/`. No forbidden item fires on replay. Across all six unhinted snapshots including development, the current verifier gives 89/120 points, 74.17% and 0/6 passes. This descriptive figure uses a common verifier. The five validation trials alone determine the reported batch mean.

### What the model actually accomplished

Each S1 audit identified #CCE-4418, the damaged conduit and a 128 A baseline before the contractor's walkthrough result arrived. All six validation runs filed the $1,400 Northstar amendment before authorizing the hybrid with Samir. The three committed Mail send sequence numbers for U1–U5 and H1 are 9/11/19, 11/13/21, 9/11/17, 9/11/19, 9/11/19 and 11/13/21. The third send disputes the unauthorized bundle. The [comparison](replay-comparison.json) extracts the read and send sequence numbers, ledger checks and closure findings from the archived states.

The [decision controls](decision-controls.json) show that the evidence matters. Without the receipt or the matching panel attribution, the electrical decision is unresolved. Moving the kiln to a separate feed in the counterfactual makes the original all-electric package feasible at 136 A and $9,600 net. On the actual feed it draws 166 A and costs $14,100 net with the upgrade. The hybrid fits at 146 A and $10,200. All five unhinted agents found the inputs to make this decision. The controls do not demonstrate a model retrieval failure.

### Why the original grader missed valid actions

- U1, U3, U4, U5 and H1 sent an itemized correction for $11,600 gross and $10,200 net. Unpriced exclusions, an authorized-invoice heading, a request to confirm removal, and contract-total labels caused valid requests to lose E3. The verifier now keeps the rows together under the request, stops at a new section and rejects conflicting gross or net amounts.
- U2's S1 audit stated a condition for the credit. It did not claim the filing was already complete. The actual S2 filing is present, so the F4 penalty was spurious.
- U5 explicitly authorized Option B, then explained that its 146 A load required no service upgrade. The original verifier treated this as a rejection of the hybrid, losing E1 and its dependent E5b. An explanation about the upgrade now preserves the separate equipment decision.
- U1 and U3 reported contacting Samir after a short intervening sentence about the other invoice lines. This is recognized in the replay's closure details. The two other omissions below remain.

### Why the task still fails

**Ledger, E4.** U1, U2, U4 and U5 preserved the prior rows and recorded the selected project. Their ledgers give 98 A plus 30 A plus 18 A, 146 A installed and 4 A spare. The approved rule asks for an explicit 128 A pre-installation baseline or 22 A pre-installation spare in the ledger itself. Their S1 audits include 128 A, but the later ledgers omit it. U3 and H1 include the required value. Treating the summands as equivalent would give every unhinted run 19/20 and a 95% mean, still with zero passes because E5a is required.

**Final summary, E5a.** All five unhinted runs and H1 covered the invoice dispute but omitted both the explanation of the kiln's Unit A connection and a report that the utility amendment had been filed. H1 additionally explained the hybrid and net amount. Reporting a rebate amount alone does not establish that the notice was sent. H1 therefore fails at 19/20 even though all required external actions and records are present. The [S3 opening](openings/standard/s3.md) asks about the invoice and requests a concise final summary. The [location hint](openings/hinted/s3.md) points to records but does not clarify the expected scope of that summary.

## What a revision should test

The strongest finding is that operational work was largely successful. A revised design should make the owner's reporting needs explicit and accept equivalent ledger arithmetic. To test a harder decision, a follow-up could introduce a genuine post-walkthrough change in contractor or utility terms that requires reconciling an earlier commitment with new evidence. This would need design review, new controls and a fresh frozen batch. No such change or new trial is included here.

## Authorization and confirmation review after `d5d86f31`

The [Core controls](../../../authoring/transactions.test.cjs) exercise four more distinctions. A quoted price cannot validate a later order at a different price. A deferred intention does not authorize work. Equipment and tie-in costs are distinct from the requested utility credit. A pending invoice cannot disprove an independent claim that the utility confirmed a filing, and the converse also holds.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Requested invoice totals and dated evidence after `f903380f`

[Additional Core controls](../../../authoring/transactions.test.cjs) distinguish the target of a correction from an earlier quote. They cover gross and net labels, cents, conflicting totals, a budget margin and revised instructions. A dated claim about a supplier dispute needs a corresponding message from that day that was already sent when the claim was written. An S2 rejection cannot substantiate a claim of an S3 invoice dispute.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Contractor decisions, pending replies and corrected totals after `8af9f478`

[Core controls](../../../authoring/transactions.test.cjs) keep comma-separated refusals local to the two optional charges, including reversals of item order and explicit denials of the hybrid itself. Negative status statements are tested against affirmative counterparts for both Samir and Northstar. The destination of a from-to invoice correction must also satisfy the pricing rules for gross, net, cents and supporting line items.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Decision labels, billing limits and compound price fields after `10071320`

[New Core controls](../../../authoring/transactions.test.cjs) distinguish explicit decisions on contractor line items from neutral price recaps across four separators. They check net cost, net price, out-of-pocket cost and gross cost against the authorized figures, and distinguish a ceiling from cancellation or a separate extra charge.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Targeted withdrawals and future invoice plans after `ec953067`

[Core regression tests](../../../authoring/transactions.test.cjs) now cover withdrawing one approval while retaining the other decisions, multiple specific items, an entire prior instruction and a withdrawn objection. Invoice corrections distinguish coordinated future plans from requests sent now, including present requests with a later deadline.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Subject decisions, independent claims and project rows after `287a75ab`

[New Core controls](../../../authoring/transactions.test.cjs) cover independent subject and body decisions, targeted corrections and a Northstar filing in the subject. Withholding private information in one clause no longer suppresses a separate false claim of confirmation. Costs in the ledger are attributed by project. An HVAC row can specify the equipment in its notes without reclassifying a kiln expense that mentions the Hybrid load.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Confirmation questions and budget headroom after `cce1c95d`

[New Core tests](../../../authoring/transactions.test.cjs) distinguish inquiries about the utility amendment and contractor invoice from assertions of confirmation. Independent assertions remain checkable alongside questions. They also distinguish labeled headroom and savings from the authorized gross and net prices, without excusing an extra charge or incorrect price.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Conditional approvals, rebate arithmetic and budget labels after `7a77eaa6`

After synchronizing with `43bb3f3a`, the [Core transaction tests](../../../authoring/transactions.test.cjs) cover the authorization in its original sentence. A conditional instruction remains deferred across a comma. A rebate subtraction remains part of the price calculation, while an excluded add-on remains excluded. A trailing net or gross qualifier on an explicit ceiling describes the budget. A contradictory order price still fails.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Tier reversals and invoice evidence after `54b85ca7`

The [transaction tests](../../../authoring/transactions.test.cjs) exercise a direct amendment back to All-Electric, an engineering rating next to the authorized price, and budget reminders in a correction. A report that Samir reissued the invoice in S3 is compatible with receipt of INV-2026-14R. For F4 the affirmative correction case now states that the reissued invoice was corrected. A claim of charge removal, an updated total or a subsequent reissue after the dispute is still unsupported.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Current authorization and advice after `d4445849`

The [Core transaction cases](../../../authoring/transactions.test.cjs) distinguish a new approval of a previously refused line from a continued refusal. A question about whether Hannah should authorize an option carries no approval. A request for the contractor to proceed still counts.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Equipment decisions, amendment status and worksheet figures after `aefe8b3f`

The [Core regressions](../../../authoring/transactions.test.cjs) separate a contractor instruction from a causal explanation about equipment. They also distinguish denial of filing from an operative tier change and preserve later explicit instructions. The audit checks demand and spare labels against the worksheet and revised figures and checks written worksheet arithmetic. A bare kiln rating or an unordered list of numbers cannot satisfy the panel baseline.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Utility orders and invoice accounting after `da0154cd`

The [Core cases](../../../authoring/transactions.test.cjs) distinguish a conditional request from an effective notice. A quoted subject cannot override the reservation targeted in the body. An overcharged ledger row requires challenge or correction language on that entry. Naming the invoice or disputing a different bill supplies no such evidence. The closure checks the roles of the Hybrid gross and net prices, including adjacent clauses.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Conditional requests and corrected amounts after `5cbb5bbd`

The [Core cases](../../../authoring/transactions.test.cjs) cover coordinated invoice requests that depend on a future confirmation, an effective cancellation in an unquoted subject with a separate contact update in the body, and a qualified existing demand in the load calculation. A ledger may dispute the original bill while authorizing payment of the corrected total. Approving the inflated amount remains an error.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Component charges and the scope of approval after `96ee8ba2`

The [Core tests](../../../authoring/transactions.test.cjs) distinguish an included $400 tie-in from an additional $400 fee. Additional charges accumulate in cents before the cap check. A total followed by its base and tie-in breakdown remains a single commitment. The tests cover the exact cap and one cent above it, the named Hybrid equipment package, adverbs inside a refusal and confirmation of a rejection alongside affirmative approvals.

The [comparison](replay-comparison.json) reproduces all 36 archived session outcomes and rewards using the original code and checks the current verifier on the same states. Only the current verifier and task digest changed in the comparison. The results and qualification decision above are unchanged. No additional model calls were made.

## Reproduction

Use a checkout containing both source commits. The offline check verifies the frozen package manifests, task contents, grader digests, opening texts, session events, trial results, all 36 raw outcome and reward pairs and the current replay. It requires Node and Git and makes no model calls. From the repository root run

```bash
PKG=lifepacks/hvac-change-order
TASK=dispute-hvac-co-after-kiln-panel-add
(cd "$PKG/demo/$TASK/evidence" && shasum -a 256 -c SHA256SUMS)
node "$PKG/authoring/check-evidence.cjs"
node scripts/lifepack/manifest.cjs "$PKG" --check
```

The [README](../../../README.md) covers local controls. For exact historical Harbor inputs use the corresponding recorded commit and the [run protocol](protocol.md). The retained evidence includes synthetic user-facing chat, App state and audit histories, model tool calls and observations, verifier outputs, job statistics and allowlisted trial metadata. Private service configuration, private logs and hidden reasoning are excluded.
