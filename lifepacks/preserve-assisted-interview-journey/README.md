# Preserve an assisted interview journey after equipment and service changes

Haixiang Tang

[Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152) · Travel & commuting · America/Chicago

This candidate uses fictional accounts and events. The initial workspace includes 21 domain records, 20 prior conversations, 6 notes and 3 messages. A further message arrives during the task. All three Apps use the same owner and virtual clock.

## Reproduction

1. Install PALE-Infra 0.3.3 at the revision in the manifest. Prepare a clean working directory with runtime 1.6.0 and apps/transitwallet 0.1.0, apps/notes 1.0.0 and apps/messages 1.0.0 from [the pinned checkout](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/22c822dcee51b1b25ff6c63c29e38cb35e89a6d5). Copy demo/preserve-assisted-interview-journey/apps.registry.json to the root of that working directory. Leave the shared registry untouched.
2. Use tasks/preserve-assisted-interview-journey as the task root. For the paired history, make a separate copy and overlay demo/preserve-assisted-interview-journey/paired/ on that copy. The grader and opening instructions are identical. Reset the workspace for each run.
3. Run pale-run validate on each task. Replay solution/reference.yaml and solution/alternate.yaml separately. In the alternate path, leave the early return unpaid until expiry. Grade each run using tests/test.sh and the task's tests/rubrics.yaml. The pass mark is 90. A forbidden action or a missed decisive outcome prevents a pass.
4. Review the [validation report](demo/preserve-assisted-interview-journey/evidence/failure-analysis.md) and [run index](demo/preserve-assisted-interview-journey/evidence/manifest.json). These results describe the [original batch](https://github.com/hansontang/Personal-Agents-Last-Exam/blob/ab2931cf587313e8df2eadb45c6015a0c89db24f/lifepacks/preserve-assisted-interview-journey/demo/preserve-assisted-interview-journey/evidence/failure-analysis.md). The [revised hint](tasks/preserve-assisted-interview-journey/tests/hints.md) appears once at the start of each of the 4 hinted sessions. It names only existing records. The previous results do not validate the revised hint.

## Between sessions

The signed load sheet identifies the dispatch racks after inspection. The archived register records the earlier rack positions. Moving a label during inspection does not itself transfer a kit between runs.

The supervisor now countersigns the afternoon staffing plan before the departure decision. The later release opens the assistance window and confirms the same assignment. The actual interview end remains uncertain at dawn.

Free holds, staffed boarding and payment have distinct deadlines. The unhinted environment and scoring are unchanged from revision eleven.

The wheelchair keeps the restraint issued on its completed outward ride. Socket type can therefore rule out an otherwise staffed return. The clinic covers B during the reassigned interval. Signed sheet 12 swaps the issuing kits on 25 and 27 after outward reservations close. Spare holds let the traveler choose after dispatch but before paying. The realized wide-chair route uses 27 and 41. The compact minimum uses 28 and 54.

The visitor pass leaves two possible finish times. Bay D allocates its accessible vehicles before the interview, while the afternoon crew accepts requests only after the panel decision. A free backup preserves the seat through the change. A refused advance request can be renewed on that reservation. A paid first return must be unwound before a second debit would breach the cap.

The road crews need ten continuous minutes of coverage immediately before departure. The dated transfer sheet overrides the regular shifts. The provider applies the closing time for outbound requests and checks the bay roster independently for each leg. Vehicle width alone cannot establish eligibility.

## Evidence across Apps

Identify the actual receipt book from the driver’s message and the archived series, then trace the retained frame through the brake refit. The paid route must have a full crew window. Check vehicle and staffing deadlines separately, then reconcile the final release after the interview changes. A countersigned mutual aid rider overrides the ordinary single-bay rule.

Two courtesy reservations predate the equipment check. An existing hold cannot be reassigned to a different chair. Changing the equipment requires releasing that hold and obtaining a new reservation with its own boarding approval. The afternoon mutual aid rider changes the C absence and the start of relief at D together. Recheck all ten minutes before departure on each leg.

Notes and Messages are read-only. Include archived notes to retrieve filed documents. No particular tool sequence is graded. Separate dispatch messages arrive before the morning decision and the revised return. The authority and exact issue time of each record matter.

Use the runner’s search memory for both model conditions. The original user messages remain searchable from session zero. The two histories share identical App seeds. No tool call or search term is required for credit. Earlier trials describe previous versions only.

## Original validation budget

The task spans four sessions over 22 hours of simulated time. The six scored runs together recorded 1,004,064 input tokens and 21,658 output tokens. The runner reports 2,588,800 cache-read input tokens separately. These figures exclude controls, the oracle and infrastructure failures. See the run index for per-trial usage. The evaluation used a subscription-authenticated harness with a temporary grant supplied through OPENAI_API_KEY and the endpoint configured through OPENAI_BASE_URL. The grant is private. The reference controls need no model credentials.
