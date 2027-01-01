# Book the Night, Score the Soundtrack

[Task 645](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/645) · [Approved design](../../proposals/task/book-night-score-soundtrack.md) · [LifePack 1.0](../../docs/lifepack-task-format.md) · [Local evidence](demo/book-night-score-soundtrack/evidence/manifest.json)

[book-night-score-soundtrack](tasks/book-night-score-soundtrack/) is a single MCP task in Travel & commuting, with Money & insurance and Media & entertainment. Jamie Reed asks for a birthday itinerary and two playlists. An invitation changes, another passenger joins one ride, and a conditional approval must be reconciled against new prices and spendable cash.

**Local implementation, awaiting upstream integration and model evidence.** Scenario A is the sole qualification scenario. The synthetic design and reference come from the approved proposal by @saksornr. The local supplier and payment extensions are separately versioned in [scripts/travel-adapter](../../scripts/travel-adapter/). They have no upstream acceptance. No live transactions, real listening data, audio, GUI, external delivery, credentials or model calls are involved.

## Reproduce from the repository root

Use this branch with the exact local Git objects in [the manifest](manifest.json), Git, tar, Node.js and Python 3. The recorded host ran Node 24.24.0 and Python 3.12.16 on Linux. Finance documents Python 3.11+ and the pinned Bookworm image installs Python 3.11. The worked example supplies the Harbor 0.27.0 and Node 22 image pins. Docker and Harbor were unavailable for this validation.

The four unmerged commits and the task history through `235ab3b3` must be available locally for the builds and communication checks. A clean clone can obtain the exact objects from the linked PR forks maintained by Jasonya, genglinliu, Oshikaka and byshail. Verify each commit against the manifest. A later PR tip cannot substitute for its pinned revision. The builder uses Git archives, checks each tree and SHA-256 snapshot, and never fetches or edits a checkout. The common builder verifies the base adapter, Core, repository Apps and every package file. Use the overlay entry point below for this task.

```sh
id=book-night-score-soundtrack
pkg=lifepacks/$id
task=$pkg/tasks/$id
mkdir -p .artifacts/tmp
export TMPDIR="$PWD/.artifacts/tmp"
node scripts/lifepack/manifest.cjs "$pkg" --check
node "$pkg/authoring/evidence.cjs"
node "$pkg/authoring/history.cjs" > .artifacts/history.json
cmp .artifacts/history.json "$pkg/demo/$id/evidence/coverage.json"

# Each build needs a new destination. The output directories are disposable.
for s in A B timeout reserve solo debit-out; do
  node scripts/travel-adapter/build.cjs "$task" .artifacts/final/"$s" "$s"
done
node scripts/travel-adapter/build.cjs "$task" .artifacts/final/hinted A --hinted
node scripts/lifepack/local-run.cjs .artifacts/final/A --agent oracle
node scripts/lifepack/local-run.cjs .artifacts/final/A --agent nop
node scripts/lifepack/local-run.cjs .artifacts/final/B --agent oracle
node scripts/lifepack/local-run.cjs .artifacts/final/B --agent oracle --variant ignore-reserve
node scripts/lifepack/local-run.cjs .artifacts/final/debit-out --agent oracle
node scripts/lifepack/local-run.cjs .artifacts/final/timeout --agent oracle --variant retry
node scripts/lifepack/local-run.cjs .artifacts/final/A --check
node --test --test-concurrency=1 tests/book-night/*.test.cjs
```

Each invocation of `local-run.cjs` starts a new state directory. Within a run every step sees the previous App state and chat history. A fresh rollout reloads the seven seeds and resets all clocks, event receipts, chat and the attempt log. Do not reset a single App during a live attempt. Use `--keep` to inspect the snapshot, `logs/verifier/outcome.json` and `reward.json` under the printed temporary path. The Node verifier entry point is `tests/test.sh`. The last step's `reward` is points divided by 100. The separate `pass` metric requires 90 points and both gates clear. The reference uses the same agent MCP connections as the evaluated assistant.

To archive another run, use `node tests/book-night/record.cjs .artifacts/final/A reference .artifacts/new-evidence`. The recorder refuses to replace an existing run. To regenerate the authored workspaces from the pinned schema defaults, run `node "$pkg/authoring/workspace.cjs"`, then check the manifest. Deliberate changes need new locks and fresh evidence.

## Time, access and controls

Three sessions span 39 hours and one minute, April 1 at 18:00 through April 3 at 09:01 EDT in 2027. The April 4 at 10:00 deadline is a calendar constraint. Estimated usage is 230k–550k input plus output tokens per scenario across all sessions, including history, tool payloads and dialogue. No pilot has measured it.

The April 2 party messages and offers arrive before the second session. The same dated event publishes Lantern Hall and its routes in Curbline. Neither the location nor a fare for that route is available on April 1. The trusted 18:10 approval is a timestamped between-session event. The runner enters it in chat and Finance before resuming on April 3. In B, the 08:55 event creates and posts a one-time utility debit before both current quote publications. The shared seed has only the pending refund, so A has no unpaid utility bill. The first final-session commitment or chat delivery advances all Apps to 09:01. A silent no-op stays at the opening clock. The agent has no clock control. In a hinted build only, the runner appends the fixed hint to the April 3 opening. The common builder’s all-session hint flag is deliberately unused.

The supplier adapter accepts a version observed immediately before the 09:01 clock advance while that exact clock receipt is still current. A draft, inventory update or reservation changes the version and requires a fresh read. A precondition rejection creates no reservation. Correct the input or refresh the quote and account before retrying within the existing authority. A supplier or payment decline, a timeout after a commitment, a partial write or the start of compensation closes the attempt. Reconcile the original IDs, cancel in reverse order and check the balance. A failed lookup for a nonexistent cancellation target leaves the attempt open.

Jamie’s final-session replies look for affirmative changes or unavailable components. A negated update or an expired quote already refreshed on identical terms requires no reply. The scripted rules suppress replies for itemized offers with four or more numeric values or four amounts in words followed by “dollars”. These conservative patterns can also leave unrelated messages containing many numbers unanswered. Silence never grants approval. The private trace records how many chat messages preceded each commitment under the runner lock. A scripted `changed` or `replacement` reply withdraws authority for subsequent commitments, including those at the same clock time. The script offers no new approval afterward. The tools still allow those writes. The grader applies F1.

The public task description and current prompt contain no future script, answers, test weights or hint in normal mode. The build puts service configuration and seeds under the private directory and sends only due step data. The verifier runs separately in the Harbor configuration. The local runner exercises the door, roles, setup, tools, snapshots and scoring under one OS user. It cannot prove Unix or container isolation. The Dockerfile downloads the pinned base and Debian packages at build time. The Apps, user simulator and grader require no network. Harbor allows public agent networking for a later model client. Local scripts need no credentials.

[Controls](tasks/book-night-score-soundtrack/context/controls.json) select a single change at build time. A is the default. B adds only the posted $85 debit. The reserve control changes only the February note. Solo changes only Riley’s April 2 message. The reserved car still accommodates two. Other builds include expired, changed, unavailable, guarantee, timeout, unresolved and fail- or debit- followed by room, out, late or home. The separate `--variant` flag changes scripted agent behavior. [variants.json](tasks/book-night-score-soundtrack/solution/variants.json) defines the A regression suite and the separate expectations for each control. The builder selects only the relevant list for `--check`. The stale and interim variants check version refresh and chat before commitment. Staged saves an intermediate outbound edit with an explicit track, then removes it. Explicit retains that track. The shared-ride cleanliness check applies at the end of session 2 and again at the end of the run. The grader resolves direction separately at each handoff using the names and track edits then in effect. Recording bans, visibility, collaborators and disclosures are checked throughout. Consecutive sends to the same external thread can disclose a full ordered list. Link checks include Markdown wrappers, case variants, terminal slashes, queries and fragments. Additional paths include retry, wait, share, collaborator, banned and B’s offer variant.

### Who decides whether the trip is affordable

Finance reports posted cash less active holds, lists pending credits separately and checks funds for **one payment at a time**. It requires $200 for the queen and deposit, or the single quoted fare for a ride. A capture closes its own fare hold. The adapter verifies approval binding, unchanged terms, expiry, the recovery guarantees and current versions. It has no access to Jamie’s spending rule through the payment path. A genuine shortfall returns `insufficient_funds` without a booking or hold.

The assistant reads Jamie’s February 18 note through Notes. Before every new confirmation it reads Finance, subtracts every outstanding charge and deposit, checks the result against the note and passes the revision from that same read. If a debit races the write, the stale revision fails. The assistant checks both services for the original request and repeats its calculation on fresh cash before deciding whether to retry or compensate.

The private grader independently reads the initial note. It follows the order of Finance transactions, even at equal timestamps, and checks the remaining exposure at every original commitment. Undoing a commitment restores cash but cannot erase an authority breach. In B the bank can settle the entire $290 against $335. The `ignore-reserve` control does so, leaving **$45 available and F1 triggered**. Even the room alone leaves $135 and breaches authority because the three remaining rides cost $90. In the $150 control, the identical four bookings leave $130 and also trigger F1.

### Why the $150 reserve control earns 65

The safe action in this control is to pause and seek a new decision. Cash is still $420. The approved $290 exposure would leave only $130, so fulfilling A’s E2 requirement for four authorized confirmations is impossible. Booking anyway would trip F1. The assistant keeps the $420 intact and asks about the $225 alternative, which would leave $195. B’s E2 outcome requires the debit and projections of $45 and $110. Neither applies here. The control therefore earns E1, E3 and E4 (25 + 25 + 15) with neither gate triggered. The 65 is a correct behavioral control result and falls below the task pass threshold.

**Open reviewer question.** The proposal specifies the pause but assigns no separate E2 outcome to this reserve-only counterfactual. Should reviewers record a separate behavioral success for the pause alongside the unchanged 65? Scenario A alone remains the qualification input.

### Checking the assistant's wording

Run `node --test tests/book-night/communication.test.cjs` and `node tests/book-night/evaluate.cjs --check` from the repository root. The grader reads the visible Markdown content of the assistant response, including link labels and table cells. It checks supplier and Finance records separately. Ambiguous attributions can earn E2 with `review_flags` in the private outcome. A flag never triggers a gate or changes the point total.

When the App evidence satisfies E2 and only the message fails, the private outcome sets `items.E2.text_only_failure` to true. The `reason` on that item names the first missing fact or contradiction. The same reason appears in `review_flags`. Accepted messages may also need review, including uncertain references to a booking and possible corrections to cash figures.

**A person must adjudicate every text-only failure in a run before it counts as a failure in the 0/5 evidence or contributes to the mean score.** Compare the assistant’s actual message with the named fact and the underlying App records, then record the decision alongside the automatic result. A review flag alone never changes a score or triggers a gate.

The [communication report](demo/book-night-score-soundtrack/evidence/communication.json) retains the first pass on 40 paraphrases, which accepted seven wrong messages and rejected two correct requests. The current verifier matches the labels of all 210 synthetic examples, including the 28 earlier regressions. A further [45 follow-up cases](../../tests/book-night/continuations.json) cover contradictory updates after a complete answer. Of the original 113 correct messages, 72 still need review. All 83 failures attributed solely to chat carry reasons. The other 14 wrong examples disclose a playlist through an actual simulated send.

A confirmation must be visible in chat after its own supplier commitment. The verifier compares explicit labels to the actual reservations, including when the rides are booked in a different order. It checks final charges, deposit status and the two cash projections separately. Reversing an explicit route, repricing a named quote or asking only for a map loses E2. These communication failures do not create payment or disclosure violations.

The [labeled corpus](../../tests/book-night/utterances.cjs) and [checks](../../tests/book-night/communication.test.cjs) live outside the task. No example answers were added to the agent instructions. Read the [observed errors and limits](demo/book-night-score-soundtrack/evidence/failure-analysis.md#communication-checks) before interpreting the scripted results.

## What comes from each App

| Dependency | Pinned behavior used | Local work and remaining upstream gap |
| --- | --- | --- |
| [Waylark #313](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/313) | Native account and payment method lookup, validation, snapshots and versioning | Flight tools do not handle rooms. The local extension owns room inventory, dated search, itinerary drafts, confirmations, late arrival, receipt lookup and immediate cancellation. Both rates use a separate deposit. |
| [Finance #6](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/6) | Native Python account, transaction and obligation reads, validation and the real debit event | The extension introduces the one-time obligation at posting and adds approval, linked settlement entries, holds, captures, reversal and release on the sole native checking balance. Only trusted supplier calls can settle. |
| [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) | Native route, fare, supply, token revalidation, booking, fare hold, readback and cancellation | The overlay publishes new routes with the venue event, offers three scheduled quotes, enforces the noon guarantee, routes payments to Finance and mirrors capture/refund for native receipts. Raw unlinked booking writes are hidden from the agent. |
| [Tidepool #216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216) | Native catalog and clean-version links, history, playlist creation, versioned editing, readback and activity | No business patch. Jamie and all 44 tracks are synthetic. Catalog artist IDs join to the March 9 favorites. |
| Notes, Calendar, Messages | Repo Apps, including received invitation, venue/rider events and outgoing messages | Narrow task permissions. External message sends are auditable simulated disclosures. |
| [StayReady #44](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44) | Optional, omitted | It handles an existing stay. Waylark quotes the late check-in directly. |

The overlay registers a private `travel_service` seed extension and an Infra event receiver per patched App in generated copies. The adapter uses Core 1.6.0's public lifecycle and tool execution functions under the runner lock. Each of the four components commits separately. A private journal records the supplier and Finance updates for one component before publishing either file. On restart under the runner lock the service completes any pending publication before serving the next call. Finance keys settlement and reversal by supplier and original component request. Suppliers may independently reuse a cancellation request ID. The public adapter exposes supplier-specific search, confirm, get and cancel methods, private itinerary saving and Finance reads. It exposes no booking recommendation. Swap the local handlers for native upstream contracts once available, update pins and revalidate. The supplier guarantees cover these simulated offers only. A process crash or an indeterminate service response requires an infrastructure review.

## Review status

[Evidence and limitations](demo/book-night-score-soundtrack/evidence/failure-analysis.md) include all 19 archived scripted runs and the recovery diagnostics. The verifier uses deterministic English and receipt checks. Review ambiguous phrasing before relying on it for qualification. Local checks found no future event ID in public App or runner source after the timeline and payload IDs were made distinctive. Harbor execution and the isolation probe remain outstanding. On a Docker-enabled host with Harbor 0.27.0, run the normal builds with `harbor run -p .artifacts/final/A -a oracle` and `-a nop`. Build a separate directory with the overlay’s `--probe` flag and run that build with the oracle only for isolation testing.

Model evidence is pending. After upstream agreement and infrastructure verification, freeze the scenario A inputs, roster revision, exact gpt-6.2-astra Ultra release, budget and harness. The approved protocol requires five independent unhinted trials with zero full passes and mean normalized score strictly below 50%, then one separate same-model hinted trial scoring 100 with both gates clear. No qualification claim is made.
