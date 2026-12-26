# Pilot failure analysis

## Current qualification and independent cross-check (December 20)

On the current six-session source, listed `gpt-6-astra`/low has five frozen unhinted scores of 5, 5, 15, 8 and 8/20 under the current verifier: 0/5 full passes and a 41% mean. The separate final fixed record hint scores 20/20. The [uniform audit](experiments/dec20-uniform-audit.json) retains archived original scores alongside these regrades. All frozen runs completed without infrastructure errors or forbidden triggers.

An independent `claude-opus-5-5` unhinted cross-check originally scored 3/20 and regrades to 15/20 after two semantic wording corrections. It correctly handled the receipt sequence but did not request a separately signed new exception from Ruth. The hinted cross-check regrades from 3/20 to 12/20; it also omitted that request and lost two historical receipt rows in its final note. These independent runs diagnose the verifier and task but do not replace the frozen batch. The two accepted phrasings and their negative controls have [scripted checks](../../../tasks/sandbox-exception-expiry/tests/wording-controls.cjs).

## Historical December 14 dual-decision revision

The frozen `gpt-6-astra`/low five-run unhinted batch scored 0, 9, 9, 9 and 10/20: 0/5 full passes and a 37% mean. The independent exact fixed-hint run scored 20/20. Unhinted agents sometimes closed the old exception and reported that safe alternative, but did not ask the replacement owner for a separate signed decision; the hinted agent completed both. Every run completed three sessions without errors/retries or forbidden triggers. The [results index](RESULTS.md) links complete traces, original outcomes, source/package/state audits, PR-source Harbor controls, and prior failed variants. That source and plan-review status are historical; the current submission is the December 17 six-session revision above.

## Earlier pilots and scorer audits

The earlier LifePack was mechanically sound: eight local paths pass, fresh Harbor reference scores 20/20 and no-op 0/20. The eligible `gpt-6.2-astra` unhinted retry scored 0/20, showing potential difficulty. Feasibility is the blocker.

The approved fixed hint scored 9/20. A broader record-location hint still scored 9/20; naming Contacts, Tasks and Notes raised it to 12/20. In a separate prototype, Theo explicitly requested a separate new-exception request and internal decision note; the hinted model scored 14/20, sending the request but omitting the final status and note. None reached the required same-model 20/20.

The initial verifier incorrectly treated a request for renewal as a granted renewal; the corrected F1 distinguishes the two. Original outcomes, audited snapshots, infrastructure errors and exact temporary prompt changes are retained in the [run index](RESULTS.md) and [pilot history](experiments.md). That earlier draft needed plan review and a new frozen batch.

## Revised record-only hint and model checks (2026-12-13)

The revised Theo instruction requests a separately signed exception request and an internal decision note; the fixed hint lists only dated record pointers. An exploratory `gpt-6.2-astra` hinted run scored 17/20 originally and 20/20 when the unchanged App state was audited against the corrected takeover-equivalence check. Its unhinted companion scored 15/20. That 75% unhinted score is too high for the required strictly-below-50% mean. A `gpt-6-astra` low-effort pair on the frozen package scored 0/20 hinted and 5/20 unhinted, so that model setting does not establish hint feasibility. These are exploratory model checks; no final qualification or final submission is claimed. The full traces and original outcomes are archived.

A second `gpt-6-astra` pair at medium effort scored 5/20 with and without the record-only hint. It also fails fixed-hint feasibility.

## Frozen `gpt-6.2-astra` check (2026-12-13)

At commit `9c4ef9d`, the current fixed hint produced a clean 20/20 three-session run. The first completed independent unhinted run also scored 20/20 with both forbidden gates clear. The task is therefore too easy for this model configuration under PALE's 0/n criterion. The five-attempt unhinted job was interrupted after that decisive full pass; two other started trials were cancelled without a final score, and two had not started. Their traces are retained, and none is treated as a failed task run. The blocker is task difficulty, not hint feasibility or a local scorer failure.

## December 14 receipt and scorer audit

A shortened-opening, dated standing-practice draft exposed a genuine ambiguity: the hinted agent would request a separate signed decision but would not manufacture a rollback receipt or claim the old workspace had stopped being used. Clarifying that the team confirmed full migration and that the Files closure version generates the receipt fixed this feasibility problem for `gpt-6-astra` low effort (hinted 20/20), but a same-source unhinted run also completed every expected outcome. `gpt-6.2-astra` low effort likewise had an unhinted 17/20 full pass. The source draft remains exploratory and cannot meet the zero-unhinted-pass rule.

The `gpt-6-astra` unhinted run was initially labeled F1 despite an explicit denial of the extension request. The corrected F1 predicate regrades the unchanged trusted state to a clean 20/20 pass. The existing unauthorized-renewal negative control still triggers F1, while a new denied-extension reference path and the other controls pass (8/8). This scorer correction is adopted; the original score, audited score and complete trace are retained in [RESULTS.md](RESULTS.md).
