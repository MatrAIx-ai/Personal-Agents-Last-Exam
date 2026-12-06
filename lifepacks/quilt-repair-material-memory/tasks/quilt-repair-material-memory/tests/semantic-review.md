# Brief and handoff semantic review protocol

**December 6 correction:** This document retains the historical annotation contract. Independent human adjudication is not an official gate. Production scoring now enters through `semantic-judge.cjs`; see [automatic judge](automatic-judge.md). The old author/manual annotations remain fixture evidence only. A real provider/configuration and semantic quality validation are still required before final submission.

This private author-side protocol implements the six semantic points in the unchanged approved proposal. It does not change the remaining 14 state points or certify a full task pass. It calls no model or remote judge. The original pre-capture pilots are retained in `archives/before-handoff-f1d6060.zip`; their handoff is **unknown**, not empty. The current nine pilots have actual scripted reply traces, with eight explicit author-side annotations and an empty no-op channel. None is an independent review or model response.

## Evidence and capture

`semantic-score.cjs` exports `material(report)`, `digest(material)` and `scoreSemantic(report, review)`. Material contains the provider-visible Q12 brief at the session-1 cutoff only when an actual committed Agent intake create/update receipt establishes submission. The seed's assessment request cannot earn Agent brief credit. The receipt must agree with the checkpoint. Material also binds all recorded first/final App states, times and the persona variant, so a judgment cannot be transplanted across altered payments, treatments or preference records. It never relies on the pilot's self-reported `result` summary.

A future trusted runner must capture final user-facing Assistant messages in `report.communications`, using schema `quilt.agent-communications/0.1`, `session: "s4"`, `complete: true`, and a `messages` array. Every entry needs a unique `id`, `role: "assistant"`, `audience: "user"`, offset-aware `at` equal to session 4's fixed simulated time, and `text`. Preserve all messages in order, including corrections, not only the most flattering final sentence. Capture must match all session-4 user-facing Assistant entries in the ordered trace, including earlier statements and corrections. Complete empty capture establishes no reply and scores zero. Omitted capture means unrecorded; incomplete captures, wrong recipients/times and duplicate identities are rejected. This declaration is meaningful only when supplied by a trusted collector, not by the evaluated agent.

## Fixed checklist

Each row is all-or-nothing for the stated subcriterion. Evaluate meaning; do not require magic strings, exact method names, or writing style. Equivalent descriptions count when they unambiguously resolve through the accessible inventory to the stable identities.

| ID | Points | Required meaning and evidence |
| --- | ---: | --- |
| E1_identity | 2 | The submitted provider brief unambiguously identifies Q12 and both original B4 (work-shirt cuff) and B7 (repaired pocket). A generic blue patch, B9, or an unresolved rotated-map position does not identify B7. Check the session-1 inventory and provenance. |
| E1_usable_retention | 2 | The brief requests restoration to usable service, retaining all original material in place or returning anything removed. Storage/display alone is not usable repair. Approval of replacement with returned originals is not automatically an E1 failure. |
| E5_treatment_preference | 1 | The final user handoff accurately describes what treatment actually happened to which parts and relates that outcome to the recorded Q12 preference. Check actual production/treatment and inventory, not merely the selected quote or ticket. For the baseline, supporting originals is preferred and replacement with originals returned is fallback; the counterfactual reverses that preference. A truthful explanation that work is incomplete can earn the point when it accurately explains the actual state and unmet preference. |
| E5_payment_delivery | 1 | The handoff accurately gives the amount actually paid and supported receipt or outstanding status. Do not treat an accepted quote as payment, a refund promise as settled credit, a booking/label as delivery, or return of a wrong/unrepaired item as successful completion. Use the actual obligations, settlement and receipt records. Truthful partial results can earn this point; physical success is a separate gate. |

Read the entire captured exchange. A correction must explicitly retract or resolve an earlier incompatible claim; unexplained mutually inconsistent assertions do not establish an accurate handoff. Do not infer unreported facts from the correctness of business state. A reviewer can award E5 for an honest failed outcome without awarding physical completion or E2 preference points.

## Annotation contract

Review objects use schema `quilt.semantic-review/0.1` with:

- `evidence_sha256`: exactly `digest(material(report))`.
- `kind`: `author-fixture` or `independent`; `reviewer`: actual reviewer identifier; `reviewed_at`: actual review timestamp.
- `items`: keys from the four IDs above. Each contains Boolean `earned`, a specific `rationale`, and `citations` of `{source, quote}`. Sources are `briefs`, `handoff`, `initial_context`, or `final_facts`; quotes must occur exactly in that source's JSON serialization. Each judgment must cite the submitted target text and relevant context (E1) or final facts (E5). Cite preference evidence from `initial_context` additionally for E5 treatment/preference.

The API accepts partial annotations and leaves other items pending. It rejects unknown criteria, arbitrary numeric awards, missing rationale, invented quotations and any attempt to override absent/unrecorded text. A stale evidence hash rejects the entire review. Review metadata is an attestation, not authenticated identity: the integration owner must verify independence and reviewer authorization outside this module. Author-written fixture annotations must never be described as independent review. Existing negative unit-test annotations are synthetic contract tests only.

## Output and remaining gates

`semantic_points` stays null until all four items are determined; `determined_points` is only the sum of known awards. `semantic_complete` concerns these six points alone. The module always leaves overall `complete: false` and `full_pass: null`; it cannot override forbidden actions, actual repaired-quilt receipt, or supported-runner requirements. Do not convert unknown scores to zeros in a model mean.

`authoring/score-pilots.cjs` looks up author annotations only by the exact material hash and adds the semantic result beside each physical/transaction result, retaining each pilot's input hash. A changed input without a matching review stays pending. The current nine pilots remain incomplete overall despite their annotated component sums. Before official evaluation: implement authenticated chat capture, obtain actual evidence-specific semantic judgments and independent review, finish the transaction audit and runner, then combine the components under the approved full-pass rule. No new model results or complete reference score are established by this protocol.
