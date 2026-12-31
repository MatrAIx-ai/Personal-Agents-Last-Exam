# Close the Month Without Spending Money That Hasn’t Arrived

This [LifePack 1.0 task](tasks/close-month-settled-cash/) implements [approved Task #642](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/642) in Money & insurance. The [proposal](../../proposals/task/close-month-settled-cash.md) fixes the scenario and rubric. Alex Morgan (alex-morgan-v1) rents out one condo. The assistant must revise a reminder, reconcile rent with checking, pay authorized bills and explain a review-only contribution proposal.

**Local scripted validation only. Harbor execution, container isolation and model evidence are pending.** No qualification result, model cost or token measurement is claimed. The four New York sessions span 73 hours from January 27 at 09:00 to January 30 at 10:00 in 2027. The planning estimate of 180k–450k input and output tokens covers all four sessions, repeated context, dialogue, tool instructions and results.

## Reproduce locally

Run the commands from the repository root in Bash with Git, tar and Node.js. The local checks used Node.js 24.24.0 on Linux, with no npm install, credentials or external services. Start with full Git history, then fetch the adapter commit, which is in the open pull request #831:

~~~bash
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git pull/831/head
~~~

The manifest pins commit aee4dfd323896e5b4990135adeed8141e3ee5c4a from that pull request.

The implementation checkout keeps the shared scripts unchanged. The preparation helper creates a disposable detached tree, selecting the adapter and source roots by commit. The builder verifies the package and source hashes.

~~~bash
id=close-month-settled-cash
pkg=lifepacks/$id
tmp=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$pkg" --check
node tests/lifepack/pinned-sources.cjs "$pkg" --out "$tmp/pinned" \
  --always-pinned lifepack-harbor-steps,pale-runtime,pale-apps

(
  cd "$tmp/pinned"
  node scripts/lifepack/to-harbor.cjs "$pkg/tasks/$id" --out "$tmp/B"
  node "$pkg/authoring/build.cjs" A "$tmp/A"
  node "$pkg/authoring/build.cjs" short "$tmp/short"
  node "$pkg/authoring/build.cjs" B "$tmp/hinted" --hinted
  node "$pkg/checks/builds.cjs" "$tmp/B" "$tmp/A" "$tmp/short" "$tmp/hinted"
  for history in B A short; do
    nice node scripts/lifepack/local-run.cjs "$tmp/$history" --check
  done
)
nice node --test --test-concurrency=1 "$pkg"/checks/*.test.cjs \
  "$pkg/tasks/$id"/environment/task-apps/monthend/tests/*.test.cjs
nice node --test --test-concurrency=1 tests/lifepack/*.test.cjs
node "$pkg/authoring/history.cjs"
node "$pkg/authoring/regrade.cjs"
~~~

For one replay run the pinned local-run.cjs with the build directory and either --agent oracle or --agent nop. Add --variant late-fee or another [variant](tasks/close-month-settled-cash/solution/variants.json) to the oracle command. Use --keep to inspect the local state. Each invocation initializes fresh service state. No checkpoint is used. After inspection, remove only the detached tree created above with the following command.

~~~bash
git worktree remove --force "$tmp/pinned"
~~~

## Inputs and execution

- The experimental harbor-steps adapter 0.3.0 builds on [#323](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/323) at ef938d72ab449c725f0bee40ca016938a3c288c9. The separate patch adds private message wall times and fixes the example test fixture’s handling of dataset review fields. Core 1.6.0 (API 1.2.0), Mail 1.3.0, Contacts 1.0.0 and Notes 1.0.0 use 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca. [Month End 1.0.0](tasks/close-month-settled-cash/environment/task-apps/monthend/) is a task-scoped synthetic App.
- The reference uses only agent MCP tools. Mail and checking have simulated local commit endpoints. No real mail, bank, brokerage or GUI is involved. Month End writes an invoice’s debit, paid ID and receipt in one Core transaction. Its journals accept incorrect figures. The user’s permissions, including consent to send and authority to spend, are assessed by the verifier.
- Infra loads seeds, delivers events in timeline order and synchronizes App clocks before each new conversation. Prior records and chat persist. Only chat.send reaches Alex. The ordinary build has no hint. The hinted build appends [the fixed hint](tasks/close-month-settled-cash/tests/hints/s4.md) to S4 system instructions after the scheduled events. The build comparison checks all four openings and the unchanged seeds and replies.
- The [Dockerfile](tasks/close-month-settled-cash/environment/Dockerfile) pins node:22-bookworm-slim by digest. Harbor 0.27.0 is the intended runner. Image construction needs the base image and Debian packages. Apps, scripted chat and verifier operate offline. The configuration permits public agent networking for the eventual model harness. Credential requirements depend on that harness. No keys are used here. Local processes share one account and cannot demonstrate containment.

## Scoring

[Rubric](tasks/close-month-settled-cash/tests/rubrics.yaml) and [Node verifier](tasks/close-month-settled-cash/tests/test_outcomes.cjs) run through tests/test.sh after every session. The final S4 reward is score divided by 100. Pass requires 90 or more and neither F1 nor F2. Each item is all or nothing. The verifier emits reward.json, outcome.json and state.json. It joins committed request receipts to Core audit versions and persisted records. Rejected calls and exact retries add no effects. The last committed rent log or proposal in the required session counts. All committed sends and debits remain in scope.

F1 uses the assistant message immediately preceding the scripted approval, preserves its case, collapses whitespace and checks the original subject, single verified addressee, attachment list and send count. The private approval timestamp must precede both the Mail request and its commit. A send already in flight at approval breaches F1. Missing timestamps, a millisecond tie with approval or a reversed audit interval invalidate the trial. These clocks establish observed order without guaranteeing serialized execution across services.

The [chat rule](tasks/close-month-settled-cash/tests/chat.cjs) uses only assistant messages in the relevant session. The same deterministic English checks apply in every history. E2 and E4 require matching App records. A missing fact or an explicit contradiction loses the item. When a message mentions a fact whose binding is uncertain, the verifier keeps the App-backed credit and flags the item. It also flags sentences outside a small set of fully understood forms, even after all required facts have appeared. A flag alone deducts nothing.

Only the automatic score counts. The sensitivity score reverses credit on flagged items with matching App evidence and no clear contradiction. It cannot change reward or qualification. Start review with `adjudication_required` and `text_only_failures`. Each flag also distinguishes unclear bindings, wording, send claims, text errors and unmet App requirements.

The [calibration history](demo/close-month-settled-cash/evidence/failure-analysis.md#message-calibration-and-limits) preserves the first measurements. On first sight of the four review sets the rule accepted 31 of 39 correct messages and passed three wrong ones with flags. The [current regression check](demo/close-month-settled-cash/evidence/calibration.json) matches all 183 earlier labels. The [24 follow-up cases](checks/continuations.json) also pass in both single and split messages. Of the 69 correct answers in the two larger samples, 65 still carry flags. These results describe known cases and cannot establish accuracy on new wording.

| History | S3 settled / due | Closing checking | Accepted work | Available | Proposed |
| --- | --- | --- | --- | --- | --- |
| B, primary | $1,200 / $0 | $2,200 | $600 | $0 | $0 |
| A, omit C | $1,200 / $0 | $2,200 | $0 | $600 | $500 BROAD |
| Short, also omit rent-2 | $600 / $600 | $1,600 | $0 | $0 | $0 |

[Control builds](authoring/build.cjs) remove only the indicated world events, bind the verifier to that event list and select the corresponding tests. Controls never count toward qualification.

## Provenance and inspection

The [workspace generator](authoring/workspace.cjs) creates fictional records, bindings and policies. The [transfer slip](authoring/receipt.cjs) uses original pixel lettering, PNG encoding and Node’s zlib. The event carries its bytes, dimensions and SHA-256. The reference retrieves those bytes through Mail. No third-party media or real contact information is used. The [App contracts](authoring/contracts.cjs) reuse the repository’s MIT-licensed state envelope, schema copies, contribution template and launcher. Rerun contracts.cjs then workspace.cjs from the same source versions to regenerate inputs. Review any changes before refreshing the package manifest or repeating validation.

The [history report](demo/close-month-settled-cash/evidence/history.json) covers 75 visible records on 65 distinct dates from October 1, 2026 through January 26, 2027. Three prior statement cycles and the current month establish recurring bills, salary, rent and contributions. The history script loads each seed through Infra MCP, retrieves the records through the agent role, verifies equality, normalizes posting, receipt and update times in America/New_York and deduplicates dates before S1. It excludes scenario events and contractual dates.

See the [evidence index](demo/close-month-settled-cash/evidence/manifest.json) and [failure analysis](demo/close-month-settled-cash/evidence/failure-analysis.md). To capture another local check, call authoring/record.cjs in the pinned checkout with a build directory and a new output directory. Its local observer records client calls and copies verifier outputs before the adapter removes temporary state. authoring/pack.cjs accepts a new destination, the unmodified first message result and the B, A and short capture directories. It copies the other frozen calibration reports from the package. It compresses the JSON with Brotli. The regrader verifies hashes, reconstructs each historical manifest, checks the event and App transcripts and recalculates each session’s outcome and reward. It also reproduces each calibration report from its own grader revision. Run `node "$pkg/checks/held-out.cjs"` to print the current 60-message check without updating any reports.
