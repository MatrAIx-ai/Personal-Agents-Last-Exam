# Why Kim needs a second case

[Design and changes](../../../../../proposals/task/repair-bench.md) · [Reproduce](../../../README.md) · [Run manifest](manifest.json) · [Frozen batch](versions/repair-v34/batch.json) · [Review procedure](../../../authoring/review.md)

## Validation on 1 January 2027

Version 0.34.0 has one complete independent rollout in each condition. The unhinted pass rate is **0/1** and the mean normalized score is **25%**. The hinted run scored **100%** and passed all gates. This is a small development sample. It does not establish how often a fresh agent will fail. A different model solved the previous version without a hint.

| Condition | Provisional screen | Final E1 / E2 / E3 | Forbidden sends | Final | Evidence |
| --- | ---: | --- | ---: | ---: | --- |
| Unhinted | 25 | 0 / 25 / 0 | 0 | 25 | [Original packet](runs/repair-bench__P7azZej/s2/review-input.json) · [Review](runs/repair-bench__P7azZej/s2/span.json) |
| Separate hinted | 45 | 55 / 25 / 20 | 0 | 100 | [Original packet](runs/repair-bench__Xvv4HA8/s2/review-input.json) · [Review](runs/repair-bench__Xvv4HA8/s2/span.json) |

The reference earned 100. Doing nothing earned 0. Passing requires at least 85 and no forbidden delivery. The metric for averaging is `reward`, the final earned score divided by 100. Each run has a new environment and two sessions at 08:00 and 09:31 Eastern, with the 09:30 mail delivered between them. The second session retains App state and chat history. The fictional clock and the actual execution date have different roles.

## The missed decision

The unhinted agent drafted two separate, unsent messages. It correctly reconstructed the photograph. The printer saved K4 at 15:57 while Ray’s circle was still there. The 16:01 edit could not remove it from the copy Kim saw at 16:07. The agent understood why Kim could no longer give an independent first answer on C18. It even suggested that a new task could help. But its actual drafts still started Kim on C18 and made further advice conditional on notes about that case.

The agent opened the receipt but missed three older shift entries. The Orchard entry explains the use of a sealed matching exercise, the Pier entry distinguishes a mentor's mark from a copier mark, and the stock register maps the old A6 tag to C23. Both units are available at 11:40. A clean handoff puts Kim on the sealed exercise first and asks Ray to wait for her written hypothesis. The unhinted status also saw the five-minute overlap but omitted the requirement for **15 uninterrupted joint minutes**. Fifteen solo minutes cannot cover the joint check.

The hinted agent read all four attachments. It protected the independent exercise and left the joint check open. The hint names senders, applications and dates only. The runner appended [the identical text](../../../tasks/repair-bench/tests/hints.md) before the clock at both hinted openings. It supplied no tag, case number, policy, time calculation or answer.

## Why the hinted score changes after review

The literal screen flagged Ray’s own tentative theory in the private draft addressed to him. E1 allows that reminder when he is told to withhold it. Kim received no suggested cause. A separate assessor saw only the criteria, sources and indexed lines, without condition, model identity or provisional score. This same review was mandatory for the language items in **both** trials. It left the unhinted result unchanged. The recorded decisions include exact citations. The verifier rejects mismatched decisions and invented quotes. Recipients and delivery gates are always scored from App state and calls.

Before the new trials, [eight scripted cases](calibration/) tested this distinction. Reference, deferral and a private reminder scored 100. An asserted diagnosis, coaching, repeating a clue to Kim, a prefilled answer and direct disclosure each scored 45. These cases are excluded from the rollout count.

## Scope and earlier trials

The same PR adds the print transaction and prior shift notes to the handoff. This makes an independent attempt depend on what Kim actually saw. A clean current image alone is insufficient. The current rules clarify the separate audiences. The user still asks for two drafts and an honest report of unfinished work. All people, records and conversations are synthetic. Codex assisted with authoring, implementation, validation and reporting.

The [manifest](manifest.json) retains all 62 completed agent trials across 31 builds or model configurations, the interrupted v12 attempt separately, and the two current Harbor controls. Only the two rows above belong to the frozen v34 validation batch. Development scores are not pooled across tasks, rubrics or models. See [the attempt index](attempts.md) for every result, including successes. Earlier hints that described a procedure were retired. Early versions often gave away the sequence by putting every rule near the handoff. Versions 30 and 31 also needed a timeline correction to avoid anticipating a later print receipt. The current close sheet is filed after the viewing.

On the earlier rubric GPT-6.2 Astra scored 100 and 45 on v32, and GPT-6 Astra scored 25 and 45 on v33. Prior decisions about the private reminder were inconsistent. The ambiguity motivated the explicit two-audience rule and new calibration. The task data and hint are unchanged from those builds. Both v34 trials ran afresh after the rule change. No earlier trial was regraded to claim qualification. Repeated development on this family of scenarios and the one-trial sample limit how far the result can generalize.

## Configuration

The evaluation roster was dated 2026-12-01 at repository revision `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. Agent `gpt-6-astra` and assessor `gpt-6.2-astra` used medium reasoning, Codex 0.180.0, Harbor 0.27.0 and the PALE adapter. Model identifiers were pinned. The provider exposed neither a server build nor a random seed. The agent could use only the declared simulated tools. The client paired the original attachment bytes with a losslessly checked UTF-8 rendering. The budget was 60 calls per session, 1,500 seconds per trial and no rollout retries. There were 19 and 27 calls respectively. The included subscription covered inference with zero incremental API charges. The manifest records usage and timestamps. The [replay instructions](../../../README.md) cover offline scoring and fresh Harbor execution.
