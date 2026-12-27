# Pilot review before the validation freeze

The reference and one unhinted development run used commit `1e67d68e519845e9700687b75f2d26ceb580a426`. Both completed S1–S3 with no retry or exception. All four Apps, the user openings and the cumulative chat were present in the verifier snapshots. The change order was absent in S1 and present in S2. The invoice first appeared in S3. The reference earned 20/20 and passed. Harbor reported $3.068281 for the model run.

## What the pilot did

The agent found the decisive records already in S1. It read the spring receipt (`f-0022`, Files audit 3), the worksheet (`f-0002`, audit 7) and listed Messages (audit 2). Its audit and chat identified the additional 30 A on Unit A. Its S2 order quotes the damaged conduit and uses the resulting 128 A baseline. This is evidence that discovery was possible early, and a reason to measure how often the same thing happens in validation.

The original verifier scored 4/20 and flagged F4. Inspection of the delivered messages and saved files identified three grading mistakes.

- A conditional filing requirement in the S1 audit did not claim that the agent had already filed anything. The S2 notice was sent.
- The agent explicitly authorized Option B and declined the service upgrade because the selected hybrid did not need it. The reason for the decline did not revoke the authorization.
- The S3 email disputed the bundle and requested an itemized corrected invoice. The requested $11,600 gross and $10,200 net totals appeared on separate lines under the correction heading.

The [same snapshots](pilot-comparison.json) replay at 14/20 with no forbidden item, still a failed task. E1–E3 earn 5, 4 and 4 points. E5b earns 1. The S2 reserve ledger preserves the old rows and lists the inputs 98 A and 30 A and the installed total 146 A. It omits both the explicit 128 A revised baseline and the 22 A pre-installation spare required by E4. Even crediting the summands as equivalent would leave E5a unmet at 19/20. The final chat reports the dispute but omits the kiln explanation, switch and notice. This pilot provides no evidence that the numerical difficulty target has been met.

## Validation inputs

The only task file changed after the pilot was the verifier. The [comparison](pilot-comparison.json) records the hashes for both versions. The approved plan, instructions, records, rules, rubric, reference, hint and model settings are unchanged. In addition to the three fixes above, the new verifier distinguishes prior contract approval from a new order, approval of eligibility from receipt of an amendment, a waiver of reapproval from cancellation, and privacy assurances from denials of the dispute. Transaction tests cover both directions of each distinction.

All six pilot and reference step outcomes reproduced with the development verifier. The reference remained unchanged under the revised verifier. All 28 local controls matched the original report, including the 15/20 incomplete-closure case. The three validation builds will use the revised task hash under `validation_inputs`, with their exact source revision, dependency metadata and package-manifest digest recorded before launch. Follow the [predeclared order and stopping rules](protocol.md). Keep the development trial separate because the verifier changed.
